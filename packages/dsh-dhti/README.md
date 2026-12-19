# DSH DHTI Plugin

A DeepSeek Harness (DSH) plugin that provides AI agents with tools to interact with DHTI (Dockerized Health Tech Infrastructure) capabilities.

## Overview

This plugin enables AI agents to:

- Create and manage DHTI elixirs (GenAI backend services)
- Create and manage DHTI conches (OpenMRS frontend modules)
- Orchestrate Docker Compose environments
- Generate and manage synthetic patient data
- Diagnose environment health

## Installation

### From GitHub

```bash
dsh plugin add https://github.com/yourorg/dhti/tree/main/packages/dsh-dhti
```

### From Local Path (Development)

```bash
dsh plugin add /path/to/packages/dsh-dhti
```

### Temporary Testing (Development)

```bash
npx @deepseek-ai/dsh --profile web --patch /absolute/path/to/packages/dsh-dhti/cordis.patch.yml
```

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
```

## Available Tools

### Elixir Management

- `dhti_create_elixir` - Scaffold a new elixir from template
- `dhti_install_elixir` - Install an existing elixir from GitHub or local directory
- `dhti_start_elixir` - Start an elixir in CDS-Hooks sandbox

### Conch Management

- `dhti_install_conch` - Install a conch from GitHub or local directory
- `dhti_init_conch` - Initialize a new conch in a monorepo workspace
- `dhti_start_conch` - Start a conch in OpenMRS

### Environment Management

- `dhti_add_module` - Add Docker Compose modules
- `dhti_start_environment` - Start Docker Compose stack
- `dhti_stop_environment` - Stop and remove Docker Compose stack
- `dhti_build_image` - Build Docker image for elixir/conch

### Data Management

- `dhti_generate_synthea` - Generate synthetic patient data
- `dhti_upload_synthea` - Upload Synthea data to FHIR server
- `dhti_load_mimic` - Load MIMIC-IV Demo dataset

### Utilities

- `dhti_bootstrap_config` - Manage LangServe bootstrap configuration
- `dhti_list_skills` - List discovered DHTI skills
- `dhti_doctor` - Diagnose environment health

## Security Model

- All commands use allowlisted executables only (no arbitrary shell execution)
- Fixed timeout (30s) and output bounds (5,000 chars)
- Workspace root and path validation
- Blocked secret-path checks
- Cancellation support via signals

## Architecture

```
packages/dsh-dhti/
├── src/
│   ├── index.ts          # Plugin entry point, tool registration
│   ├── tools/            # Tool implementations
│   │   ├── elixir.ts     # Elixir management tools
│   │   ├── conch.ts      # Conch management tools
│   │   ├── environment.ts # Docker/compose tools
│   │   ├── data.ts       # Synthea/MIMIC tools
│   │   └── utilities.ts  # Doctor, list_skills tools
│   └── utils/            # Shared utilities
│       ├── command-runner.ts  # Safe command execution
│       ├── skill-discovery.ts # Repository skill discovery
│       └── validation.ts      # Input validation
├── test/
│   ├── tools/            # Tool tests
│   └── utils/            # Utility tests
├── package.json
├── cordis.patch.yml
├── tsconfig.json
└── README.md
```

## License

MIT
