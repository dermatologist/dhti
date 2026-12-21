---
name: dhti-init
description: >
  Initializes a new DHTI project with the required configuration files. Ensures that the project adheres to best practices and is ready for development. Use as a starting point ALWAYS for any DHTI based tasks.
license: Apache-2.0
compatibility: Requires node.js >= 14 and is compatible with Linux, macOS, and Windows environments.
metadata:
  author: Bell Eapen
  version: '1.0.0'
# Optional: Pre-approve scoped tools (supported by Claude Code & OpenClaw; ignored elsewhere)
# allowed-tools: Read Write Glob Grep Bash(git:*)
---

# Initializes new DHTI project

The starting point for all DHTI based tasks setting up the project folder structure and configuration file (docker-compose.yml)

## When to Activate

- **Trigger on:**
  - New project creation
  - Project folder structure missing or incomplete
  - Configuration files not present or outdated
  - Starting a new DHTI-based task that requires a clean project setup

## Inputs & Prerequisites

- Confirm that a directory path with write permissions is provided for project initialization as part of the context.
- If missing, ask the user for a directory path before running any commands.

## Workflow

Follow these steps in order:

1. **Inspect Context:** Read dhti/docker-compose.yml directory using relative paths from the project root.
2. **Check for Existing Files:** If `docker-compose.yml` or other critical files exist, prompt the user to confirm overwriting or merging changes.
3. **Check if dhti-cli is Installed:** Verify that `dhti-cli` is installed and accessible in the environment. (e.g. `npx --no-install dhti-cli --help` or `dhti-cli --help` should return usage information.)
4. **Install dhti-cli (If Needed):** If not installed, use the scoped installation pattern to avoid sandbox issues:
   ```bash
   npm_config_cache="$PWD/.npm-cache" npm install dhti-cli && npx --no-install dhti-cli
   ```
   This installs dhti-cli locally in the workspace with a scoped cache directory.
5. **Initialize Project:** Run `npx --no-install dhti-cli add -m langserve` in the project directory to set up basic docker-compose.yml with only langserve service.
6. **Add optional services:** If the user specifies additional services (e.g., langserve, openmrs, ollama, langfuse, cqlFhir, redis, neo4j, mcpFhir, mcpx and docktor), run `npx --no-install dhti-cli add -m <service>` for each service.
7. **Verify Configuration:** After adding services, validate the `docker-compose.yml` file for correctness and completeness using `npx --no-install dhti-cli compose read` command.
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
