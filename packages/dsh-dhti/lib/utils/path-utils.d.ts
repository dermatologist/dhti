/**
 * Normalize a path to absolute form with consistent separators
 * Handles relative paths, resolves .. and . segments, normalizes separators
 */
export declare function normalizePath(inputPath: string): string;
/**
 * Ensure a directory exists, creating it recursively if needed
 * @returns true if directory exists or was created successfully
 */
export declare function ensureDirectoryExists(dirPath: string): Promise<boolean>;
/**
 * Validate that a path is within a workspace root (security check)
 * Prevents path traversal attacks (e.g., ../../etc/passwd)
 */
export declare function validateWorkspacePath(targetPath: string, workspaceRoot: string): boolean;
/**
 * Get the relative path from a base directory to a target path
 * Useful for logging and user feedback
 */
export declare function getRelativePath(targetPath: string, basePath: string): string;
