# DHTI Wiki Upgrade Plan

## Objective

Upgrade the `dermatologist/dhti` GitHub Wiki so that it accurately describes the current DHTI repository, CLI, skills, and supported workflows. The update should preserve the wiki's useful role as a navigable, end-user guide, but remove obsolete instructions and add capabilities that now exist in the repository.

This plan is for an implementation agent that has read/write access to the wiki repository and the `dermatologist/dhti` source repository.

## Canonical Sources

Do not use old wiki pages as source of truth. The implementation agent should use these sources, in priority order:

1. Current `README.md` in `dermatologist/dhti` for product positioning and human workflows.
2. Executable CLI source under `src/commands/` for command names, arguments, flags, defaults, and operations.
3. `src/resources/docker-compose-master.yml` for available stack services and Compose behavior.
4. `.agents/skills/` for agent-facing setup and development workflows.
5. `demo.sh`, `e2e.sh`, and `manual.sh` for reproducible worked examples.
6. `package.json` and `notes/README.md` for package version and generated CLI reference.
7. `notes/*.md` for maintained integration-specific documentation.

The current package version is `1.5.1`, and Node.js `>=18` is required. The wiki must not publish stale generated references such as the `1.3.6` version and hard-coded `/home/bpunn/dhti` paths visible in `notes/README.md`.

## Investigation Findings

The following findings should drive the rewrite:

- The `Getting Started` page has a valid basic shape, but it is incomplete and partially misleading. It should lead with the repository's agent-skills quick start, then the human `demo.sh` workflow, and then the explicit CLI workflow.
- The wiki describes a default no-API-key mock demo, but the current README and CLI can use mock fallback or hosted/self-hosted providers depending on environment configuration. The wiki should explain fallback behavior without implying that every provider is available without credentials.
- The `DHTI CLI` and `Compose` pages do not match the full current command surface. The implementation agent must add `copilot`, `mimic`, and the complete OCLIF command set, and document `compose env/read/reset/delete/add` behavior according to source.
- `compose` supports `langserve`, `openmrs`, `ollama`, `langfuse`, `cqlFhir`, `redis`, `neo4j`, `mcpFhir`, `mcpx`, `docktor`, and `medplum`. The wiki currently misses `medplum` in the Compose modules catalog and may list modules with stale expansion behavior.
- The `Conchs` page is missing the important monorepo distinction. `conch init` creates a workspace and copies the starter package; `conch start` supports `--sources` for monorepo packages and `--local` for a local workspace; flat-clone installs use `--workdir` and `--name`.
- The wiki still presents `conch dev` as a normal workflow in `DHTI-CLI`, but the current source and `start-dhti` skill establish that conch changes should be rebuilt as a conch image; the current start-dhti skill explicitly says no conch dev command exists.
- The `Elixirs` page should use the current `init`, `install`, `uninstall`, `dev`, and `start` operations and explain local/monorepo/PyPI/whl installation modes. It should distinguish source synchronization from dependency or Dockerfile changes, which require rebuilding.
- `Configuration` incorrectly anchors configuration to `~/dhti/elixir/app/bootstrap.py` as the only pattern and gives a sample that should be verified against the current template package and runtime bootstrap behavior. The update should explain `docker-compose` environment variables, package bootstrap, the shared bootstrap, and the fact that shared configuration can overwrite package values.
- `Hot Reload` must be rewritten as "development sync and rebuild behavior", not a broad claim that all source changes hot reload. It should document elixir `dev` and runtime bootstrap updates, but not tell users to use `conch dev`.
- `DOCKTOR` examples need source verification for exact operations and flags: `install`, `remove`, `restart`, `list`, `--image`, `--model-path`, `--environment`, `--container`, and `--workdir`. The MCPX gateway and MCP-aware elixir should be described as separate but related concepts.
- `MCP-Agent` uses a feature branch name and should not present a feature branch install as the default. Validate the current template and the README's supported installation path before updating it.
- `Vibe-Coding` points at `.claude` and `prompts/e2e-sample.md`, but the current repository stores skills under `.agents/skills/` and the maintained example under `.agents/skills/start-dhti/examples/e2e-sample.md`. This page needs a path and terminology correction.
- `Scaffolding an Elixir` should prefer the `elixir-generator` and `elixir init` workflows when they match current repository behavior. Cookiecutter remains a valid external alternative only if still supported and version-verified.
- `Synthea` and `Synthetic Data` should be tested against actual subcommands and flags. The wiki should include the complete current operations and avoid implying that an uninstalled JAR or server is ready by default.
- `Medplum` is a current Compose module. Its page needs exact module setup, relevant services, and an explicit statement of alternatives versus default HAPI/CQL/FHIR choices based on the Compose source.
- `MIMIC` is mentioned in `Synthetic-Data` and the README, but the wiki should only document a supported local command or link to maintained documentation. Do not invent a CLI workflow without verification.
- The wiki Home page omits major current features: the DSH plugin in `packages/dsh-dhti`, the GitHub Copilot SDK command, the full agent-skills workflow, Vidhi recipes, CQL support, MCP FHIR, Medplum, MIMIC/Synthea, and DSH skill discovery.
- Existing catalog pages, especially `List-of-open-source-elixirs` and `List-of-open-source-conchs`, should be audited for dead repositories and replaced with a smaller maintained set or clearly marked community entries.

