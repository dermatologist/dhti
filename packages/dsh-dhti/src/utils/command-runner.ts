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
  timeout?: number
  signal?: AbortSignal
  outputCap?: number
}

export interface CommandResult {
  success: boolean
  output?: string
  error?: string
}

const DEFAULT_TIMEOUT = 30000 // 30 seconds
const DEFAULT_OUTPUT_CAP = 5000 // 5000 characters

/**
 * Safely execute a command with allowlist validation, timeout, and output bounds
 * Uses execFile (not shell) for security - no command injection possible
 */
export async function runCommand(command: string, args: string[], options: CommandOptions): Promise<CommandResult> {
  // Validate executable is in allowlist
  if (!ALLOWLISTED_EXECUTABLES.has(command)) {
    return {
      success: false,
      error: `Command '${command}' is not in the allowlist. Only allowed executables: ${Array.from(ALLOWLISTED_EXECUTABLES).join(', ')}`,
    }
  }

  const {cwd, timeout = DEFAULT_TIMEOUT, signal, outputCap = DEFAULT_OUTPUT_CAP} = options

  // Validate cwd is a string
  if (typeof cwd !== 'string' || !cwd) {
    return {
      success: false,
      error: 'Invalid working directory: must be a non-empty string',
    }
  }

  // Set up timeout tracking (outside try block for proper scoping)
  let timeoutId: NodeJS.Timeout | undefined

  try {
    // Create abort controller if signal not provided
    const controller = signal ? null : new AbortController()
    const effectiveSignal = signal || controller!.signal

    // Set timeout if not already handled by signal
    if (!signal && timeout > 0) {
      timeoutId = setTimeout(() => {
        controller!.abort(new Error(`Command timed out after ${timeout}ms`))
      }, timeout)
    }

    // Execute command with signal
    const {stdout, stderr} = await execFileAsync(command, args, {
      cwd,
      timeout,
      signal: effectiveSignal,
      maxBuffer: outputCap * 2, // Allow some buffer for internal processing
    })

    // Clear timeout if command completed successfully
    if (timeoutId) {
      clearTimeout(timeoutId)
      timeoutId = undefined
    }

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
      success: true,
      output: output || '',
    }
  } catch (error: any) {
    // Clear timeout on error
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId)
    }

    // Handle abort
    if (error.name === 'AbortError' || error.message?.includes('abort')) {
      return {
        success: false,
        error: `Command was aborted: ${error.message}`,
      }
    }

    // Handle timeout
    if (error.code === 'ETIMEDOUT' || error.message?.includes('timed out')) {
      return {
        success: false,
        error: `Command timed out after ${timeout}ms`,
      }
    }

    // Handle not found
    if (error.code === 'ENOENT') {
      return {
        success: false,
        error: `Command not found: ${command}. Please ensure it is installed and in PATH.`,
      }
    }

    // Handle other errors
    return {
      success: false,
      error: `Command failed: ${error.message || 'Unknown error'}${error.code ? ` (Exit code: ${error.code})` : ''}`,
    }
  }
}
