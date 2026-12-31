# Repository Improvement Plan

Scope: architecture, source, tests, configuration, and documentation. This plan is ordered for future coding-agent execution; complete P0 items before P1/P2 work.

## P0: Critical Fixes

### [P0-1] Replace shell-string execution with argument-safe subprocess APIs

- **Target Files**
  - `src/commands/elixir.ts:128,190,195,274,312,344-345`
  - `src/commands/conch.ts:96,129,205,282`
  - `src/commands/docker.ts:57,76,111,148,158,184`
  - `src/commands/docktor.ts:176,178`
  - `src/commands/synthea.ts:391,458`
- **Context & Rationale**
  - Many commands interpolate Git URLs, paths, container names, file names, and JAR arguments into shell strings. Spaces or shell metacharacters can corrupt a command or execute unintended input. `conch start` also uses `shell: true`, and elixir/conch/docktor do not consistently validate names or paths.
  - Docktor's `restartMcpxContainer()` at `src/commands/docktor.ts:177,179` interpolates `mcpxConfigPath` and `containerName` directly into `execSync` strings for `docker cp` and `docker restart`.
- **Implementation Steps**
  1. Add a shared subprocess helper (for example in `src/utils/process.ts`) that accepts `file`, `args`, `cwd`, environment, timeout, and stdio options and uses `spawn`/`execFile` rather than a shell.
  2. Replace each command above with argument arrays. Keep shell-independent operations such as `corepack enable && yarn install && yarn start` split into separate invocations, or use a narrowly scoped shell only where unavoidable.
  3. Add OCLIF/Pure validators for container names, module names, paths, URLs, and integer ranges before subprocess execution.
  4. For ZIP and Java operations, pass paths as arguments rather than concatenated quoted strings.
  5. Preserve current output and dry-run behavior, but print escaped/quoted command previews.
- **Verification**
  - `npm test`
  - Add unit tests in `test/commands/{elixir,conch,docker,docktor,synthea}.test.ts` that stub subprocess calls and verify paths with spaces and shell metacharacters are sent as separate arguments and not executed.
  - Manually run `--dry-run` for each affected command and confirm no shell parsing or command corruption is reported.

### [P0-2] Prevent malformed configuration from corrupting generated Compose files

- **Target Files**
  - `src/commands/compose.ts:73-87,128-342`
  - `src/types/index.ts`
  - `test/commands/compose.test.ts:15-138`
- **Context & Rationale**
  - `yaml.load()` may return `null`, `undefined`, scalar, or a file with a malformed `services` shape; code assumes `services` exists. The `reset` implementation does not consistently recreate or clear the selected `--file`. Unknown modules can add `undefined` services. The global `.replaceAll('null', '')` can alter legitimate content containing the text “null”. Environment handling assumes arrays and will fail for valid Compose object-style environments.
  - The `reset` branch in `src/commands/compose.ts:266-274` also falls through. It unlinks the file and calls `Compose.init()`, but `existingData` was loaded earlier and remains populated. The later write at `src/commands/compose.ts:329-336` serializes that old `existingData` back into the file, so reset does not clear the services.
- **Implementation Steps**
  1. Introduce a typed parser and guard for Docker Compose documents that validates `services`, `volumes`, and `environment` shapes and returns a clear error for invalid YAML.
  2. Normalize environment arrays and maps internally, preserving the original style when writing.
  3. Validate each requested module against `MODULES`; reject unknown names as an actionable OCLIF error instead of creating an undefined service.
  4. Make `reset --file <path>` recreate exactly that path and create parent directories. Refuse to unlink a missing file only if that behavior is intentional.
  5. Remove the global `replaceAll('null', '')`; allow YAML to serialize actual `null` values or explicitly handle known empty fields.
  6. Write atomically (temporary file plus rename) and verify `docker compose -f <file> config` before reporting success.
  7. Handle `reset` before the normal add/delete/write flow: set `existingData` to an empty Compose document or the repository default document, write it, and return immediately; never unlink and then fall through to the old in-memory object.
- **Verification**
  - `npm test`
  - Extend `test/commands/compose.test.ts` with empty files, malformed YAML, object/array environments, unknown modules, custom reset paths, and `null` text values.
  - Run `./bin/dev.js compose read -f /tmp/nonexistent.yml --dry-run` and `./bin/dev.js compose reset -f /tmp/dhti-test/docker-compose.yml`.
  - Create a temporary Compose file with at least one service, run `./bin/dev.js compose reset -f <tmp-file>`, and assert the resulting file contains no services.

