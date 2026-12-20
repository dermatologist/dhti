# Plan: Integrate DHTI Skills into dsh-dhti Plugin (GitHub-Based, Fully Standalone)

## TL;DR

The dsh-dhti plugin has 15+ tools that wrap dhti-cli commands, but lacks the **skills** (workflow guidance documents) that tell an AI agent HOW to use these tools effectively. This plan integrates the three DHTI skills (`conch-generator`, `elixir-generator`, `start-dhti`) into the plugin by **fetching them directly from the GitHub repository at runtime**, making the plugin fully standalone with no local file dependencies.

**Approach**: Fetch skills from GitHub raw content URLs at runtime, cache locally for performance, enhance tool descriptions with skill references, create skill execution framework. **Zero local dependencies** — skills loaded from `https://raw.githubusercontent.com/dermatologist/dhti/develop/.agents/skills/` and work even if plugin is copied standalone.

---

## Discovery Findings

### Current Plugin State

- **Location**: `/home/beapen/gitcola/dhti/packages/dsh-dhti/`
- **Tools registered**: 15+ tools across 5 categories:
  - **Elixir tools**: `dhti_create_elixir`, `dhti_install_elixir`, `dhti_start_elixir`
  - **Conch tools**: `dhti_install_conch`, `dhti_init_conch`, `dhti_start_conch`
  - **Environment tools**: `dhti_add_module`, `dhti_start_environment`, `dhti_stop_environment`, `dhti_build_image`
  - **Data tools**: `dhti_generate_synthea`, `dhti_upload_synthea`, `dhti_load_mimic`
  - **Utility tools**: `dhti_bootstrap_config`, `dhti_list_skills`, `dhti_doctor`
- **Existing skill discovery**: `dhti_list_skills` tool can discover skills from local `.agents/skills/` directory
- **Missing**: Skills are NOT loaded into the plugin; agents have no workflow guidance when using tools

### Skills to Integrate (From GitHub)

**GitHub Repository**: `https://github.com/dermatologist/dhti`
**Branch**: `develop`
**Skills Directory**: `.agents/skills/`
**Raw URL Base**: `https://raw.githubusercontent.com/dermatologist/dhti/develop/.agents/skills/`

#### 1. `conch-generator` Skill

- **URL**: `https://raw.githubusercontent.com/dermatologist/dhti/develop/.agents/skills/conch-generator/SKILL.md`
- **Purpose**: Guide agents through creating OpenMRS ESM microfrontends
- **Workflow phases**: Preflight → Requirements → Scaffolding → Adaptation → Planning → Implementation → Testing → Documentation → Running
- **Tools needed**: `dhti_init_conch`, `dhti_install_conch`, `dhti_start_conch`, file system access, terminal execution
- **Key patterns**: Monorepo structure, useDhti hook integration, patient context handling

#### 2. `elixir-generator` Skill

- **URL**: `https://raw.githubusercontent.com/dermatologist/dhti/develop/.agents/skills/elixir-generator/SKILL.md`
- **Purpose**: Guide agents through creating LangServe-based GenAI backend services
- **Workflow phases**: Preflight → Environment → Planning → Implementation → Testing → Documentation
- **Tools needed**: `dhti_create_elixir`, `dhti_install_elixir`, `dhti_start_elixir`, `dhti_bootstrap_config`, subagent spawning
- **Key patterns**: DhtiChain class, Pydantic schemas, CDS Hooks integration, FHIR endpoints

#### 3. `start-dhti` Skill

- **URL**: `https://raw.githubusercontent.com/dermatologist/dhti/develop/.agents/skills/start-dhti/SKILL.md`
- **Purpose**: Orchestrate DHTI infrastructure using Docker Compose
- **Workflow phases**: Variable resolution → Prerequisites → Dry-run → Configure → Install → Start → Verify
- **Tools needed**: `dhti_add_module`, `dhti_start_environment`, `dhti_stop_environment`, `dhti_doctor`, `dhti_build_image`
- **Key patterns**: Module flags, health checks, dev sync vs rebuild, profile selection (OpenMRS/CDS)

