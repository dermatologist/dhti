---
name: start-dhti
description: >
  Install or rebuild DHTI infrastructure, elixirs, conches, CDS Hooks, FHIR, or OpenMRS environments. Use for Compose orchestration, Docker lifecycle, runtime bootstrap, health checks, dev sync, and start-failure diagnosis.
license: Apache-2.0
compatibility: Requires Node.js >= 18.0.0, npm, and Docker. Compatible with Linux, macOS, and Windows environments.
metadata:
  author: Bell Eapen
  version: '1.0.0'
---

# Orchestrates DHTI infrastructure, elixirs, and conches

Installs and starts development environments for testing and prototyping GenAI healthcare applications using Docker Compose orchestration.

Use [the canonical worked example](../dhti-init/WORKED_EXAMPLE.md) for an executable install/build/run sequence. Use this skill to apply and verify that sequence, not to invent alternate CLI forms.

## When to Activate

- **Trigger on:**
  - Installing elixirs or conches produced by other DHTI skills
  - Starting a development environment for testing
  - Orchestrating Docker infrastructure for DHTI applications
  - User requests to start, run, or deploy DHTI infrastructure
  - Need to test elixir/conch integration with full infrastructure

- **Do NOT use when:**
  - Creating new elixirs — use `elixir-generator` skill instead
  - Creating new conches — use `conch-generator` skill instead
  - Modifying existing elixirs — use `elixir-update` skill instead
  - Modifying existing conches — use `conch-update` skill instead
  - Initializing project structure — use `dhti-init` skill instead

## Inputs & Prerequisites

- **Required:**
  - Project initialized with docker-compose.yml (use `dhti-init` skill if not)
  - Elixir package path (if installing elixir): `$ELIXIR_SOURCE`, resolved through [PREFLIGHT.md](../dhti-init/PREFLIGHT.md)
  - Conch package path (if installing conch): `WORKSPACE/openmrs-esm-dhti/packages/<name>/`
  - Node.js >= 18.0.0 installed (`node --version`)
  - Docker running (`docker ps`)
  - dhti-cli accessible (`npx --no-install dhti-cli --help`)
- **Optional:**
  - Explicit compose file path derived by [PREFLIGHT.md](../dhti-init/PREFLIGHT.md)
  - Custom image tag (default: `dhti/genai-test:1.0`)
  - Additional modules (ollama, langfuse, redis, neo4j, cqlFhir, mcpFhir, mcpx, docktor)
- **If missing:**
  - If project not initialized, use `dhti-init` skill first
  - If elixir/conch doesn't exist, use appropriate generator skill first
  - For sandboxed environments:

    ```bash
    # Install dhti-cli with scoped cache
    npm_config_cache="$NPM_CONFIG_CACHE" npm install -D dhti-cli

    # Set up Docker config in workspace (required for Docker builds)
    mkdir -p .docker-tmp
    export DOCKER_CONFIG="$(pwd)/.docker-tmp"
    ```

## Workflow

Follow these steps in order:

1. **Run Preflight:** Apply [PREFLIGHT.md](../dhti-init/PREFLIGHT.md). Establish one absolute `WORKDIR`, `COMPOSE_FILE`, `ELIXIR_ROOT`, and `DOCKER_CONFIG`; never mix them with defaults.

   ```bash
   node --version
   npm --version
   npx --no-install dhti-cli --help
   docker --version
   docker compose version
   docker ps

   # For sandboxed environments, ensure Docker config is set
   mkdir -p .docker-tmp && export DOCKER_CONFIG="$(pwd)/.docker-tmp"
   ```

2. **Determine Target Profile:**
   - **OpenMRS conch:** Compose `langserve` and `openmrs`, start OpenMRS dev server
   - **CDS Hooks elixir:** Compose `langserve`, start CDS Hooks sandbox
   - **Infrastructure only:** Compose only requested modules
   - **Both elixir and conch:** Compose `langserve` and `openmrs`, install both

