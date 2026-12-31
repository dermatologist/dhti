# DHTI Skills Upgrade Plan 1

## Objective

Upgrade the DHTI agent skills so an agent can create, install, build, start, and diagnose elixirs and CDS Hooks workflows without relying on undocumented conventions or repeated manual recovery.

## Primary findings

### 1. Path defaults and `-f` / `-w` behavior are inconsistent across skills

The CLI defaults come from the user's home directory:

- `elixir` init/install/dev/start use `--workdir` / `-w`, defaulting to `~/dhti`.
- `compose` uses `--file` / `-f`, defaulting to `~/dhti/docker-compose.yml`.
- `docker` uses `--file` / `-f` for Compose operations and an positional path for the Docker build context.
- `docker build` uses `<project-path>/<type>` as the build context; the elixir install step creates `<workdir>/elixir`.

The current skills sometimes use `~/dhti` without explaining that the CLI may require an explicit workspace and compose file. In sandboxed environments, this can cause EROFS and home-directory cache/config failures.

**Plan consequence:** add a mandatory writable-workspace preflight that derives a `WORKDIR`, `COMPOSE_FILE`, `ELIXIR_ROOT`, `ELIXIR_SOURCE`, and `DOCKER_CONFIG` before any scaffold or Docker command.

### 2. Template cloning is not protected by fallback guidance

`elixir init` and `elixir start` call `npx degit` directly. A read-only npm cache or home directory can make this fail before a useful fallback is attempted.

**Plan consequence:** document cache isolation, a direct `git clone` fallback with removal of `.git` when appropriate, and retry rules. Do not recommend package-manager-only recovery for every cloning failure.

### 3. Package naming is a three-part contract

The CLI has several names that must remain coherent:

- **Route/import name:** passed to `elixir init` or `elixir install` and normalized by replacing `-` with `_`.
- **Python package distribution name:** the `name` field in the elixir's `pyproject.toml`.
- **Python module directory:** `src/dhti_elixir_<route_name>/`.
- **Local install dependency key:** must resolve to the package that UV is expected to install from `-l <path>`.

The CLI installs with:

```text
"<flags.name>" = ...
<flags.name> = { path = "<absolute-local-path>" }
```

A package can therefore fail if, for example, a route/import name is `glycemic-advisor`, the module is `glycemic_advisor`, and the distribution/dependency key is inconsistent.

**Plan consequence:** define one canonical route slug, normalize only when converting to module or route names, and require automated checks before `elixir install` or Docker build.

### 4. Docker build ordering is controlled by the generated elixir directory

The Dockerfile copies `pyproject.toml` and `README.md`, runs `uv sync --no-dev`, then copies the rest of the application. The CLI installation step adds the local package source to `pyproject.toml` and updates `app/server.py` before the image is built.

This means the package source must exist before `uv sync`. The skill must not tell an agent to copy only the package after `uv sync` or to assume the current package is included.

**Plan consequence:** add package-layout and Dockerfile preflight checks, and clarify that rebuild is required when dependencies or `pyproject.toml` change.

### 5. CDS Hooks discovery key naming is route-derived

Runtime routes are generated under `/langserve/<normalized-name>`. The server calls `add_services(app, path="/langserve/<normalized-name>")`. The local codebase also contains an example bootstrap key using `dhti_elixir_glycemic_advisor_cds_hook_discovery`, but the attached findings state and the runtime convention requires the elixir route/path segment plus `_cds_hook_discovery`.

Use this convention:

```text
normalized-route-name = hyphenated-name replaced with underscore
DI key = normalized-route-name + "_cds_hook_discovery"
```

Example:

```python
di["glycemic_advisor_cds_hook_discovery"] = {"services": [...]}
```

Do not use `dhti_elixir_glycemic_advisor_cds_hook_discovery` unless the route segment is actually that full module name.

**Plan consequence:** correct the generator and example bootstrap guidance, add a key consistency test, and add the convention to elixir-update and DSH tool guidance if those skills consume CDS bootstrap.

### 6. Bootstrap precedence can silently replace configuration

The shared image bootstrap is loaded by `src/resources/genai/app/server.py` after elixir bootstraps are inserted by the CLI:

1. Elixir-specific bootstrap imports run and set DI values.
2. Shared `app/bootstrap.py` runs afterward and can overwrite values such as `fhir_base_url`, `main_llm`, `function_llm`, `main_prompt`, and `cds_hook_discovery`.

**Plan consequence:** explicitly state precedence. Put elixir-specific overrides in the package bootstrap where possible, and document that changes intended to survive startup must be compatible with the shared bootstrap or placed in the shared file only with explicit justification.

