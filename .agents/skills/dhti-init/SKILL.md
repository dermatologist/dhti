---
name: dhti-init
description: >
  Initialize a DHTI project by resolving its writable workspace, Compose file, Docker cache, npm cache, required tooling, and service modules. Use for new DHTI setups or missing docker-compose.yml/workspace configuration.
license: Apache-2.0
compatibility: Requires Node.js >= 18 and Docker Compose for runtime workflows; works on Linux, macOS, and Windows.
metadata:
  author: Bell Eapen
  version: '1.0.0'
# Optional: Pre-approve scoped tools (supported by Claude Code & OpenClaw; ignored elsewhere)
# allowed-tools: Read Write Glob Grep Bash(git:*)
---

# Initializes new DHTI project

The starting point for all DHTI based tasks setting up the project folder structure and configuration file (docker-compose.yml).

For a complete install-to-run sequence, including customization, Docker build, runtime bootstrap, and cleanup, follow [WORKED_EXAMPLE.md](WORKED_EXAMPLE.md). Use it as the scenario template and keep path and name values explicit.

## When to Activate

- **Trigger on:**
  - New project creation
  - Project folder structure missing or incomplete
  - Configuration files not present or outdated
  - Starting a new DHTI-based task that requires a clean project setup

## Inputs & Prerequisites

- Confirm that a writable directory path is provided for project initialization.
- Derive `WORKDIR` and `COMPOSE_FILE` using [PREFLIGHT.md](PREFLIGHT.md).
- If a path is missing, ask the user for a writable path before running any commands.

## Workflow

Follow these steps in order:

1. **Run Preflight:** Apply [PREFLIGHT.md](PREFLIGHT.md), establish an absolute `WORKDIR` and `COMPOSE_FILE`, and verify writable npm/Docker directories.
2. **Check for Existing Files:** If `$COMPOSE_FILE` or other critical files exist, confirm whether to overwrite or merge before changes.
3. **Check if dhti-cli is Installed:** Verify `dhti-cli` with `npm_config_cache="$NPM_CONFIG_CACHE" npx --no-install dhti-cli --help`.
4. **Install dhti-cli (If Needed):** If not installed, use the scoped cache pattern:
   ```bash
   npm_config_cache="$NPM_CONFIG_CACHE" npm install dhti-cli && npm_config_cache="$NPM_CONFIG_CACHE" npx --no-install dhti-cli
   ```
   This installs dhti-cli locally in the workspace with a scoped cache directory.
5. **Initialize Project:** Dry-run, then run `npx --no-install dhti-cli compose add -f "$COMPOSE_FILE" -m langserve --dry-run` and without `--dry-run`.
6. **Add optional services:** For each requested service, dry-run and then run `npx --no-install dhti-cli compose add -f "$COMPOSE_FILE" -m <service>`.
7. **Verify Configuration:** Run `npx --no-install dhti-cli compose read -f "$COMPOSE_FILE"` and `docker compose -f "$COMPOSE_FILE" config`.
8. **Create a workspace directory:** If not already present, create a `workspace` directory in the project root for storing project-specific files and configurations.
9. **Pass information to next skill:** If the project is successfully initialized, pass the list of services added to the next skill in the workflow for further processing.

## Guardrails & Gotchas

- **Strict boundaries:** Do not work outside the project directory unless explicitly instructed by the user.
- **Security:** Never hardcode credentials, print environment secrets, or run unscoped shell commands.

## Output Format

Return the result using this exact structure:

```markdown
### Summary

- **Status:** [Pass / Needs Changes]

### Details

1. **Services added**
   - List of services added (e.g., langserve, openmrs, ollama, etc.)
2. **Workflow directory structure**
   - List of directories and files created (e.g., docker-compose.yml, workspace/)
```

## Validation Checklist

Before finishing, verify:

- [ ] All relative file references resolved cleanly.
- [ ] Output strictly matches the requested template and constraints.
- [ ] No temporary files or unintended edits were left behind.
