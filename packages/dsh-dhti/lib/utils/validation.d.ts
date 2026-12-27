/**
 * Validate elixir slug format
 * Must match: [a-z0-9-]+ (lowercase alphanumeric and hyphens only)
 */
export declare function validateElixirSlug(slug: string): boolean;
/**
 * Validate population value for Synthea
 * Must be integer between 1 and 100,000
 */
export declare function validatePopulation(population: number): boolean;
/**
 * Validate that a path is within the workspace root
 * Prevents directory traversal attacks
 */
export declare function validatePath(targetPath: string, workspaceRoot: string): boolean;
/**
 * Check if a path is a blocked secret path
 * Prevents access to sensitive files
 */
export declare function isBlockedSecretPath(filePath: string): boolean;
/**
 * Validate that a directory exists
 */
export declare function directoryExists(dirPath: string): boolean;
/**
 * Validate that a file exists
 */
export declare function fileExists(filePath: string): boolean;
/**
 * Sanitize error message to remove sensitive information
 */
export declare function sanitizeErrorMessage(error: string): string;
