import {execFile} from 'node:child_process'
import {promisify} from 'node:util'

const execFileAsync = promisify(execFile)

/**
 * Allowlisted executables for security
 * Only these commands can be executed through the plugin
 */
const ALLOWLISTED_EXECUTABLES = new Set([
  'node',
  'npm',
  'npx',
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
  outputCap?: number
  signal?: AbortSignal
  timeout?: number
}

export interface CommandResult {
  error?: string
  output?: string
  success: boolean
}

const DEFAULT_TIMEOUT = 30_000 // 30 seconds
const DEFAULT_OUTPUT_CAP = 5000 // 5000 characters

/**
 * Safely execute a command with allowlist validation, timeout, and output bounds
 * Uses execFile (not shell) for security - no command injection possible
 */
export async function runCommand(command: string, args: string[], options: CommandOptions): Promise<CommandResult> {
  // Validate executable is in allowlist
  if (!ALLOWLISTED_EXECUTABLES.has(command)) {
    return {
      error: `Command '${command}' is not in the allowlist. Only allowed executables: ${[...ALLOWLISTED_EXECUTABLES].join(', ')}`,
      success: false,
    }
  }

  const {cwd, outputCap = DEFAULT_OUTPUT_CAP, signal, timeout = DEFAULT_TIMEOUT} = options

  // Validate cwd is a string
  if (typeof cwd !== 'string' || !cwd) {
    return {
      error: 'Invalid working directory: must be a non-empty string',
      success: false,
    }
  }

  try {
    // Create abort controller if signal not provided
    const controller = signal ? null : new AbortController()
    const effectiveSignal = signal || controller!.signal

    // Execute command with timeout and signal (no manual timeout needed - execFile handles it)
    const {stderr, stdout} = await execFileAsync(command, args, {
      cwd,
      maxBuffer: outputCap * 2, // Allow some buffer for internal processing
      signal: effectiveSignal,
      timeout,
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
      output: output || '',
      success: true,
    }
  } catch (error: any) {
    // Handle abort
    if (error.name === 'AbortError' || error.message?.includes('abort')) {
      return {
        error: `Command was aborted: ${error.message}`,
        success: false,
      }
    }

    // Handle timeout
    if (error.code === 'ETIMEDOUT' || error.message?.includes('timed out')) {
      return {
        error: `Command timed out after ${timeout}ms`,
        success: false,
      }
    }

    // Handle not found
    if (error.code === 'ENOENT') {
      return {
        error: `Command not found: ${command}. Please ensure it is installed and in PATH.`,
        success: false,
      }
    }

    // Handle other errors
    return {
      error: `Command failed: ${error.message || 'Unknown error'}${error.code ? ` (Exit code: ${error.code})` : ''}`,
      success: false,
    }
  }
}