### 7. FHIR configuration has one CLI/config path and one Python DI path

`elixir start --fhir` updates Compose `langserve.environment.FHIR_BASE_URL` and restarts or starts the Compose project. The shared bootstrap reads `FHIR_BASE_URL` into `di["fhir_base_url"]`.

**Plan consequence:** require propagation and verification through both layers:

- CLI `--fhir <url>` or Compose `FHIR_BASE_URL=<url>`
- container environment
- `di["fhir_base_url"]` at runtime
- a successful metadata or resource request to the target server

The skill should not report success for a URL-only configuration change.

### 8. Development modes have different scopes

Elixir `dev` copies `src/<module>/` into the running container's site-packages and restarts the container. It is appropriate for source-only Python changes. It is not enough for dependency, package metadata, Dockerfile, or complete package-layout changes.

**Plan consequence:** add a change-type decision table for rebuild vs dev sync and update runtime bootstrap separately.

## Upgrade scope

### A. `elixir-generator/SKILL.md`

Add or revise these sections:

1. Activation and input collection
   - Elixir route name
   - Human-readable functionality
   - FHIR integration endpoint and authentication mode
   - CDS Hooks requirement and hook type
   - Whether the elixir package is local, Git, wheel, or PyPI

2. Environment preflight
   - Verify Python 3.10+, `uv`, Docker, Git, and writable workspace paths.
   - Verify npm cache and Docker config are writable.
   - Compute explicit `WORKDIR` and `COMPOSE_FILE` values.
   - Run `--dry-run` before mutating operations.

3. Scaffold and naming contract
   - Run `elixir init -w <workdir> -n <route-slug> --dry-run`, then execute.
   - Rename starter module, package metadata, imports, route slug, and tests consistently.
   - Preserve separate values for distribution name, route/module name, and package directory.

4. Package consistency validation
   - `pyproject.toml` is present in the package and generated elixir install root.
   - Distribution name corresponds to the package source key used by UV.
   - Module directory matches `src/dhti_elixir_<normalized_route>/`.
   - Package directory name is explicit and documented.
   - Any hyphen/underscore mapping is written in one place before implementation.

5. Starter implementation
   - Retain the existing BaseChain and FHIR utility guidance.
   - Replace generic CDS configuration with route-derived DI key guidance.
   - Demonstrate a package bootstrap that respects environment variables and documents shared-bootstrap precedence.

6. Docker and dependency checks
   - Confirm local package source is present before `uv sync`.
   - If dependencies changed, rebuild the image; do not rely on dev sync.
   - Record Docker build context and expected service image.

7. Troubleshooting
   - EROFS/npm cache
   - `degit` failure and Git fallback
   - Distribution-not-found errors
   - Invalid or mismatched UV source keys
   - Missing package source in Docker context
   - CDS service not discovered
   - FHIR URL not propagated
   - Bootstrap override behavior

8. Validation checklist
   - Include route, package, module, UV source, Dockerfile, CDS key, FHIR, test, and runtime-health checks.

### B. `start-dhti/SKILL.md`

Add or revise these sections:

1. Explicit path resolution
   - Require `-w <writable-workdir>` for elixir operations.
   - Require `-f <compose-file>` for Compose and Docker operations.
   - Never mix default and custom workspaces in one workflow.

2. Work mode selection
   - Full build/rebuild
   - Elixir source dev sync
   - Shared/bootstrap-only update
   - CDS Hooks sandbox
   - OpenMRS/conch profile

3. Install sequence
   - Run package structure checks.
   - Run install `--dry-run`.
   - Verify package dependencies and source key.
   - Run install.
   - Run Docker build `--dry-run`.
   - Run Docker build.
   - Start Compose with the exact `-f` value.

4. Dev-sync decision table
   - Source module change: use `elixir dev`.
   - `bootstrap.py` change: copy it with the Docker bootstrap command or rebuild if package changes require it.
   - `pyproject.toml`, dependencies, Dockerfile, or package layout: rebuild.
   - Conch source: rebuild; do not use elixir dev sync.

5. FHIR and CDS verification
   - Set FHIR on the LangServe environment.
   - Restart LangServe if needed.
   - Verify `/langserve` and package route.
   - Verify discovery and invoke endpoints.
   - Validate the target FHIR endpoint where secrets and environment permit.

6. Error interpretation
   - Map high-frequency messages to the first likely cause and the cheapest diagnostic command.
   - Include Docker build context, UV distribution, container name, port, and Compose file failures.