### [P0-3] Make synthetic generation deterministic and never report success for incomplete output

- **Target Files**
  - `src/commands/synthetic.ts:67-125`
  - `src/utils/chain.ts:3-19`
  - `test/commands/synthetic.test.ts`
- **Context & Rationale**
  - Cycle mode claims it wrote `maxRecords` even if fewer records were collected. JSON parsing only catches a bracketed match; unparseable or non-array model output silently becomes an empty cycle. Input-mode JSON and input-field access are not validated. One bad record or chain error stops the whole command with no structured summary.
- **Implementation Steps**
  1. Validate `maxRecords >= 0`, `maxCycles >= 0`, input/output existence, input JSON shape, and selected fields before initialization.
  2. Parse model output as JSON only after strict extraction; require an array, accept neither unstructured strings nor silent empty arrays, and surface a countable parse/retry result.
  3. Write only the actual collected count. Deduplicate or validate records only if the project defines an explicit policy; do not report fabricated record counts.
  4. Add continuation/stop policies for per-record failures and make the exit code non-zero if any requested record could not be generated.
  5. Write output atomically so a failure does not leave a partially written JSON file.
- **Verification**
  - `npm test`
  - Add tests for fewer-than-requested cycles, malformed JSON, valid JSON with extra text, missing input fields, unreadable files, and write failures.
  - Run `./bin/dev.js synthetic "" /tmp/synthetic-output.json --dry-run` and one mocked/LLM test for cycle and input modes.

### [P0-4] Fix Synthea download and upload reliability

- **Target Files**
  - `src/commands/synthea.ts:262-400,485-560,587-676`
  - `test/commands/synthea.test.ts:1-348`
- **Context & Rationale**
  - Downloads are not awaited through stream completion, so files can be reported as downloaded while a write is still finishing or has truncated. Download failures continue and the command can end with a misleading success summary. No HTTP timeout or size/checksum policy exists. Upload records failures in a summary but does not affect exit status.
- **Implementation Steps**
  1. Use a streamed response with an explicit promise for file-stream completion and attach `error`, `aborted`, and `close` handling.
  2. Check HTTP status and content length; set bounded read/download timeouts and reject partial or empty downloads.
  3. Validate ZIP/JAR files after download and extraction (for example expected archive integrity or JAR existence).
  4. Track failures separately and return a non-zero exit if all or selected downloads fail. Include a partial-success summary only when at least one succeeded.
  5. For FHIR upload, validate `resourceType`, HTTP status/body, and count failures; exit non-zero if any resource failed, while retaining the summary.
- **Verification**
  - `npm test`
  - Add mock HTTP tests for 404, timeout, short content, stream error, malformed JSON, and mixed upload success/failure.
  - Run `./bin/dev.js synthea generate --dry-run` and `./bin/dev.js synthea upload --dry-run`.

### [P0-5] Make Docktor configuration and restart failures reliable

- **Target Files**
  - `src/commands/docktor.ts:55-60`
  - `src/commands/docktor.ts:128-181`
- **Context & Rationale**
  - `JSON.parse()` for `mcp.json` at `src/commands/docktor.ts:56-60` is unguarded, so malformed or partially written config prevents all operations with an unclear stack trace. `restartMcpxContainer()` at `src/commands/docktor.ts:175-183` catches every copy/restart failure and only logs an error, causing `docktor install` and `docktor restart` to appear successful despite not applying the config.
- **Implementation Steps**
  1. Replace direct `JSON.parse` with a guarded parser that validates the top-level object and `mcpServers` shape and reports the file path plus parse problem.
  2. On invalid config, offer a safe recovery path or fail with a non-zero exit instead of overwriting the file with an empty object.
  3. Rework `restartMcpxContainer()` to use argument-safe subprocess calls and return a success/error result; do not catch and ignore failures.
  4. For `docktor install`, make copy/restart configurable as fail-fast or explicit `--no-restart`, while preserving an atomic write/rollback strategy for `mcp.json`.
  5. For `docktor restart`, propagate copy/restart failure to the command exit status and include container name and Docker error.
