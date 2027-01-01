import {Args, Command, Flags} from '@oclif/core'
import chalk from 'chalk'
import * as childProcess from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

type DocktorMcpConfig = {
  mcpServers: Record<string, unknown>
}

type RestartResult = {
  error?: string
  ok: boolean
  step?: 'copy' | 'restart'
}

export default class Docktor extends Command {
  // OCLIF requires required args to be listed before optional args.
  /* eslint-disable perfectionist/sort-objects */
  static override args = {
    op: Args.string({description: 'Operation to perform (install, remove, restart, list)', required: true}),
    name: Args.string({description: 'Name of the inference pipeline (e.g., skin-cancer-classifier)', required: false}),
  }
  /* eslint-enable perfectionist/sort-objects */

  static override description = 'Manage inference pipelines for MCPX'

  static override examples = [
    '<%= config.bin %> <%= command.id %> install my-pipeline --image my-image:latest --model-path ./models',
    '<%= config.bin %> <%= command.id %> remove my-pipeline',
    '<%= config.bin %> <%= command.id %> list',
  ]

  static override flags = {
    container: Flags.string({
      char: 'c',
      default: 'dhti-mcpx-1',
      description: 'Docker container name for MCPX (use docker ps to find the correct name)',
    }),
    'docker-bin': Flags.string({
      default: process.env.DHTI_DOCKTOR_DOCKER_BIN ?? 'docker',
      description: 'Docker executable path',
      hidden: true,
    }),
    environment: Flags.string({
      char: 'e',
      description: 'Environment variables to pass to docker (format: VAR=value)',
      multiple: true,
    }),
    image: Flags.string({char: 'i', description: 'Docker image for the inference pipeline (required for install)'}),
    'model-path': Flags.string({
      char: 'm',
      default: '/lunar/packages/mcpx-server/config',
      description: 'Local path to the model directory (optional for install)',
    }),
    restart: Flags.boolean({
      allowNo: true,
      default: true,
      description: 'Restart MCPX container after install',
    }),
    workdir: Flags.string({
      char: 'w',
      default: `${os.homedir()}/dhti`,
      description: 'Working directory for MCPX config',
    }),
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(Docktor)

    const mcpxConfigPath = path.join(flags.workdir, 'config')
    const mcpJsonPath = path.join(mcpxConfigPath, 'mcp.json')

    // Ensure config directory exists
    if (!fs.existsSync(mcpxConfigPath)) {
      fs.mkdirSync(mcpxConfigPath, {recursive: true})
    }

    // Ensure mcp.json exists
    if (!fs.existsSync(mcpJsonPath)) {
      fs.writeFileSync(mcpJsonPath, JSON.stringify({mcpServers: {}}, null, 2))
    }

    const mcpConfig = this.loadMcpConfig(mcpJsonPath)

    switch (args.op) {
      case 'install': {
        if (!args.name) {
          this.error('Name is required for install operation')
        }

        if (!flags.image) {
          this.error('Image is required for install operation')
        }

        const binds: string[] = []
        const envVars: string[] = []

        if (flags['model-path']) {
          const absModelPath = path.resolve(flags['model-path'])
          binds.push(`${absModelPath}:/model`)
        }

        if (flags.environment && flags.environment.length > 0) {
          const invalidEnvVars = flags.environment.filter((e) => {
            const idx = e.indexOf('=')
            return idx <= 0 || idx === e.length - 1
          })

          if (invalidEnvVars.length > 0) {
            this.error(
              `Invalid environment variable format. Expected 'NAME=value'. Invalid entries: ${invalidEnvVars.join(
                ', ',
              )}`,
            )
          }

          envVars.push(...flags.environment)
        }

        // Add socket mounting for docker tools if needed, but primarily we want the container to run as a server
        // MCPX handles the running of the docker container.
        // We need to configure it in mcp.json so MCPX picks it up.
        // Based on MCP std, docker servers are defined with `docker` command.

        const previousConfigContent = fs.readFileSync(mcpJsonPath, 'utf8')
        const updatedConfig = structuredClone(mcpConfig)

        // Add (merge) new server into existing mcpServers
        updatedConfig.mcpServers[args.name] = {
          args: [
            'run',
            '-i',
            '--rm',
            ...binds.flatMap((b) => ['-v', b]),
            ...envVars.flatMap((e) => ['-e', e]),
            flags.image,
          ],
          command: 'docker',
        }

        // Write back the updated config atomically (preserving all other properties and existing servers)
        this.writeJsonAtomic(mcpJsonPath, updatedConfig)
        this.log(chalk.green(`Inference pipeline '${args.name}' added`))

        if (flags.restart) {
          const restartResult = await this.restartMcpxContainer(mcpJsonPath, flags.container, flags['docker-bin'])
          if (!restartResult.ok) {
            this.writeRawAtomic(mcpJsonPath, previousConfigContent)
            this.error(
              `Failed to apply '${args.name}' to container '${flags.container}' during ${restartResult.step}: ${
                restartResult.error ?? 'Unknown error'
              }. Rolled back ${mcpJsonPath}. Re-run with --no-restart to keep local config changes only.`,
            )
          }
        } else {
          this.log(chalk.yellow('Skipped container copy/restart (--no-restart).'))
        }

        break
      }

      case 'remove': {
        if (!args.name) {
          this.error('Name is required for remove operation')
        }

        if (mcpConfig.mcpServers && mcpConfig.mcpServers[args.name]) {
          delete mcpConfig.mcpServers[args.name]
          // Write back the updated config (preserving all other properties and remaining servers)
          fs.writeFileSync(mcpJsonPath, JSON.stringify(mcpConfig, null, 2))
          this.log(chalk.green(`Inference pipeline '${args.name}' removed`))
        } else {
          this.log(chalk.yellow(`Inference pipeline '${args.name}' not found.`))
        }

        break
      }

      case 'restart': {
        const restartResult = await this.restartMcpxContainer(mcpJsonPath, flags.container, flags['docker-bin'])
        if (!restartResult.ok) {
          this.error(
            `Failed to restart MCPX container '${flags.container}' during ${restartResult.step}: ${
              restartResult.error ?? 'Unknown error'
            }`,
          )
        }

        break
      }

      case 'list': {
        this.log(chalk.blue('Installed Inference Pipelines:'))
        for (const [name, config] of Object.entries(mcpConfig.mcpServers)) {
          const serverConfig = config as {args?: unknown}
          const argsList =
            serverConfig.args && Array.isArray(serverConfig.args)
              ? serverConfig.args.map(String).join(' ')
              : ''
          this.log(`- ${name}: ${argsList}`)
        }

        break
      }

      default: {
        this.error(`Unknown operation: ${args.op}`)
      }
    }
  }

