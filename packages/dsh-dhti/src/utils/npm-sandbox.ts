/**
 * Get npm environment variables for sandbox-aware operation
 * Disables npm cache and user config to ensure clean npx execution
 * This prevents permission errors and configuration conflicts in sandboxed environments
 */
export function getNpmEnvironment(cwd: string): NodeJS.ProcessEnv {
  // Create a copy of the current environment
  const env = {...process.env}

  // Disable npm cache and user config for clean execution
  env.npm_config_cache = ''
  env.npm_config_userconfig = ''

  // Disable optional features that might cause issues in sandbox
  env.NPM_CONFIG_UPDATE_NOTIFIER = 'false'
  env.NPM_CONFIG_PROGRESS = 'false'

  return env
}
