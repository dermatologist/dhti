export interface Skill {
    description: string;
    name: string;
    path: string;
    type: 'agents' | 'skill';
}
export interface DiscoveryOptions {
    maxSkills?: number;
}
/**
 * Discover DHTI skills from repository
 * Searches .agents/, .agents/skills/, and skills/ directories
 */
export declare function discoverSkills(rootDir: string, options?: DiscoveryOptions): Skill[];
/**
 * Format skills list for prompt injection
 * Returns a concise markdown summary
 */
export declare function formatSkillsForPrompt(skills: Skill[], maxChars?: number): string;
