/**
 * Argument-safe subprocess helpers. None of these functions spawn a shell,
 * so user-supplied values are always passed as discrete arguments.
 */
import {execFile, spawn} from 'node:child_process'

export interface RunOptions {
  cwd?: string
  env?: NodeJS.ProcessEnv
  maxBuffer?: number
  timeout?: number
}

export interface RunResult {
  stderr: string
  stdout: string
}

const SAFE_ARG = /^[\w#%+,./:=@-]+$/

/**
 * Quote a single argument for display purposes only (POSIX style).
 */
export function quoteArg(arg: string): string {
  if (arg !== '' && SAFE_ARG.test(arg)) return arg
  return `'${arg.replaceAll("'", String.raw`'\''`)}'`
}

/**
 * Build an escaped command preview for logs and dry-run output.
 */
export function formatCommand(file: string, args: string[] = []): string {
  return [file, ...args].map((a) => quoteArg(a)).join(' ')
}

/**
 * Run a program without a shell and capture its output.
 */
export function runProcess(file: string, args: string[] = [], options: RunOptions = {}): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    execFile(
      file,
      args,
      {
        cwd: options.cwd,
        env: options.env,
        maxBuffer: options.maxBuffer ?? 10 * 1024 * 1024,
        timeout: options.timeout,
      },
      (error, stdout, stderr) => {
        if (error) {
          reject(error)
          return
        }

        resolve({stderr: String(stderr), stdout: String(stdout)})
      },
    )
  })
}

/**
 * Run a program without a shell, inheriting stdio. Resolves with the exit code.
 */
export function runInherited(file: string, args: string[] = [], options: RunOptions = {}): Promise<null | number> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, {
      cwd: options.cwd,
      env: options.env,
      stdio: 'inherit',
      timeout: options.timeout,
    })
    child.on('error', reject)
    child.on('close', (code) => resolve(code))
  })
}
