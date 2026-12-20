import {runCommand, CommandOptions} from './command-runner.js'

/**
 * Wrapper for executing dhti-cli commands
 * All commands use npx dhti-cli for execution
 */
export async function runDhtiCli(
  command: string,
  operation: string,
  flags: Record<string, string | boolean | string[]>,
  options: CommandOptions,
): Promise<any> {
  // Build command arguments
  const args = [command, operation]

  // Add default flags for all commands
  // -w: Set workdir to ./dhti (relative to current workspace)
  // -f: Set compose file to ./dhti/docker-compose.yml
  args.push('-w', './dhti')
  args.push('-f', './dhti/docker-compose.yml')

  // Add provided flags
  for (const [key, value] of Object.entries(flags)) {
    if (Array.isArray(value)) {
      // Handle array values (e.g., module: ['langserve', 'openmrs'])
      // Pass the flag multiple times
      for (const item of value) {
        args.push(`--${key}`, item)
      }
    } else if (value === true) {
      args.push(`--${key}`)
    } else if (value === false) {
      // Skip false flags
    } else if (value !== undefined && value !== null && value !== '') {
      args.push(`--${key}`, String(value))
    }
  }

  // Execute via npx
  const result = await runCommand('npx', ['dhti-cli', ...args], options)

  if (!result.success) {
    return {
      success: false,
      message: result.error || 'Command failed',
    }
  }

  // Parse output - assume success if command ran without error
  // Only return JSON-serializable properties
  return {
    success: true,
    message: result.output?.trim() || 'Command executed successfully',
  }
}

/**
 * Build flags object from tool arguments
 * Filters out undefined, null, and empty values
 */
export function buildFlags(args: any, flagMappings: Record<string, string>): Record<string, string | boolean> {
  const flags: Record<string, string | boolean> = {}

  for (const [argKey, flagName] of Object.entries(flagMappings)) {
    const value = args[argKey]
    if (value !== undefined && value !== null && value !== '') {
      flags[flagName] = value
    }
  }

  return flags
}