  private formatExecError(error: unknown): string {
    if (error instanceof Error) {
      return error.message
    }

    return String(error)
  }

  private isMcpConfig(value: unknown): value is DocktorMcpConfig {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return false
    }

    const config = value as {mcpServers?: unknown}
    return Boolean(config.mcpServers && typeof config.mcpServers === 'object' && !Array.isArray(config.mcpServers))
  }

  private loadMcpConfig(mcpJsonPath: string): DocktorMcpConfig {
    const configRaw = fs.readFileSync(mcpJsonPath, 'utf8')
    let parsedConfig: unknown

    try {
      parsedConfig = JSON.parse(configRaw)
    } catch (error) {
      const details = error instanceof Error ? error.message : String(error)
      this.error(
        `Invalid JSON in ${mcpJsonPath}: ${details}. Fix the file or move it aside and rerun to regenerate a default config.`,
      )
    }

    if (!this.isMcpConfig(parsedConfig)) {
      this.error(
        `Invalid MCP config in ${mcpJsonPath}: expected an object with an object-valued 'mcpServers' property. Fix the file or move it aside and rerun to regenerate a default config.`,
      )
    }

    return parsedConfig
  }

  private async restartMcpxContainer(
    mcpJsonPath: string,
    containerName: string,
    dockerBinary: string,
  ): Promise<RestartResult> {
    const containerTargetPath = `${containerName}:/lunar/packages/mcpx-server/config/mcp.json`

    try {
      childProcess.execFileSync(dockerBinary, ['cp', mcpJsonPath, containerTargetPath], {
        encoding: 'utf8',
        stdio: 'pipe',
      })
      this.log(chalk.green('Copied mcp.json to container: /lunar/packages/mcpx-server/config/mcp.json'))
    } catch (error) {
      return {error: this.formatExecError(error), ok: false, step: 'copy'}
    }

    try {
      childProcess.execFileSync(dockerBinary, ['restart', containerName], {encoding: 'utf8', stdio: 'pipe'})
      this.log(chalk.green(`Restarted ${containerName} container.`))
      return {ok: true}
    } catch (error) {
      return {error: this.formatExecError(error), ok: false, step: 'restart'}
    }
  }

  private writeJsonAtomic(filePath: string, value: unknown): void {
    this.writeRawAtomic(filePath, JSON.stringify(value, null, 2))
  }

  private writeRawAtomic(filePath: string, content: string): void {
    const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}`
    fs.writeFileSync(tmpPath, content, 'utf8')
    fs.renameSync(tmpPath, filePath)
  }
}
