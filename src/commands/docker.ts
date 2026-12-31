import {Args, Command, Flags} from '@oclif/core'
import chalk from 'chalk'
import yaml from 'js-yaml'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import ora from 'ora'

import {DockerComposeConfig} from '../types/index.js'
import {formatCommand, runProcess} from '../utils/process.js'
import {validateContainerName, validateSafePath} from '../utils/validation.js'

const exec = (file: string, args: string[], options?: {cwd?: string}) => runProcess(file, args, options)

export default class Docker extends Command {
  static override args = {
    path: Args.string({default: `${os.homedir()}/dhti`, description: 'Docker project path to build. Ex: dhti'}),
  }

  static override description = 'Build a docker project and update docker-compose file'

  static override examples = ['<%= config.bin %> <%= command.id %>']

  static override flags = {
    container: Flags.string({
      char: 'c',
      default: 'dhti-langserve-1',
      description: 'Name of the container to copy the bootstrap file to while in dev mode',
    }),
    down: Flags.boolean({char: 'd', default: false, description: 'Run docker-compose down after building'}),
    'dry-run': Flags.boolean({
      default: false,
      description: 'Show what changes would be made without actually making them',
    }),
    file: Flags.string({
      char: 'f',
      default: `${os.homedir()}/dhti/docker-compose.yml`,
      description: 'Full path to the docker compose file to edit or run.',
    }),
    gateway: Flags.boolean({char: 'g', default: false, description: 'Restart the gateway container'}),
    name: Flags.string({char: 'n', description: 'Name of the container to build'}),
    restart: Flags.string({char: 'r', description: 'Restart a specific container by name'}),
    type: Flags.string({char: 't', default: 'elixir', description: 'Type of the service (elixir/conch)'}),
    up: Flags.boolean({char: 'u', default: false, description: 'Run docker-compose up after building'}),
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(Docker)

    for (const [label, value] of [
      ['file', flags.file],
      ['path', args.path],
    ] as const) {
      if (!validateSafePath(value)) this.error(`Invalid ${label}: ${value}`, {exit: 1})
    }

    if (!validateContainerName(flags.container)) {
      this.error('Invalid container name. Container names can only contain letters, numbers, dots, hyphens, and underscores.', {exit: 1})
    }

    if (flags.name !== undefined && !/^\w[\w./:@-]*$/.test(flags.name)) {
      this.error(`Invalid image name: ${flags.name}`, {exit: 1})
    }

    if (flags.up) {
      const upArgs = ['compose', '-f', flags.file, 'up', '-d']
      const upCommand = formatCommand('docker', upArgs)
      if (flags['dry-run']) {
        this.log(chalk.yellow('[DRY RUN] Would execute:'))
        this.log(chalk.cyan(`  ${upCommand}`))
        return
      }

      try {
        const {stderr, stdout} = await exec('docker', upArgs)
        if (stdout) this.log(`stdout: ${stdout}`)
        if (stderr) this.log(`stderr: ${stderr}`)
        this.log('Docker compose up successful')
      } catch (error) {
        this.error(`Failed to start containers: ${error}`)
      }

      return
    }

    if (flags.down) {
      const downArgs = ['compose', '-f', flags.file, 'down']
      const downCommand = formatCommand('docker', downArgs)
      if (flags['dry-run']) {
        this.log(chalk.yellow('[DRY RUN] Would execute:'))
        this.log(chalk.cyan(`  ${downCommand}`))
        return
      }

      try {
        const {stderr, stdout} = await exec('docker', downArgs)
        if (stdout) this.log(`stdout: ${stdout}`)
        if (stderr) this.log(`stderr: ${stderr}`)
        this.log('Docker compose down successful')
      } catch (error) {
        this.error(`Failed to stop containers: ${error}`)
      }

      return
    }

    if (flags.gateway || flags.restart) {
      // Validate that only one restart option is provided
      if (flags.gateway && flags.restart) {
        this.error('Cannot use both --gateway and --restart flags at the same time', {exit: 1})
      }

      const containerName = flags.gateway ? 'dhti-gateway-1' : flags.restart

      // Validate container name to prevent command injection
      if (containerName && !validateContainerName(containerName)) {
        this.error(
          'Invalid container name. Container names can only contain letters, numbers, dots, hyphens, and underscores.',
          {exit: 1},
        )
      }

      const restartArgs = ['restart', containerName as string]
      const restartCommand = formatCommand('docker', restartArgs)

      if (flags['dry-run']) {
        this.log(chalk.yellow('[DRY RUN] Would execute:'))
        this.log(chalk.cyan(`  ${restartCommand}`))
        return
      }

      try {
        const {stderr, stdout} = await exec('docker', restartArgs)
        this.log(`Successfully restarted container: ${containerName}`)
        if (stdout) this.log(`stdout: ${stdout}`)
        if (stderr) this.log(`stderr: ${stderr}`)
      } catch (error) {
        this.error(`Failed to restart container ${containerName}: ${error}`)
      }

      return
    }

    if (args.path !== 'bootstrap' && !flags.name && !flags.up && !flags.down && !flags.gateway && !flags.restart) {
      this.error('Please provide a name for the container to build', {exit: 1})
    }

    if (args.path === 'bootstrap') {
      // if flags.file does not end with bootstrap.py then exit
      if (!flags.file.endsWith('bootstrap.py')) {
        this.error('Please provide a valid path to bootstrap.py file')
      }

      // Determine copy direction based on whether local file exists
      const fileExists = fs.existsSync(flags.file)
      const containerFile = `${flags.container}:/app/app/bootstrap.py`
      const copyArgs = fileExists ? ['cp', flags.file, containerFile] : ['cp', containerFile, flags.file]
      const restartArgs = ['restart', flags.container]
      const copyCommand = formatCommand('docker', copyArgs)
      const restartCommand = formatCommand('docker', restartArgs)

      if (flags['dry-run']) {
        this.log(chalk.yellow('[DRY RUN] Would execute:'))
        const direction = fileExists ? 'to container' : 'from container'
        this.log(chalk.cyan(`  ${copyCommand} (copy ${direction})`))
        this.log(chalk.cyan(`  ${restartCommand}`))
        return
      }

      try {
        // copy file and only restart after copy completes
        const {stderr: copyStderr, stdout: copyStdout} = await exec('docker', copyArgs)
        if (copyStdout) this.log(`stdout: ${copyStdout}`)
        if (copyStderr) this.log(`stderr: ${copyStderr}`)

        // restart the container only after copy completes
        const {stderr: restartStderr, stdout: restartStdout} = await exec('docker', restartArgs)
        if (restartStdout) this.log(`stdout: ${restartStdout}`)
        if (restartStderr) this.log(`stderr: ${restartStderr}`)

        this.log('Bootstrap file copied and container restarted successfully')
      } catch (error) {
        this.error(`Failed to copy bootstrap file: ${error}`)
      }

      return
    }

    // cd to path, docker build tag with name
    const buildDir = path.join(args.path, flags.type)
    const buildArgs = ['build', '-t', flags.name as string, '.']
    const buildCommand = `cd ${formatCommand(buildDir)} && ${formatCommand('docker', buildArgs)}`

    if (flags['dry-run']) {
      this.log(chalk.yellow('[DRY RUN] Would execute:'))
      this.log(chalk.cyan(`  ${buildCommand}`))
      this.log(chalk.yellow('[DRY RUN] Would update docker-compose file: ${flags.file}'))
      if (flags.type === 'elixir') {
        this.log(chalk.green(`  Set langserve.image = ${flags.name}`))
        this.log(chalk.green(`  Set langserve.pull_policy = if_not_present`))
      } else {
        this.log(chalk.green(`  Set frontend.image = ${flags.name}`))
        this.log(chalk.green(`  Set frontend.pull_policy = if_not_present`))
      }

      return
    }

    const spinner = ora('Running docker build ..').start()
    try {
      await exec('docker', buildArgs, {cwd: buildDir})
      spinner.succeed('Docker build successful')
    } catch (error) {
      spinner.fail('Docker build failed')
      this.error(`Failed to build Docker image: ${error}`)
    } finally {
      spinner.stop()
    }

    // read the docker-compose file
    if (!fs.existsSync(flags.file)) {
      this.error(`The file "${flags.file}" does not exist.`)
    }

    const dockerCompose: DockerComposeConfig = yaml.load(fs.readFileSync(flags.file, 'utf8')) as DockerComposeConfig
    // if type is elixir set image of backend to name, else set image of frontend to name
    if (flags.type === 'elixir') {
      dockerCompose.services.langserve.image = flags.name
      dockerCompose.services.langserve.pull_policy = 'if_not_present'
    } else {
      dockerCompose.services.frontend.image = flags.name
      dockerCompose.services.frontend.pull_policy = 'if_not_present'
    }

    // write the docker-compose file
    fs.writeFileSync(flags.file, yaml.dump(dockerCompose))
    this.log(chalk.green(`Successfully built ${flags.name} and updated docker-compose file`))
  }
}
