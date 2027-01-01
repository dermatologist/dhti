import {runCommand} from '@oclif/test'
import {expect} from 'chai'
import fs, {promises as fsPromises} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import sinon from 'sinon'
import {processRunner} from '../../src/utils/process.js'
import Docktor from '../../src/commands/docktor'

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

  before(cleanUp)
  after(cleanUp)

  it('installs a pipeline', async () => {
    const {stdout} = await runCommand([
      'docktor',
      'install',
      'test-pipeline',
      '--image',
      'test-image',
      '--model-path',
      './models',
      '--workdir',
      testWorkdir,
    ])
    expect(stdout).to.contain("Inference pipeline 'test-pipeline' added")

    const configContent = await fsPromises.readFile(mcpJsonPath, 'utf8')
    const config = JSON.parse(configContent)
    expect(config.mcpServers['test-pipeline']).to.exist
    expect(config.mcpServers['test-pipeline'].command).to.equal('docker')
    expect(config.mcpServers['test-pipeline'].args).to.include('test-image')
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
    expect(config.mcpServers['test-pipeline']).to.not.exist
  })

  it('passes docker cp/restart arguments safely on restart', async () => {
    const workdir = path.join(os.tmpdir(), 'mcpx test;safe args')
    const runStub = sinon.stub(processRunner, 'run').resolves({stderr: '', stdout: ''})
    try {
      const command = new Docktor([], {} as any)
      sinon.stub(command as any, 'parse').resolves({
        args: {name: undefined, op: 'restart'},
        flags: {
          container: 'dhti-mcpx-1',
          environment: undefined,
          image: undefined,
          'model-path': '/tmp/model',
          workdir,
        },
      } as any)

      await command.run()

      const configPath = path.join(workdir, 'config')
      expect(runStub.callCount).to.equal(2)
      expect(runStub.firstCall.args[0]).to.equal('docker')
      expect(runStub.firstCall.args[1]).to.deep.equal(['cp', configPath, 'dhti-mcpx-1:/lunar/packages/mcpx-server/'])
      expect(runStub.secondCall.args[0]).to.equal('docker')
      expect(runStub.secondCall.args[1]).to.deep.equal(['restart', 'dhti-mcpx-1'])
    } finally {
      runStub.restore()
      await fsPromises.rm(workdir, {force: true, recursive: true})
    }
  })
})
