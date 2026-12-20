/**
 * Fetch skills from GitHub raw content URLs
 * Handles network errors gracefully with timeouts
 */

import {GITHUB_BRANCH, GITHUB_REPO, getSkillRawUrl, shouldSkipGitHubSkills} from './github-config.js'

const FETCH_TIMEOUT_MS = 10_000 // 10 seconds

export interface FetchResult {
  content?: string
  error?: string
  success: boolean
  url: string
}

/**
 * Fetch a skill's SKILL.md content from GitHub
 * Returns null on failure (network error, 404, timeout)
 */
export async function fetchSkillFromGitHub(skillName: string): Promise<null | string> {
  // Check if GitHub fetching is disabled
  if (shouldSkipGitHubSkills()) {
    console.log(`[GitHubFetcher] GitHub skills disabled via DHTI_SKIP_GITHUB_SKILLS`)
    return null
  }

  const url = getSkillRawUrl(skillName)
  console.log(`[GitHubFetcher] Fetching skill ${skillName} from ${url}`)

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)

  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'text/markdown',
        'User-Agent': 'dsh-dhti-plugin/0.1.0',
      },
      signal: controller.signal,
    })

    clearTimeout(timeoutId)

    if (!response.ok) {
      if (response.status === 404) {
        console.log(`[GitHubFetcher] Skill ${skillName} not found on GitHub (${response.status})`)
        return null
      }

      if (response.status === 403) {
        console.log(`[GitHubFetcher] Rate limited by GitHub (${response.status}). Consider using cache or auth token.`)
        return null
      }

      console.error(`[GitHubFetcher] Failed to fetch ${skillName}: ${response.status} ${response.statusText}`)
      return null
    }

    const content = await response.text()

    if (!content || content.trim().length === 0) {
      console.log(`[GitHubFetcher] Skill ${skillName} returned empty content`)
      return null
    }

    console.log(`[GitHubFetcher] Successfully fetched ${skillName} (${content.length} bytes)`)
    return content
  } catch (error: any) {
    clearTimeout(timeoutId)

    if (error.name === 'AbortError') {
      console.error(`[GitHubFetcher] Timeout fetching ${skillName} after ${FETCH_TIMEOUT_MS}ms`)
    } else {
      console.error(`[GitHubFetcher] Network error fetching ${skillName}:`, error.message)
    }

    return null
  } finally {
    clearTimeout(timeoutId)
  }
}

/**
 * Fetch multiple skills in parallel
 */
export async function fetchSkillsFromGitHub(skillNames: string[]): Promise<Record<string, null | string>> {
  const results: Record<string, null | string> = {}

  const promises = skillNames.map(async (skillName) => {
    const content = await fetchSkillFromGitHub(skillName)
    results[skillName] = content
  })

  await Promise.all(promises)
  return results
}

/**
 * Validate that fetched content is a valid skill markdown
 * Basic validation: non-empty, starts with # header or YAML frontmatter (---)
 */
export function isValidSkillContent(content: string): boolean {
  if (!content || content.trim().length === 0) {
    return false
  }

  // Should start with a heading or YAML frontmatter
  const trimmed = content.trim()
  return trimmed.startsWith('# ') || trimmed.startsWith('#! ') || trimmed.startsWith('---')
}
