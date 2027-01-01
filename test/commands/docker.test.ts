import {runCommand} from '@oclif/test'
import {expect} from 'chai'
import {mkdirSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import sinon from 'sinon'
import {processRunner} from '../../src/utils/process.js'
import Docker from '../../src/commands/docker'

describe('docker', () => {
  it('runs docker cmd', async () => {
    const {error} = await runCommand('docker')
    expect(error?.message).to.contain('Please provide a name for the container')
  })

  it('runs docker cmd with --dry-run flag', async () => {
    const {stdout} = await runCommand(['docker', '--dry-run', '-u'])
    expect(stdout).to.contain('[DRY RUN]')
    expect(stdout).to.contain('Would execute')
    expect(stdout).to.contain('docker compose')
  })

  it('runs docker cmd with --restart flag and --dry-run', async () => {
    const {stdout} = await runCommand(['docker', '--restart', 'test-container', '--dry-run'])
    expect(stdout).to.contain('[DRY RUN]')
    expect(stdout).to.contain('Would execute')
    expect(stdout).to.contain('docker restart test-container')
  })

  it('runs docker cmd with --gateway flag and --dry-run', async () => {
    const {stdout} = await runCommand(['docker', '--gateway', '--dry-run'])
    expect(stdout).to.contain('[DRY RUN]')
    expect(stdout).to.contain('Would execute')
    expect(stdout).to.contain('docker restart dhti-gateway-1')
  })

  it('runs docker cmd with -g flag and --dry-run', async () => {
    const {stdout} = await runCommand(['docker', '-g', '--dry-run'])
    expect(stdout).to.contain('[DRY RUN]')
    expect(stdout).to.contain('Would execute')
    expect(stdout).to.contain('docker restart dhti-gateway-1')
  })

  it('runs docker cmd with -r flag and --dry-run', async () => {
    const {stdout} = await runCommand(['docker', '-r', 'my-container', '--dry-run'])
    expect(stdout).to.contain('[DRY RUN]')
    expect(stdout).to.contain('Would execute')
    expect(stdout).to.contain('docker restart my-container')
  })

  it('rejects when both --gateway and --restart are provided', async () => {
    const {error} = await runCommand(['docker', '--gateway', '--restart', 'test-container'])
    expect(error?.oclif?.exit).to.equal(1)
  })

  it('rejects invalid container names with special characters', async () => {
    const {error} = await runCommand(['docker', '--restart', 'test@container', '--dry-run'])
    expect(error?.message).to.contain('Invalid container name')
  })

  it('rejects invalid container names with dollar signs', async () => {
    const {error} = await runCommand(['docker', '--restart', 'test$container', '--dry-run'])
    expect(error?.message).to.contain('Invalid container name')
  })

  it('passes bootstrap copy and restart arguments safely', async () => {
    const root = join(tmpdir(), 'docker bootstrap test')
    const bootstrapFile = join(root, 'bootstrap.py')
    mkdirSync(root, {recursive: true})
    writeFileSync(bootstrapFile, 'print("ok")\n')
    const runStub = sinon.stub(processRunner, 'run').resolves({stderr: '', stdout: ''})
    try {
      const command = new Docker([], {} as any)
      sinon.stub(command as any, 'parse').resolves({
        args: {path: 'bootstrap'},
        flags: {
          container: 'safe-container',
          down: false,
          file: bootstrapFile,
          gateway: false,
          restart: undefined,
          type: 'elixir',
          up: false,
        },
      } as any)

      await command.run()

      expect(runStub.callCount).to.equal(2)
      expect(runStub.firstCall.args[0]).to.equal('docker')
      expect(runStub.firstCall.args[1]).to.deep.equal(['cp', bootstrapFile, 'safe-container:/app/app/bootstrap.py'])
      expect(runStub.secondCall.args[0]).to.equal('docker')
      expect(runStub.secondCall.args[1]).to.deep.equal(['restart', 'safe-container'])
    } finally {
      runStub.restore()
      rmSync(root, {force: true, recursive: true})
    }
  })
})