### Integration Challenges

1. **Network dependency** — Requires internet access to fetch skills from GitHub
2. **Caching strategy** — Need to cache skills locally to avoid repeated network calls
3. **Offline fallback** — What happens when GitHub is unreachable?
4. **Version control** — Skills tied to `develop` branch; need strategy for updates/stability
5. **Rate limiting** — GitHub API/raw content rate limits for unauthenticated requests

---

## Steps

### Phase 1: GitHub Skill Fetching (Steps 1-4)

1. **Create GitHub skill fetcher utility**
   - Create `src/utils/github-fetcher.ts`
   - Implement `fetchSkillFromGitHub(skillName: string): Promise<string | null>`
   - Construct raw URL: `https://raw.githubusercontent.com/dermatologist/dhti/develop/.agents/skills/{skillName}/SKILL.md`
   - Use Node.js `fetch` API (available in Node 18+)
   - Handle network errors gracefully (return null, don't crash)
   - Add timeout (e.g., 10 seconds) to prevent hanging

2. **Implement skill caching layer**
   - Create `src/utils/skill-cache.ts`
   - Implement in-memory cache with TTL (e.g., 1 hour)
   - Add optional file-based cache in `~/.dhti-cache/skills/` for persistence
   - Cache key: `{skillName}-{branch}-{hash}`
   - Check cache before fetching from GitHub
   - Invalidate cache on manual refresh or TTL expiry

3. **Create skill loader with fallbacks**
   - Create `src/utils/skill-loader.ts`
   - Implement `loadSkill(skillName: string): Promise<SkillContent | null>`
   - Fetch order:
     1. Check in-memory cache
     2. Check file-based cache
     3. Fetch from GitHub
     4. Return null if all fail
   - Parse Markdown to extract metadata (name, description, phases, tools)
   - Return structured skill object with content and metadata

4. **Add GitHub configuration**
   - Create `src/utils/github-config.ts`
   - Define configurable constants:
     - `GITHUB_REPO = 'dermatologist/dhti'`
     - `GITHUB_BRANCH = 'develop'`
     - `GITHUB_SKILLS_DIR = '.agents/skills'`
     - `GITHUB_RAW_BASE_URL = 'https://raw.githubusercontent.com'`
   - Support environment variable overrides:
     - `DHTI_GITHUB_REPO`
     - `DHTI_GITHUB_BRANCH`
     - `DHTI_SKIP_GITHUB_SKILLS` (for offline mode)
   - Add cache directory configuration (`~/.dhti-cache/skills/`)

_Steps 1-4 can run in parallel_

---

### Phase 2: Enhance Tool Descriptions (Steps 5-7)

5. **Add skill references to tool descriptions**
   - Update elixir tools to reference `elixir-generator` skill
   - Update conch tools to reference `conch-generator` skill
   - Update environment tools to reference `start-dhti` skill
   - Example: "Use `dhti_create_elixir` as part of the `elixir-generator` workflow. See skill documentation for complete phase-by-phase guidance."

6. **Add workflow context parameters** (optional)
   - Add optional `workflowPhase` parameter to tools where applicable
   - Add `skillContext` parameter for passing workflow state
   - Example: `dhti_create_elixir` accepts `workflowPhase: "scaffolding" | "implementation" | "testing"`

7. **Create skill-aware tool wrappers**
   - Create `src/utils/skill-context.ts`
   - Implement `withSkillContext(skillName: string, toolFn: Tool): Tool` wrapper
   - Add skill-specific validation and guidance to tool execution
   - Log which skill/workflow phase is being executed

_Depends on_: Phase 1 completion

---

### Phase 3: Skill Execution Framework (Steps 8-10)

8. **Create skill orchestration tool**
   - Create new tool: `dhti_execute_skill`
   - Parameters: `skillName`, `phase`, `context`, `userInputs`
   - Load skill content from GitHub (via cache)
   - Orchestrate multi-step workflows by calling underlying tools
   - Maintain workflow state between steps
   - Handle network failures gracefully (use cached version)

9. **Add workflow state management**
   - Create `src/utils/workflow-state.ts`
   - Implement `WorkflowState` class for tracking phase progress
   - Support checkpoint/resume for long-running workflows
   - Store state in memory (optional: file system for persistence)

10. **Create skill validation tool**
    - Create new tool: `dhti_validate_skill_prerequisites`
    - Load skill from GitHub cache and extract prerequisite checks
    - Check environment before skill execution (Node.js, Docker, Python, etc.)
    - Return detailed prerequisite status with recommendations
    - Work offline using cached skill content

_Depends on_: Phase 2 completion

---

### Phase 4: Plugin Integration (Steps 11-14)

11. **Update plugin's apply() function**
    - Import skill loader in `src/index.ts`
    - Pre-fetch all 3 skills at plugin initialization (async, non-blocking)
    - Register skill orchestration tools
    - Add skill context middleware to existing tools
    - Log skill loading status (success/failure/cache hit)

12. **Enhance dhti_list_skills tool**
    - Update to fetch skill list from GitHub
    - Parse directory listing or use hardcoded known skills list
    - Add skill categorization (by purpose: generator, orchestrator, utility)
    - Include workflow phase information
    - Show which tools each skill uses
    - Add `source` field: "github" with URL to skill
    - Show cache status (cached/fresh/stale)

13. **Add skill documentation tool**
    - Create new tool: `dhti_get_skill_documentation`
    - Load and return full skill content from GitHub (via cache)
    - Support filtering by phase or section
    - Return in structured format (Markdown or parsed JSON)
    - Include GitHub URL for reference
    - Add `lastUpdated` timestamp from cache

14. **Add skill refresh tool**
    - Create new tool: `dhti_refresh_skills`
    - Force refresh skill cache from GitHub
    - Clear old cache entries
    - Fetch all known skills
    - Return refresh status for each skill
    - Useful for updating skills without restart

_Depends on_: Phase 3 completion

---

### Phase 5: Testing & Validation (Steps 15-18)

15. **Write unit tests for GitHub fetcher**
    - Test `fetchSkillFromGitHub()` with mocked fetch
    - Test network error handling (timeout, 404, 500)
    - Test URL construction for different skill names
    - Test fallback to cache on network failure

16. **Write unit tests for skill cache**
    - Test cache hit/miss scenarios
    - Test TTL expiry
    - Test file-based cache persistence
    - Test cache invalidation

17. **Write integration tests for skill workflows**
    - Test `dhti_execute_skill` with mock tool calls
    - Test workflow state persistence
    - Test prerequisite validation
    - Test offline mode (cache-only operation)

18. **Update plugin README**
    - Document GitHub-based skill loading approach
    - Show example skill usage patterns
    - List all integrated skills with GitHub URLs
    - Explain caching strategy and offline mode
    - Document environment variables for configuration

_Depends on_: Phase 4 completion

---

## Relevant Files

### Files to Create

- `packages/dsh-dhti/src/utils/github-fetcher.ts` — Fetch skills from GitHub raw URLs
- `packages/dsh-dhti/src/utils/skill-cache.ts` — In-memory and file-based caching
- `packages/dsh-dhti/src/utils/skill-loader.ts` — Load skills with fallbacks
- `packages/dsh-dhti/src/utils/github-config.ts` — GitHub repository configuration
- `packages/dsh-dhti/src/utils/skill-context.ts` — Add skill context to tool execution
- `packages/dsh-dhti/src/utils/workflow-state.ts` — Track multi-step workflow state

### Files to Modify

- `packages/dsh-dhti/src/index.ts` — **CRITICAL**: Register skill tools, pre-fetch skills at init
  - Update `registerElixirTools()` to reference `elixir-generator` skill
  - Update `registerConchTools()` to reference `conch-generator` skill
  - Update `registerEnvironmentTools()` to reference `start-dhti` skill
  - Add `registerSkillTools()` function for skill orchestration
  - Add async skill pre-fetching in `apply()` function
- `packages/dsh-dhti/src/utils/skill-discovery.ts` — **OPTIONAL**: Keep for backward compatibility with local skills
- `packages/dsh-dhti/package.json` — No changes needed (skills fetched from GitHub)

### Files NOT Required (No Local Dependencies)

- `.agents/skills/` directory — **NOT REQUIRED**, plugin works standalone
- Any local skill files — **ALL skills from GitHub**

### Reference Patterns

- Use existing `runDhtiCli()` wrapper pattern for tool execution
- Follow existing `defineTool()` schema patterns (parameters, output, render)
- Use Node.js `fetch` API (available in Node 18+)
- Use Node.js `fs` and `path` modules for cache file operations
- Mirror existing tool structure (elixir/conch/environment/data/utility categories)

---

## Verification

### Automated Tests

1. **Run unit tests**: `npm test` in `packages/dsh-dhti/`
   - Verify all 15+ existing tools still work
   - Verify new skill tools register correctly
   - Verify GitHub fetcher constructs correct URLs
   - Verify cache hit/miss logic works correctly
   - Verify skill loader handles network failures gracefully

2. **Build validation**: `npm run build`
   - Verify `lib/utils/github-fetcher.js` compiles without errors
   - Verify `lib/utils/skill-cache.js` compiles without errors
   - Check NO skill files in `lib/` (they're fetched from GitHub)

3. **Lint check**: `npm run lint`
   - Ensure no TypeScript errors in new skill code

4. **Tool registration test**: Start dsh harness with plugin
   - Verify plugin initializes and pre-fetches skills
   - Verify `dhti_list_skills` returns 3 skills with GitHub URLs
   - Verify `dhti_get_skill_documentation` returns full skill content
   - Verify tool descriptions mention relevant skills
   - Verify cache status is shown

5. **Offline mode test**: Block network access, restart harness
   - Verify plugin still loads (uses cached skills)
   - Verify `dhti_list_skills` shows cached skills
   - Verify skill documentation works from cache
   - Verify warning logged about stale cache

### Manual Validation

1. **Skill loading verification**
   - Load plugin in dsh harness with network access
   - Check logs for skill pre-fetch status
   - Call `dhti_list_skills` → should show conch-generator, elixir-generator, start-dhti with GitHub URLs
   - Call `dhti_get_skill_documentation` for each skill → should return full workflow guidance
   - Verify skill content matches GitHub repository

2. **Cache verification**
   - Check `~/.dhti-cache/skills/` directory created
   - Verify skill files cached locally
   - Restart harness → verify cache hit (no network fetch)
   - Call `dhti_refresh_skills` → verify cache updated

3. **Tool description verification**
   - Check tool list in harness → elixir tools should mention `elixir-generator` skill
   - Verify descriptions guide users to skills for workflow context

4. **Offline mode test**
   - Disconnect network or block GitHub
   - Restart harness
   - Verify skills still available from cache
   - Verify tools work normally
   - Verify appropriate warnings logged

5. **Workflow execution test** (if subagent available)
   - Ask agent to "create a new elixir" → should reference elixir-generator skill
   - Verify agent follows skill workflow phases
   - Check agent calls tools in correct sequence per skill guidance

---

## Decisions

### In Scope

- Fetching skills from GitHub at runtime (no local files needed)
- In-memory and file-based caching for performance
- Enhancing tool descriptions with skill references
- Creating skill orchestration framework
- Adding workflow state management
- Offline mode support (cache-only operation)
- Manual cache refresh capability

### Out of Scope

- Modifying the actual skill content on GitHub
- Creating new skills beyond the 3 specified
- Changing dhti-cli commands themselves
- Implementing automatic skill updates (manual refresh only)
- Implementing full workflow automation (agents still execute steps, skills guide them)

### Assumptions

- Plugin has internet access on first run (to fetch skills)
- Subsequent runs can work offline using cache
- GitHub raw content URLs are stable and reliable
- Node.js 18+ `fetch` API is available
- Users have write access to `~/.dhti-cache/` directory
- Agents will read skill documentation and follow workflows voluntarily

### Key Design Decision: GitHub-Based vs Local Files

**Chosen**: Fetch from GitHub at runtime with caching
**Rationale**:

- **Fully standalone** — Plugin works anywhere, no local skill files needed
- **Always up-to-date** — Fetches latest skills from `develop` branch
- **Zero maintenance** — No sync, no duplication, no version drift
- **Flexible** — Environment variables allow custom repo/branch
- **Offline capable** — Cache provides fallback when network unavailable
  **Trade-offs**:
- Requires internet on first run (mitigated by cache)
- GitHub rate limits (mitigated by caching, unauthenticated limit is ~60/hr which is plenty)
- Slight latency on cold start (mitigated by parallel pre-fetch)

---

## Further Considerations

1. **GitHub authentication**: Should we use authenticated API calls?
   - **Option A**: Unauthenticated raw URLs (simpler, rate-limited to ~60/hr)
   - **Option B**: Authenticated with token (higher limits, requires secret management)
   - **Option C**: Hybrid (unauthenticated first, fallback to auth if configured)
   - **Recommendation**: Option A — unauthenticated is sufficient for 3 skills, rate limit not an issue with caching

2. **Branch strategy**: Which branch to fetch from?
   - **Option A**: Always `develop` (latest skills, potentially unstable)
   - **Option B**: Always `main` (stable skills, potentially outdated)
   - **Option C**: Configurable via env var (flexible, user-controlled)
   - **Recommendation**: Option C — default to `develop`, allow `DHTI_GITHUB_BRANCH` override

3. **Cache invalidation**: When to invalidate cache?
   - **Option A**: Time-based only (TTL, e.g., 1 hour)
   - **Option B**: Manual refresh only (`dhti_refresh_skills`)
   - **Option C**: TTL + manual refresh + startup check (ETag/Last-Modified)
   - **Recommendation**: Option B — manual refresh gives user control, TTL as safety net (24 hours)

4. **Cache location**: Where to store cache?
   - **Option A**: Plugin directory (`packages/dsh-dhti/.cache/`)
   - **Option B**: User home (`~/.dhti-cache/skills/`)
   - **Option C**: OS temp directory (`/tmp/dhti-cache/`)
   - **Recommendation**: Option B — persistent across plugin updates, user-controlled

5. **Skill versioning**: How to handle skill updates?
   - **Option A**: No versioning (always latest from branch)
   - **Option B**: Pin to Git commit hash (stable, requires manual updates)
   - **Option C**: Semantic versioning tags (e.g., `skills-v1.2.0`)
   - **Recommendation**: Option A — skills are documentation, backward-compatible updates expected

6. **Fallback to local skills**: Should we check local `.agents/skills/` if GitHub fails?
   - **Option A**: GitHub only (fail if unreachable and no cache)
   - **Option B**: GitHub first, then local fallback
   - **Option C**: Local first, then GitHub fallback
   - **Recommendation**: Option B — GitHub is primary, local as emergency fallback (backward compat)

7. **Skill validation**: Should we validate fetched skill content?
   - **Option A**: No validation (trust GitHub content)
   - **Option B**: Basic validation (non-empty, valid Markdown)
   - **Option C**: Schema validation (check required sections)
   - **Recommendation**: Option B — basic checks only, don't over-engineer
