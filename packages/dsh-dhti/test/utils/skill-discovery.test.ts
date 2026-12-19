import {describe, it} from 'node:test'
import assert from 'node:assert'
import {discoverSkills} from '../../src/utils/skill-discovery.js'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

describe('Skill Discovery', () => {
  let testDir: string

  beforeEach(() => {
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-dhti-test-'))
  })

  afterEach(() => {
    fs.rmSync(testDir, {recursive: true, force: true})
  })

  describe('discoverSkills', () => {
    it('should discover skills from .agents/skills directory', () => {
      // Create test structure
      const skillsDir = path.join(testDir, '.agents', 'skills', 'test-skill')
      fs.mkdirSync(skillsDir, {recursive: true})

      fs.writeFileSync(
        path.join(skillsDir, 'SKILL.md'),
        `---
name: test-skill
description: A test skill for discovery
---

# Test Skill

This is a test skill.
`,
      )

      const skills = discoverSkills(testDir)

      assert.strictEqual(skills.length, 1)
      assert.strictEqual(skills[0].name, 'test-skill')
      assert.strictEqual(skills[0].description, 'A test skill for discovery')
      assert.ok(skills[0].path.includes('test-skill'))
    })

    it('should discover skills from skills directory', () => {
      const skillsDir = path.join(testDir, 'skills', 'another-skill')
      fs.mkdirSync(skillsDir, {recursive: true})

      fs.writeFileSync(
        path.join(skillsDir, 'SKILL.md'),
        `---
name: another-skill
description: Another test skill
---

# Another Skill
`,
      )

      const skills = discoverSkills(testDir)

      assert.strictEqual(skills.length, 1)
      assert.strictEqual(skills[0].name, 'another-skill')
    })

    it('should discover AGENTS.md in .agents directory', () => {
      const agentsDir = path.join(testDir, '.agents')
      fs.mkdirSync(agentsDir, {recursive: true})

      fs.writeFileSync(
        path.join(agentsDir, 'AGENTS.md'),
        `---
name: agents-root
description: Root agents configuration
---

# Agents
`,
      )

      const skills = discoverSkills(testDir)

      assert.strictEqual(skills.length, 1)
      assert.strictEqual(skills[0].name, 'agents-root')
    })

    it('should handle malformed YAML gracefully', () => {
      const skillsDir = path.join(testDir, '.agents', 'skills', 'malformed')
      fs.mkdirSync(skillsDir, {recursive: true})

      fs.writeFileSync(
        path.join(skillsDir, 'SKILL.md'),
        `This is not valid YAML
name: broken
  description: indented wrong
`,
      )

      const skills = discoverSkills(testDir)

      // Should not throw, should handle gracefully
      assert.ok(Array.isArray(skills))
    })

    it('should handle duplicate skill names', () => {
      const skill1Dir = path.join(testDir, '.agents', 'skills', 'dup-skill')
      const skill2Dir = path.join(testDir, 'skills', 'dup-skill')

      fs.mkdirSync(skill1Dir, {recursive: true})
      fs.mkdirSync(skill2Dir, {recursive: true})

      const content = `---
name: dup-skill
description: Duplicate skill
---
# Dup
`

      fs.writeFileSync(path.join(skill1Dir, 'SKILL.md'), content)
      fs.writeFileSync(path.join(skill2Dir, 'SKILL.md'), content)

      const skills = discoverSkills(testDir)

      // Should deduplicate or include both with different paths
      assert.ok(skills.length >= 1)
      const dupSkills = skills.filter((s) => s.name === 'dup-skill')
      assert.ok(dupSkills.length >= 1)
    })

    it('should respect max skills cap', () => {
      // Create 25 skills
      for (let i = 0; i < 25; i++) {
        const skillDir = path.join(testDir, '.agents', 'skills', `skill-${i}`)
        fs.mkdirSync(skillDir, {recursive: true})

        fs.writeFileSync(
          path.join(skillDir, 'SKILL.md'),
          `---
name: skill-${i}
description: Skill ${i}
---
# Skill ${i}
`,
        )
      }

      const skills = discoverSkills(testDir, {maxSkills: 20})

      assert.strictEqual(skills.length, 20)
    })

    it('should handle empty skill descriptions', () => {
      const skillsDir = path.join(testDir, '.agents', 'skills', 'empty-desc')
      fs.mkdirSync(skillsDir, {recursive: true})

      fs.writeFileSync(
        path.join(skillsDir, 'SKILL.md'),
        `---
name: empty-desc
description:
---
# Empty
`,
      )

      const skills = discoverSkills(testDir)

      assert.strictEqual(skills.length, 1)
      assert.strictEqual(skills[0].name, 'empty-desc')
      assert.strictEqual(skills[0].description, '')
    })

    it('should skip non-markdown files', () => {
      const skillsDir = path.join(testDir, '.agents', 'skills', 'no-md')
      fs.mkdirSync(skillsDir, {recursive: true})

      fs.writeFileSync(path.join(skillsDir, 'README.txt'), 'Not a markdown file')

      const skills = discoverSkills(testDir)

      assert.strictEqual(skills.length, 0)
    })
  })
})

function beforeEach(fn: () => void) {
  // Mock beforeEach for Node.js test
  describe.beforeEach(fn)
}

function afterEach(fn: () => void) {
  // Mock afterEach for Node.js test
  describe.afterEach(fn)
}
