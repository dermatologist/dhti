import assert from 'node:assert/strict'
import {describe, it} from 'node:test'

import {SkillCache} from '../../lib/utils/skill-cache.js'

describe('SkillCache', () => {
  it('stores and returns cache entries in memory', async () => {
    const cache = new SkillCache({enableFileCache: false, ttlMs: 60_000})
    await cache.set('elixir-generator', '# Elixir Generator')

    assert.equal(await cache.get('elixir-generator'), '# Elixir Generator')
    assert.equal(await cache.getStale('elixir-generator'), '# Elixir Generator')
  })

  it('rejects corrupted in-memory content', async () => {
    const cache = new SkillCache({enableFileCache: false, ttlMs: 60_000})
    await cache.set('corrupt-skill', 'valid content')

    const internals = cache as unknown as {
      memoryCache: Map<string, {branch: string; content: string; hash: string; timestamp: number}>
    }
    const entry = [...internals.memoryCache.values()][0]
    entry.content = 'changed content'

    assert.equal(await cache.get('corrupt-skill'), null)
    assert.equal(await cache.getStale('corrupt-skill'), null)
  })
})
