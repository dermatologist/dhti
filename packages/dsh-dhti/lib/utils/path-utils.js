import { stat } from 'node:fs/promises';
import path from 'node:path';
/**
 * Normalize a path to absolute form with consistent separators
 * Handles relative paths, resolves .. and . segments, normalizes separators
 */
export function normalizePath(inputPath) {
    if (!inputPath || typeof inputPath !== 'string') {
        throw new Error(`Invalid path: ${inputPath}`);
    }
    // Normalize separators and resolve to absolute path
    const normalized = path.normalize(inputPath);
    const absolute = path.resolve(normalized);
    return absolute;
}
/**
 * Ensure a directory exists, creating it recursively if needed
 * @returns true if directory exists or was created successfully
 */
export async function ensureDirectoryExists(dirPath) {
    if (!dirPath || typeof dirPath !== 'string') {
        throw new Error(`Invalid directory path: ${dirPath}`);
    }
    const normalizedDir = normalizePath(dirPath);
    try {
        // Check if path exists
        const stats = await stat(normalizedDir);
        if (stats.isDirectory()) {
            return true;
        }
        // Path exists but is not a directory
        throw new Error(`Path exists but is not a directory: ${normalizedDir}`);
    }
    catch (error) {
        if (error.code === 'ENOENT') {
            // Directory doesn't exist, create it recursively
            await import('node:fs/promises').then(({ mkdir }) => mkdir(normalizedDir, { recursive: true }));
            return true;
        }
        // Re-throw other errors (e.g., permission issues, path is file)
        throw error;
    }
}
/**
 * Validate that a path is within a workspace root (security check)
 * Prevents path traversal attacks (e.g., ../../etc/passwd)
 */
export function validateWorkspacePath(targetPath, workspaceRoot) {
    if (!targetPath || !workspaceRoot) {
        return false;
    }
    const absoluteTarget = path.resolve(targetPath);
    const absoluteRoot = path.resolve(workspaceRoot);
    // Ensure target is within workspace root
    const isWithinRoot = absoluteTarget.startsWith(absoluteRoot + path.sep) || absoluteTarget === absoluteRoot;
    return isWithinRoot;
}
/**
 * Get the relative path from a base directory to a target path
 * Useful for logging and user feedback
 */
export function getRelativePath(targetPath, basePath) {
    const absoluteTarget = normalizePath(targetPath);
    const absoluteBase = normalizePath(basePath);
    return path.relative(absoluteBase, absoluteTarget);
}
