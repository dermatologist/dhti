import {runCommand} from '@oclif/test'
import {expect} from 'chai'
// eslint-disable-next-line import/default
import yaml from 'js-yaml'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

describe('compose', () => {
  it('runs compose cmd', async () => {
    const {stdout} = await runCommand('compose')
    expect(stdout).to.contain('Writing file')
  })

  it('runs compose cmd with --dry-run flag', async () => {
    const {stdout} = await runCommand(['compose', 'add', '-m', 'langserve', '--dry-run'])
    expect(stdout).to.contain('[DRY RUN]')
    expect(stdout).to.contain('Would add the following modules')
    expect(stdout).to.contain('langserve')
  })

  describe('env operation', () => {
    let testComposeFile: string
    let testDir: string

    beforeEach(() => {
      // Create a temporary test directory
      testDir = path.join(os.tmpdir(), `dhti-test-${Date.now()}`)
      if (!fs.existsSync(testDir)) {
        fs.mkdirSync(testDir, {recursive: true})
      }

      testComposeFile = path.join(testDir, 'docker-compose.yml')

      // Create a minimal docker-compose.yml with langserve service
      const composeContent = {
        services: {
          langserve: {
            environment: ['EXISTING_VAR=old_value'],
            image: 'test:latest',
          },
        },
        version: '3.8',
      }

      fs.writeFileSync(testComposeFile, yaml.dump(composeContent), 'utf8')
    })

    afterEach(() => {
      // Clean up test files
      if (fs.existsSync(testDir)) {
        fs.rmSync(testDir, {recursive: true})
      }
    })

    it('should error when --env flag is missing', async () => {
      const {error} = await runCommand(['compose', 'env', '-f', testComposeFile, '--value', 'test_value', '--dry-run'])
      expect(error?.message).to.include('--env flag is required for env operation')
    })

    it('should error when --value flag is missing', async () => {
      const {error} = await runCommand(['compose', 'env', '-f', testComposeFile, '--env', 'TEST_VAR', '--dry-run'])
      expect(error?.message).to.include('--value flag is required for env operation')
    })

    it('should error when service does not exist', async () => {
      const {error} = await runCommand([
        'compose',
        'env',
        '-f',
        testComposeFile,
        '-s',
        'nonexistent',
        '--env',
        'TEST_VAR',
        '--value',
        'test_value',
        '--dry-run',
      ])
      expect(error?.message).to.include("Service 'nonexistent' not found in docker-compose.yml")
    })

    it('should add new environment variable with --dry-run', async () => {
      const {stdout} = await runCommand([
        'compose',
        'env',
        '-f',
        testComposeFile,
        '--env',
        'NEW_VAR',
        '--value',
        'new_value',
        '--dry-run',
      ])
      expect(stdout).to.contain('[DRY RUN]')
      expect(stdout).to.contain('NEW_VAR')
      expect(stdout).to.contain('new_value')
      expect(stdout).to.contain('Adding new value')
    })

    it('should update existing environment variable with --dry-run', async () => {
      const {stdout} = await runCommand([
        'compose',
        'env',
        '-f',
        testComposeFile,
        '--env',
        'EXISTING_VAR',
        '--value',
        'new_value',
        '--dry-run',
      ])
      expect(stdout).to.contain('[DRY RUN]')
      expect(stdout).to.contain('EXISTING_VAR')
      expect(stdout).to.contain('Old value: old_value')
      expect(stdout).to.contain('New value: new_value')
    })

    it('should add environment variable with host pattern when --host flag is present', async () => {
      const {stdout} = await runCommand([
        'compose',
        'env',
        '-f',
        testComposeFile,
        '--env',
        'FHIR_BASE_URL',
        '--value',
        'http://localhost:8080/fhir',
        '--host',
        '--dry-run',
      ])
      expect(stdout).to.contain('[DRY RUN]')
      expect(stdout).to.contain('FHIR_BASE_URL')
      // eslint-disable-next-line no-template-curly-in-string
      expect(stdout).to.contain('${FHIR_BASE_URL:-http://localhost:8080/fhir}')
    })
  })
})

describe('compose robustness', () => {
  let dir: string
  let file: string
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dhti-compose-'))
    file = path.join(dir, 'sub', 'docker-compose.yml')
  })

  afterEach(() => {
    fs.rmSync(dir, {recursive: true})
  })

  it('treats an empty file as an empty compose document', async () => {
    fs.mkdirSync(path.dirname(file))
    fs.writeFileSync(file, '')
    const {stdout} = await runCommand(['compose', 'read', '-f', file])
    expect(JSON.parse(stdout).services).to.deep.equal({})
  })

  it('reports malformed YAML', async () => {
    fs.mkdirSync(path.dirname(file))
    fs.writeFileSync(file, 'services: [unclosed')
    const {error} = await runCommand(['compose', 'read', '-f', file])
    expect(error?.message).to.include('not valid YAML')
  })

  it('rejects malformed services', async () => {
    fs.mkdirSync(path.dirname(file))
    fs.writeFileSync(file, 'services: 5\n')
    const {error} = await runCommand(['compose', 'read', '-f', file])
    expect(error?.message).to.include("'services'")
  })

  it('rejects unknown modules', async () => {
    const {error} = await runCommand(['compose', 'add', '-m', 'bogus', '-f', file, '--dry-run'])
    expect(error?.message).to.include('Unknown module(s): bogus')
  })

  it('reset clears services and creates parent directories', async () => {
    fs.mkdirSync(path.dirname(file))
    fs.writeFileSync(file, yaml.dump({services: {langserve: {image: 'x'}}, version: '3.8'}))
    await runCommand(['compose', 'reset', '-f', file])
    expect((yaml.load(fs.readFileSync(file, 'utf8')) as {services: Record<string, {environment: unknown}>}).services).to.deep.equal({})
    const other = path.join(dir, 'a', 'b', 'c.yml')
    await runCommand(['compose', 'reset', '-f', other])
    expect(fs.existsSync(other)).to.equal(true)
  })

  it('supports object-style environment and preserves it', async () => {
    fs.mkdirSync(path.dirname(file))
    fs.writeFileSync(file, yaml.dump({services: {langserve: {environment: {A: 'null'}, image: 'x'}}, version: '3.8'}))
    await runCommand(['compose', 'env', '-f', file, '-e', 'B', '-v', 'null_value'])
    const doc = yaml.load(fs.readFileSync(file, 'utf8')) as {services: Record<string, {environment: unknown}>}
    expect(doc.services.langserve.environment).to.deep.equal({A: 'null', B: 'null_value'})
  })

  it('keeps the text null in values', async () => {
    fs.mkdirSync(path.dirname(file))
    fs.writeFileSync(file, yaml.dump({services: {langserve: {environment: ['A=1'], image: 'x'}}, version: '3.8'}))
    await runCommand(['compose', 'env', '-f', file, '-e', 'NULLABLE', '-v', 'nullable'])
    expect(fs.readFileSync(file, 'utf8')).to.contain('NULLABLE=nullable')
  })
})