- **Verification**
  - `npm test`
  - Add tests for malformed JSON, missing `mcpServers`, copy failure, restart failure, and successful install/restart.
  - Run `./bin/dev.js docktor list --workdir /tmp/dhti-docktor-test` and verify malformed JSON produces a clear non-zero failure instead of a stack trace.

## P1: Core Improvements & Research Upgrades

### [P1-1] Activate the Ollama provider and generalize LLM configuration

- **Target Files**
  - `src/utils/bootstrap.ts:10-66`
  - `src/commands/synthetic.ts:67-125`
  - `test/utils/chain.test.ts`
- **Context & Rationale**
  - `Ollama` is constructed but discarded, and `FakeListChatModel` is always registered. That makes the synthetic command deterministic fake callbacks rather than an actual local model. Hardcoded model `phi3:mini`, 128 prediction tokens, 0.6 temperature, prompts, and `NEXT_PUBLIC_*` variables are also assumptions not exposed consistently.
- **Implementation Steps**
  1. Select providers through an explicit configuration object/environment policy: Ollama, fake test model, and optional user-configured provider.
  2. Make provider selection, model, base URL, `temperature`, `numPredict`/`maxTokens`, timeout, and prompt template environment/CLI configurable with sensible defaults.
  3. Use server-side variable names rather than `NEXT_PUBLIC_*` for Node CLI state, and document the aliases only if needed.
  4. Preserve a fake provider for tests and mark it with a visible test-only indicator.
  5. Implement provider capability validation and a clear startup error instead of silently using fake responses.
- **Verification**
  - `npm test`
  - Add bootstrap tests for Ollama/fake/provider-env selection and invalid configuration.
  - Run synthetic generation with a mocked provider and confirm provider, model, and parameters are passed to LangChain.

### [P1-2] Harden Copilot SDK sessions and conversation persistence

- **Target Files**
  - `src/commands/copilot.ts:188-234,250-265,332-400`
  - `test/commands/copilot.test.ts:1-185`
- **Context & Rationale**
  - Permission requests are automatically approved, timeout races leave timers/sessions active, history JSON is parsed without schema validation, and history is stored in a single unbounded plain JSON file containing prompts and model responses. SDK cleanup can itself fail and mask the original error.
- **Implementation Steps**
  1. Replace unconditional permission approval with an explicit policy flag/default and support deny/interactive modes; never silently approve file/network/system actions.
  2. Store and clear the timeout handle, distinguish actual timeout from SDK/session error, cancel/stop the session on timeout, and await cleanup.
  3. Validate history structure and turn roles/content, limit history size and age, and isolate/load corrupted history safely.
  4. Add file permissions appropriate for the platform and warn when history contains persisted prompt content. Prefer opt-in persistence.
  5. Make skill loading and history failures return a clear reason with an explicit fallback rather than broad warnings.
- **Verification**
  - `npm test`
  - Add SDK/session mocks for timeout, stream error, cleanup failure, corrupted history, oversized history, and permission denial.
  - Run `dhti-cli copilot --clear-history`, `--file`, and `--prompt` with mocked SDK behavior.

### [P1-3] Replace phrase heuristics with an extensible skill and command registry

- **Target Files**
  - `src/commands/copilot.ts:287-304`
  - `src/commands/{compose,conch,elixir,synthea,docktor,docker}.ts`
  - `test/commands/copilot.test.ts`
- **Context & Rationale**
  - Skill detection uses substring matching and therefore misclassifies prompts containing both backend and UI terms or unknown terms. Commands independently maintain module/subcommand maps and flag rules, causing drift and no single discoverability layer.
- **Implementation Steps**
  1. Move skill metadata and detection rules to a data-driven registry with weighted tokens, explicit mappings, and a required disambiguation result.
  2. Add `--skill` validation against registered skills instead of only local/remote availability.
  3. Consolidate compose module definitions and CLI operation metadata to eliminate duplicated arrays and flags.
  4. Generate examples/help text from registry metadata where practical.
- **Verification**
  - `npm test`
  - Unit test ambiguous prompts, exact skill names, unknown names, and mixed elixir/conch prompts.
  - Check `dhti-cli copilot --help` and `dhti-cli compose --help` for complete, consistent options.

### [P1-4] Eliminate duplicated Compose configuration and add health-aware operations