## Repository Preparation

Before editing wiki content:

1. Clone the wiki repository into a temporary directory outside the main repository:

   ```bash
   git clone https://github.com/dermatologist/dhti.wiki.git /tmp/dhti.wiki
   cd /tmp/dhti.wiki
   ```

2. Use a clean branch or an isolated working copy. Do not edit source files in `dermatologist/dhti` as part of this task.
3. Record the current wiki page list and Git revision. Use the wiki repository's Markdown files as the editable inventory.
4. Inventory every wiki `.md` file and every link in `Home.md`.
5. Build a page/status table with columns: page, purpose, canonical source, current status, action, and validation state.

Suggested status values:

- `Rewrite`: substantive current-state mismatch.
- `Update`: valid structure with stale commands or links.
- `Keep`: accurate and useful.
- `Merge`: overlap with another page.
- `Delete-or-redirect`: obsolete or unsupported page.
- `Create`: a current feature with no page.

## Required Wiki Information Architecture

Use a concise Home page as a task-oriented index. Preserve these core sections:

1. Start here
   - `Getting-Started`
   - `DHTI-CLI`
   - `Configuration`
2. Understand DHTI
   - `Architecture`
   - Elixirs
   - Conchs
   - OpenMRS and CDS Hooks testing
3. Build and iterate
   - Agent skills and prompt-oriented development
   - Elixir scaffolding
   - Conch scaffolding
   - Development sync and rebuild behavior
4. Data and integrations
   - Synthea and synthetic data
   - MIMIC
   - Medplum
   - CQL/FHIR/MCP
5. Advanced infrastructure
   - DOCKTOR and MCPX
   - MCP agents
   - LangFuse, Redis, Neo4j, Ollama
6. Community
   - Contribute
   - Open-source elixir and conch catalogs

Create or update pages only where the content is actionable. Avoid keeping pages solely because they currently exist.

## Page-by-Page Work

### Home

Rewrite to state the current product clearly and route users to the right workflow. Add links for agent skills, DSH plugin, Vibe Coding, DHTI CLI, Getting Started, Architecture, Data, and advanced features. Remove claims that are promotional only or cannot be verified by an executable workflow.

### Getting-Started

Replace stale one-minute assumptions with separate, clearly labeled paths:

- Repository quick start using `npx skills add dermatologist/dhti --all`.
- Human quick start using `git clone`, `cd dhti`, and `./demo.sh`.
- Explicit CLI quick start using `npx dhti-cli help` and supported Compose operations.
- OpenMRS profile and CDS Hooks sandbox profile.
- Prerequisites: Node.js `>=18`, Docker, and optional Python for elixir development.
- Cleanup and troubleshooting.

Verify every command with `--help` or source before publishing it.

### DHTI-CLI

Generate command documentation from source and OCLIF help rather than manually inventing a list. Include at minimum:

