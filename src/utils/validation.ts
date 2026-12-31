/**
 * Shared validation utilities for DHTI CLI
 */

/**
 * Validates that required flags are present
 * @param flags - The flags object to validate
 * @param required - Array of required flag names
 * @param operation - The operation name for error messages
 * @throws Error if any required flag is missing
 */
export function validateRequiredFlags(
  flags: Record<string, unknown>,
  required: string[],
  operation: string
): void {
  for (const flag of required) {
    if (!flags[flag]) {
      throw new Error(`${flag} flag is required for ${operation} operation`)
    }
  }
}

/**
 * Validates environment variable format (KEY=VALUE)
 * @param envVar - The environment variable string to validate
 * @returns true if format is valid
 */
export function validateEnvVarFormat(envVar: string): boolean {
  const idx = envVar.indexOf('=')
  return idx > 0 && idx < envVar.length - 1
}

/**
 * Validates Docker image name format
 * @param image - The Docker image name to validate
 * @returns true if format is valid
 */
export function validateDockerImageName(image: string): boolean {
  // Basic Docker image name validation
  // Allows: repository/image:tag or image:tag
  const pattern = /^[\da-z]+([._-][\da-z]+)*\/([\da-z]{2,}[._-])?[\da-z]{2,}(:[\w.-]+)?$/i
  return pattern.test(image)
}

/**
 * Validates git URL format
 * @param gitUrl - The git URL to validate
 * @returns true if format is valid
 */
export function validateGitUrl(gitUrl: string): boolean {
  // Supports HTTPS and SSH git URLs
  const httpsPattern = /^https:\/\/[^\s#$./?].\S*$/i
  const sshPattern = /^git@[\w.-]+:[\w.-]+\/[\w.-]+\.git$/i
  return httpsPattern.test(gitUrl) || sshPattern.test(gitUrl)
}

/**
 * Validates that a path doesn't escape a base directory
 * @param basePath - The base directory
 * @param filePath - The file path to validate
 * @returns true if path is safe
 */
export function validatePathSafety(basePath: string, filePath: string): boolean {
  const resolvedBase = require('node:path').resolve(basePath)
  const resolvedPath = require('node:path').resolve(filePath)
  return resolvedPath.startsWith(resolvedBase)
}

/**
 * Sanitizes input for shell commands
 * @param input - The input string to sanitize
 * @returns sanitized string
 */
export function sanitizeShellInput(input: string): string {
  // Remove potentially dangerous characters
  return input.replaceAll(/[$&;\\`|]/g, '')
}

/**
 * Validates a Docker container name (letters, digits, hyphen, underscore, dot; no leading dash)
 */
export function validateContainerName(name: string): boolean {
  return /^\w[\w.-]*$/.test(name)
}

/**
 * Validates a module/package name used in paths (no separators, no leading dash)
 */
export function validateModuleName(name: string): boolean {
  return /^\w[\w.-]*$/.test(name)
}

/**
 * Validates a degit source such as `owner/repo`, `owner/repo/subdir` or an https/ssh URL
 */
export function validateDegitSource(source: string): boolean {
  if (/^\w[\w.-]*\/[\w.-]+(\/[\w./-]+)?$/.test(source)) return true
  return /^https:\/\/[\w.-]+(:\d+)?\/[\w./~-]+$/.test(source) || /^git@[\w.-]+:[\w./-]+$/.test(source)
}

/**
 * Validates a git branch/ref name for use as a degit ref
 */
export function validateRef(ref: string): boolean {
  return /^\w[\w./-]*$/.test(ref) && !ref.includes('..')
}

/**
 * Validates a filesystem path used as a subprocess argument (non-empty, no NUL, no leading dash)
 */
export function validateSafePath(p: string): boolean {
  return p.length > 0 && !p.includes('\0') && !p.startsWith('-')
}

/**
 * Validates an integer within an inclusive range
 */
export function validateIntegerRange(value: number | string, min: number, max: number): boolean {
  const n = typeof value === 'string' ? (/^-?\d+$/.test(value) ? Number(value) : Number.NaN) : value
  return Number.isInteger(n) && n >= min && n <= max
}
