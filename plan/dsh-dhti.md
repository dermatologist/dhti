# DHTI DeepSeek Harness Plugin Implementation Plan

## Project

**Name:** dsh-dhti

**Purpose:** Provide a DeepSeek Harness (DSH) plugin that exposes DHTI capabilities as agent-native tools, injects DHTI awareness into agent reasoning, and safely enables execution of DHTI workflows from inside DeepSeek Harness.

This plugin is a **Cordis module** and must follow the official DSH plugin architecture.

The plugin is NOT a generic CLI wrapper.

The plugin MUST:

- inject the `agents` service
- register DHTI tools
- inject DHTI context into agent sessions
- enforce workspace guardrails
- discover local DHTI skills
- support cancellation through `toolCtx.signal`
- execute commands through `execFile()`
- operate within the user's active repository

---

# Primary Goals

Allow a DSH agent to naturally execute DHTI workflows.

Examples:

### Example 1

User:

```text
Create a new healthcare elixir for diabetes management.
```

Agent:

```text
Calls dhti_create_elixir
```

---

### Example 2

User:

```text
Generate synthetic patient records for testing.
```

Agent:

```text
Calls dhti_generate_synthea
```

---

### Example 3

User:

```text
What DHTI capabilities are available in this repository?
```

Agent:

```text
Calls dhti_list_skills
```

---

# Repository Structure

Create:

```text
packages/
└── dsh-dhti/
    ├── package.json
    ├── tsconfig.json
    ├── cordis.patch.yml
    ├── README.md
    ├── src/
    │   ├── index.ts
    │   ├── types.ts
    │   ├── config.ts
    │   ├── command-runner.ts
    │   ├── skill-discovery.ts
    │   ├── prompt-context.ts
    │   ├── guards.ts
    │   ├── diagnostics.ts
    │   └── tools/
    │       ├── create-elixir.ts
    │       ├── start-environment.ts
    │       ├── generate-synthea.ts
    │       ├── list-skills.ts
    │       └── doctor.ts
    ├── tests/
    │   ├── unit/
    │   ├── integration/
    │   └── fixtures/
    └── dist/
```

---

# Package Manifest

Generate:

```json
{
  "name": "dsh-dhti",
  "version": "0.1.0",
  "type": "module",
  "main": "./dist/index.js",
  "dsh": {
    "plugin": {
      "entry": "./dist/index.js"
    }
  },
  "peerDependencies": {
    "@deepseek-ai/cordis": "*",
    "zod": "^3.23.0"
  }
}
```

Must conform to DSH plugin requirements.

---

# Core Plugin Entry

File:

```text
src/index.ts
```

Must export:

```ts
export const name = "dsh-dhti"
export const inject = ["agents"]

export function apply(ctx, config) {
}
```

Plugin registration logic belongs here.

---

# Configuration

## Configuration Interface

```ts
export interface Config {
  timeoutMs?: number
  maxOutputLength?: number
  enableSkillDiscovery?: boolean
}
```

Default values:

```ts
timeoutMs: 30000
maxOutputLength: 5000
enableSkillDiscovery: true
```

---

# Command Runner

## Purpose

Centralized process execution.

No tool may call:

```ts
exec()
spawn()
```

directly.

All execution must flow through:

```ts
runCommand(...)
```

inside:

```text
command-runner.ts
```

---

## Requirements

Use:

```ts
execFile()
```

only.

Always pass:

```ts
cwd: toolCtx.cwd
signal: toolCtx.signal
```

Example:

```ts
execFile(
  "dhti",
  args,
  {
    cwd: toolCtx.cwd,
    signal: toolCtx.signal,
    timeout
  }
)
```

---

## Security

Never invoke:

```ts
bash
sh
zsh
cmd
powershell
```

Never concatenate user-generated command strings.

Arguments must always remain structured arrays.

---

# Skill Discovery

## Purpose

Discover local DHTI skills and expose repository capabilities to the agent.

---

## Search Locations

Scan recursively:

```text
.agents/
.agents/skills/
skills/
```

Supported files:

```text
AGENTS.md
SKILL.md
*.md
```

---

## Extract

For each discovered skill:

```json
{
  "name": "...",
  "description": "...",
  "path": "..."
}
```

---

## Output

Return compact metadata.

Avoid returning entire markdown files.

---

# Agent Context Injection

## Purpose

Help the model understand DHTI capabilities before tool selection.

---

## Lifecycle Hook

Register:

```ts
ctx.on("agent/before-run")
```

---

## Inject Context

Inject guidance similar to:

```text
This repository contains DHTI.

Prefer DHTI-native workflows for:

- healthcare agents
- elixirs
- synthetic healthcare datasets
- environment startup
- DHTI automation

Use dhti_list_skills when uncertain.

Use DHTI tools instead of inventing custom workflows when appropriate.
```

---

## Dynamic Context

When skill discovery is enabled:

Inject:

```text
Detected DHTI skills:

- create-elixir
- start-dhti
- ...
```