- `compose`
- `elixir`
- `conch`
- `docker`
- `docktor`
- `synthea`
- `synthetic`
- `mimic`
- `copilot`
- `plugins`
- `help`

For each command, document operations, required flags, defaults, one dry-run example where supported, and one normal example. Do not publish hard-coded local absolute paths in examples.

### Compose

Document each supported module name and its expanded services. Verify the module expansion map in `src/commands/compose.ts` rather than copying a third-party interpretation. Document `add`, `delete`, `read`, `reset`, and `env` according to source, plus `--dry-run`, `--host`, `--file`, `--module`, `--service`, and `--value` when present.

### Elixirs

Document the elixir lifecycle: initialize, install from Git/local/monorepo/PyPI/whl, uninstall, start, dev sync, build Docker image, and runtime bootstrap. Keep the endpoint examples route-aware and warn that `-n` affects route naming.

### Conchs

Document flat Git installs, local installs, monorepo initialization, monorepo startup with `--sources`, local startup with `--local`, and conch image rebuild. Remove the unsupported or stale `conch dev` command if any page still lists it.

### Configuration

Replace the bootstrap-only page with a configuration model:

- Model/provider secrets in environment variables.
- Compose service environment and host-variable substitution.
- Package bootstrap configuration.
- Shared bootstrap override behavior.
- FHIR endpoint selection and restart behavior.
- Ollama, LangFuse, Redis, Neo4j, CQL, and MCP-related settings.

Use verified snippets from current template/configuration sources. Mark values that are examples, not defaults.

### Development and Hot Reload

Merge overlapping guidance if useful. Clearly state:

- Elixir Python source sync is for source changes that do not alter dependencies.
- Dependency, Dockerfile, and layout changes require a rebuild.
- Bootstrap-only changes copy and restart the LangServe container.
- Conch source changes use a rebuild workflow; do not document `conch dev`.
- Docker compose down/up and gateway restart behavior is available through `docker` operations.

### Architecture

Update the component diagram and narrative to include:

- OpenMRS and HAPI/OpenMRS FHIR paths.
- LangServe elixirs.
- CDS Hooks and conchs.
- MCPX/DOCKTOR tools.
- MCP FHIR.
- Redis, Neo4j, LangFuse, Ollama, Medplum, Synthea, and CQL as optional modules.
- FHIR data flow and runtime bootstrap/control flow.

Do not imply that every optional module is installed by default.

### Agent Skills and DSH

Create or expand a page for:

- `.agents/skills/start-dhti`
- `elixir-generator`, `elixir-update`, `conch-generator`, `conch-update`, and `dhti-init`
- Installation through `npx skills add dermatologist/dhti --all`
- `dhti-cli copilot`
- DSH plugin installation and runtime skill discovery
- A warning that skill availability depends on the target AI harness

The exact DSH plugin package path and install syntax must come from current README/package documentation, not old wiki wording.

### Advanced Features

Update or create concise pages for DOCKTOR/MCPX, MCP agents, Medplum, Synthea, Synthetic Data, MIMIC, CQL/FHIR, and Vidhi recipes. Link to maintained source documentation where implementation details live.

### Community and Catalogs

Rewrite contribution guidance around current skill and CLI workflows. Verify sample repository names and remove catalog entries that are placeholders or redirect to dead pages. If a repository cannot be tested, label it as community-maintained and do not guarantee compatibility with the current CLI.

## Source-Of-Truth Matrix

The implementation agent should maintain this matrix while editing:

| Wiki topic                       | Current source of truth                                              |
| -------------------------------- | -------------------------------------------------------------------- |
| Product overview and quick start | `README.md`, `demo.sh`                                               |
| CLI commands and flags           | `src/commands/*.ts`, `npx dhti-cli <command> --help`                 |
| Compose modules                  | `src/commands/compose.ts`, `src/resources/docker-compose-master.yml` |
| Elixir lifecycle                 | `src/commands/elixir.ts`, elixir skill docs                          |
| Conch lifecycle                  | `src/commands/conch.ts`, conch skill docs                            |
| Docker and bootstrap lifecycle   | `src/commands/docker.ts`, `start-dhti` skill                         |
| Agent skills                     | `.agents/skills/*/SKILL.md`                                          |
| Synthea                          | `src/commands/synthea.ts`, `notes/SYNTHEA.md`                        |
| Synthetic/MIMIC                  | `src/commands/synthetic.ts`, `src/commands/mimic.ts`, README         |
| Medplum                          | Compose source, `notes/medplum.md`                                   |
| DSH plugin                       | `packages/dsh-dhti/README.md`, package manifest                      |
| Integration examples             | `e2e.sh`, `manual.sh`, `vidhi/README.md`                             |

