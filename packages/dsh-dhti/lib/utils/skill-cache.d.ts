/**
 * Skill caching layer with in-memory and file-based caching
 * Supports TTL-based expiry and manual invalidation
 */
export interface CacheEntry {
    branch: string;
    content: string;
    hash: string;
    timestamp: number;
}
export interface CacheOptions {
    enableFileCache?: boolean;
    ttlMs?: number;
}
/**
 * Skill cache with in-memory and optional file-based persistence
 */
export declare class SkillCache {
    private cacheDir;
    private enableFileCache;
    private memoryCache;
    private ttlMs;
    constructor(options?: CacheOptions);
    /**
     * Clear all cache
     */
    clear(): Promise<void>;
    /**
     * Get skill from cache (memory first, then file)
     */
    get(skillName: string): Promise<null | string>;
    /**
     * Get cache statistics
     */
    getStats(): {
        fileSize: number;
        memorySize: number;
        skills: string[];
    };
    /**
     * Invalidate cache for a specific skill
     */
    invalidate(skillName: string): Promise<void>;
    /**
     * Set skill in cache (memory and file)
     */
    set(skillName: string, content: string): Promise<void>;
    /**
     * Get file path for cached skill
     */
    private getCacheFilePath;
    /**
     * Get cache key for a skill
     */
    private getCacheKey;
    /**
     * Check if cache entry is expired
     */
    getStale(skillName: string): Promise<null | string>;
    private isExpired;
}
export declare const skillCache: SkillCache;
