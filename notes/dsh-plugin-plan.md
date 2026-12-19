## Plan: DHTI-Aware DSH Plugin

Create a standalone `packages/dsh-dhti` DSH plugin that helps an agent recognize and use DHTI capabilities through concise, well-described tools, repository skill discovery, prompt/context augmentation, and scoped guardrails. It is not a generic command catalog. Follow the authoritative DSH plugin API (`ctx.tools.register(defineTool(...))`, `inject = ['tools']`, mandatory output schemas/renderers, bundle patch manifest); verify the installed DSH context/hook contract before implementation and do not assume the outline's `agents` service or lifecycle event names.

**Steps**

1. **Resolve DSH extension contracts** — inspect the supported DSH/Cordis and tool package versions/API for tool execution context (`cwd`, `signal`), prompt/context injection, and tool-call interception. Adopt native supported hooks; if native hooks are absent, keep the plugin self-contained with strong tool descriptions, discovered skill metadata, and per-tool validation, and document the limitation rather than registering guessed event names. _Blocks implementation._
2. **Scaffold the plugin package** — create `packages/dsh-dhti` with standalone NodeNext ESM TypeScript build, `lib` output, package `files` and `dsh.bundle.patch` manifest, `cordis.patch.yml` using matching id/name `dsh-dhti`, strict config, and documented package scripts/dependencies. Keep generated build output out of source control unless repository packaging convention requires it.
3. **Implement shared configuration and safety primitives** — defaults: 30s timeout, 5,000-character output cap, skill discovery enabled. Add centralized `runCommand` based only on `execFile`, fixed/allowlisted executable names, structured argument arrays, `cwd` and `signal` from DSH execution context, timeout, bounded output, stderr/nonzero-exit normalization, and sanitized failures. Add workspace-root/path validation, elixir slug validation (`[a-z0-9-]+`), population bound (1..100000), and blocked secret-path checks. Do not expose arbitrary shell or filesystem commands.
4. **Implement repository-aware discovery and context** — recursively inspect `.agents/`, `.agents/skills/`, and `skills/` for `AGENTS.md`, `SKILL.md`, and Markdown files; parse concise name/description/path metadata, handle malformed/duplicate/empty inputs, and cap injected prompt context at 20 skills. Use the supported DSH prompt hook found in step 1; retain `dhti_list_skills` for the agent to request the full compact inventory.
5. **Register the agent-native tools** — through `defineTool` with clear intent-oriented descriptions, per-property `required: true` where applicable, explicit `additionalProperties: false` on object schemas, mandatory output schema/render functions, and consistent `{success, result}` / `{success, error}` outputs. Implement tools for:
   - `dhti_create_elixir` — scaffold a new elixir from template (supports GitHub repo with `-g/-s`, local directory with `-l`)
   - `dhti_install_elixir` — install an existing elixir from GitHub or local directory
   - `dhti_start_elixir` — start an elixir in CDS-Hooks sandbox with FHIR endpoint
   - `dhti_install_conch` — install a conch from GitHub or local directory
   - `dhti_init_conch` — initialize a new conch in a monorepo workspace
   - `dhti_start_conch` — start a conch in OpenMRS with workdir/sources
   - `dhti_add_module` — add Docker Compose modules (langserve, openmrs, ollama, redis, neo4j, langfuse, docktor)
   - `dhti_start_environment` — start Docker Compose stack from compose file
   - `dhti_stop_environment` — stop and remove Docker Compose stack
   - `dhti_build_image` — build Docker image for elixir/conch with custom tags
   - `dhti_generate_synthea` — generate synthetic patient data with population/demographics
   - `dhti_upload_synthea` — upload generated Synthea data to FHIR server
   - `dhti_load_mimic` — load MIMIC-IV Demo dataset into FHIR server
   - `dhti_bootstrap_config` — manage bootstrap.py for LangServe configuration
   - `dhti_list_skills` — list discovered DHTI skills in repository
   - `dhti_doctor` — diagnose environment (Node, Docker, Python, compose, services)
     Keep outputs compact; never return generated patient records or raw Docker logs.
6. **Connect tools to safe DHTI operations** — use active repository cwd and cancellation throughout. Current CLI is `dhti-cli` (not `dhti`); existing commands include shell-based subprocesses and default to `~/dhti`, so audit every delegated path. Cover all CLI operations:
   - **Elixir**: `init` (template + starter copy), `install` (GitHub `-g/-s` or local `-l`), `start` (CDS-Hooks sandbox, FHIR endpoint `-f`)
   - **Conch**: `install` (GitHub or local), `init` (monorepo workspace), `start` (OpenMRS with `-w/-n` or `--local --sources`)
   - **Compose**: `add` (modules: langserve, openmrs, ollama, redis, neo4j, langfuse, mimics, docktor), `read`, `delete`, `reset`, `env`
   - **Docker**: `build` (path, type, name, tag), `up` (from compose), `down`, `gateway`, `restart`, `bootstrap` (bootstrap.py sync)
   - **Synthea**: `install`, `generate` (population, demographics, seed), `upload` (to FHIR), `delete`, `download`
   - **Mimic**: `load` (MIMIC-IV Demo dataset)
   - **Docktor**: traditional ML model packaging and MCP tool exposure
     Prefer direct fixed-executable calls through `runCommand` for Docker Compose, Java/Synthea, and avoid shell-string execution. For elixir/conch scaffolding, use fixed `npx degit` arguments or make the narrow CLI operation safe first; do not route user input through command strings. Support `--dry-run` flag for previewing changes.
