# DSH DHTI Plugin

A DeepSeek Harness (DSH) plugin that provides AI agents with tools to interact with DHTI (Dockerized Health Tech Infrastructure) capabilities.

## Overview

This plugin enables AI agents to:

- Create and manage DHTI elixirs (GenAI backend services)
- Create and manage DHTI conches (OpenMRS frontend modules)
- Orchestrate Docker Compose environments
- Generate and manage synthetic patient data
- Diagnose environment health
- **Execute guided workflows using DHTI skills** (NEW!)

**Status:** ✓ Phase 1-4 Complete (GitHub-Based Skill Integration)
**Version:** 0.1.0
**Build:** ✓ Passing
**Skills:** 3 integrated (conch-generator, elixir-generator, start-dhti)

---

## Key Features

### GitHub-Based Skill Loading (NEW!)

The plugin now fetches DHTI skills directly from GitHub at runtime, making it fully standalone with no local file dependencies:

- **Zero local dependencies** — Skills loaded from `https://raw.githubusercontent.com/dermatologist/dhti/develop/.agents/skills/`
- **Always up-to-date** — Fetches latest skills from the `develop` branch
- **Offline capable** — Skills cached locally in `~/.dhti-cache/skills/` for offline operation
- **Manual refresh** — Use `dhti_refresh_skills` to update without restart

### Integrated Skills

1. **conch-generator** — Guide for creating OpenMRS ESM microfrontends
2. **elixir-generator** — Guide for creating LangServe-based GenAI backend services
3. **start-dhti** — Guide for orchestrating DHTI infrastructure with Docker Compose

### Skill Orchestration Tools (NEW!)

- `dhti_get_skill_documentation` — Get full skill documentation with metadata
- `dhti_refresh_skills` — Force refresh skill cache from GitHub
- `dhti_execute_skill` — Start multi-step skill workflows (async)
- `dhti_get_workflow_status` — Check status of a running workflow
- `dhti_list_workflows` — List all active workflows
- `dhti_wait_for_workflow` — Wait for workflow completion with timeout
- `dhti_validate_skill_prerequisites` — Check environment before skill execution
- `dhti_list_skills` — Enhanced to show GitHub skills with cache status

---

## Table of Contents

