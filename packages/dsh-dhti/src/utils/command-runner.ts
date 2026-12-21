import {execFile} from 'node:child_process'
import {promisify} from 'node:util'

import {ensureDirectoryExists, normalizePath} from './path-utils.js'

const execFileAsync = promisify(execFile)

/**
 * Allowlisted executables for security
 * Only these commands can be executed through the plugin
 */
const ALLOWLISTED_EXECUTABLES = new Set([
  'node',
  'npm',
  'npx',
  'dhti-cli',
  'docker',
  'docker-compose',
  'git',
  'python',
  'python3',
  'pip',
  'pip3',
  'bash',
  'sh',
])

export interface CommandOptions {
  cwd: string
  ensureCwdExists?: boolean
  env?: NodeJS.ProcessEnv
  outputCap?: number
  signal?: AbortSignal
  timeout?: number
  timeoutOverride?: number
}

export interface CommandResult {
  args?: string[]
  command?: string
  durationMs?: number
  error?: string
  exitCode?: number
  output?: string
  success: boolean
}

const DEFAULT_TIMEOUT = 30_000 // 30 seconds
const DEFAULT_OUTPUT_CAP = 5000 // 5000 characters

// Command-specific timeout presets (in milliseconds)
const COMMAND_TIMEOUTS: Record<string, number> = {
  'docker:build': 600_000, // 10 minutes
  'docker-compose:up': 300_000, // 5 minutes
  'npm:install': 300_000, // 5 minutes
  'npm:run': 120_000, // 2 minutes
}

/**
 * Get appropriate timeout for a command based on command type
 */
function getTimeoutForCommand(command: string, args: string[], override?: number): number {
  if (override) return override

  // Detect command patterns
  if (command === 'docker' && args[0] === 'build') return COMMAND_TIMEOUTS['docker:build']
  if (command === 'docker-compose' && args[0] === 'up') return COMMAND_TIMEOUTS['docker-compose:up']
  if (command === 'npm' && args[0] === 'install') return COMMAND_TIMEOUTS['npm:install']
  if (command === 'npm' && args[0] === 'run') return COMMAND_TIMEOUTS['npm:run']
  if (command === 'npx') return DEFAULT_TIMEOUT // npx keeps default 30s

  return DEFAULT_TIMEOUT
}

/**
 * Check and ensure dhti-cli is installed as a dependency
 */
async function ensureDhtiCliInstalled(cwd: string): Promise<boolean> {
  try {
    // Check if package.json exists
    try {
      await execFileAsync('test', ['-f', 'package.json'], {
        cwd,
      })
      // test command succeeded, package.json exists
    } catch {
      // test command failed, package.json doesn't exist, initialize npm
      await execFileAsync('npm', ['init', '-y'], {
        cwd,
        timeout: 30000,
      })
    }

    // Create local npm cache and prefix directories
    await execFileAsync('mkdir', ['-p', '.npm-cache', '.npm-prefix'], {
      cwd,
      timeout: 10000,
    })

    // Install dhti-cli as dev dependency with local cache and prefix
    const env = {
      ...process.env,
      npm_config_cache: `${cwd}/.npm-cache`,
      npm_config_prefix: `${cwd}/.npm-prefix`,
    }

    await execFileAsync('npm', ['install', '-D', 'dhti-cli'], {
      cwd,
      timeout: 120000, // 2 minutes for installation
      env,
    })

    return true
  } catch (error: any) {
    console.error(`[dsh-dhti] Failed to ensure dhti-cli installation: ${error.message}`)
    return false
  }
}

/**
 * Safely execute a command with allowlist validation, timeout, and output bounds
 * Uses execFile (not shell) for security - no command injection possible
 */
