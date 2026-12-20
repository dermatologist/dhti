/**
 * Skill loader with fallback strategy
 * Fetch order: memory cache → file cache → GitHub → local fallback → null
 */

import fs from 'node:fs/promises'
import path from 'node:path'
import {fetchSkillFromGitHub, isValidSkillContent} from './github-fetcher.js'
import {skillCache} from './skill-cache.js'
import {getSkillWebUrl} from './github-config.js'

export interface SkillContent {
  name: string
  content: string
  source: 'github' | 'cache' | 'local'
  url?: string
  cached: boolean
  timestamp: number
}

/**
 * Load a skill with fallback strategy
 * 1. Check cache (memory/file)
 * 2. Fetch from GitHub
 * 3. Try local fallback (backward compatibility)
 * 4. Return null if all fail
 */
export async function loadSkill(skillName: string): Promise<SkillContent | null> {
  console.log(`[SkillLoader] Loading skill: ${skillName}`)

  // Step 1: Check cache
  const cachedContent = await skillCache.get(skillName)
  if (cachedContent && isValidSkillContent(cachedContent)) {
    console.log(`[SkillLoader] Loaded ${skillName} from cache`)
    return {
      name: skillName,
      content: cachedContent,
      source: 'cache',
      url: getSkillWebUrl(skillName),
      cached: true,
      timestamp: Date.now(),
    }
  }

  // Step 2: Fetch from GitHub
  const githubContent = await fetchSkillFromGitHub(skillName)
  if (githubContent && isValidSkillContent(githubContent)) {
    // Cache for future use
    await skillCache.set(skillName, githubContent)

    console.log(`[SkillLoader] Loaded ${skillName} from GitHub`)
    return {
      name: skillName,
      content: githubContent,
      source: 'github',
      url: getSkillWebUrl(skillName),
      cached: false,
      timestamp: Date.now(),
    }
  }

  // Step 3: Local fallback (backward compatibility)
  const localContent = await tryLoadLocalSkill(skillName)
  if (localContent && isValidSkillContent(localContent)) {
    console.log(`[SkillLoader] Loaded ${skillName} from local fallback`)
    return {
      name: skillName,
      content: localContent,
      source: 'local',
      cached: false,
      timestamp: Date.now(),
    }
  }

  console.log(`[SkillLoader] Failed to load skill: ${skillName}`)
  return null
}

/**
 * Try to load skill from local directories (backward compatibility)
 */
async function tryLoadLocalSkill(skillName: string): Promise<string | null> {
  const searchPaths = [
    path.join(process.cwd(), '.agents', 'skills', skillName, 'SKILL.md'),
    path.join(process.cwd(), 'skills', skillName, 'SKILL.md'),
    `.agents/skills/${skillName}/SKILL.md`,
    `skills/${skillName}/SKILL.md`,
  ]

  for (const searchPath of searchPaths) {
    try {
      const content = await fs.readFile(searchPath, 'utf-8')
      if (content && isValidSkillContent(content)) {
        return content
      }
    } catch (error: any) {
      if (error.code !== 'ENOENT') {
        console.error(`[SkillLoader] Error reading local skill from ${searchPath}:`, error.message)
      }
    }
  }

  return null
}

/**
 * Load multiple skills in parallel
 */
export async function loadSkills(skillNames: string[]): Promise<Record<string, SkillContent | null>> {
  const results: Record<string, SkillContent | null> = {}

  const promises = skillNames.map(async (skillName) => {
    const skill = await loadSkill(skillName)
    results[skillName] = skill
  })

  await Promise.all(promises)
  return results
}

/**
 * Parse skill metadata from markdown content
 */
export function parseSkillMetadata(content: string): {
  name: string | null
  description: string | null
  phases: string[]
  tools: string[]
} {
  const metadata: any = {
    name: null,
    description: null,
    phases: [],
    tools: [],
  }

  // Extract name from first heading
  const nameMatch = content.match(/^#\s+(.+)$/m)
  if (nameMatch) {
    metadata.name = nameMatch[1].trim()
  }

  // Extract description (first paragraph after heading)
  const lines = content.split('\n')
  let foundHeading = false
  for (const line of lines) {
    if (line.startsWith('# ')) {
      foundHeading = true
      continue
    }
    if (foundHeading && line.trim()) {
      metadata.description = line.trim()
      break
    }
  }

  // Extract phases from "## Steps" or "## Workflow" sections
  const phaseMatches = content.matchAll(/###\s+(\d+\.\s+)?([A-Za-z][^\n]+)/g)
  for (const match of phaseMatches) {
    if (match[2]) {
      metadata.phases.push(match[2].trim())
    }
  }

  // Extract tools mentioned in content
  const toolMatches = content.matchAll(/`dhti_[^`]+`/g)
  for (const match of toolMatches) {
    if (match[0]) {
      metadata.tools.push(match[0].replace(/`/g, ''))
    }
  }

  return metadata
}

/**
 * Refresh a skill from GitHub (bypass cache)
 */
export async function refreshSkill(skillName: string): Promise<SkillContent | null> {
  console.log(`[SkillLoader] Refreshing skill from GitHub: ${skillName}`)

  // Invalidate cache
  await skillCache.invalidate(skillName)

  // Fetch from GitHub
  const githubContent = await fetchSkillFromGitHub(skillName)
  if (githubContent && isValidSkillContent(githubContent)) {
    await skillCache.set(skillName, githubContent)

    return {
      name: skillName,
      content: githubContent,
      source: 'github',
      url: getSkillWebUrl(skillName),
      cached: false,
      timestamp: Date.now(),
    }
  }

  return null
}

/**
 * Refresh all known skills
 */
export async function refreshAllSkills(skillNames: string[]): Promise<Record<string, boolean>> {
  const results: Record<string, boolean> = {}

  for (const skillName of skillNames) {
    const result = await refreshSkill(skillName)
    results[skillName] = result !== null
  }

  return results
}
