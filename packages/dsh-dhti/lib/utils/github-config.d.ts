/**
 * GitHub configuration for DHTI skills
 * All values can be overridden via environment variables
 */
export declare const GITHUB_REPO: string;
export declare const GITHUB_BRANCH: string;
export declare const GITHUB_SKILLS_DIR = ".agents/skills";
export declare const GITHUB_RAW_BASE_URL = "https://raw.githubusercontent.com";
/**
 * Cache directory configuration
 * Skills are cached in workspace/.dhti-cache/skills/ (workspace-relative)
 * All file operations must occur within the session workspace directory
 */
export declare function getCacheDirectory(): string;
/**
 * Check if GitHub skills should be skipped (offline mode)
 */
export declare function shouldSkipGitHubSkills(): boolean;
/**
 * Get the raw URL for a skill
 */
export declare function getSkillRawUrl(skillName: string): string;
/**
 * Get the web URL for a skill (for documentation links)
 */
export declare function getSkillWebUrl(skillName: string): string;
