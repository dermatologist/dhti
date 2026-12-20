/**
 * Skill caching layer with in-memory and file-based caching
 * Supports TTL-based expiry and manual invalidation
 */

import fs from 'node:fs/promises'
import fsSync from 'node:fs'
import path from 'node:path'
import {getCacheDirectory, GITHUB_BRANCH} from './github-config.js'

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000 // 24 hours

export interface CacheEntry {
  content: string
  timestamp: number
  branch: string
  hash: string
}

export interface CacheOptions {
  ttlMs?: number
  enableFileCache?: boolean
}

/**
 * Simple hash function for content
 */
function simpleHash(content: string): string {
  let hash = 0
  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i)
    hash = (hash << 5) - hash + char
    hash = hash & hash // Convert to 32-bit integer
  }
  return Math.abs(hash).toString(16)
}

/**
 * Skill cache with in-memory and optional file-based persistence
 */
export class SkillCache {
  private memoryCache: Map<string, CacheEntry>
  private cacheDir: string
  private ttlMs: number
  private enableFileCache: boolean

  constructor(options: CacheOptions = {}) {
    this.memoryCache = new Map()
    this.cacheDir = getCacheDirectory()
    this.ttlMs = options.ttlMs ?? DEFAULT_TTL_MS
    this.enableFileCache = options.enableFileCache ?? true
  }

  /**
   * Get cache key for a skill
   */
  private getCacheKey(skillName: string): string {
    return `${skillName}-${GITHUB_BRANCH}`
  }

  /**
   * Get file path for cached skill
   */
  private getCacheFilePath(skillName: string): string {
    return path.join(this.cacheDir, `${skillName}-${GITHUB_BRANCH}.md`)
  }

  /**
   * Check if cache entry is expired
   */
  private isExpired(entry: CacheEntry): boolean {
    return Date.now() - entry.timestamp > this.ttlMs
  }

  /**
   * Get skill from cache (memory first, then file)
   */
  async get(skillName: string): Promise<string | null> {
    const cacheKey = this.getCacheKey(skillName)

    // Check memory cache
    const memoryEntry = this.memoryCache.get(cacheKey)
    if (memoryEntry && !this.isExpired(memoryEntry)) {
      console.log(`[SkillCache] Memory cache hit for ${skillName}`)
      return memoryEntry.content
    }

    // Check file cache
    if (this.enableFileCache) {
      try {
        const filePath = this.getCacheFilePath(skillName)
        const fileContent = await fs.readFile(filePath, 'utf-8')
        const fileEntry: CacheEntry = JSON.parse(fileContent)

        if (!this.isExpired(fileEntry)) {
          console.log(`[SkillCache] File cache hit for ${skillName}`)
          // Promote to memory cache
          this.memoryCache.set(cacheKey, fileEntry)
          return fileEntry.content
        } else {
          console.log(`[SkillCache] File cache expired for ${skillName}`)
        }
      } catch (error: any) {
        if (error.code !== 'ENOENT') {
          console.error(`[SkillCache] Error reading cache file for ${skillName}:`, error.message)
        }
      }
    }

    return null
  }

  /**
   * Set skill in cache (memory and file)
   */
  async set(skillName: string, content: string): Promise<void> {
    const cacheKey = this.getCacheKey(skillName)
    const entry: CacheEntry = {
      content,
      timestamp: Date.now(),
      branch: GITHUB_BRANCH,
      hash: simpleHash(content),
    }

    // Update memory cache
    this.memoryCache.set(cacheKey, entry)

    // Update file cache
    if (this.enableFileCache) {
      try {
        await fs.mkdir(this.cacheDir, {recursive: true})
        const filePath = this.getCacheFilePath(skillName)
        await fs.writeFile(filePath, JSON.stringify(entry, null, 2))
        console.log(`[SkillCache] Cached ${skillName} to disk (${content.length} bytes)`)
      } catch (error: any) {
        console.error(`[SkillCache] Error writing cache file for ${skillName}:`, error.message)
      }
    }
  }

  /**
   * Invalidate cache for a specific skill
   */
  async invalidate(skillName: string): Promise<void> {
    const cacheKey = this.getCacheKey(skillName)
    this.memoryCache.delete(cacheKey)

    if (this.enableFileCache) {
      try {
        const filePath = this.getCacheFilePath(skillName)
        await fs.unlink(filePath)
        console.log(`[SkillCache] Invalidated cache for ${skillName}`)
      } catch (error: any) {
        if (error.code !== 'ENOENT') {
          console.error(`[SkillCache] Error invalidating cache for ${skillName}:`, error.message)
        }
      }
    }
  }

  /**
   * Clear all cache
   */
  async clear(): Promise<void> {
    this.memoryCache.clear()

    if (this.enableFileCache) {
      try {
        await fs.rm(this.cacheDir, {recursive: true, force: true})
        console.log('[SkillCache] Cleared all cache')
      } catch (error: any) {
        console.error('[SkillCache] Error clearing cache:', error.message)
      }
    }
  }

  /**
   * Get cache statistics
   */
  getStats(): {
    memorySize: number
    fileSize: number
    skills: string[]
  } {
    const memorySkills = Array.from(this.memoryCache.keys()).map((key) => {
      return key.split('-').slice(0, -1).join('-') // Remove branch suffix
    })

    let fileSkills: string[] = []
    if (this.enableFileCache && fsSync.existsSync(this.cacheDir)) {
      fileSkills = fsSync
        .readdirSync(this.cacheDir)
        .filter((f: string) => f.endsWith('.md'))
        .map((f: string) => f.replace(/-\w+\.md$/, ''))
    }

    return {
      memorySize: this.memoryCache.size,
      fileSize: fileSkills.length,
      skills: [...new Set([...memorySkills, ...fileSkills])],
    }
  }
}

// Export a singleton instance
export const skillCache = new SkillCache()
