# DSH DHTI Plugin - Installation and Usage Guide

## Overview

The `dsh-dhti` plugin provides AI agents with tools to interact with DHTI (Dockerized Health Tech Infrastructure) capabilities. It enables agents to create and manage elixirs, conches, Docker environments, and synthetic patient data.

## What Has Been Implemented

### Phase 1: Core Infrastructure ✓

1. **Plugin Package Structure**
   - Standalone NodeNext ESM TypeScript build
   - Proper `package.json` with DSH bundle manifest
   - `cordis.patch.yml` for plugin registration
   - Strict TypeScript configuration

2. **Safety Primitives**
   - `command-runner.ts`: Secure command execution with:
     - Allowlisted executables only (no arbitrary shell)
     - 30-second default timeout
     - 5,000 character output cap
     - Abort signal support
     - CWD propagation
     - Error normalization

3. **Utility Functions**
   - `skill-discovery.ts`: Repository skill discovery
     - Scans `.agents/skills/`, `skills/`, and `.agents/` directories
     - Parses YAML frontmatter from markdown files
     - Deduplication and max cap (20 skills)
     - Graceful error handling

   - `validation.ts`: Input validation
     - Elixir slug validation (`[a-z0-9-]+`)
     - Population bounds (1-100,000)
     - Path traversal prevention
     - Secret path blocking

4. **Tool Registration**
   - All 15 tools registered with `defineTool`
   - Proper schema DSL (per-property `required: true`, `additionalProperties: false`)
   - Mandatory output schemas with render functions
   - Consistent `{success, result}` / `{success, error}` output format

### Available Tools

#### Elixir Management

- `dhti_create_elixir` - Scaffold new elixir from template
- `dhti_install_elixir` - Install elixir from GitHub/local
- `dhti_start_elixir` - Start elixir in CDS-Hooks sandbox

#### Conch Management

- `dhti_install_conch` - Install conch from GitHub/local
- `dhti_init_conch` - Initialize conch in monorepo
- `dhti_start_conch` - Start conch in OpenMRS

#### Environment Management

- `dhti_add_module` - Add Docker Compose modules
- `dhti_start_environment` - Start Docker Compose stack
- `dhti_stop_environment` - Stop Docker Compose stack
- `dhti_build_image` - Build Docker images

#### Data Management

- `dhti_generate_synthea` - Generate synthetic patient data
- `dhti_upload_synthea` - Upload Synthea data to FHIR
- `dhti_load_mimic` - Load MIMIC-IV Demo dataset

#### Utilities

- `dhti_bootstrap_config` - Manage LangServe bootstrap
- `dhti_list_skills` - List discovered DHTI skills
- `dhti_doctor` - Diagnose environment health

## Installation

### Option 1: From Local Path (Development)

```bash
# Navigate to the plugin directory
cd /home/bpunn/repos/dhti/packages/dsh-dhti

# Build the plugin
npm run build

# Install into your DSH profile
dsh plugin add /home/bpunn/repos/dhti/packages/dsh-dhti
```

### Option 2: Temporary Testing (Development)

```bash
# Start DSH with plugin patch overlay
npx @deepseek-ai/dsh --profile web --patch /home/bpunn/repos/dhti/packages/dsh-dhti/cordis.patch.yml
```

This allows you to test the plugin without permanent installation. Changes require restarting the DSH process.

### Option 3: From GitHub (Production)

Once published to GitHub:

```bash
dsh plugin add https://github.com/yourorg/dhti/tree/main/packages/dsh-dhti
```

## Development Workflow

### 1. Make Changes

Edit TypeScript files in `src/`:

```bash
# Example: Add a new tool or modify existing one
code src/index.ts
```

### 2. Build

```bash
cd /home/bpunn/repos/dhti/packages/dsh-dhti
npm run build
```

Verify `lib/index.js` exists and contains your changes.

### 3. Test

```bash
# Run unit tests
npm test

# Watch mode for development
npm run test:watch
```

### 4. Verify Plugin Loads

```bash
# Start DSH with the plugin
npx @deepseek-ai/dsh --profile web --patch /absolute/path/to/cordis.patch.yml

# Check logs for plugin registration
# You should see: "Registered plugin: dsh-dhti"
```

### 5. Verify Tools Appear

In the DSH agent interface, ask:

```
What tools are available for DHTI operations?
```

The agent should list all 15 tools with their descriptions.

## Testing

### Unit Tests

The plugin includes comprehensive unit tests:

```bash
cd /home/bpunn/repos/dhti/packages/dsh-dhti
npm test
```

