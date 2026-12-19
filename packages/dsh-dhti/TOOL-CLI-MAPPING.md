# DSH DHTI Plugin - Tool to CLI Command Reference

This document maps each DSH tool to its corresponding DHTI CLI command.

## Elixir Tools

### `dhti_create_elixir`

**CLI Command**: `npx dhti-cli elixir init`

```bash
npx dhti-cli elixir init --name <name> [--git <template>] [--branch <branch>] [--workdir <dir>]
```

**Parameters**:

- `name` (required): Elixir name
- `template`: GitHub repo or local path
- `branch`: Branch for GitHub templates
- `workdir`: Working directory

---

### `dhti_install_elixir`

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

### `dhti_start_elixir`

**CLI Command**: `npx dhti-cli elixir start`

```bash
npx dhti-cli elixir start --name <name> [--fhir <endpoint>] [--workdir <dir>]
```

**Parameters**:

- `name` (required): Elixir name
- `fhirEndpoint`: FHIR server URL
- `workdir`: Working directory

---

## Conch Tools

### `dhti_install_conch`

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

### `dhti_init_conch`

**CLI Command**: `npx dhti-cli conch init`

```bash
npx dhti-cli conch init --name <name> [--workdir <dir>]
```

**Parameters**:

- `name` (required): Conch name
- `workdir`: Working directory

---

### `dhti_start_conch`

**CLI Command**: `npx dhti-cli conch start`

```bash
npx dhti-cli conch start --name <name> [--workdir <dir>] [--sources <sources>]
```

**Parameters**:

- `name` (required): Conch name
- `workdir`: Working directory
- `sources`: Sources configuration

---

## Environment Tools

### `dhti_add_module`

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

### `dhti_start_environment`

**CLI Command**: `npx dhti-cli docker up`

```bash
npx dhti-cli docker up [--file <compose-file>]
```

**Parameters**:

- `composeFile`: Path to docker-compose.yml

---

### `dhti_stop_environment`

**CLI Command**: `npx dhti-cli docker down`

```bash
npx dhti-cli docker down [--file <compose-file>] [--volumes]
```

**Parameters**:

- `composeFile`: Path to docker-compose.yml
- `removeVolumes`: Also remove data volumes

---

### `dhti_build_image`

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

## Data Tools

### `dhti_generate_synthea`

**CLI Command**: `npx dhti-cli synthea generate`

```bash
npx dhti-cli synthea generate --population <n> [--demographics <file>] [--seed <n>] [--output <dir>]
```

**Parameters**:

- `population` (required): Number of patients (1-100,000)
- `demographics`: Demographics file path
- `seed`: Random seed
- `outputDir`: Output directory

---

### `dhti_upload_synthea`

**CLI Command**: `npx dhti-cli synthea upload`

```bash
npx dhti-cli synthea upload --path <path> [--fhir <endpoint>]
```

**Parameters**:

- `dataPath` (required): Path to Synthea output
- `fhirEndpoint`: FHIR server URL

---

### `dhti_load_mimic`

**CLI Command**: `npx dhti-cli mimic load`

```bash
npx dhti-cli mimic load [--fhir <endpoint>] [--clear]
```

**Parameters**:

- `fhirEndpoint`: FHIR server URL
- `clearExisting`: Clear existing data first

---

## Utility Tools

### `dhti_bootstrap_config`

**CLI Command**: `npx dhti-cli copilot bootstrap`

```bash
npx dhti-cli copilot bootstrap --action <action> [--container <name>]
```

**Parameters**:

- `action` (required): `sync`, `update`, or `create`
- `container`: Container name

---

### `dhti_list_skills`

**Implementation**: Uses `discoverSkills()` utility (no CLI call)

**Parameters**:

- `workdir`: Directory to search
- `maxSkills`: Maximum skills to return (default: 20)

**Searches**:

- `.agents/skills/`
- `skills/`
- `.agents/`

---

### `dhti_doctor`

**CLI Command**: `npx dhti-cli docktor check`

```bash
npx dhti-cli docktor check
```

**Parameters**:

- `workdir`: Directory to diagnose
- `checkServices`: Also check running services

---

## Flag Formatting Rules

### Boolean Flags

```typescript
{flag: true}  →  --flag
{flag: false} →  (omitted)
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
{branch: 'develop'}  →  --branch develop
{branch: undefined}  →  (omitted)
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

## Working Directory

All tools respect the `workdir` parameter:

- If provided: Uses specified directory
- If omitted: Uses `process.cwd()`

The working directory is passed to the command execution context.

---

## Timeout and Output Limits

All CLI commands inherit defaults from `runCommand()`:

- **Timeout**: 30 seconds
- **Output Cap**: 5,000 characters

These can be adjusted in `src/utils/command-runner.ts` if needed.
