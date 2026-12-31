import {runCommand} from '@oclif/test'
import {expect} from 'chai'
import {promises as fsPromises} from 'node:fs'
import os from 'node:os'
import path from 'node:path'

describe('docktor', () => {
  const testWorkdir = path.join(os.homedir(), 'mcpx-test-workdir')
  const mcpxConfigPath = path.join(testWorkdir, 'config')
  const mcpJsonPath = path.join(mcpxConfigPath, 'mcp.json')

  // Helper to ensure clean state
  const cleanUp = async () => {
    try {
      await fsPromises.rm(testWorkdir, {force: true, recursive: true})
    } catch {
      // Directory may not exist, which is fine
    }
  }

  const createMockDocker = async (mode: 'copy-fail' | 'restart-fail' | 'success'): Promise<string> => {
    const mockDockerPath = path.join(testWorkdir, `mock-docker-${mode}.sh`)
    const script = `#!/usr/bin/env bash
set -euo pipefail

if [[ "$1" == "cp" ]]; then
  if [[ "${mode}" == "copy-fail" ]]; then
    echo "copy failed" >&2
    exit 1
  fi

  exit 0
fi

if [[ "$1" == "restart" ]]; then
  if [[ "${mode}" == "restart-fail" ]]; then
    echo "restart failed" >&2
    exit 1
  fi

  echo "restarted"
  exit 0
fi
`
    await fsPromises.mkdir(testWorkdir, {recursive: true})
    await fsPromises.writeFile(mockDockerPath, script, {encoding: 'utf8', mode: 0o755})
    return mockDockerPath
  }

  beforeEach(async () => {
    await cleanUp()
  })

  afterEach(async () => {
    await cleanUp()
  })

  before(cleanUp)
  after(cleanUp)

  it('installs a pipeline', async () => {
    const mockDocker = await createMockDocker('success')
    const {stdout} = await runCommand([
      'docktor',
      'install',
      'test-pipeline',
      '--image',
      'test-image',
      '--docker-bin',
      mockDocker,
      '--model-path',
      './models',
      '--workdir',
      testWorkdir,
    ])
    expect(stdout).to.contain("Inference pipeline 'test-pipeline' added")

    const configContent = await fsPromises.readFile(mcpJsonPath, 'utf8')
    const config = JSON.parse(configContent)
    expect(config.mcpServers['test-pipeline']).to.not.equal(undefined)
    expect(config.mcpServers['test-pipeline'].command).to.equal('docker')
    expect(config.mcpServers['test-pipeline'].args).to.include('test-image')
  })

  it('installs a pipeline with --no-restart without invoking docker', async () => {
    const {stdout} = await runCommand([
      'docktor',
      'install',
      'test-pipeline-no-restart',
      '--image',
      'test-image',
      '--workdir',
      testWorkdir,
      '--no-restart',
    ])

    expect(stdout).to.contain("Inference pipeline 'test-pipeline-no-restart' added")
    expect(stdout).to.contain('Skipped container copy/restart (--no-restart).')
  })

  it('lists pipelines', async () => {
    // Manually inject a config to test listing
    await fsPromises.mkdir(mcpxConfigPath, {recursive: true})
    const config = {mcpServers: {'existing-pipeline': {args: ['existing-image'], command: 'docker'}}}
    await fsPromises.writeFile(mcpJsonPath, JSON.stringify(config))

    const {stdout} = await runCommand(['docktor', 'list', '--workdir', testWorkdir])
    expect(stdout).to.contain('existing-pipeline')
  })

  it('removes a pipeline', async () => {
    // Setup initial state
    await fsPromises.mkdir(mcpxConfigPath, {recursive: true})
    const setupConfig = {mcpServers: {'test-pipeline': {args: ['test-image'], command: 'docker'}}}
    await fsPromises.writeFile(mcpJsonPath, JSON.stringify(setupConfig))

    const {stdout} = await runCommand(['docktor', 'remove', 'test-pipeline', '--workdir', testWorkdir])
    expect(stdout).to.contain("Inference pipeline 'test-pipeline' removed")

    const configContent = await fsPromises.readFile(mcpJsonPath, 'utf8')
    const config = JSON.parse(configContent)
    expect(config.mcpServers['test-pipeline']).to.equal(undefined)
  })

  it('fails with clear error on malformed mcp.json', async () => {
    await fsPromises.mkdir(mcpxConfigPath, {recursive: true})
    await fsPromises.writeFile(mcpJsonPath, '{"mcpServers": ', 'utf8')

    const {error} = await runCommand(['docktor', 'list', '--workdir', testWorkdir])
    expect(error?.oclif?.exit).to.equal(2)
    expect(error?.message).to.contain(`Invalid JSON in ${mcpJsonPath}`)
  })

  it('fails with clear error when mcpServers is missing', async () => {
    await fsPromises.mkdir(mcpxConfigPath, {recursive: true})
    await fsPromises.writeFile(mcpJsonPath, JSON.stringify({foo: 'bar'}), 'utf8')

    const {error} = await runCommand(['docktor', 'list', '--workdir', testWorkdir])
    expect(error?.oclif?.exit).to.equal(2)
    expect(error?.message).to.contain(`Invalid MCP config in ${mcpJsonPath}`)
  })

  it('rolls back install when docker copy fails', async () => {
    await fsPromises.mkdir(mcpxConfigPath, {recursive: true})
    const initialConfig = {mcpServers: {'existing-pipeline': {args: ['existing-image'], command: 'docker'}}}
    await fsPromises.writeFile(mcpJsonPath, JSON.stringify(initialConfig, null, 2), 'utf8')

    const mockDocker = await createMockDocker('copy-fail')

    const {error} = await runCommand([
      'docktor',
      'install',
      'new-pipeline',
      '--image',
      'test-image',
      '--docker-bin',
      mockDocker,
      '--workdir',
      testWorkdir,
    ])

    expect(error?.oclif?.exit).to.equal(2)
    expect(error?.message).to.contain("Failed to apply 'new-pipeline'")
    expect(error?.message).to.contain('during copy:')
    expect(error?.message).to.contain('copy failed')

    const configContent = await fsPromises.readFile(mcpJsonPath, 'utf8')
    const config = JSON.parse(configContent)
    expect(config.mcpServers['existing-pipeline']).to.not.equal(undefined)
    expect(config.mcpServers['new-pipeline']).to.equal(undefined)
  })

  it('fails restart operation when docker restart fails', async () => {
    const mockDocker = await createMockDocker('restart-fail')

    const {error} = await runCommand([
      'docktor',
      'restart',
      '--workdir',
      testWorkdir,
      '--container',
      'test-container',
      '--docker-bin',
      mockDocker,
    ])
    expect(error?.oclif?.exit).to.equal(2)
    expect(error?.message).to.contain("Failed to restart MCPX container 'test-container'")
    expect(error?.message).to.contain('during restart:')
    expect(error?.message).to.contain('restart failed')
  })

  it('restarts successfully when docker copy and restart succeed', async () => {
    const mockDocker = await createMockDocker('success')
    const {stdout} = await runCommand([
      'docktor',
      'restart',
      '--workdir',
      testWorkdir,
      '--container',
      'test-container',
      '--docker-bin',
      mockDocker,
    ])
    expect(stdout).to.contain('Copied mcp.json to container: /lunar/packages/mcpx-server/config/mcp.json')
    expect(stdout).to.contain('Restarted test-container container.')
  })
})
