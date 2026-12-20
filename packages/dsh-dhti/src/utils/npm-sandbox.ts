import path from 'node:path'

import {ensureDirectoryExists} from './path-utils.js'

/**
 * Get npm environment variables for sandbox-aware operation
 * Redirects npm cache and global packages to workspace directory
 * This prevents permission errors in sandboxed environments
 */
export function getNpmEnvironment(cwd: string): NodeJS.ProcessEnv {
  const normalizedCwd = path.resolve(cwd)

  // Define sandbox directories within workspace
  const npmCacheDir = path.join(normalizedCwd, '.npm')
  const npmGlobalDir = path.join(normalizedCwd, '.npm-global')
  const npmrcPath = path.join(normalizedCwd, '.npmrc')

  // Create a copy of the current environment
  const env = {...process.env}

  // Set npm configuration to use workspace directories
  env.NPM_CONFIG_CACHE = npmCacheDir
  env.NPM_CONFIG_PREFIX = npmGlobalDir
  env.NPM_CONFIG_USERCONFIG = npmrcPath

  // Also set npx configuration (uses same prefix)
  env.NPX_CONFIG_PREFIX = npmGlobalDir

  // Disable optional features that might cause issues in sandbox
  env.NPM_CONFIG_UPDATE_NOTIFIER = 'false'
  env.NPM_CONFIG_PROGRESS = 'false'

  return env
}

/**
 * Ensure npm sandbox directories exist
 * Call this before running npm/npx commands in a new workspace
 */
export async function ensureNpmSandboxDirectories(cwd: string): Promise<void> {
  const normalizedCwd = path.resolve(cwd)
  const npmCacheDir = path.join(normalizedCwd, '.npm')
  const npmGlobalDir = path.join(normalizedCwd, '.npm-global')

  // Create directories if they don't exist
  await Promise.all([ensureDirectoryExists(npmCacheDir), ensureDirectoryExists(npmGlobalDir)])
}

/**
 * Check if npm is configured to use sandbox mode
 * Returns true if npm environment variables are set
 */
export function isNpmSandboxEnabled(): boolean {
  return process.env.NPM_CONFIG_CACHE !== undefined || process.env.NPM_CONFIG_PREFIX !== undefined
}

/**
 * Get the current npm cache directory (for debugging/logging)
 */
export function getCurrentNpmCacheDir(): string | undefined {
  return process.env.NPM_CONFIG_CACHE
}

/**
 * Get the current npm global directory (for debugging/logging)
 */
export function getCurrentNpmGlobalDir(): string | undefined {
  return process.env.NPM_CONFIG_PREFIX
}
