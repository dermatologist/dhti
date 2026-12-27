/**
 * Fetch skills from GitHub raw content URLs
 * Handles network errors gracefully with timeouts
 */
export interface FetchResult {
    content?: string;
    error?: string;
    success: boolean;
    url: string;
}
/**
 * Fetch a skill's SKILL.md content from GitHub
 * Returns null on failure (network error, 404, timeout)
 */
export declare function fetchSkillFromGitHub(skillName: string): Promise<null | string>;
/**
 * Fetch multiple skills in parallel
 */
export declare function fetchSkillsFromGitHub(skillNames: string[]): Promise<Record<string, null | string>>;
/**
 * Validate that fetched content is a valid skill markdown
 * Basic validation: non-empty, starts with # header or YAML frontmatter (---)
 */
export declare function isValidSkillContent(content: string): boolean;