3. **Run Dry-Run Commands:**

   ```bash
   npx --no-install dhti-cli compose add -f "$COMPOSE_FILE" -m langserve -m openmrs --dry-run
   npx --no-install dhti-cli elixir install -w "$WORKDIR" -l "$ELIXIR_SOURCE" -n <route-slug> --dry-run
   npx --no-install dhti-cli conch install -w "$WORKDIR" -l <conch-path> -n <conch-name> --dry-run
   DOCKER_CONFIG="$DOCKER_CONFIG" npx --no-install dhti-cli docker -f "$COMPOSE_FILE" -n <image-tag> -t elixir "$ELIXIR_ROOT" --dry-run
   DOCKER_CONFIG="$DOCKER_CONFIG" npx --no-install dhti-cli docker -f "$COMPOSE_FILE" -u --dry-run
   ```

4. **Configure Docker Compose:**
   - For OpenMRS or combined setup:
     ```bash
     npx --no-install dhti-cli compose add -f "$COMPOSE_FILE" -m langserve -m openmrs
     ```
   - For elixir/CDS Hooks-only:
     ```bash
     npx --no-install dhti-cli compose add -f "$COMPOSE_FILE" -m langserve
     ```
   - Add supporting modules as needed:
     - `-m ollama`: local LLM and web UI
     - `-m langfuse`: monitoring
     - `-m redis`: Redis and Redis Commander
     - `-m neo4j`: Neo4j and graph utilities
     - `-m cqlFhir`: CQL/FHIR services
     - `-m mcpFhir`: MCP FHIR service
     - `-m mcpx` or `-m docktor`: MCP/Docktor tooling
   - Verify configuration:
     ```bash
     npx --no-install dhti-cli compose read -f "$COMPOSE_FILE"
     docker compose -f "$COMPOSE_FILE" config
     ```

5. **Install Elixir (if applicable):**
   - Verify package contains `pyproject.toml` and `src/dhti_elixir_<name>/`
   - Install from absolute path:
     ```bash
     npx --no-install dhti-cli elixir install -w "$WORKDIR" -l "$ELIXIR_SOURCE" -n <route-slug>
     ```
   - Build and register image (with Docker config for sandboxed environments):
     ```bash
     DOCKER_CONFIG="$DOCKER_CONFIG" npx --no-install dhti-cli docker -f "$COMPOSE_FILE" -n dhti/genai-test:1.0 -t elixir "$ELIXIR_ROOT"
     ```

6. **Install Conch (if applicable):**
   - For new monorepo:
     ```bash
     npx --no-install dhti-cli conch init -w <workspace> -n <conch-name>
     ```
   - For existing package:
     ```bash
     npx --no-install dhti-cli conch install -l <conch-path> -n <conch-name> -w <workspace>
     ```

7. **Start All Services:**

   ```bash
   DOCKER_CONFIG="$DOCKER_CONFIG" npx --no-install dhti-cli docker -f "$COMPOSE_FILE" -u
   ```

8. **Start Application Profile:**
   - **OpenMRS Profile:**

     ```bash
     npx --no-install dhti-cli conch start -l <workspace>/openmrs-esm-dhti -s packages/<conch-name>
     ```

     - Access via gateway: `http://localhost/openmrs/spa/home`
     - Direct frontend: `http://localhost:8003/openmrs/spa/home`
     - Credentials: `admin` / `Admin123`

   - **CDS Hooks Profile:**

     ```bash
     npm_config_cache="$NPM_CONFIG_CACHE" npx --no-install dhti-cli elixir start -w "$WORKDIR" -n <route-slug>
     ```

     - Capture the `Application link` URL and provide to user