### C. Shared cross-skill additions

Use the same terminology and preflight pattern in:

- `dhti-init/SKILL.md`
- `elixir-update/SKILL.md`
- `conch-generator/SKILL.md` or `conch-update/SKILL.md` only if they include the same custom-workdir assumptions
- DHTI skill README text and examples

The upgrade should not duplicate large command blocks. Prefer one canonical preflight and workflow snippet referenced consistently.

## Proposed preflight contract

Before scaffolding or starting an elixir, a skill should derive and report:

```text
WORKDIR=<writable project workdir>
COMPOSE_FILE=<WORKDIR>/docker-compose.yml
ELIXIR_TEMPLATE=<WORKDIR>/dhti-elixir
ELIXIR_ROOT=<WORKDIR>/elixir
ELIXIR_SOURCE=<ELIXIR_TEMPLATE>/packages/<normalized-route-slug>
ROUTE_SLUG=<normalized route with hyphens -> underscores>
DOCKER_CONFIG=<WORKDIR>/.docker-tmp
```

Preflight checks:

- Each required path exists or can be created.
- The workspace, npm cache, Docker config, template, and package directories are writable.
- Docker daemon is reachable.
- Compose file contains `langserve` when a LangServe operation is required.
- Package `pyproject.toml`, source module, and bootstrap/chain files have the expected layout.
- CLI commands are run with explicit `-w` and `-f` values except deliberate default-mode operations.

## Canonical validation scripts

The upgrade plan should add skill instructions for these cheap, deterministic checks rather than requiring an agent to infer success from command output alone.

### Name and package check

The agent should calculate:

```text
requested name: <name>
route/module slug: <name with '-' replaced by '_'>
module path: packages/<package-dir>/src/dhti_elixir_<route>/
DI discovery key: <route>_cds_hook_discovery
```

Then verify:

- `pyproject.toml` distribution name resolves to the UV dependency/source key.
- The module directory exists.
- Bootstrap imports resolve.
- Chain imports resolve.
- Route and CDS key use the normalized route slug.

### UV/local package check

Before Docker build:

```bash
cd <workdir>/elixir
uv lock --locked
uv sync --no-dev
uv run python -c "import dhti_elixir_<route>; print('ok')"
```

For package source troubleshooting, inspect `[project].name`, `[tool.uv.sources]`, and the dependency entry inserted by `elixir install`.

### Docker build check

```bash
DOCKER_CONFIG=<workdir>/.docker-tmp docker build -t <image> <workdir>/elixir
```

The skill should validate that:

- `pyproject.toml` was copied before `uv sync`.
- The local package source is present in the build context.
- `uv sync --no-dev` resolves every dependency.
- `app/server.py` imports the package and registers the route.

### Runtime route check

After Compose starts:

```bash
curl --fail http://localhost:8001/langserve/<route>/invoke
curl --fail http://localhost:8001/langserve/<route>/cds-services
curl --fail http://localhost:8001/docs
```

The exact invoke payload should come from the chain's Pydantic input schema. Discovery output should contain a service with the intended hook and route.

### FHIR check

When FHIR is enabled:

- Read the LangServe container environment and confirm `FHIR_BASE_URL`.
- Verify the shared or package bootstrap resolved `di["fhir_base_url"]` to the intended value.
- Query a non-sensitive metadata endpoint or mock fixture.
- Do not accept the sandbox launch URL alone as proof of FHIR connectivity.

## Troubleshooting matrix

| Symptom                                     | Likely first cause                                     | First diagnostic                                                      | Recovery                                                             |
| ------------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `EROFS` or npm cache permission error       | Cache or home directory not writable                   | `test -w "$npm_config_cache"` and `test -w "$WORKDIR"`                | Set `npm_config_cache=<workdir>/.npm-cache`; rerun locally           |
| `degit` fails or hangs                      | Read-only cache, network, or degit unavailable         | Re-run with scoped cache, then verify Git access                      | `git clone --depth 1` fallback; remove `.git` if template requires   |
| `Distribution not found at file:///app/...` | UV source key or Docker package name mismatch          | Compare project name, dependency entry, source key, and build context | Rename/package-map consistently, rebuild                             |
| Package module cannot import                | Wrong module directory or route normalization          | `find packages/<name>/src -maxdepth 2 -type f`                        | Rename module/imports to `dhti_elixir_<route>`                       |
| CDS service absent                          | Wrong DI key or bootstrap overwrite                    | Inspect discovery endpoint and runtime DI configuration               | Use `<route>_cds_hook_discovery`; remove conflicting shared override |
| FHIR remains on OpenMRS default             | Compose env or bootstrap precedence missed             | Inspect Compose environment and container                             | Set and restart LangServe with explicit `--fhir`/`FHIR_BASE_URL`     |
| Changes do not appear                       | Wrong container/build mode                             | Check image hash and running source                                   | Use dev sync for source only; rebuild for dependencies/layout        |
| Docker build cannot find package            | Package copied after install or build context is wrong | Inspect Dockerfile COPY/RUN order                                     | Copy source before `uv sync` or build from the generated elixir root |