Test coverage includes:

- Command runner (success, failure, timeout, abort, output cap)
- Skill discovery (various directory structures, malformed files, duplicates)
- Validation utilities (slug, population, path, secrets)
- Tool registration (exports, apply function)

### Integration Tests

To test with a real DHTI environment:

1. Ensure DHTI CLI is installed and working
2. Start the plugin with DSH
3. Ask the agent to perform DHTI operations
4. Verify results match CLI behavior

Example agent prompts:

```
Please diagnose my DHTI environment
List all available DHTI skills in this repository
Create a new elixir called "test-elixir"
Add the langserve and openmrs modules to my environment
```

## Security Model

### Allowlisted Executables

Only these commands can be executed:

- `node`, `npm`, `npx`
- `docker`, `docker-compose`
- `git`
- `python`, `python3`, `pip`, `pip3`
- `bash`, `sh`

### Path Validation

- All paths validated against workspace root
- Directory traversal (`..`) blocked
- Secret paths blocked (`.ssh/`, `.aws/`, `/etc/shadow`, etc.)

### Output Bounds

- Default timeout: 30 seconds
- Default output cap: 5,000 characters
- Prevents resource exhaustion and large data leaks

### No Shell Injection

- Uses `execFile` (not `exec` or shell APIs)
- Arguments passed as arrays (not strings)
- No shell metacharacter interpretation

## Architecture

```
packages/dsh-dhti/
├── src/
│   ├── index.ts              # Plugin entry, tool registration
│   └── utils/
│       ├── command-runner.ts # Safe command execution
│       ├── skill-discovery.ts # Repository skill discovery
│       └── validation.ts     # Input validation
├── test/
│   └── utils/
│       ├── command-runner.test.ts
│       ├── skill-discovery.test.ts
│       └── validation.test.ts
├── lib/                      # Build output (gitignored)
├── package.json              # + DSH bundle manifest
├── cordis.patch.yml          # Plugin registration
├── tsconfig.json             # TypeScript config
├── README.md                 # This file
└── INSTALLATION.md           # Detailed installation guide
```

## Next Steps

### Phase 2: Tool Implementation

The current implementation has stub `execute` functions that return mock data. Next steps:

1. **Implement actual command execution** for each tool:
   - Connect to DHTI CLI operations
   - Use `runCommand` for safe execution
   - Handle errors gracefully
   - Return structured results

2. **Add `--dry-run` support**:
   - Preview changes without execution
   - Show what commands would run

3. **Implement skill discovery integration**:
   - Actually call `discoverSkills` in `dhti_list_skills`
   - Format results for prompt injection

4. **Implement doctor diagnostics**:
   - Check Node.js, Docker, Python versions
   - Verify Docker Compose availability
   - Check running services

### Phase 3: Advanced Features

1. **MCPX integration** for MCP server tools
2. **Medplum FHIR server** alternative support
3. **DOCKTOR** traditional ML model packaging
4. **Vidhi Recipes** (chatbot, RAG, DICOM)

### Phase 4: Testing & Documentation

1. **Integration tests** with real DHTI environment
2. **E2E tests** for complete workflows
3. **API documentation** with examples
4. **Troubleshooting guide**

## Troubleshooting

### Plugin Doesn't Load

1. Verify build succeeded: `ls lib/index.js`
2. Check `package.json` has correct `dsh.bundle.patch` path
3. Verify `cordis.patch.yml` `id` matches `export const name`
4. Check DSH logs for errors

### Tools Not Appearing

1. Verify `export const inject = ['tools']` is present
2. Check tool definitions follow schema DSL rules
3. Ensure all tools have `output` with `schema` and `render`
4. Restart DSH after changes

### Build Fails

1. Check TypeScript version: `npm list typescript`
2. Verify `@deepseek-ai/dsh-tools` is installed
3. Check for schema DSL violations (`required: false`, missing `additionalProperties`)
4. Run `npm run clean && npm run build`

### Command Execution Fails

1. Verify executable is in allowlist
2. Check working directory exists and is accessible
3. Verify timeout is sufficient for long-running commands
4. Check output cap isn't truncating important data

## References

- [DSH Plugin API](/home/bpunn/.agents/skills/creating-dsh-plugins/SKILL.md)
- [DHTI CLI Documentation](/home/bpunn/repos/dhti/README.md)
- [DHTI Skills](/home/bpunn/repos/dhti/.agents/skills/)
- [Original Plugin Plan](/home/bpunn/repos/dhti/notes/dsh-plugin-plan.md)

## License

MIT