Keep concise.

Maximum:

```text
20 skills
```

in prompt context.

---

# Tool Registration

All tools must be registered via:

```ts
ctx.agents.registerTool(...)
```

All tools must define:

- name
- description
- zod schema
- execute()

---

# Tool 1: dhti_create_elixir

## Description

Create a new DHTI elixir.

---

## Schema

```ts
z.object({
  name: z.string()
    .describe("Name of the new DHTI elixir"),
  description: z.string()
    .optional()
    .describe("Optional description")
})
```

---

## Execution

Invoke:

```bash
dhti create-elixir
```

or current DHTI CLI equivalent.

---

## Validation

Allowed:

```text
a-z
0-9
-
```

Reject:

```text
spaces
shell metacharacters
path separators
```

---

# Tool 2: dhti_start_environment

## Description

Start DHTI development environment.

---

## Schema

```ts
z.object({})
```

---

## Execution

Invoke:

```bash
dhti start
```

or DHTI equivalent.

---

## Output

Return compact status.

Never return raw docker logs.

---

# Tool 3: dhti_generate_synthea

## Schema

```ts
z.object({
  population: z.number()
    .int()
    .min(1)
    .max(100000)
})
```

---

## Execution

Invoke current DHTI Synthea workflow.

---

## Output

Return:

```json
{
  "success": true,
  "population": 1000
}
```

Do not return generated records.

---

# Tool 4: dhti_list_skills

## Description

Return discovered DHTI skills.

---

## Schema

```ts
z.object({})
```

---

## Output

```json
{
  "count": 12,
  "skills": [...]
}
```

---

# Tool 5: dhti_doctor

## Purpose

Health and installation diagnostics.

---

## Checks

Verify:

```text
DHTI CLI available
Skill folders accessible
Required files exist
```

---

## Output

```json
{
  "success": true,
  "dhtiCli": true,
  "skillsFound": 13
}
```

---

# Guardrails

Register:

```ts
ctx.on("agent/before-tool-call")
```

---

# Blocked Patterns

Reject:

```text
;
|
&
`
$(
```

Reject:

```text
../
..\

```

Reject absolute paths outside workspace.

---

# Blocked Files

Reject access to:

```text
.env
.env.*
secrets.*
id_rsa
id_ed25519
```

unless explicitly approved by future policies.

---

# Output Management

Maximum output size:

```text
5000 characters
```

If larger:

```text
truncate
```

Return summary.

---

# Error Handling

Every tool returns:

## Success

```json
{
  "success": true,
  "result": {}
}
```

## Failure

```json
{
  "success": false,
  "error": "message"
}
```

Never throw raw stack traces to agent output.

---

# Installer Command

Add to DHTI:

```bash
dhti install-dsh
```

---

# Responsibilities

Verify:

```text
DSH available
Plugin build exists
Patch file generated
```

---

# Generate

Create:

```text
.dhti/dsh/cordis.patch.yml
```

Example:

```yaml
plugins:
  /absolute/path/to/packages/dsh-dhti:
    timeoutMs: 30000
```

---

# Installer Output

Print:

```bash
dsh web --patch .dhti/dsh/cordis.patch.yml
```

for temporary testing.

Print:

```bash
dsh plugin add packages/dsh-dhti
```

for permanent installation.

Do not automatically alter user profiles.

---

# Testing

## Unit Tests

### Tool Registration

Verify:

```text
all tools registered
```

---

### Validation Tests

Verify rejection of:

```text
foo;rm -rf /
```

```text
../../../etc/passwd
```

```text
$(curl evil)
```

---

### Command Runner

Verify:

```text
successful execution
timeout
abort signal
stderr handling
non-zero exit codes
```

---

### Skill Discovery

Verify:

```text
nested skills
duplicate skills
empty folders
malformed files
```

---

# Integration Tests

Create fixture repositories containing:

```text
.agents/
skills/
```

Verify:

```text
dhti_list_skills
```

returns expected metadata.

Verify:

```text
agent/before-run
```

injects dynamic context.

Verify:

```text
agent/before-tool-call
```

blocks forbidden arguments.

---

# Documentation

Provide:

## Installation

## Local Development

## Testing

## Available Tools

## Security Model

## Troubleshooting

## Architecture

---

# Future Extension Points

Define interfaces but do not implement:

```ts
dhti_create_conch()
dhti_start_openmrs()
dhti_deploy_medplum()
dhti_create_mcp_tool()
dhti_run_skill()
```

These should follow the same DSH tool registration pattern.

---

# Definition of Done

- Plugin compiles successfully.
- DSH loads plugin successfully.
- All tools register correctly.
- Tool schemas are documented.
- Skill discovery works.
- Context injection works.
- Guardrails work.
- Integration tests pass.
- Installer command works.
- Documentation complete.
- No shell injection opportunities exist.
- Commands respect toolCtx.cwd.
- Commands respect toolCtx.signal.