9. **Verify CDS and FHIR:**
   - Verify discovery: `curl --fail http://localhost:8001/langserve/<route-slug>/cds-services`
   - The discovery key must be `<route-slug>_cds_hook_discovery`; a generic or full-module-name key is wrong unless the route is actually that name.
   - For FHIR, set `-f <url>` on `elixir start` or set `langserve.environment.FHIR_BASE_URL` in Compose, then restart LangServe.
   - Inspect `docker inspect dhti-langserve-1` or `docker compose exec langserve env` for `FHIR_BASE_URL`.
   - Accept success only after Compose, container, `di["fhir_base_url"]`, and a non-sensitive metadata/resource request agree.
   - The shared bootstrap loads after package bootstrap and may overwrite package values; do not report success unless runtime behavior reflects the intended configuration.

10. **Verify Health:**

```bash
curl --fail --retry 30 --retry-delay 2 http://localhost:8001/docs
curl --fail --retry 30 --retry-delay 2 http://localhost:8001/langserve/<route-slug>/cds-services
curl --fail --retry 30 --retry-delay 2 http://localhost:8003/openmrs/spa/
docker compose -f "$COMPOSE_FILE" ps
```

- Report success only after endpoints respond and containers are healthy

11. **Choose Update Mode:**

| Change                                                        | Action                                                                        |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Python source module                                          | `elixir dev`                                                                  |
| Package `bootstrap.py` only                                   | Copy the bootstrap to the container, or rebuild if package changes require it |
| `pyproject.toml`, dependencies, Dockerfile, or package layout | Rebuild the elixir image                                                      |
| Conch source                                                  | Rebuild the conch image; no conch dev command exists                          |

    - Elixir source module changes use dev sync:
      ```bash
      npx --no-install dhti-cli elixir dev -w "$WORKDIR" -d <elixir-path> -n <route-slug> -c dhti-langserve-1
      ```
    - Update runtime bootstrap:
      ```bash
      npx --no-install dhti-cli docker bootstrap -f <elixir-path>/bootstrap.py -c dhti-langserve-1
      ```
    - For conch changes, rebuild image (with Docker config for sandboxed environments):
      ```bash
      DOCKER_CONFIG="$DOCKER_CONFIG" npx --no-install dhti-cli docker -f "$COMPOSE_FILE" -n <image-tag> -t conch
      ```

12. **Cleanup (when needed):**

    ```bash
    npx --no-install dhti-cli docker -f "$COMPOSE_FILE" -d
    ```

    - Restart with: `npx --no-install dhti-cli docker -u`
    - Removing workdirs or images requires explicit user approval

## Error Interpretation

| Symptom                          | First diagnostic                                                       | Recovery                                                                     |
| -------------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| EROFS/npm cache error            | `test -w "$NPM_CONFIG_CACHE" && test -w "$WORKDIR"`                    | Scope npm cache and Docker config to the workspace                           |
| `degit` fails                    | Re-run with scoped cache, then verify Git access                       | Clone the template directly and remove `.git` if isolated copy is required   |
| Distribution not found           | Compare UV project name, dependency key, source key, and build context | Align names and rebuild from `$ELIXIR_ROOT`                                  |
| Module cannot import             | Inspect `src/dhti_elixir_<route-slug>/` and import statements          | Rename module/imports to the normalized route slug                           |
| CDS service absent               | Inspect discovery endpoint and runtime bootstrap                       | Use `<route-slug>_cds_hook_discovery` and remove conflicting shared override |
| FHIR remains on default          | Inspect Compose environment, container environment, and runtime DI     | Set and restart with explicit FHIR configuration                             |
| Docker build cannot find package | Inspect Dockerfile COPY/RUN order and build context                    | Ensure package source exists before `uv sync`                                |
| Change does not appear           | Compare image hash and running container source                        | Use dev sync for source only; rebuild for metadata/dependencies/layout       |

## Guardrails & Gotchas