export async function runCommand(command: string, args: string[], options: CommandOptions): Promise<CommandResult> {
  const startTime = Date.now()

  // For dhti-cli commands, ensure it's installed first
  if (command === 'dhti-cli') {
    const {cwd} = options
    if (typeof cwd === 'string' && cwd) {
      const installed = await ensureDhtiCliInstalled(cwd)
      if (!installed) {
        return {
          error: 'Failed to install dhti-cli dependency. Please install it manually with: npm install -D dhti-cli',
          success: false,
          command,
          args,
          durationMs: Date.now() - startTime,
        }
      }
    }
  }

  // Validate executable is in allowlist
  if (!ALLOWLISTED_EXECUTABLES.has(command)) {
    return {
      error: `Command '${command}' is not in the allowlist. Only allowed executables: ${[...ALLOWLISTED_EXECUTABLES].join(', ')}`,
      success: false,
      command,
      args,
      durationMs: Date.now() - startTime,
    }
  }

  const {cwd, outputCap = DEFAULT_OUTPUT_CAP, signal, timeout: timeoutOverride, env, ensureCwdExists = false} = options

  // Validate cwd is a string
  if (typeof cwd !== 'string' || !cwd) {
    return {
      error: 'Invalid working directory: must be a non-empty string',
      success: false,
      command,
      args,
      durationMs: Date.now() - startTime,
    }
  }

  // Normalize path
  let normalizedCwd: string
  try {
    normalizedCwd = normalizePath(cwd)
  } catch (error: any) {
    return {
      error: `Failed to normalize path: ${error.message}`,
      success: false,
      command,
      args,
      durationMs: Date.now() - startTime,
    }
  }

  // Auto-create directory if requested
  if (ensureCwdExists) {
    try {
      await ensureDirectoryExists(normalizedCwd)
    } catch (error: any) {
      return {
        error: `Failed to ensure working directory exists: ${error.message}`,
        success: false,
        command,
        args,
        durationMs: Date.now() - startTime,
      }
    }
  }

  // Calculate timeout based on command type
  const effectiveTimeout = getTimeoutForCommand(command, args, timeoutOverride)

  try {
    // Create abort controller if signal not provided
    const controller = signal ? null : new AbortController()
    const effectiveSignal = signal || controller!.signal

    // Execute command with timeout and signal
    const {stderr, stdout} = await execFileAsync(command, args, {
      cwd: normalizedCwd,
      maxBuffer: outputCap * 2, // Allow some buffer for internal processing
      signal: effectiveSignal,
      timeout: effectiveTimeout,
      env: env || undefined,
    })

    // Combine stdout and stderr, apply output cap
    let output = stdout
    if (stderr) {
      output = output ? `${output}\n${stderr}` : stderr
    }

    // Apply output cap
    if (output && output.length > outputCap) {
      output = output.slice(0, outputCap) + `\n\n[Output truncated: ${output.length} total characters]`
    }

    return {
      args,
      command,
      success: true,
      output: output || '',
      durationMs: Date.now() - startTime,
    }
  } catch (error: any) {
    const durationMs = Date.now() - startTime

    // Handle abort
    if (error.name === 'AbortError' || error.message?.includes('abort')) {
      return {
        args,
        command,
        durationMs,
        error: `Command was aborted: ${error.message}`,
        success: false,
      }
    }

    // Handle timeout
    if (error.code === 'ETIMEDOUT' || error.message?.includes('timed out')) {
      return {
        args,
        command,
        durationMs,
        error: `Command '${command}' timed out after ${effectiveTimeout}ms (ran for ${durationMs}ms)`,
        exitCode: error.code,
        success: false,
      }
    }

    // Handle not found
    if (error.code === 'ENOENT') {
      return {
        args,
        command,
        durationMs,
        error: `Command not found: ${command}. Please ensure it is installed and in PATH.`,
        exitCode: error.code,
        success: false,
      }
    }

    // Handle other errors
    return {
      args,
      command,
      durationMs,
      error: `Command '${command}' failed: ${error.message || 'Unknown error'}${error.code ? ` (Exit code: ${error.code})` : ''}`,
      exitCode: error.code,
      success: false,
    }
  }
}
