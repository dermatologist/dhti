import assert from 'node:assert/strict'
import {describe, it} from 'node:test'

import {
  buildComposeCommand,
  buildConchCommand,
  buildDockerCommand,
  buildElixirCommand,
  buildMimicCommand,
  buildSyntheaCommand,
  buildDockerBootstrapCommand,
} from '../../lib/utils/dhti-command.js'

describe('DHTI command contracts', () => {
  it('builds elixir commands without unsupported compose-file flags', () => {
    assert.deepEqual(
      buildElixirCommand('install', {
        name: 'triage',
        git: 'org/triage',
        branch: 'main',
        subdirectory: 'packages/triage',
        workdir: '/tmp/dhti',
        dryRun: true,
      }),
      [
        'elixir',
        'install',
        '--name',
        'triage',
        '--git',
        'org/triage',
        '--branch',
        'main',
        '--subdirectory',
        'packages/triage',
        '--workdir',
        '/tmp/dhti',
        '--dry-run',
      ],
    )
  })

  it('builds conch start commands with repeated source flags', () => {
    assert.deepEqual(
      buildConchCommand('start', {
        name: 'chatbot',
        workdir: '/tmp/dhti',
        sources: ['packages/chatbot', 'packages/utils'],
      }),
      [
        'conch',
        'start',
        '--name',
        'chatbot',
        '--workdir',
        '/tmp/dhti',
        '--sources',
        'packages/chatbot',
        '--sources',
        'packages/utils',
      ],
    )
  })

  it('builds compose module arguments', () => {
    assert.deepEqual(buildComposeCommand(['langserve', 'openmrs'], '/tmp/dhti/docker-compose.yml', true), [
      'compose',
      'add',
      '--file',
      '/tmp/dhti/docker-compose.yml',
      '--module',
      'langserve',
      '--module',
      'openmrs',
      '--dry-run',
    ])
  })

  it('uses docker command flags rather than up/down subcommands', () => {
    assert.deepEqual(
      buildDockerCommand({composeFile: '/tmp/dhti/docker-compose.yml', path: '/tmp/dhti', up: true, dryRun: true}),
      ['docker', '/tmp/dhti', '--file', '/tmp/dhti/docker-compose.yml', '--up', '--dry-run'],
    )
  })

  it('uses Synthea population and endpoint flags declared by the CLI', () => {
    assert.deepEqual(buildSyntheaCommand('generate', {population: 10, workdir: '/tmp/dhti', dryRun: true}), [
      'synthea',
      'generate',
      '--population',
      '10',
      '--workdir',
      '/tmp/dhti',
      '--dry-run',
    ])
    assert.deepEqual(buildSyntheaCommand('upload', {endpoint: 'http://fhir/baseR4', workdir: '/tmp/dhti'}), [
      'synthea',
      'upload',
      '--endpoint',
      'http://fhir/baseR4',
      '--workdir',
      '/tmp/dhti',
    ])
  })

  it('builds Docker bootstrap operations without nonexistent copilot subcommands', () => {
    assert.deepEqual(buildDockerBootstrapCommand('./bootstrap.py', 'dhti-langserve-1', true), [
      'docker',
      'bootstrap',
      '--file',
      './bootstrap.py',
      '--container',
      'dhti-langserve-1',
      '--dry-run',
    ])
  })

  it('passes the MIMIC server as a positional argument', () => {
    assert.deepEqual(buildMimicCommand({server: 'http://localhost/fhir/$import', dryRun: true}), [
      'mimic',
      'http://localhost/fhir/$import',
      '--dry-run',
    ])
  })
})