- [Installation](#installation)
- [Development](#development)
- [Available Tools](#available-tools)
- [Tool to CLI Command Reference](#tool-to-cli-command-reference)
- [Architecture](#architecture)
- [Security Model](#security-model)
- [Implementation Details](#implementation-details)
- [Flag Formatting Rules](#flag-formatting-rules)

---

## Installation

### Option 1: From Local Path (Development)

```bash
# Navigate to the plugin directory
cd packages/dsh-dhti

# Build the plugin
npm run build

# Install into your DSH profile
dsh plugin add ./packages/dsh-dhti
```

### Option 2: From GitHub

```bash
dsh plugin add https://github.com/dermatologist/dhti/tree/main/packages/dsh-dhti
```

### Option 3: Temporary Testing (Development)

```bash
# Start DSH with plugin patch overlay
npx @deepseek-ai/dsh --profile web --patch ./packages/dsh-dhti/cordis.patch.yml
```

This allows you to test the plugin without permanent installation. Changes require restarting the DSH process.

---

## Development

```bash
# Install dependencies
npm install

# Build
npm run build

# Run tests
npm test

# Watch mode for tests
npm run test:watch

# Clean build
npm run clean
```

---

## Available Tools

### Elixir Management (3 tools)

- `dhti_create_elixir` - Scaffold a new elixir from template
- `dhti_install_elixir` - Install an existing elixir from GitHub or local directory
- `dhti_start_elixir` - Start an elixir in CDS-Hooks sandbox

### Conch Management (3 tools)

- `dhti_install_conch` - Install a conch from GitHub or local directory
- `dhti_init_conch` - Initialize a new conch in a monorepo workspace
- `dhti_start_conch` - Start a conch in OpenMRS

### Environment Management (4 tools)

- `dhti_add_module` - Add Docker Compose modules
- `dhti_start_environment` - Start Docker Compose stack
- `dhti_stop_environment` - Stop and remove Docker Compose stack
- `dhti_build_image` - Build Docker image for elixir/conch

### Data Management (3 tools)

- `dhti_generate_synthea` - Generate synthetic patient data
- `dhti_upload_synthea` - Upload Synthea data to FHIR server
- `dhti_load_mimic` - Load MIMIC-IV Demo dataset

### Utilities (5 tools)

- `dhti_bootstrap_config` - Manage LangServe bootstrap configuration
- `dhti_list_skills` - List DHTI skills from GitHub (enhanced with cache status)
- `dhti_doctor` - Diagnose environment health
- `dhti_get_skill_documentation` - Get full skill documentation (NEW!)
- `dhti_refresh_skills` - Refresh skill cache from GitHub (NEW!)
- `dhti_execute_skill` - Execute multi-step skill workflows (NEW!)
- `dhti_validate_skill_prerequisites` - Validate skill prerequisites (NEW!)

---

## Skill Integration Examples

### Get Skill Documentation

```javascript
// Get full documentation for elixir-generator skill
dhti_get_skill_documentation({
  skillName: 'elixir-generator',
})

// Returns:
// {
//   success: true,
//   skillName: 'elixir-generator',
//   content: 'Full markdown content...',
//   source: 'github',
//   url: 'https://github.com/dermatologist/dhti/develop/.agents/skills/elixir-generator/SKILL.md',
//   metadata: {
//     name: 'Elixir Generator',
//     description: 'Guide for creating LangServe-based GenAI backend services',
//     phases: ['Preflight', 'Environment', 'Planning', 'Implementation', 'Testing', 'Documentation'],
//     tools: ['dhti_create_elixir', 'dhti_install_elixir', 'dhti_start_elixir']
//   }
// }
```

### List All Skills

```javascript
// List all available skills with cache status
dhti_list_skills({})

// Returns:
// {
//   success: true,
//   skills: [
//     {
//       name: 'conch-generator',
//       description: 'Guide for creating OpenMRS ESM microfrontends',
//       source: 'cache',
//       url: 'https://github.com/dermatologist/dhti/develop/.agents/skills/conch-generator/SKILL.md',
//       cached: true,
//       phases: ['Preflight', 'Requirements', 'Scaffolding', 'Adaptation', 'Planning']
//     },
//     // ... more skills
//   ],
//   count: 3
// }
```

### Execute a Skill Workflow

```javascript
// Start a multi-step workflow
dhti_execute_skill({
  skillName: 'elixir-generator',
  phase: 'scaffolding', // optional, runs all phases if omitted
  context: {
    elixirName: 'my-chatbot',
    fhirEndpoint: 'http://localhost:8080/fhir',
  },
})

// Returns:
// {
//   success: true,
//   workflowId: 'workflow-1703097600000-abc123',
//   skillName: 'elixir-generator',
//   phase: 'scaffolding',
//   status: 'in-progress',
//   progress: 0
// }
```

### Monitor Workflow Progress

```javascript
// Get current status of a workflow
dhti_get_workflow_status({
  workflowId: 'workflow-1703097600000-abc123',
})

// Returns:
// {
//   success: true,
//   workflowId: 'workflow-1703097600000-abc123',
//   skillName: 'elixir-generator',
//   status: 'in-progress',
//   progress: 40,
//   steps: [
//     { name: 'Preflight', status: 'completed' },
//     { name: 'Environment', status: 'completed' },
//     { name: 'Planning', status: 'in-progress' },
//     { name: 'Implementation', status: 'pending' }
//   ]
// }
```

### Wait for Workflow Completion

```javascript
// Check workflow status (workflows are guidance-based)
dhti_wait_for_workflow({
  workflowId: 'workflow-1703097600000-abc123',
})

// Returns:
// {
//   success: true,
//   workflowId: 'workflow-1703097600000-abc123',
//   skillName: 'elixir-generator',
//   status: 'pending',
//   progress: 0,
//   steps: [
//     { name: 'Preflight', status: 'pending' },
//     { name: 'Environment', status: 'pending' },
//     { name: 'Planning', status: 'pending' }
//   ],
//   message: 'DHTI skill workflows are guidance-based. Execute each phase manually...'
// }
```

**Note:** DHTI workflows are **guidance-based**, not auto-executing. Each phase must be executed manually using the appropriate `dhti_*` tools. See skill documentation for phase-by-phase guidance.

### List All Workflows

```javascript
// List all active workflows
dhti_list_workflows({})

// Returns:
// {
//   success: true,
//   workflows: [
//     { workflowId: 'workflow-1703097600000-abc123', skillName: 'elixir-generator', progress: 100 },
//     { workflowId: 'workflow-1703097700000-def456', skillName: 'conch-generator', progress: 60 }
//   ],
//   count: 2
// }
```

### Complete Workflow Execution Pattern

```javascript
// 1. Start the workflow (creates workflow tracking)
const startResult = dhti_execute_skill({
  skillName: 'start-dhti',
  context: {
    modules: ['openmrs', 'langserve'],
  },
})

// 2. Check workflow status and get guidance
const status = dhti_get_workflow_status({
  workflowId: startResult.workflowId,
})

// 3. Execute phases manually using appropriate tools
// (See skill documentation for phase-by-phase guidance)
// Example for start-dhti:
// - Use dhti_compose_add to add modules
// - Use dhti_compose_up to start services

// 4. Monitor progress
const updatedStatus = dhti_get_workflow_status({
  workflowId: startResult.workflowId,
})
```

**Important:** DHTI workflows are **guidance-based**. The workflow tracks phases, but you must execute each phase manually using the appropriate `dhti_*` tools. Read the skill documentation for detailed phase-by-phase instructions.

### Refresh Skills

```javascript
// Refresh all skills from GitHub
dhti_refresh_skills({})

// Refresh specific skill
dhti_refresh_skills({
  skillName: 'conch-generator',
})
```

### Validate Prerequisites

```javascript
// Check if environment is ready for a skill
dhti_validate_skill_prerequisites({
  skillName: 'start-dhti',
})

// Returns:
// {
//   success: true,
//   skillName: 'start-dhti',
//   checks: [
//     { name: 'Docker', status: '✓ OK', message: 'Required for all services' },
//     { name: 'Docker Compose', status: '✓ OK', message: 'Required for orchestration' }
//   ],
//   canProceed: true
// }
```

---

## Configuration

### Environment Variables

The plugin supports the following environment variables:

- `DHTI_GITHUB_REPO` - GitHub repository (default: `dermatologist/dhti`)
- `DHTI_GITHUB_BRANCH` - GitHub branch to fetch skills from (default: `develop`)
- `DHTI_SKIP_GITHUB_SKILLS` - Skip GitHub skill fetching (set to `true` for offline mode)
- `DHTI_CACHE_DIR` - Custom cache directory (default: `./.dhti-cache/skills/` in workspace)

### Cache Management

Skills are cached automatically:

- **In-memory cache** — Fast access during plugin session
- **File-based cache** — Persistent in workspace at `./.dhti-cache/skills/`
- **TTL** — 24 hours before cache expires
- **Manual refresh** — Use `dhti_refresh_skills` to update

### Offline Mode

Set `DHTI_SKIP_GITHUB_SKILLS=true` to disable GitHub fetching. The plugin will use cached skills only:

```bash
DHTI_SKIP_GITHUB_SKILLS=true npx @deepseek-ai/dsh --profile web
```

---

## Tool to CLI Command Reference

### Elixir Tools

#### `dhti_create_elixir`

**CLI Command**: `npx dhti-cli elixir init`

```bash
npx dhti-cli elixir init --name <name> [--git <template>] [--branch <branch>] [--workdir <dir>]
```

**Parameters**:

- `name` (required): Elixir name (lowercase alphanumeric and hyphens only)
- `template`: GitHub repo (e.g., org/repo) or local path
- `branch`: Branch for GitHub templates (default: develop)
- `workdir`: Working directory to create the elixir in

---

#### `dhti_install_elixir`

**CLI Command**: `npx dhti-cli elixir install`

```bash
npx dhti-cli elixir install --git <source> --name <name> [--branch <branch>] [--subdirectory <dir>] [--workdir <dir>]
```

**Parameters**:

- `source` (required): GitHub repo or local path
- `name` (required): Installation name
- `branch`: Branch for GitHub repos
- `subdirectory`: Subdirectory in monorepo
- `workdir`: Working directory

---

#### `dhti_start_elixir`

**CLI Command**: `npx dhti-cli elixir start`

```bash
npx dhti-cli elixir start --name <name> [--fhir <endpoint>] [--workdir <dir>]
```

**Parameters**:

- `name` (required): Elixir name
- `fhirEndpoint`: FHIR server URL
- `workdir`: Working directory

---

### Conch Tools

#### `dhti_install_conch`

**CLI Command**: `npx dhti-cli conch install`

```bash
npx dhti-cli conch install --git <source> --name <name> [--branch <branch>] [--workdir <dir>]
```

**Parameters**:

- `source` (required): GitHub repo or local path
- `name` (required): Conch name
- `branch`: Branch for GitHub repos
- `workdir`: Working directory

---

#### `dhti_init_conch`

**CLI Command**: `npx dhti-cli conch init`

```bash
npx dhti-cli conch init --name <name> [--workdir <dir>]
```

**Parameters**:

- `name` (required): Conch name
- `workdir`: Working directory for the monorepo

---

#### `dhti_start_conch`

**CLI Command**: `npx dhti-cli conch start`

```bash
npx dhti-cli conch start --name <name> [--workdir <dir>] [--sources <sources>]
```

**Parameters**:

- `name` (required): Conch name
- `workdir`: Working directory
- `sources`: Sources configuration

---

### Environment Tools

#### `dhti_add_module`

**CLI Command**: `npx dhti-cli compose add`

```bash
npx dhti-cli compose add --module <mod1> --module <mod2> ...
```

**Parameters**:

- `modules`: Object with module names as keys, `true` to enable

**Available Modules**:

- `langserve`, `openmrs`, `ollama`, `redis`, `neo4j`, `langfuse`, `docktor`, `medplum`, `orthanc`

**Example**:

```json
{
  "modules": {
    "langserve": true,
    "openmrs": true
  }
}
```

---

#### `dhti_start_environment`

**CLI Command**: `npx dhti-cli docker up`

```bash
npx dhti-cli docker up [--file <compose-file>]
```

**Parameters**:

- `composeFile`: Path to docker-compose.yml

---

#### `dhti_stop_environment`

**CLI Command**: `npx dhti-cli docker down`

```bash
npx dhti-cli docker down [--file <compose-file>] [--volumes]
```

**Parameters**:

- `composeFile`: Path to docker-compose.yml
- `removeVolumes`: Also remove data volumes

---

#### `dhti_build_image`

**CLI Command**: `npx dhti-cli docker build`

```bash
npx dhti-cli docker build --path <path> --type <type> --name <name> [--tag <tag>]
```

**Parameters**:

- `path` (required): Build context path
- `type` (required): `elixir` or `conch`
- `name` (required): Image name
- `tag`: Image tag (default: `latest`)

---

### Data Tools

#### `dhti_generate_synthea`

**CLI Command**: `npx dhti-cli synthea generate`

```bash
npx dhti-cli synthea generate --population <n> [--demographics <file>] [--seed <n>] [--output <dir>]
```

**Parameters**:

- `population` (required): Number of patients (1-100,000)
- `demographics`: Demographics file path
- `seed`: Random seed for reproducibility
- `outputDir`: Output directory for generated data

---

#### `dhti_upload_synthea`

**CLI Command**: `npx dhti-cli synthea upload`

```bash
npx dhti-cli synthea upload --path <path> [--fhir <endpoint>]
```

**Parameters**:

- `dataPath` (required): Path to Synthea output directory
- `fhirEndpoint`: FHIR server URL

---

#### `dhti_load_mimic`

**CLI Command**: `npx dhti-cli mimic load`

```bash
npx dhti-cli mimic load [--fhir <endpoint>] [--clear]
```

**Parameters**:

- `fhirEndpoint`: FHIR server URL
- `clearExisting`: Clear existing data before loading

---

### Utility Tools

#### `dhti_bootstrap_config`

**CLI Command**: `npx dhti-cli copilot bootstrap`

```bash
npx dhti-cli copilot bootstrap --action <action> [--container <name>]
```

**Parameters**:

- `action` (required): `sync`, `update`, or `create`
- `container`: Container name to copy bootstrap to

---

#### `dhti_list_skills`

**Implementation**: Uses `discoverSkills()` utility (no CLI call)

**Parameters**:

- `workdir`: Directory to search
- `maxSkills`: Maximum skills to return (default: 20)

**Searches**:

- `.agents/skills/`
- `skills/`
- `.agents/`

---

#### `dhti_doctor`

**CLI Command**: `npx dhti-cli docktor check`

```bash
npx dhti-cli docktor check
```

**Parameters**:

- `workdir`: Directory to diagnose
- `checkServices`: Also check running Docker services

---

## Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    DeepSeek Harness (DSH)                   │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │              dsh-dhti Plugin (v0.1.0)                │  │
│  │                                                       │  │
│  │  ┌────────────────────────────────────────────────┐  │  │
│  │  │         Tool Registration (index.ts)           │  │  │
│  │  │  • 15 tools registered via defineTool()       │  │  │
│  │  │  • Proper schema DSL compliance               │  │  │
│  │  │  • Mandatory output schemas + renderers       │  │  │
│  │  └────────────────┬───────────────────────────────┘  │  │
│  │                   │                                   │  │
│  │    ┌──────────────┼──────────────┐                   │  │
│  │    │              │              │                   │  │
│  │    ▼              ▼              ▼                   │  │
│  │  ┌─────────┐  ┌─────────┐  ┌─────────┐             │  │
│  │  │ Elixir  │  │ Conch   │  │ Env     │             │  │
│  │  │ Tools   │  │ Tools   │  │ Tools   │             │  │
│  │  └─────────┘  └─────────┘  └─────────┘             │  │
│  │                                                       │  │
│  │  ┌────────────────────────────────────────────────┐  │  │
│  │  │           Safety Primitives                    │  │  │
│  │  │                                                │  │  │
│  │  │  ┌────────────────┐  ┌────────────────────┐  │  │  │
│  │  │  │ Command Runner │  │  Validation Utils  │  │  │  │
│  │  │  │ • Allowlist    │  │  • Slug validation │  │  │  │
│  │  │  │ • Timeout      │  │  • Population      │  │  │  │
│  │  │  │ • Output cap   │  │  • Path safety     │  │  │  │
│  │  │  │ • No shell     │  │  • Secret blocking │  │  │  │
│  │  │  └────────────────┘  └────────────────────┘  │  │  │
│  │  │                                                │  │  │
│  │  │  ┌─────────────────────────────────────────┐ │  │  │
│  │  │  │    Skill Discovery                      │ │  │  │
│  │  │  │    • Scan .agents/skills/               │ │  │  │
│  │  │  │    • Parse YAML frontmatter             │ │  │  │
│  │  │  │    • Deduplicate + cap at 20            │ │  │  │
│  │  │  └─────────────────────────────────────────┘ │  │  │
│  │  └────────────────────────────────────────────────┘  │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
              ┌────────────────────────┐
              │   DHTI Infrastructure  │
              │  • Docker containers   │
              │  • FHIR servers        │
              │  • LangServe backend   │
              │  • OpenMRS frontend    │
              └────────────────────────┘
```

### Project Structure

```
packages/dsh-dhti/
├── src/
│   ├── index.ts              # Plugin entry point, tool registration
│   └── utils/
│       ├── command-runner.ts # Safe command execution
│       ├── dhti-cli-wrapper.ts # DHTI CLI wrapper
│       ├── skill-discovery.ts # Repository skill discovery
│       └── validation.ts     # Input validation
├── test/
│   └── utils/
│       ├── command-runner.test.ts
│       ├── skill-discovery.test.ts
│       ├── validation.test.ts
│       └── tools/registration.test.ts
├── lib/                      # Build output
├── package.json
├── cordis.patch.yml
├── tsconfig.json
└── README.md
```

---

## Security Model

### Command Execution Safety

- **Allowlisted executables only** (no arbitrary shell execution):
  - `node`, `npm`, `npx`, `docker`, `docker-compose`, `git`, `python`, `python3`, `pip`, `pip3`, `bash`, `sh`
- **Uses `execFile`** (not shell) - no command injection possible
- **Fixed timeout**: 30 seconds default
- **Output bounds**: 5,000 character cap
- **CWD propagation**: Commands run in specified working directory
- **Abort signal support**: Cancellation support for long-running operations

### Path Validation

- **Workspace root validation**: Ensures paths are within workspace
- **Directory traversal prevention**: Blocks `../` and similar patterns
- **Secret path blocking**: Blocks access to `.ssh/`, `.aws/`, `/etc/shadow`, etc.
- **Error sanitization**: Removes paths and secrets from error messages

### Input Validation

- **Elixir slug validation**: `[a-z0-9-]+` pattern only
- **Population bounds**: 1-100,000 range for Synthea
- **Type checking**: All parameters validated against schema

---

## Implementation Details

### Phase 1: Core Infrastructure ✓

1. **Plugin Package Structure**
   - Standalone NodeNext ESM TypeScript build
   - Proper `package.json` with DSH bundle manifest
   - `cordis.patch.yml` for plugin registration
   - Strict TypeScript configuration

2. **Safety Primitives**
   - `command-runner.ts`: Secure command execution
   - `validation.ts`: Input validation utilities
   - `skill-discovery.ts`: Repository skill discovery

3. **Tool Registration**
   - All 15 tools registered with `defineTool`
   - Proper schema DSL compliance
   - Mandatory output schemas with render functions

### Phase 2: Tool Execution ✓

1. **DHTI CLI Integration**
   - All tools execute real `npx dhti-cli` commands
   - No logic reimplemented - thin wrapper pattern
   - Proper flag formatting (boolean, string, array)

2. **Implementation Pattern**

```typescript
async execute(args: any) {
  // 1. Determine working directory
  const workdir = args.workdir || process.cwd()

  // 2. Build flags object from arguments
  const flags: Record<string, string | boolean | string[]> = {
    name: args.name,
  }
  if (args.optionalParam) flags.optional = args.optionalParam

  // 3. Execute via npx dhti-cli
  const result = await runDhtiCli('command', 'operation', flags, {cwd: workdir})

  // 4. Return structured result
  return {
    success: result.success,
    message: result.message,
  }
}
```

### Key Features

- **No Reimplementation**: All logic delegated to `npx dhti-cli`
- **Proper Flag Handling**: Boolean, string, and array flags
- **Error Handling**: Graceful error propagation from CLI
- **Working Directory Management**: Respects `workdir` parameter
- **Skill Discovery Integration**: Uses `discoverSkills()` utility

---

## Flag Formatting Rules

### Boolean Flags

```typescript
{flag: true}   →  --flag
{flag: false}  →  (omitted)
```

### String Flags

```typescript
{name: 'my-elixir'}  →  --name my-elixir
```

### Array Flags

```typescript
{module: ['langserve', 'openmrs']}  →  --module langserve --module openmrs
```

### Optional Flags

```typescript
// Only included if value is provided
{branch: 'develop'}    →  --branch develop
{branch: undefined}    →  (omitted)
{branch: null}         →  (omitted)
{branch: ''}           →  (omitted)
```

---

## Error Handling

All tools return structured results:

### Success

```json
{
  "success": true,
  "message": "Command executed successfully"
  // Tool-specific fields...
}
```

### Failure

```json
{
  "success": false,
  "message": "Error description"
  // Tool-specific error fields...
}
```

---

## Timeout and Output Limits

All CLI commands inherit defaults from `runCommand()`:

- **Timeout**: 30 seconds
- **Output Cap**: 5,000 characters

These can be adjusted in `src/utils/command-runner.ts` if needed.

---

## Build Verification

### DSH Plugin Build

```bash
cd packages/dsh-dhti
npm run build
```

✅ **Success**: `lib/index.js` (28KB) compiled without errors

### Root DHTI CLI Build

```bash
cd ..
npm run build
```

✅ **Success**: Root CLI builds without regressions

---

## Next Steps

### Recommended Actions

1. **Test with DSH Harness**: Load the plugin in a real DSH environment and test tool invocations
2. **Add Integration Tests**: Create tests that verify actual CLI command execution
3. **Add Dry-Run Support**: Implement `--dry-run` flag to preview commands without execution
4. **Enhance Error Messages**: Provide more detailed error context from CLI failures
5. **Add Logging**: Implement optional verbose mode for debugging

### Optional Enhancements

- Parse CLI output for more structured responses
- Add progress indicators for long-running operations
- Implement command caching for idempotent operations
- Add support for CLI command completion/suggestions

---

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests: `npm test`
5. Build: `npm run build`
6. Submit a pull request

---

**Status:** Ready for integration testing with DSH harness
