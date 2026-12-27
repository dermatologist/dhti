import fs from 'node:fs';
import path from 'node:path';
/**
 * Validate elixir slug format
 * Must match: [a-z0-9-]+ (lowercase alphanumeric and hyphens only)
 */
export function validateElixirSlug(slug) {
    if (!slug || typeof slug !== 'string') {
        return false;
    }
    const pattern = /^[\da-z-]+$/;
    return pattern.test(slug);
}
/**
 * Validate population value for Synthea
 * Must be integer between 1 and 100,000
 */
export function validatePopulation(population) {
    if (typeof population !== 'number') {
        return false;
    }
    if (!Number.isInteger(population)) {
        return false;
    }
    return population >= 1 && population <= 100_000;
}
/**
 * Validate that a path is within the workspace root
 * Prevents directory traversal attacks
 */
export function validatePath(targetPath, workspaceRoot) {
    if (!targetPath || !workspaceRoot) {
        return false;
    }
    // Resolve to absolute paths
    const absoluteTarget = path.resolve(targetPath);
    const absoluteRoot = path.resolve(workspaceRoot);
    // Check if target starts with root
    const isWithinRoot = absoluteTarget.startsWith(absoluteRoot + path.sep) || absoluteTarget === absoluteRoot;
    // Additional check: ensure no .. in the relative path
    const relative = path.relative(absoluteRoot, absoluteTarget);
    const hasTraversal = relative.includes('..');
    return isWithinRoot && !hasTraversal;
}
/**
 * Check if a path is a blocked secret path
 * Prevents access to sensitive files
 */
export function isBlockedSecretPath(filePath) {
    if (!filePath) {
        return false;
    }
    const absolutePath = path.resolve(filePath);
    const lowerPath = absolutePath.toLowerCase();
    // Common secret/sensitive paths and files
    const blockedPatterns = [
        '/.ssh/',
        '/.aws/',
        '/.gnupg/',
        '/.npmrc',
        '/.env',
        '/id_rsa',
        '/id_dsa',
        '/id_ecdsa',
        '/id_ed25519',
        '/shadow',
        '/passwd',
        '/credentials',
        '/secrets',
        '/.docker/config.json',
        '/.git/config',
        '/.git/credentials',
    ];
    return blockedPatterns.some((pattern) => lowerPath.includes(pattern.toLowerCase()));
}
/**
 * Validate that a directory exists
 */
export function directoryExists(dirPath) {
    try {
        const stats = fs.statSync(dirPath);
        return stats.isDirectory();
    }
    catch {
        return false;
    }
}
/**
 * Validate that a file exists
 */
export function fileExists(filePath) {
    try {
        const stats = fs.statSync(filePath);
        return stats.isFile();
    }
    catch {
        return false;
    }
}
/**
 * Sanitize error message to remove sensitive information
 */
export function sanitizeErrorMessage(error) {
    // Remove absolute paths (keep relative)
    let sanitized = error.replaceAll(/\/[\w/-]+\/[\w/-]*/g, '[PATH]');
    // Remove potential tokens/secrets (long hex strings)
    sanitized = sanitized.replaceAll(/[\da-f]{32,}/gi, '[SECRET]');
    return sanitized;
}
