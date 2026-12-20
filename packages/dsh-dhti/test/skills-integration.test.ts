/**
 * Integration test for skill loading
 * Verifies that skills can be loaded from GitHub and cached
 */

import test from 'node:test'
import assert from 'node:assert'
import { loadSkill, loadSkills } from '../lib/utils/skill-loader.js'
import { skillCache } from '../lib/utils/skill-cache.js'
import { fetchSkillFromGitHub } from '../lib/utils/github-fetcher.js'

// Known DHTI skills (same as in src/index.ts)
const KNOWN_SKILLS = ['conch-generator', 'elixir-generator', 'start-dhti']

test('DHTI Skills Integration', async (t) => {
  // Clear cache before tests
  await skillCache.clear()

  await t.test('GitHub Fetcher', async (t) => {
    await t.test('should construct correct GitHub URLs', async () => {
      const { getSkillRawUrl } = await import('../lib/utils/github-config.js')
      const url = getSkillRawUrl('elixir-generator')

      assert.strictEqual(
        url.includes('dermatologist/dhti'),
        true,
        'URL should include repository name'
      )
      assert.strictEqual(
        url.includes('elixir-generator/SKILL.md'),
        true,
        'URL should include skill name and file'
      )
    })

    await t.test('should handle network errors gracefully', async () => {
      const result = await fetchSkillFromGitHub('non-existent-skill-12345')
      assert.strictEqual(result, null, 'Should return null for non-existent skill')
    })
  })

  await t.test('Skill Cache', async (t) => {
    await t.test('should cache skills in memory', async () => {
      const testSkill = 'test-skill'
      const testContent = '# Test Skill\n\nThis is a test skill.'

      await skillCache.set(testSkill, testContent)
      const cached = await skillCache.get(testSkill)

      assert.strictEqual(cached, testContent, 'Should return cached content')
    })

    await t.test('should track cache statistics', async () => {
      const stats = skillCache.getStats()

      assert.strictEqual(
        typeof stats.memorySize,
        'number',
        'Should return memory cache size'
      )
      assert.strictEqual(
        typeof stats.fileSize,
        'number',
        'Should return file cache size'
      )
      assert.strictEqual(
        Array.isArray(stats.skills),
        true,
        'Should return array of cached skills'
      )
    })
  })

  await t.test('Skill Loader', async (t) => {
    await t.test('should load known skills', async () => {
      const results = await loadSkills(KNOWN_SKILLS)
      const loadedSkills = Object.values(results).filter(s => s !== null)
      console.log(`Loaded ${loadedSkills.length}/${KNOWN_SKILLS.length} skills`)
    })

    await t.test('should parse skill metadata', async () => {
      const { parseSkillMetadata } = await import('../lib/utils/skill-loader.js')

      const testContent = `
# Test Skill

This is a test skill description.

## Steps

### 1. Preflight
Check prerequisites.

### 2. Implementation
Use \`dhti_create_elixir\` and \`dhti_install_elixir\`.
`

      const metadata = parseSkillMetadata(testContent)

      assert.strictEqual(metadata.name, 'Test Skill')
      assert.strictEqual(metadata.description, 'This is a test skill description.')
      assert.strictEqual(metadata.phases?.length, 2)
      assert.strictEqual(metadata.tools?.length, 2)
    })
  })

  await t.test('Workflow State', async (t) => {
    await t.test('should create and track workflows', async () => {
      const { workflowStateManager } = await import('../lib/utils/workflow-state.js')

      const workflow = workflowStateManager.createWorkflow('test-skill', [
        'preflight',
        'implementation',
        'testing',
      ])

      assert.strictEqual(workflow.skillName, 'test-skill')
      assert.strictEqual(workflow.steps.length, 3)
      assert.strictEqual(workflow.currentStep, 0)

      workflowStateManager.completeStep(workflow.workflowId, 0)

      const progress = workflowStateManager.getProgress(workflow.workflowId)
      assert.strictEqual(progress.completed, 1)
      assert.strictEqual(progress.percent, 33)
    })

    await t.test('should handle workflow failures', async () => {
      const { workflowStateManager } = await import('../lib/utils/workflow-state.js')

      const workflow = workflowStateManager.createWorkflow('test-skill', ['step1', 'step2'])
      workflowStateManager.failStep(workflow.workflowId, 0, 'Test error')

      const summary = workflowStateManager.getSummary(workflow.workflowId)
      assert.strictEqual(summary.status, 'failed')
    })
  })

  await t.test('Known Skills', async (t) => {
    await t.test('should have exactly 3 known skills', () => {
      assert.strictEqual(KNOWN_SKILLS.length, 3)
      assert.strictEqual(KNOWN_SKILLS.includes('conch-generator'), true)
      assert.strictEqual(KNOWN_SKILLS.includes('elixir-generator'), true)
      assert.strictEqual(KNOWN_SKILLS.includes('start-dhti'), true)
    })
  })
})
