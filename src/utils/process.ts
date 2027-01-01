import {execFile, spawn} from 'node:child_process'

export type StdioOption = 'inherit' | 'ignore' | 'pipe'

export interface RunProcessOptions {
  cwd?: string
  env?: NodeJS.ProcessEnv
  maxBuffer?: number
  timeout?: number
}

export interface SpawnProcessOptions {
  cwd?: string
  env?: NodeJS.ProcessEnv
  stdio?: StdioOption
  timeout?: number
}

export interface ProcessResult {
  stderr: string
  stdout: string
}

function quoteArgument(value: string): string {
  if (value.length === 0) return "''"
  if (/^[A-Za-z0-9_./:=+-]+$/.test(value)) return value
  return `'${value.replaceAll("'", `'\\''`)}'`
}

export function formatCommandPreview(file: string, args: string[], cwd?: string): string {
  const command = [file, ...args].map((part) => quoteArgument(part)).join(' ')
  if (cwd) return `cd ${quoteArgument(cwd)} && ${command}`
  return command
}

export function validateContainerName(value: string, label = 'container name'): void {
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(value)) {
    throw new Error(`Invalid ${label}. Use only letters, numbers, dots, underscores, and hyphens.`)
  }
}

export function validateModuleName(value: string, label = 'name'): void {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(value)) {
    throw new Error(`Invalid ${label}. Use only letters, numbers, underscores, and hyphens.`)
  }
}

export function validatePathInput(value: string, label: string): void {
  if (!value || value.includes('\0')) {
    throw new Error(`Invalid ${label}.`)
  }
}

export function validateGitSource(value: string, label = 'git source'): void {
  if (!value || /\s/.test(value) || value.includes('\0')) {
    throw new Error(`Invalid ${label}.`)
  }
}

export function validateHttpUrl(value: string, label: string): void {
  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol)) {
      throw new Error('Unsupported protocol')
    }
  } catch {
    throw new Error(`Invalid ${label}.`)
  }
}

export function validateIntegerRange(value: number, label: string, min: number, max: number): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`Invalid ${label}. Expected an integer between ${min} and ${max}.`)
  }
}

export const processRunner = {
  run(file: string, args: string[], options: RunProcessOptions = {}): Promise<ProcessResult> {
    return new Promise((resolve, reject) => {
      execFile(file, args, options, (error, stdout, stderr) => {
        if (error) {
          reject(error)
          return
        }

        resolve({
          stderr: stderr ?? '',
          stdout: stdout ?? '',
        })
      })
    })
  },
  spawn(file: string, args: string[], options: SpawnProcessOptions = {}): Promise<void> {
    return new Promise((resolve, reject) => {
      const child = spawn(file, args, {
        cwd: options.cwd,
        env: options.env,
        shell: false,
        stdio: options.stdio ?? 'inherit',
        timeout: options.timeout,
      })
      child.on('error', reject)
      child.on('close', (code) => {
        if (code === 0) {
          resolve()
          return
        }

        reject(new Error(`${file} exited with code ${code}`))
      })
    })
  },
}
