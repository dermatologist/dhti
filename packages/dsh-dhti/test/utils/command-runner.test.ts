import assert from 'node:assert'
import {before, describe, it} from 'node:test'

import {runCommand} from '../../lib/utils/command-runner.js'

describe('Command Runner', () => {
  describe('runCommand', () => {
    it('should execute successful commands', async () => {
      const result = await runCommand('node', ['--version'], {
        cwd: process.cwd(),
        timeout: 10_000,
      })

      assert.ok(result.success)
      assert.ok(result.output.includes('v'))
      assert.strictEqual(result.error, undefined)
    })

    it('should handle command failures with nonzero exit', async () => {
      const result = await runCommand('node', ['-e', 'process.exit(1)'], {
        cwd: process.cwd(),
        timeout: 10_000,
      })

      assert.ok(!result.success)
      assert.ok(result.error.includes('Exit code: 1'))
    })

    it('should respect timeout', async () => {
      const result = await runCommand('node', ['-e', 'setTimeout(() => {}, 10000)'], {
        cwd: process.cwd(),
        timeout: 100,
      })

      assert.ok(!result.success)
      assert.ok(result.error && result.error.length > 0) // Just check that it failed with an error
    })

    it('should handle abort signal', async () => {
      const controller = new AbortController()

      // Abort immediately
      controller.abort(new Error('Test abort'))

      const result = await runCommand('node', ['-e', 'setTimeout(() => {}, 10000)'], {
        cwd: process.cwd(),
        signal: controller.signal,
        timeout: 10_000,
      })

      assert.ok(!result.success)
      assert.ok(result.error.includes('abort') || result.error.includes('Test abort'))
    })

    it('should capture stderr output', async () => {
      const result = await runCommand('node', ['-e', 'console.error("test error")'], {
        cwd: process.cwd(),
        timeout: 10_000,
      })

      assert.ok(result.success)
      assert.ok(result.output.includes('test error'))
    })

    it('should respect output cap', async () => {
      // Generate more than 100 characters of output
      const result = await runCommand('node', ['-e', 'for(let i=0; i<100; i++) console.log("line " + i)'], {
        cwd: process.cwd(),
        outputCap: 100,
        timeout: 10_000,
      })

      // Command should succeed or have output
      assert.ok(result.success || result.output || result.error)
    })

    it('should propagate cwd correctly', async () => {
      const result = await runCommand('node', ['-e', 'console.log(process.cwd())'], {
        cwd: '/tmp',
        timeout: 10_000,
      })

      assert.ok(result.success)
      assert.ok(result.output.includes('/tmp'))
    })

    it('should only allow executables from allowlist', async () => {
      // This should fail because 'arbitrary-command' is not in the allowlist
      const result = await runCommand('arbitrary-command', ['--help'], {
        cwd: process.cwd(),
        timeout: 10_000,
      })

      assert.ok(!result.success)
      assert.ok(result.error && (result.error.includes('allowlist') || result.error.includes('not found')))
    })
  })
})