## Skill-specific implementation sequence

### Phase 1: Correct `elixir-generator`

1. Add preflight and naming contract.
2. Replace the generic starter rename instruction with explicit distribution/module/route mapping.
3. Add route-derived CDS key examples and a bootstrap precedence warning.
4. Add Dockerfile and UV consistency checks.
5. Add FHIR environment and mock/test guidance.
6. Add troubleshooting and validation checklists.
7. Add a short example of the generated package layout.

### Phase 2: Correct `start-dhti`

1. Add explicit workdir and compose-file resolution.
2. Separate full build, source sync, and bootstrap update workflows.
3. Replace implicit default Compose path with explicit `-f` usage.
4. Add install/build/start health gates.
5. Add CDS discovery and FHIR runtime verification.
6. Add error interpretation and Docker/dev mode troubleshooting.

### Phase 3: Cross-skill consistency

1. Add the preflight contract to `dhti-init`.
2. Add CDS key and bootstrap precedence warnings to `elixir-update`.
3. Align README examples and conch/orchestration docs with normalized route names.
4. Verify skill outputs use the same `WORKDIR`, `COMPOSE_FILE`, and route terminology.

## Tests and validation for the skill upgrade

The upgrade should be treated as a documentation/configuration change that is validated in three layers.

### Static skill validation

For each changed skill:

- Verify frontmatter name, description, activation, prerequisites, workflow, guardrails, and checklist sections remain present.
- Scan commands for consistency: `elixir init/install/dev/start` use `-w`; Compose/Docker use `-f`.
- Scan code examples for:
  - `<route>_cds_hook_discovery` convention
  - `FHIR_BASE_URL`
  - scoped npm cache
  - explicit Docker context
- Confirm no stale `~/dhti` command is presented as the only supported mode.

### CLI fixture validation

Reuse existing CLI tests and add fixtures covering:

- Init with an explicit writable workdir.
- Init and install dry-runs.
- Hyphenated name normalization.
- Local package install with matching distribution/module names.
- Local package install with a deliberately mismatched package name and the expected diagnostic.
- Compose start with an explicit compose file.
- Docker build and dev-sync path selection.
- FHIR `-f` propagation.

### End-to-end skill validation

Use a disposable workspace and a minimal test elixir:

1. Initialize the template into the explicit workdir.
2. Copy starter to a route such as `skill_probe`.
3. Align the module directory, distribution key, UV source, and route.
4. Configure a test CDS discovery key.
5. Install locally.
6. Build the LangServe image.
7. Start Compose with an explicit compose file.
8. Verify `/docs`, `/langserve/skill_probe/cds-services`, and the chain invoke route.
9. Set a mock or reachable FHIR endpoint and verify the runtime environment/DI value.
10. Exercise dev sync and confirm source-only changes do not require a rebuild.
11. Change `pyproject.toml` and confirm the workflow recommends a rebuild.

Do not run Docker Compose up as a routine validation for the repository's unit suite. Use it only for the explicitly scoped end-to-end check.

## Acceptance criteria

The upgrade is complete when:

- Every elixir workflow starts with explicit path, package, and Docker preflight guidance.
- No skill assumes `~/dhti` is the only valid workspace.
- Every naming example distinguishes route slug, distribution name, and module directory.
- CDS discovery uses the route-derived key consistently.
- Bootstrap precedence is documented rather than left implicit.
- FHIR configuration is verified at Compose, container, DI, and endpoint levels.
- Dev sync and rebuild rules are unambiguous.
- High-frequency errors have a diagnostic and recovery path.
- Static, CLI, and end-to-end validation steps pass.

## Out-of-scope implementation changes

The skill upgrade plan should not, by itself:

- Change DHTI CLI flags or defaults.
- Rename existing elixir packages.
- Alter runtime bootstrap behavior.
- Rewrite Dockerfiles or Compose templates.
- Remove or reset existing workdirs or containers.
- Deploy services to Azure or production environments.

Those changes require separate implementation tasks after this skill documentation upgrade is approved.
