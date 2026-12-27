/**
 * Skill caching layer with in-memory and file-based caching
 * Supports TTL-based expiry and manual invalidation
 */
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { GITHUB_BRANCH, getCacheDirectory } from './github-config.js';
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
/**
 * Simple hash function for content
 */
function simpleHash(content) {
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
        const char = content.charCodeAt(i);
        hash = (hash << 5) - hash + char;
        hash &= hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(16);
}
/**
 * Skill cache with in-memory and optional file-based persistence
 */
export class SkillCache {
    cacheDir;
    enableFileCache;
    memoryCache;
    ttlMs;
    constructor(options = {}) {
        this.memoryCache = new Map();
        this.cacheDir = getCacheDirectory();
        this.ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
        this.enableFileCache = options.enableFileCache ?? true;
    }
    /**
     * Clear all cache
     */
    async clear() {
        this.memoryCache.clear();
        if (this.enableFileCache) {
            try {
                await fs.rm(this.cacheDir, { force: true, recursive: true });
                console.log('[SkillCache] Cleared all cache');
            }
            catch (error) {
                console.error('[SkillCache] Error clearing cache:', error.message);
            }
        }
    }
    /**
     * Get skill from cache (memory first, then file)
     */
    async get(skillName) {
        const cacheKey = this.getCacheKey(skillName);
        // Check memory cache
        const memoryEntry = this.memoryCache.get(cacheKey);
        if (memoryEntry && !this.isExpired(memoryEntry)) {
            if (memoryEntry.hash !== simpleHash(memoryEntry.content)) {
                console.error(`[SkillCache] Rejected corrupted memory cache for ${skillName}`);
                this.memoryCache.delete(cacheKey);
            }
            else {
                console.log(`[SkillCache] Memory cache hit for ${skillName}`);
                return memoryEntry.content;
            }
        }
        // Check file cache
        if (this.enableFileCache) {
            try {
                const filePath = this.getCacheFilePath(skillName);
                const fileContent = await fs.readFile(filePath, 'utf8');
                const fileEntry = JSON.parse(fileContent);
                if (!this.isExpired(fileEntry) && fileEntry.hash === simpleHash(fileEntry.content)) {
                    console.log(`[SkillCache] File cache hit for ${skillName}`);
                    // Promote to memory cache
                    this.memoryCache.set(cacheKey, fileEntry);
                    return fileEntry.content;
                }
                if (!this.isExpired(fileEntry)) {
                    console.error(`[SkillCache] Rejected corrupted file cache for ${skillName}`);
                }
                console.log(`[SkillCache] File cache expired for ${skillName}`);
            }
            catch (error) {
                if (error.code !== 'ENOENT') {
                    console.error(`[SkillCache] Error reading cache file for ${skillName}:`, error.message);
                }
            }
        }
        return null;
    }
    /**
     * Get cache statistics
     */
    getStats() {
        const memorySkills = [...this.memoryCache.keys()].map((key) => key.split('-').slice(0, -1).join('-'));
        let fileSkills = [];
        if (this.enableFileCache && fsSync.existsSync(this.cacheDir)) {
            fileSkills = fsSync
                .readdirSync(this.cacheDir)
                .filter((f) => f.endsWith('.md'))
                .map((f) => f.replace(/-\w+\.md$/, ''));
        }
        return {
            fileSize: fileSkills.length,
            memorySize: this.memoryCache.size,
            skills: [...new Set([...memorySkills, ...fileSkills])],
        };
    }
    /**
     * Invalidate cache for a specific skill
     */
    async invalidate(skillName) {
        const cacheKey = this.getCacheKey(skillName);
        this.memoryCache.delete(cacheKey);
        if (this.enableFileCache) {
            try {
                const filePath = this.getCacheFilePath(skillName);
                await fs.unlink(filePath);
                console.log(`[SkillCache] Invalidated cache for ${skillName}`);
            }
            catch (error) {
                if (error.code !== 'ENOENT') {
                    console.error(`[SkillCache] Error invalidating cache for ${skillName}:`, error.message);
                }
            }
        }
    }
    /**
     * Set skill in cache (memory and file)
     */
    async set(skillName, content) {
        const cacheKey = this.getCacheKey(skillName);
        const entry = {
            branch: GITHUB_BRANCH,
            content,
            hash: simpleHash(content),
            timestamp: Date.now(),
        };
        // Update memory cache
        this.memoryCache.set(cacheKey, entry);
        // Update file cache
        if (this.enableFileCache) {
            try {
                await fs.mkdir(this.cacheDir, { recursive: true });
                const filePath = this.getCacheFilePath(skillName);
                const tempFilePath = `${filePath}.tmp`;
                await fs.writeFile(tempFilePath, JSON.stringify(entry, null, 2));
                await fs.rename(tempFilePath, filePath);
                console.log(`[SkillCache] Cached ${skillName} to disk (${content.length} bytes)`);
            }
            catch (error) {
                console.error(`[SkillCache] Error writing cache file for ${skillName}:`, error.message);
            }
        }
    }
    /**
     * Get file path for cached skill
     */
    getCacheFilePath(skillName) {
        const encodedSkill = encodeURIComponent(skillName);
        const encodedBranch = encodeURIComponent(GITHUB_BRANCH);
        return path.join(this.cacheDir, `${encodedSkill}-${encodedBranch}.md`);
    }
    /**
     * Get cache key for a skill
     */
    getCacheKey(skillName) {
        return `${encodeURIComponent(skillName)}-${encodeURIComponent(GITHUB_BRANCH)}`;
    }
    /**
     * Check if cache entry is expired
     */
    async getStale(skillName) {
        const cacheKey = this.getCacheKey(skillName);
        const memoryEntry = this.memoryCache.get(cacheKey);
        if (memoryEntry && memoryEntry.hash === simpleHash(memoryEntry.content)) {
            return memoryEntry.content;
        }
        if (this.enableFileCache) {
            try {
                const fileContent = await fs.readFile(this.getCacheFilePath(skillName), 'utf8');
                const fileEntry = JSON.parse(fileContent);
                if (fileEntry.hash === simpleHash(fileEntry.content))
                    return fileEntry.content;
            }
            catch {
                return null;
            }
        }
        return null;
    }
    isExpired(entry) {
        return Date.now() - entry.timestamp > this.ttlMs;
    }
}
// Export a singleton instance
export const skillCache = new SkillCache();
