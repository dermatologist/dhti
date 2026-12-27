/**
 * Skill loader with fallback strategy
 * Fetch order: memory cache → file cache → GitHub → local fallback → null
 */
export interface SkillContent {
    cached: boolean;
    content: string;
    name: string;
    source: 'cache' | 'github' | 'local';
    timestamp: number;
    url?: string;
}
/**
 * Load a skill with fallback strategy
 * 1. Check cache (memory/file)
 * 2. Fetch from GitHub
 * 3. Try local fallback (backward compatibility)
 * 4. Return null if all fail
 */
export declare function loadSkill(skillName: string): Promise<SkillContent | null>;
/**
 * Load multiple skills in parallel
 */
export declare function loadSkills(skillNames: string[]): Promise<Record<string, SkillContent | null>>;
/**
 * Parse skill metadata from markdown content
 */
export declare function parseSkillMetadata(content: string): {
    description: null | string;
    name: null | string;
    phases: string[];
    tools: string[];
};
/**
 * Refresh a skill from GitHub (bypass cache)
 */
export declare function refreshSkill(skillName: string): Promise<SkillContent | null>;
/**
 * Refresh all known skills
 */
export declare function refreshAllSkills(skillNames: string[]): Promise<Record<string, boolean>>;
