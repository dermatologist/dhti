import assert from 'node:assert'
import {describe, it} from 'node:test'

import {isBlockedSecretPath, validateElixirSlug, validatePath, validatePopulation} from '../../lib/utils/validation.js'

describe('Validation Utilities', () => {
  describe('validateElixirSlug', () => {
    it('should accept valid elixir slugs', () => {
      assert.ok(validateElixirSlug('my-elixir'))
      assert.ok(validateElixirSlug('elixir123'))
      assert.ok(validateElixirSlug('a'))
      assert.ok(validateElixirSlug('my-elixir-123'))
    })

    it('should reject invalid elixir slugs', () => {
      assert.ok(!validateElixirSlug('MyElixir')) // uppercase
      assert.ok(!validateElixirSlug('my_elixir')) // underscore
      assert.ok(!validateElixirSlug('my.elixir')) // dot
      assert.ok(!validateElixirSlug('my elixir')) // space
      assert.ok(!validateElixirSlug('')) // empty
      assert.ok(!validateElixirSlug('my/elixir')) // slash
    })
  })

  describe('validatePopulation', () => {
    it('should accept valid population values', () => {
      assert.ok(validatePopulation(1))
      assert.ok(validatePopulation(100))
      assert.ok(validatePopulation(10_000))
      assert.ok(validatePopulation(100_000))
    })

    it('should reject invalid population values', () => {
      assert.ok(!validatePopulation(0)) // too small
      assert.ok(!validatePopulation(100_001)) // too large
      assert.ok(!validatePopulation(-1)) // negative
      assert.ok(!validatePopulation(1.5)) // not integer
    })
  })

  describe('validatePath', () => {
    it('should accept valid paths within workspace', () => {
      assert.ok(validatePath('/home/user/project/src/file.ts', '/home/user/project'))
      assert.ok(validatePath('/home/user/project/src', '/home/user/project'))
    })

    it('should reject paths outside workspace', () => {
      assert.ok(!validatePath('/home/user/other-project/file.ts', '/home/user/project'))
      assert.ok(!validatePath('/etc/passwd', '/home/user/project'))
    })

    it('should reject paths with .. traversal', () => {
      assert.ok(!validatePath('/home/user/project/../other/file.ts', '/home/user/project'))
    })
  })

  describe('isBlockedSecretPath', () => {
    it('should detect common secret paths', () => {
      assert.ok(isBlockedSecretPath('/home/user/.ssh/id_rsa'))
      assert.ok(isBlockedSecretPath('/etc/shadow'))
      assert.ok(isBlockedSecretPath('/home/user/.aws/credentials'))
      assert.ok(isBlockedSecretPath('/home/user/.gnupg/secring.gpg'))
    })

    it('should allow non-secret paths', () => {
      assert.ok(!isBlockedSecretPath('/home/user/project/src/file.ts'))
      assert.ok(!isBlockedSecretPath('/home/user/project/README.md'))
      assert.ok(!isBlockedSecretPath('/tmp/test.txt'))
    })
  })
})
