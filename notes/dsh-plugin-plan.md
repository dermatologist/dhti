## Plan: DHTI-Aware DSH Plugin

Create a standalone `packages/dsh-dhti` DSH plugin that helps an agent recognize and use DHTI capabilities through concise, well-described tools, repository skill discovery, prompt/context augmentation, and scoped guardrails. It is not a generic command catalog. Follow the authoritative DSH plugin API (`ctx.tools.register(defineTool(...))`, `inject = ['tools']`, mandatory output schemas/renderers, bundle patch manifest); verify the installed DSH context/hook contract before implementation and do not assume the outline's `agents` service or lifecycle event names.

**Steps**

1. **Resolve DSH extension contracts** — inspect the supported DSH/Cordis and tool package versions/API for tool execution context (`cwd`, `signal`), prompt/context injection, and tool-call interception. Adopt native supported hooks; if native hooks are absent, keep the plugin self-contained with strong tool descriptions, discovered skill metadata, and per-tool validation, and document the limitation rather than registering guessed event names. _Blocks implementation._
2. **Scaffold the plugin package** — create `packages/dsh-dhti` with standalone NodeNext ESM TypeScript build, `lib` output, package `files` and `dsh.bundle.patch` manifest, `cordis.patch.yml` using matching id/name `dsh-dhti`, strict config, and documented package scripts/dependencies. Keep generated build output out of source control unless repository packaging convention requires it.
3. **Implement shared configuration and safety primitives** — defaults: 30s timeout, 5,000-character output cap, skill discovery enabled. Add centralized `runCommand` based only on `execFile`, fixed/allowlisted executable names, structured argument arrays, `cwd` and `signal` from DSH execution context, timeout, bounded output, stderr/nonzero-exit normalization, and sanitized failures. Add workspace-root/path validation, elixir slug validation (`[a-z0-9-]+`), population bound (1..100000), and blocked secret-path checks. Do not expose arbitrary shell or filesystem commands.
4. **Implement repository-aware discovery and context** — recursively inspect `.agents/`, `.agents/skills/`, and `skills/` for `AGENTS.md`, `SKILL.md`, and Markdown files; parse concise name/description/path metadata, handle malformed/duplicate/empty inputs, and cap injected prompt context at 20 skills. Use the supported DSH prompt hook found in step 1; retain `dhti_list_skills` for the agent to request the full compact inventory.
5. **Register the five agent-native tools** — through `defineTool` with clear intent-oriented descriptions, per-property `required: true` where applicable, explicit `additionalProperties: false` on object schemas, mandatory output schema/render functions, and consistent `{success, result}` / `{success, error}` outputs: `dhti_create_elixir`, `dhti_start_environment`, `dhti_generate_synthea`, `dhti_list_skills`, and `dhti_doctor`. Keep outputs compact; never return generated patient records or raw Docker logs.
6. **Connect tools to safe DHTI operations** — use active repository cwd and cancellation throughout. Current CLI is `dhti-cli` (not `dhti`); existing elixir init and Docker/Synthea paths include shell-based subprocesses and defaults to `~/dhti`, so audit every delegated path. Prefer direct fixed-executable calls through `runCommand` for Docker Compose and Java/Synthea, and only use `dhti-cli` subcommands after confirming they preserve argument safety, cwd, cancellation, and workspace semantics. For elixir scaffolding, use the existing template/starter behavior with fixed `npx degit` arguments or make the narrow CLI operation safe first; do not route user input through command strings.
7. **Add `dhti-cli install-dsh`** — implement as a separate OCLIF command in the root CLI. It should verify DSH availability and the built plugin entry, generate `.dhti/dsh/cordis.patch.yml` with an absolute plugin path and configured timeout, print temporary `dsh web --patch ...` and permanent `dsh plugin add ...` instructions, and never mutate user-level profiles. Validate destination/path handling and keep generated patch content deterministic.
8. **Test and document** — package unit tests for tool registration/output, schema and guard validation, command success/timeout/abort/stderr/nonzero behavior, nested/duplicate/malformed skill discovery, prompt augmentation, and doctor results; fixture-based integration tests for supported context and interception behavior. Add root CLI tests for the installer. Document install, local development, tests, available tools and schemas, security model, architecture, and troubleshooting.

**Relevant files**

- `/home/bpunn/repos/dhti/notes/dsh-plugin.md` — original feature outline and acceptance criteria; reconcile outdated API assumptions.
- `/home/bpunn/.agents/skills/creating-dsh-plugins/SKILL.md` — authoritative DSH API, package layout, mandatory tool schema/output and bundle patch conventions.
- `/home/bpunn/repos/dhti/src/commands/elixir.ts` — `elixir init` template and starter-copy behavior; currently uses shell-based `exec` and `npx degit` command strings.
- `/home/bpunn/repos/dhti/src/commands/synthea.ts` — `synthea generate` population/workdir semantics; internally constructs a shell command for Java.
- `/home/bpunn/repos/dhti/src/commands/docker.ts` — `--up` behavior; uses shell-string execution, so plugin should not blindly delegate.
- `/home/bpunn/repos/dhti/src/commands/compose.ts` — compose configuration defaults and module names; current compose defaults point to `~/dhti`.
- `/home/bpunn/repos/dhti/.agents/skills/start-dhti/SKILL.md` — environment preflight, profiles, and existing CLI workflow semantics.
- `/home/bpunn/repos/dhti/.agents/skills/elixir-generator/SKILL.md` — elixir naming, scaffolding, starter, and quality expectations.
- `/home/bpunn/repos/dhti/package.json`, `/home/bpunn/repos/dhti/tsconfig.json`, `/home/bpunn/repos/dhti/test/commands/synthea.test.ts` — root OCLIF/Mocha conventions and existing CLI test patterns.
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
- Avoid unrelated refactoring of existing CLI commands; change only an operation whose safety contract is required by plugin delegation, otherwise implement its safe direct equivalent in the plugin.
- Keep generated patient data and raw Docker logs out of tool results; constrain all side effects to the active repository/workspace or an explicitly verified compose location.
