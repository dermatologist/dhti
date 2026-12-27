export interface ElixirCommandArgs {
  branch?: string
  dryRun?: boolean
  fhirEndpoint?: string
  git?: string
  name: string
  subdirectory?: string
  workdir: string
}

export interface ConchCommandArgs {
  branch?: string
  dryRun?: boolean
  git?: string
  name: string
  sources?: string | string[]
  workdir: string
}

export interface DockerCommandArgs {
  composeFile: string
  down?: boolean
  dryRun?: boolean
  name?: string
  path?: string
  type?: string
  up?: boolean
}

export interface SyntheaCommandArgs {
  dryRun?: boolean
  endpoint?: string
  population?: number
  seed?: number
  workdir: string
}

export interface MimicCommandArgs {
  dryRun?: boolean
  server: string
}

function appendFlag(args: string[], flag: string, value: string | undefined): void {
  if (value) args.push(flag, value)
}

function appendBoolean(args: string[], flag: string, enabled: boolean | undefined): void {
  if (enabled) args.push(flag)
}

export function buildElixirCommand(operation: 'init' | 'install' | 'start', input: ElixirCommandArgs): string[] {
  const args = ['elixir', operation]

  if (operation === 'init') {
    appendFlag(args, '--name', input.name)
  } else if (operation === 'install') {
    appendFlag(args, '--name', input.name)
    appendFlag(args, '--git', input.git)
    appendFlag(args, '--branch', input.branch)
    appendFlag(args, '--subdirectory', input.subdirectory)
  } else {
    appendFlag(args, '--name', input.name)
    appendFlag(args, '--fhir', input.fhirEndpoint)
  }

  appendFlag(args, '--workdir', input.workdir)
  appendBoolean(args, '--dry-run', input.dryRun)
  return args
}

export function buildConchCommand(operation: 'install' | 'init' | 'start', input: ConchCommandArgs): string[] {
  const args = ['conch', operation]

  if (operation === 'install') {
    appendFlag(args, '--git', input.git)
  }

  appendFlag(args, '--name', input.name)
  appendFlag(args, '--branch', input.branch)
  appendFlag(args, '--workdir', input.workdir)

  if (operation === 'start') {
    const sources = Array.isArray(input.sources)
      ? input.sources
      : input.sources?.split(',').map((source) => source.trim())
    for (const source of sources || []) {
      if (source) args.push('--sources', source)
    }
  }

  appendBoolean(args, '--dry-run', input.dryRun)
  return args
}

export function buildComposeCommand(modules: string[], composeFile: string, dryRun?: boolean): string[] {
  const args = ['compose', 'add', '--file', composeFile]
  for (const module of modules) args.push('--module', module)
  appendBoolean(args, '--dry-run', dryRun)
  return args
}

export function buildDockerCommand(input: DockerCommandArgs): string[] {
  const args = ['docker', input.path || process.cwd()]
  appendFlag(args, '--file', input.composeFile)
  appendBoolean(args, '--up', input.up)
  appendBoolean(args, '--down', input.down)
  appendFlag(args, '--name', input.name)
  appendFlag(args, '--type', input.type)
  appendBoolean(args, '--dry-run', input.dryRun)
  return args
}

export function buildSyntheaCommand(
  operation: 'generate' | 'upload',
  input: SyntheaCommandArgs & {dataPath?: string},
): string[] {
  const args = ['synthea', operation]

  if (operation === 'generate') {
    appendFlag(args, '--population', input.population?.toString())
    appendFlag(args, '--seed', input.seed?.toString())
  } else {
    appendFlag(args, '--endpoint', input.endpoint)
  }

  appendFlag(args, '--workdir', input.workdir)
  appendBoolean(args, '--dry-run', input.dryRun)
  return args
}

export function buildMimicCommand(input: MimicCommandArgs): string[] {
  const args = ['mimic', input.server]
  appendBoolean(args, '--dry-run', input.dryRun)
  return args
}

export function buildDockerBootstrapCommand(
  bootstrapFile: string,
  container: string | undefined,
  dryRun?: boolean,
): string[] {
  const args = ['docker', 'bootstrap', '--file', bootstrapFile]
  appendFlag(args, '--container', container)
  appendBoolean(args, '--dry-run', dryRun)
  return args
}