- **Always use `--dry-run` first** to verify commands before execution
- **Use absolute paths** for elixir and conch packages to avoid ambiguity
- **Do not use `compose reset`** unless explicitly requested by the user
- **Verify port availability** before starting services (80, 8001, 8002, 8003, 9001, 8080)
- **Check Docker is running** before any Docker operations
- **Set `DOCKER_CONFIG` to the workspace folder** for all Docker build operations in sandboxed environments:
  - Create `.docker-tmp` directory in workspace: `mkdir -p .docker-tmp`
  - Use `DOCKER_CONFIG="$DOCKER_CONFIG"` prefix on all Docker build commands
  - This keeps Docker CLI config inside the writable workspace boundary
- **Verify package structure** before installation:
  - Elixir: `pyproject.toml` and `src/dhti_elixir_<route-slug>/` must exist
  - Conch: `package.json` and ESM package structure must exist
- **Use bounded retries** for health checks, not fixed waits
- **Report success only after** endpoints respond and containers are healthy
- **Rebuild images** when dependencies change, not just dev sync
- **Clear browser cache** after conch changes to avoid stale assets
- **Get explicit approval** before destructive operations (removing workdirs, images)
- **Hyphenated names are normalized** to underscores for routes and dev sync
- **Current conch install copies** to `<workspace>/<conch-name>`, not `openmrs-esm-dhti/packages/`
- **No `conch dev` command** exists; rebuild the conch image for conch changes
- **User conversation may provide context** on past work; reuse where possible

## Output Format

Provide a structured summary after completion:

```markdown
## DHTI Infrastructure Started

### Configuration

- **Profile:** <OpenMRS | CDS Hooks | Infrastructure Only | Combined>
- **Compose File:** <path to docker-compose.yml>
- **Modules:** <list of modules: langserve, openmrs, ollama, etc.>

### Services Started

- **Elixir:** <name> (installed from <path>)
- **Conch:** <name> (installed from <path>)
- **Image Tag:** <image-tag>

### Access URLs

- **OpenMRS:** http://localhost/openmrs/spa/home (admin/Admin123)
- **CDS Hooks:** <application-link-url>
- **LangServe:** http://localhost:8001/docs
- **Gateway:** http://localhost/

### Health Status

- [x] Docker containers running
- [x] Endpoints responding
- [x] Services healthy

### Next Steps

- Access the application at <primary URL>
- For code changes, use dev sync or rebuild as needed
- Use `npx --no-install dhti-cli docker -d` to stop when done
```

## Validation Checklist

Before marking as complete, verify:

- [ ] Preflight resolved one writable `WORKDIR` and one explicit `COMPOSE_FILE`
- [ ] Prerequisites verified (Node.js, Docker, dhti-cli)
- [ ] Target profile determined (OpenMRS, CDS Hooks, or infrastructure only)
- [ ] Dry-run commands executed successfully
- [ ] Docker Compose configured with correct modules
- [ ] Elixir package name, route, module, UV source, and DI discovery key verified
- [ ] Static skill validation confirms explicit `-w`/`-f` usage and no stale-only `~/dhti` assumption
- [ ] CLI fixture coverage includes explicit workdir, hyphen normalization, and package mismatch diagnostics (if the CLI is changed)
- [ ] Disposable end-to-end check covers `/docs`, `/langserve/<route-slug>/cds-services`, invoke, dev sync, rebuild, and FHIR propagation when applicable
- [ ] Elixir installed and image built (if applicable)
- [ ] CDS discovery endpoint and intended hook verified (if applicable)
- [ ] FHIR is verified in Compose, container, DI, and target endpoint (if applicable)
- [ ] Conch installed (if applicable)
- [ ] All services started with `docker -u`
- [ ] Application profile started (OpenMRS or CDS Hooks)
- [ ] Health checks passed (endpoints responding)
- [ ] Access URLs provided to user
- [ ] Credentials provided (for OpenMRS)
- [ ] Cleanup instructions provided
- [ ] No errors in Docker logs
- [ ] Containers show as healthy in `docker compose ps`
