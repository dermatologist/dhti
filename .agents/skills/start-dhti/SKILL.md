---
name: start-dhti
description: >
  Orchestrates DHTI infrastructure, elixirs, and conches using the DHTI CLI and Docker. Installs and starts development environments for testing and prototyping GenAI healthcare applications.
license: Apache-2.0
compatibility: Requires Node.js >= 18.0.0, npm, and Docker. Compatible with Linux, macOS, and Windows environments.
metadata:
  author: Bell Eapen
  version: '1.0.0'
---

# Orchestrates DHTI infrastructure, elixirs, and conches

Installs and starts development environments for testing and prototyping GenAI healthcare applications using Docker Compose orchestration.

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
  - Elixir package path (if installing elixir): `WORKSPACE/dhti-elixir/packages/<name>/`
  - Conch package path (if installing conch): `WORKSPACE/openmrs-esm-dhti/packages/<name>/`
  - Node.js >= 18.0.0 installed (`node --version`)
  - Docker running (`docker ps`)
  - dhti-cli accessible (`npx --no-install dhti-cli --help`)
- **Optional:**
  - Custom compose file path (default: `~/dhti/docker-compose.yml`)
  - Custom image tag (default: `dhti/genai-test:1.0`)
  - Additional modules (ollama, langfuse, redis, neo4j, cqlFhir, mcpFhir, mcpx, docktor)
- **If missing:**
  - If project not initialized, use `dhti-init` skill first
  - If elixir/conch doesn't exist, use appropriate generator skill first
  - For sandboxed environments:

    ```bash
    # Install dhti-cli with scoped cache
    npm_config_cache="$PWD/.npm-cache" npm install -D dhti-cli

    # Set up Docker config in workspace (required for Docker builds)
    mkdir -p .docker-tmp
    export DOCKER_CONFIG="$(pwd)/.docker-tmp"
    ```

## Workflow

Follow these steps in order:

1. **Verify Prerequisites:**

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
   npx --no-install dhti-cli compose add -m langserve -m openmrs --dry-run
   npx --no-install dhti-cli elixir install -l <elixir-path> -n <elixir-name> --dry-run
   npx --no-install dhti-cli conch install -l <conch-path> -n <conch-name> --dry-run
   npx --no-install dhti-cli docker -n <image-tag> -t elixir --dry-run
   npx --no-install dhti-cli docker -u --dry-run
   ```

4. **Configure Docker Compose:**
   - For OpenMRS or combined setup:
     ```bash
     npx --no-install dhti-cli compose add -m langserve -m openmrs
     ```
   - For elixir/CDS Hooks-only:
     ```bash
     npx --no-install dhti-cli compose add -m langserve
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
     npx --no-install dhti-cli compose read
     docker compose -f ~/dhti/docker-compose.yml config
     ```

5. **Install Elixir (if applicable):**
   - Verify package contains `pyproject.toml` and `src/dhti_elixir_<name>/`
   - Install from absolute path:
     ```bash
     npx --no-install dhti-cli elixir install -l <elixir-path> -n <elixir-name>
     ```
   - Build and register image (with Docker config for sandboxed environments):
     ```bash
     DOCKER_CONFIG="$PWD/.docker-tmp" npx --no-install dhti-cli docker -n dhti/genai-test:1.0 -t elixir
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
   npx --no-install dhti-cli docker -u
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
     npx --no-install dhti-cli elixir start -n <elixir-name>
     ```

     - Capture the `Application link` URL and provide to user

9. **Verify Health:**

   ```bash
   curl --fail --retry 30 --retry-delay 2 http://localhost:8001/docs
   curl --fail --retry 30 --retry-delay 2 http://localhost:8003/openmrs/spa/
   docker compose -f ~/dhti/docker-compose.yml ps
   ```

   - Report success only after endpoints respond and containers are healthy

10. **Development Sync (optional):**
    - Elixir dev sync (for code changes without dependency updates):
      ```bash
      npx --no-install dhti-cli elixir dev -d <elixir-path> -n <elixir-name> -c dhti-langserve-1
      ```
    - Update runtime bootstrap:
      ```bash
      npx --no-install dhti-cli docker bootstrap -f <elixir-path>/bootstrap.py -c dhti-langserve-1
      ```
    - For conch changes, rebuild image (with Docker config for sandboxed environments):
      ```bash
      DOCKER_CONFIG="$PWD/.docker-tmp" npx --no-install dhti-cli docker -n <image-tag> -t conch
      ```

11. **Cleanup (when needed):**

    ```bash
    npx --no-install dhti-cli docker -d
    ```

    - Restart with: `npx --no-install dhti-cli docker -u`
    - Removing workdirs or images requires explicit user approval

## Guardrails & Gotchas

- **Always use `--dry-run` first** to verify commands before execution
- **Use absolute paths** for elixir and conch packages to avoid ambiguity
- **Do not use `compose reset`** unless explicitly requested by the user
- **Verify port availability** before starting services (80, 8001, 8002, 8003, 9001, 8080)
- **Check Docker is running** before any Docker operations
- **Set `DOCKER_CONFIG` to workspace folder** for all Docker build operations in sandboxed environments:
  - Create `.docker-tmp` directory in workspace: `mkdir -p .docker-tmp`
  - Use `DOCKER_CONFIG="$PWD/.docker-tmp"` prefix on all Docker build commands
  - This keeps Docker CLI config inside the writable workspace boundary
- **Verify package structure** before installation:
  - Elixir: `pyproject.toml` and `src/dhti_elixir_<name>/` must exist
  - Conch: `package.json` and ESM package structure must exist
- **Use bounded retries** for health checks, not fixed waits
- **Report success only after** endpoints respond and containers are healthy
- **Rebuild images** when dependencies change, not just dev sync
- **Clear browser cache** after conch changes to avoid stale assets
- **Get explicit approval** before destructive operations (removing workdirs, images)
- **Hyphenated names are normalized** to underscores for routes and dev sync
- **Current conch install copies** to `<workspace>/<conch-name>`, not `openmrs-esm-dhti/packages/`
- **No `conch dev` command** exists; rebuild image for conch changes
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

- [ ] Prerequisites verified (Node.js, Docker, dhti-cli)
- [ ] Target profile determined (OpenMRS, CDS Hooks, or infrastructure only)
- [ ] Dry-run commands executed successfully
- [ ] Docker Compose configured with correct modules
- [ ] Elixir installed and image built (if applicable)
- [ ] Conch installed (if applicable)
- [ ] All services started with `docker -u`
- [ ] Application profile started (OpenMRS or CDS Hooks)
- [ ] Health checks passed (endpoints responding)
- [ ] Access URLs provided to user
- [ ] Credentials provided (for OpenMRS)
- [ ] Cleanup instructions provided
- [ ] No errors in Docker logs
- [ ] Containers show as healthy in `docker compose ps`
