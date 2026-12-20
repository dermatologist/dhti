/**
 * GitHub configuration for DHTI skills
 * All values can be overridden via environment variables
 */

import os from 'node:os'
import path from 'node:path'

export const GITHUB_REPO = process.env.DHTI_GITHUB_REPO || 'dermatologist/dhti'
export const GITHUB_BRANCH = process.env.DHTI_GITHUB_BRANCH || 'develop'
export const GITHUB_SKILLS_DIR = '.agents/skills'
export const GITHUB_RAW_BASE_URL = 'https://raw.githubusercontent.com'

/**
 * Cache directory configuration
 * Skills are cached in ~/.dhti-cache/skills/
 */
export function getCacheDirectory(): string {
  const cacheDir = process.env.DHTI_CACHE_DIR || path.join(os.homedir(), '.dhti-cache', 'skills')
  return cacheDir
}

/**
 * Check if GitHub skills should be skipped (offline mode)
 */
export function shouldSkipGitHubSkills(): boolean {
  return process.env.DHTI_SKIP_GITHUB_SKILLS === 'true'
}

/**
 * Get the raw URL for a skill
 */
export function getSkillRawUrl(skillName: string): string {
  return `${GITHUB_RAW_BASE_URL}/${GITHUB_REPO}/${GITHUB_BRANCH}/${GITHUB_SKILLS_DIR}/${skillName}/SKILL.md`
}

/**
 * Get the web URL for a skill (for documentation links)
 */
export function getSkillWebUrl(skillName: string): string {
  return `https://github.com/${GITHUB_REPO}/blob/${GITHUB_BRANCH}/${GITHUB_SKILLS_DIR}/${skillName}/SKILL.md`
}