7. **Add `dhti-cli install-dsh`** — implement as a separate OCLIF command in the root CLI. It should verify DSH availability and the built plugin entry, generate `.dhti/dsh/cordis.patch.yml` with an absolute plugin path and configured timeout, print temporary `dsh web --patch ...` and permanent `dsh plugin add ...` instructions, and never mutate user-level profiles. Validate destination/path handling and keep generated patch content deterministic.
8. **Test and document** — package unit tests for tool registration/output, schema and guard validation, command success/timeout/abort/stderr/nonzero behavior, nested/duplicate/malformed skill discovery, prompt augmentation, and doctor results; fixture-based integration tests for supported context and interception behavior. Add root CLI tests for the installer. Document install, local development, tests, available tools and schemas, security model, architecture, and troubleshooting.

**Relevant files**

- `/home/bpunn/repos/dhti/notes/dsh-plugin.md` — original feature outline and acceptance criteria; reconcile outdated API assumptions.
- `/home/bpunn/.agents/skills/creating-dsh-plugins/SKILL.md` — authoritative DSH API, package layout, mandatory tool schema/output and bundle patch conventions.
- `/home/bpunn/repos/dhti/src/commands/elixir.ts` — elixir `init`, `install`, `start` operations; GitHub/local install, CDS-Hooks sandbox integration.
- `/home/bpunn/repos/dhti/src/commands/conch.ts` — conch `install`, `init`, `start` operations; OpenMRS integration, monorepo support.
- `/home/bpunn/repos/dhti/src/commands/compose.ts` — compose module management (add/delete/read/reset/env); module registry (langserve, openmrs, ollama, redis, neo4j, langfuse, docktor).
- `/home/bpunn/repos/dhti/src/commands/docker.ts` — Docker build/up/down/gateway/restart/bootstrap operations; bootstrap.py sync.
- `/home/bpunn/repos/dhti/src/commands/synthea.ts` — Synthea install/generate/upload/delete/download; population/demographics/seed flags.
- `/home/bpunn/repos/dhti/src/commands/mimic.ts` — MIMIC-IV Demo dataset loading.
- `/home/bpunn/repos/dhti/src/commands/docktor.ts` — traditional ML model packaging and MCP tool exposure.
- `/home/bpunn/repos/dhti/.agents/skills/start-dhti/SKILL.md` — environment preflight, profiles, and existing CLI workflow semantics.
- `/home/bpunn/repos/dhti/.agents/skills/elixir-generator/SKILL.md` — elixir naming, scaffolding, starter, and quality expectations.
- `/home/bpunn/repos/dhti/.agents/skills/conch-generator/SKILL.md` — conch generation from template.
- `/home/bpunn/repos/dhti/notes/SYNTHEA.md` — Synthea integration documentation.
- `/home/bpunn/repos/dhti/notes/medplum.md` — Medplum FHIR server integration.
- `/home/bpunn/repos/dhti/notes/DOCKTOR.md` — DOCKTOR module documentation.
- `/home/bpunn/repos/dhti/vidhi/README.md` — Vidhi Recipes (chatbot, RAG, DICOM, MCPX).
- `/home/bpunn/repos/dhti/package.json`, `/home/bpunn/repos/dhti/tsconfig.json`, `/home/bpunn/repos/dhti/test/commands/` — root OCLIF/Mocha conventions and existing CLI test patterns.
- New plugin files under `/home/bpunn/repos/dhti/packages/dsh-dhti/`; new installer command under `/home/bpunn/repos/dhti/src/commands/` and test under `/home/bpunn/repos/dhti/test/commands/`.

**Verification**

1. Build the plugin package and assert its declared entry exists at `lib/index.js`; run package unit and integration tests.
2. Run root `npm run build`, targeted installer test, then root `npm test` and `npm run lint`.
3. Verify with the supported DSH CLI/config-dump path that `dsh-dhti` loads and all five tools appear; exercise a fixture repository for prompt/skill context and guard behavior.
4. Verify command-runner tests cover abort signal, timeout, bounded stdout/stderr, nonzero exit, cwd propagation, and that no plugin tool uses shell executables or shell command APIs.
5. Exercise installer against a temporary fixture: generated patch references the built plugin, instructions are printed, and no user profile is modified.

**Decisions**

- Use the verified DSH `tools` service and `defineTool` API, not the outline's unverified `agents.registerTool` example.
- Prompt/context and global guard hooks are native-hook-first; user selected a self-contained fallback if those exact native extension points are unavailable. Do not guess event names.
- Preserve the enhancement goal: descriptions/context teach the agent when DHTI tools are appropriate; skill listing is discoverable metadata, not a workflow catalog.
- Include `install-dsh` because it is explicitly part of the attached outline. Keep permanent profile mutation out of scope.
- Support all CLI operations from the DHTI homepage: elixir (init/install/start), conch (init/install/start), compose (add/delete/read/reset/env), docker (build/up/down/gateway/restart/bootstrap), synthea (install/generate/upload/delete/download), mimic (load), docktor.
- Support advanced features: MCPX integration for MCP server tools, Medplum FHIR server alternative, DOCKTOR for traditional ML models, Vidhi Recipes (chatbot, RAG, DICOM).
- Support `--dry-run` flag for previewing changes without execution.
- Support both GitHub repository installation (`-g/-s` flags) and local directory installation (`-l` flag) for elixirs and conches.
- Support monorepo workflows for conches with workspace initialization and sources flags.
- Keep generated patient data and raw Docker logs out of tool results; constrain all side effects to the active repository/workspace or an explicitly verified compose location.
