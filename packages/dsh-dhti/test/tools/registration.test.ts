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
    const mockTools = {
      register(tool: any) {
        assert.ok(tool.name)
        assert.ok(tool.description)
        assert.ok(tool.parameters)
        assert.ok(tool.output)
        assert.ok(typeof tool.execute === 'function')
      },
    }

    const mockCtx = {
      tools: mockTools,
    }

    // This should not throw
    assert.doesNotThrow(() => plugin.apply(mockCtx as any))
  })
})
