import yaml from 'js-yaml'
import {exec} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {promisify} from 'node:util'

import {DockerComposeConfig} from '../types/index.js'

const execAsync = promisify(exec)

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export const emptyCompose = (): DockerComposeConfig => ({services: {}, version: '3.8'})

/**
 * Parse and validate a Docker Compose document. Empty documents yield an empty compose config.
 * Throws an Error with an actionable message when the shape is invalid.
 */
export function parseComposeDocument(content: string, source = 'compose file'): DockerComposeConfig {
  let doc: unknown
  try {
    doc = yaml.load(content)
  } catch (error) {
    throw new Error(`${source} is not valid YAML: ${(error as Error).message}`)
  }

  if (doc === null || doc === undefined) return emptyCompose()
  if (!isPlainObject(doc)) {
    throw new Error(`${source} must contain a YAML mapping at the top level`)
  }

  if (doc.services === null || doc.services === undefined) {
    doc.services = {}
  } else if (!isPlainObject(doc.services)) {
    throw new Error(`'services' in ${source} must be a mapping of service names`)
  }

  if (doc.volumes !== null && doc.volumes !== undefined && !isPlainObject(doc.volumes)) {
    throw new Error(`'volumes' in ${source} must be a mapping`)
  }

  for (const [name, service] of Object.entries(doc.services as Record<string, unknown>)) {
    if (service === null || service === undefined) continue
    if (!isPlainObject(service)) {
      throw new Error(`Service '${name}' in ${source} must be a mapping`)
    }

    const env = service.environment
    if (env === null || env === undefined) continue
    if (Array.isArray(env)) {
      if (!env.every((item) => typeof item === 'string' || isPlainObject(item))) {
        throw new Error(`'environment' of service '${name}' in ${source} must contain strings or mappings`)
      }
    } else if (!isPlainObject(env)) {
      throw new Error(`'environment' of service '${name}' in ${source} must be a list or a mapping`)
    }
  }

  if (!doc.version) doc.version = '3.8'
  return doc as unknown as DockerComposeConfig
}

/**
 * Set an environment variable on a service, preserving its list or mapping style.
 * Returns the previous value (if any).
 */
export function setEnvironmentValue(
  service: Record<string, unknown>,
  name: string,
  value: string,
): {found: boolean; oldValue?: string} {
  if (service.environment === null || service.environment === undefined) service.environment = []

  if (Array.isArray(service.environment)) {
    const envArray = service.environment as unknown[]
    for (const [index, env] of envArray.entries()) {
      if (typeof env === 'string' && env.startsWith(`${name}=`)) {
        envArray[index] = `${name}=${value}`
        return {found: true, oldValue: env.split('=').slice(1).join('=')}
      }

      if (isPlainObject(env) && name in env) {
        const oldValue = String(env[name])
        env[name] = value
        return {found: true, oldValue}
      }
    }

    envArray.push(`${name}=${value}`)
    return {found: false}
  }

  const envMap = service.environment as Record<string, unknown>
  const found = name in envMap
  const oldValue = found ? String(envMap[name]) : undefined
  envMap[name] = value
  return {found, oldValue}
}

export function getEnvironmentValue(
  service: Record<string, unknown>,
  name: string,
): {found: boolean; oldValue?: string} {
  const env = service.environment
  if (Array.isArray(env)) {
    for (const item of env) {
      if (typeof item === 'string' && item.startsWith(`${name}=`)) {
        return {found: true, oldValue: item.split('=').slice(1).join('=')}
      }

      if (isPlainObject(item) && name in item) return {found: true, oldValue: String(item[name])}
    }
  } else if (isPlainObject(env) && name in env) {
    return {found: true, oldValue: String(env[name])}
  }

  return {found: false}
}

/**
 * Atomically write the compose document (temp file + rename), creating parent directories,
 * and verify it with `docker compose config` when docker is available.
 * Returns a warning message if verification was skipped.
 */
export async function writeComposeFile(file: string, data: DockerComposeConfig): Promise<string | undefined> {
  const dir = path.dirname(file)
  fs.mkdirSync(dir, {recursive: true})
  const tmp = path.join(dir, `.${path.basename(file)}.${process.pid}.${Date.now()}.tmp`)
  let warning: string | undefined
  try {
    fs.writeFileSync(tmp, yaml.dump(data), 'utf8')
    try {
      await execAsync(`docker compose -f "${tmp}" config -q`)
    } catch (error: unknown) {
      const err = error as {code?: number | string; message?: string; stderr?: string}
      const text = `${err.stderr ?? ''} ${err.message ?? ''}`
      if (err.code === 127 || err.code === 'ENOENT' || /not found|not a docker command|unknown shorthand/i.test(text)) {
        warning = 'docker compose not available; skipped validation of the generated file'
      } else {
        throw new Error(`Generated compose file failed 'docker compose config': ${text.trim()}`)
      }
    }

    fs.renameSync(tmp, file)
  } finally {
    if (fs.existsSync(tmp)) fs.rmSync(tmp)
  }

  return warning
}
