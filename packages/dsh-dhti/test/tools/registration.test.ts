import assert from 'node:assert'
import {describe, it} from 'node:test'

describe('Tool Registration', () => {
  it('should export plugin name constant', async () => {
    const plugin = await import('../../lib/index.js')
    assert.strictEqual(plugin.name, 'dsh-dhti')
  })

  it('should export inject array with tools', async () => {
    const plugin = await import('../../lib/index.js')
    assert.deepStrictEqual(plugin.inject, ['tools'])
  })

  it('should export apply function', async () => {
    const plugin = await import('../../lib/index.js')
    assert.ok(typeof plugin.apply === 'function')
  })

  it('should register all required tools', async () => {
    // This test would need a mock Context to fully verify
    // For now, we verify the apply function exists and is callable
    const plugin = await import('../../lib/index.js')

    // Create a minimal mock context
    const names: string[] = []
    const mockTools = {
      register(tool: any) {
        assert.ok(tool.name)
        assert.ok(tool.description)
        assert.ok(tool.parameters)
        assert.ok(tool.output)
        assert.ok(typeof tool.execute === 'function')
        names.push(tool.name)
      },
    }

    const mockCtx = {
      tools: mockTools,
    }

    // This should not throw
    assert.doesNotThrow(() => plugin.apply(mockCtx as any))
    assert.deepStrictEqual(names, [
      'dhti_create_elixir',
      'dhti_install_elixir',
      'dhti_start_elixir',
      'dhti_install_conch',
      'dhti_init_conch',
      'dhti_start_conch',
      'dhti_add_module',
      'dhti_start_environment',
      'dhti_stop_environment',
      'dhti_build_image',
      'dhti_generate_synthea',
      'dhti_upload_synthea',
      'dhti_load_mimic',
      'dhti_bootstrap_config',
      'dhti_doctor',
      'dhti_get_skill_documentation',
      'dhti_refresh_skills',
      'dhti_execute_skill',
      'dhti_validate_skill_prerequisites',
      'dhti_list_skills',
      'dhti_get_workflow_status',
      'dhti_list_workflows',
      'dhti_wait_for_workflow',
    ])
  })
})