## Edit Procedure

1. Export the canonical CLI help output for every command and capture its package/version header.
2. Create or refresh the page/status table before editing.
3. Rewrite high-traffic pages first: Home, Getting Started, DHTI CLI, Compose, Configuration, Architecture.
4. Update lifecycle pages: Elixirs, Conchs, Hot Reload, Development Skills.
5. Add advanced pages or tighten existing pages: DOCKTOR, MCP Agent, Medplum, Synthea, Synthetic Data, MIMIC, CQL/FHIR, Vidhi.
6. Update or remove the community catalog pages.
7. Replace unsupported internal paths and stale repository URLs.
8. Remove duplicated blocks, stale "coming soon" statements, and speculative examples.
9. Cross-link pages only when both targets exist.
10. Keep code blocks copy-pasteable after substituting variables such as `${WORKDIR}`, repository URL, image tag, or route name.

## Command Validation

At minimum, validate these classes of statements:

- Package and Node requirements.
- `npx dhti-cli help` and `npx dhti-cli <command> --help` for every published command.
- `compose add` with `--dry-run` for each documented module.
- `compose read`, `delete`, `reset`, and `env` only if they exist in source and behave as documented.
- Elixir install/init/dev/uninstall/start help and source branches.
- Conch init/install/start help and monorepo/flat/local forms.
- Docker up/down, build, bootstrap, restart, and gateway operations.
- Docktor install/remove/restart/list and MCPX container assumptions.
- Synthea subcommands and synthetic/mimic positional syntax.
- DSH and Copilot installation syntax.

Do not run Docker Compose up or a full stack for documentation validation unless the agent has an approved disposable environment. Use `--dry-run`, `--help`, static source checks, and read-only local Docker metadata instead.

## Link Validation

Before finishing:

- Crawl every wiki link and confirm no broken page names or internal anchors.
- Confirm external links return a page or repository. Mark inaccessible external repositories explicitly rather than silently retaining them.
- Replace stale `.claude` and `prompts/` paths.
- Replace links to `dhti-elixir-template` feature branches unless an exact feature page is intentional.
- Confirm every GitHub repository referenced is public or explain private/community status.
- Ensure `Home.md` links correspond to actual `.md` filenames.

## Acceptance Criteria

The upgrade is complete only when:

1. Every wiki command block matches current CLI source and generated help.
2. No wiki page tells users to run `conch dev` or to use a `.claude` skill path as the canonical skill location.
3. Getting Started gives correct agent, demo, and explicit CLI paths.
4. Compose module names match `src/commands/compose.ts` and Compose expansion source.
5. OpenMRS, CDS Hooks, elixir, conch, Medplum, Synthea, MCP, and DOCKTOR pages agree with current repository documentation.
6. All stale version numbers and hard-coded local paths are removed or explicitly marked as examples.
7. Home and cross-links cover current features, including `.agents/skills`, DSH, Copilot, MCP, DHTI data tools, and advanced modules.
8. At least one end-to-end worked example is executable with documented prerequisites and a stated scope of test.
9. The source/status table has no unresolved `Rewrite` or `Create` items.
10. A final diff contains only wiki content changes; no `dermatologist/dhti` source or configuration files are modified.

## Final Deliverables

The implementation agent should provide:

- A list of rewritten, updated, merged, deleted, and newly created wiki pages.
- A before/after command and module comparison.
- A broken-link report, including intentional external links that could not be verified.
- CLI help or source evidence used for command validation.
- A concise list of remaining risks, especially repository or external-service dependencies not exercised locally.
- The Git revision/commit range used for the wiki update.