- **Target Files**
  - `src/commands/compose.ts:102-342`
  - `src/commands/elixir.ts:230-320`
  - `src/commands/docker.ts:39-188`
- **Context & Rationale**
  - Compose environment edits are implemented separately in `compose env` and `elixir start`; Docker starts/restarts occur as fire-and-forget shell calls and return success without waiting for health. Port 8080 availability is checked then a server is launched with no readiness polling.
- **Implementation Steps**
  1. Extract Compose parsing/environment update/serialize helpers into `src/utils/compose.ts`.
  2. Use `docker compose up -d --wait` or service-specific health polling where supported; otherwise poll named healthchecks/readiness endpoints.
  3. Add `--wait`, `--timeout`, and `--services` options where appropriate and use consistent timeout defaults.
  4. Return non-zero on health failure and include relevant container logs/endpoint status in the error.
- **Verification**
  - `npm test`
  - Add unit tests for environment updates and start/restart sequencing using mocked subprocess and HTTP helpers.
  - Run dry-run Compose and Docker commands, then a local healthcheck flow where Docker is available.

### [P1-5] Replace unsafe/default credential and image assumptions

- **Target Files**
  - `src/resources/docker-compose-master.yml:34-68,71-87,116-174,178-224,261-354,358-380`
  - `README.md`
  - `notes/setup-ollama.md`
- **Context & Rationale**
  - The template uses many real-looking default passwords/secrets, broad CORS, `privileged: true`, Neo4j enterprise plus license acceptance, placeholder API keys, and mutable `latest`/nightly tags. These assumptions are risky outside demos and make reproducibility poor.
- **Implementation Steps**
  1. Separate demo defaults from production guidance. Generate random/demo-only secrets or require environment variables for production.
  2. Pin reviewed image versions/digests and expose image tags as environment variables or a version manifest.
  3. Remove unnecessary privilege and wildcard CORS. Document minimal required privileges and allowed origins.
  4. Replace placeholder API keys with empty/required values and fail fast when a service requires credentials.
  5. Add Compose config validation and secret exposure checks to the repository’s validation flow.
- **Verification**
  - `npm run build && npm test && npm run lint`
  - `docker compose -f src/resources/docker-compose-master.yml config`
  - Add or run a secret/default-credential scan and report all remaining demo-only values with safe annotations.

### [P1-6] Improve CDS Hook and SPA request contracts

- **Target Files**
  - `src/utils/useDhti.ts:1-26`
  - `src/utils/request.ts:14-38`
  - `src/resources/spa/hooks/useDhti.ts:15-70`
  - `src/resources/spa/config-schema.ts:30-51`
  - `test/utils/useDhti.test.ts`, `test/utils/request.test.ts`
- **Context & Rationale**
  - The nested `input` wrapper is marked as uncertain. Response handling assumes only `cards` or `summary`, HTTP state has no timeout/AbortController, and the SPA route default is a hardcoded localhost template. `Access-Control-Allow-Origin` is a response header incorrectly set on the browser request.
- **Implementation Steps**
  1. Define and version a typed CDS Hook request/response contract, removing nested input only after compatibility is confirmed by tests with LangServe.
  2. Accept route, timeout, headers, and abort signal as configurable options. Return structured errors instead of only a string.
  3. Validate status and response shape; map HTTP/timeout/network failures distinctly.
  4. Remove the browser CORS response header and configure CORS at the gateway/service.
  5. Update config schema to include route, timeout, and title types accurately.
- **Verification**
  - `npm test`
  - Add tests for cards, direct summary, empty response, timeout, abort, malformed JSON, and HTTP failure.
  - Add a local integration check against the CDS Hook sandbox contract.

### [P1-7] Increase behavioral test coverage from dry-run snapshots to subprocess and filesystem effects

- **Target Files**
  - `test/commands/*.test.ts`
  - `test/utils/*.test.ts`
  - `test/e2e/*.test.ts`
  - `package.json:50-58`
- **Context & Rationale**
  - Most unit tests verify printed dry-run text rather than filesystem mutations or subprocess arguments. Copilot tests allow SDK failures unasserted, and several E2E tests intentionally accept success/failure. This permits destructive and non-deterministic behavior to regress.
- **Implementation Steps**
  1. Add dependency seams (process runner, fetch, filesystem, SDK) for command unit tests and stub/spy them.
  2. Test real mutations in temporary directories for Compose, elixir/conch installs, Synthea, and Docker config updates.
  3. Remove “may fail” branches from core Copilot/Synthea/elixir tests; keep a separate environment-gated E2E suite.
  4. Split unit and E2E scripts and add CI steps for build, lint, unit tests, and optional Docker E2E.
  5. Add branch/operation matrix tests for every OCLIF command.
- **Verification**
  - `npm test`
  - `npm run lint`
  - `npm run build`
  - Report test count and ensure no core test contains an unconditional catch that accepts arbitrary failure.

## P2: Feature & UX Enhancements

### [P2-1] Add reusable configuration and status commands

- **Target Files**
  - `src/commands/compose.ts`
  - `src/commands/docker.ts`
  - `src/commands/synthea.ts`
  - `src/index.ts`
- **Context & Rationale**
  - Users discover state inconsistently through ad hoc file reads and service restarts. There is no consolidated status/output for selected modules, image versions, container health, or configuration validity.
- **Implementation Steps**
  1. Add `dhti-cli status` or a scoped `docker status` operation showing Compose file, selected services, container state, and readiness.
  2. Add `dhti-cli config validate` for YAML, URLs, environment variables, and required secrets.
  3. Emit JSON with `--json` on machine-readable commands and retain human-readable defaults.
  4. Add `--no-input` for automation and explicit confirmation for destructive operations.
- **Verification**
  - `npm test`
  - `npm run build`
  - Tests for human/JSON output, valid/invalid compose, running/stopped/unhealthy containers.

### [P2-2] Standardize CLI feedback and contextual next steps

- **Target Files**
  - `src/commands/*.ts`
  - `notes/README.md`
  - `README.md`
- **Context & Rationale**
  - Commands mix `console.log`, `this.log`, `this.warn`, and `this.error`; success/failure conventions vary, and some start operations return success while nested configuration/server steps warn and continue. Flag names such `elixir` and `whl` share char `e`, and operation discovery is uneven.
- **Implementation Steps**
  1. Create shared result/error helpers for headings, success, warning, dry-run, and suggested next commands.
  2. Make start operations report partial success explicitly and exit non-zero if required prerequisites fail.
  3. Resolve conflicting/unclear short flags and document aliases; update generated README.
  4. Include remediation text and exact failing resource/command in all error paths.
- **Verification**
  - `npm test && npm run lint`
  - Snapshot representative help/output for every command and verify no `console.log` remains in core command paths unless explicitly justified.

### [P2-3] Add atomic, resumable data workflows

- **Target Files**
  - `src/commands/synthea.ts`
  - `src/commands/synthetic.ts`
  - `src/utils/fs.ts`
- **Context & Rationale**
  - Downloads and generated JSON can leave partial state; reruns overwrite output and repeat expensive work. Existing filesystem utilities are synchronous and provide no resumable or manifest support.
- **Implementation Steps**
  1. Add output manifest metadata (source, timestamp, count, checksum) and atomic replace semantics.
  2. Support resume/skip-existing for datasets and generated LLM batches.
  3. Add a `--continue-on-error` policy and a summary artifact for partial successes.
  4. Reuse shared atomic write/read helpers and add collision-safe temporary names.
- **Verification**
  - Unit tests for interrupted writes, existing output, resume, checksum mismatch, and partial batch summaries.
  - `npm test && npm run lint`.

### [P2-4] Improve module/template extensibility

- **Target Files**
  - `src/commands/compose.ts:102-151`
  - `src/resources/docker-compose-master.yml`
  - `src/commands/elixir.ts`
  - `src/commands/conch.ts`
- **Context & Rationale**
  - Modules are hardcoded in TypeScript arrays and the resource template is a monolithic YAML file. Adding services requires source changes in multiple places, and custom/third-party templates lack a documented registry.
- **Implementation Steps**
  1. Move module definitions to a typed manifest or resource YAML with service dependencies and volumes.
  2. Validate manifest references against the master Compose file and expose list/describe operations.
  3. Support user-provided module manifests and template directories without overriding built-ins silently.
  4. Document compatibility/version metadata for external elixir/conch repositories.
- **Verification**
  - `npm test && npm run build`
  - Tests for built-in modules, unknown modules, duplicate definitions, missing services, and user override precedence.
