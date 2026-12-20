# Plan: DSH-DHTI Package Fixes for Sandbox, Timeouts, and UX

## Overview

This plan addresses 5 critical fixes for the `dsh-dhti` package to improve sandbox compatibility, timeout handling, path resolution, directory management, and user feedback during long-running operations.

**TL;DR**: Enhance `command-runner.ts` with sandbox-aware npm handling, configurable timeouts, path normalization, and directory auto-creation. Add new `polling.ts` utility for workflow monitoring with progress feedback. Update all tool wrappers in `index.ts` to use new features.

---

## Discovery Findings

### Current State Analysis

- **Package Location**: `/home/beapen/gitcola/dhti/packages/dsh-dhti/`
- **Main Entry**: `src/index.ts` (1400+ lines, registers 18+ CLI tools)
- **Command Execution**: `src/utils/command-runner.ts` uses `execFile` with 30s default timeout
- **No Polling**: Zero retry/polling mechanisms exist
- **No Directory Creation**: Only 1 instance of `mkdir` found (skill cache initialization)
- **Path Issues**: No normalization of user-provided `workdir` parameters
- **npm Sandbox**: No `--prefix` or cache redirection for sandboxed environments

### Key Files to Modify

1. `src/utils/command-runner.ts` - Core command execution logic
2. `src/index.ts` - All tool wrappers (18+ tools)
3. `src/utils/workflow-state.ts` - Workflow tracking (for progress feedback)

### New Files to Create

1. `src/utils/polling.ts` - Polling and retry logic
2. `src/utils/path-utils.ts` - Path normalization and directory creation
3. `src/utils/npm-sandbox.ts` - Sandbox-aware npm configuration

---

## Implementation Plan

### Phase 1: Foundation (Low Risk, High Impact)

#### Step 1: Path Normalization Utility

**File**: Create `src/utils/path-utils.ts`

**Implementation**:

- Export `normalizePath(path: string): string` - resolves to absolute, normalizes separators
- Export `ensureDirectoryExists(dir: string): Promise<boolean>` - creates directory recursively
- Export `validateWorkspacePath(path: string, workspaceRoot: string): boolean` - security validation
- Use `path.resolve()`, `path.normalize()`, and `fs.stat()` for validation

**Dependencies**: None (Node.js built-ins only)

#### Step 2: Directory Auto-Creation

**File**: Modify `src/utils/command-runner.ts`

**Changes**:

- Add `ensureCwdExists?: boolean` to `CommandOptions` interface
- Import `ensureDirectoryExists` from `path-utils.ts`
- Add pre-execution check: if `ensureCwdExists`, call `ensureDirectoryExists(cwd)` before `execFile`
- Return early error if directory creation fails

**Verification**:

- Unit test: Call `runCommand` with non-existent `cwd` and `ensureCwdExists: true`
- Verify directory is created before command execution

#### Step 3: Path Normalization in Command Runner

**File**: Modify `src/utils/command-runner.ts`

**Changes**:

- Import `normalizePath` from `path-utils.ts`
- Normalize `cwd` immediately after validation: `const normalizedCwd = normalizePath(cwd)`
- Use `normalizedCwd` for all subsequent operations

**Dependencies**: Step 1 (path-utils.ts)

---

### Phase 2: Sandbox & Timeout Handling

#### Step 4: Sandbox-Aware npm Configuration

**File**: Create `src/utils/npm-sandbox.ts`

**Implementation**:

- Export `getNpmEnvironment(cwd: string): NodeJS.ProcessEnv` - returns env with sandbox settings
- Set `NPM_CONFIG_CACHE=${cwd}/.npm` to redirect cache to workspace
- Set `NPM_CONFIG_PREFIX=${cwd}/.npm-global` for global packages
- Set `NPM_CONFIG_USERCONFIG=${cwd}/.npmrc` for user config
- Set `NPX_CONFIG_PREFIX=${cwd}/.npm-global` for npx consistency
- Merge with `process.env` to preserve other environment variables

**Usage Pattern**:

```typescript
const sandboxEnv = getNpmEnvironment(workdir)
const result = await runCommand('npm', ['install'], {cwd: workdir, env: sandboxEnv})
```

**Dependencies**: None

#### Step 5: Configurable Timeouts

**File**: Modify `src/utils/command-runner.ts`

**Changes**:

- Add `COMMAND_TIMEOUTS` constant with presets:
  - `docker build`: 600000ms (10 min)
  - `docker-compose up`: 300000ms (5 min)
  - `npm install`: 300000ms (5 min)
  - `npx`: 30000ms (30s, default)
- Add `getTimeoutForCommand(command: string, args: string[]): number` function
- Modify `runCommand` to use auto-detected timeout if not explicitly provided
- Add `timeoutOverride?: number` to `CommandOptions` for manual override

**Dependencies**: None

#### Step 6: Enhanced CommandResult Interface

**File**: Modify `src/utils/command-runner.ts`

**Changes**:

- Add `command?: string` to `CommandResult`
- Add `args?: string[]` to `CommandResult`
- Add `exitCode?: number` to `CommandResult`
- Add `durationMs?: number` to `CommandResult`
- Track `startTime = Date.now()` before `execFileAsync`
- Populate all new fields in both success and error paths

**Dependencies**: None

---

### Phase 3: Polling & Progress Feedback

#### Step 7: Polling Utility

**File**: Create `src/utils/polling.ts`

**Implementation**:

- Export `PollingOptions` interface:
  - `maxAttempts?: number` (default: 10)
  - `intervalMs?: number` (default: 1000)
  - `timeoutMs?: number` (default: 30000)
  - `backoffMultiplier?: number` (default: 1.5)
  - `onProgress?: (attempt: number, info: any) => void` (NEW for feedback)
- Export `pollUntil<T>(condition: () => Promise<T | null>, options: PollingOptions)` function
- Implement exponential backoff between attempts
- Call `onProgress` callback before each attempt with `{attempt, totalAttempts, elapsedMs}`
- Return `{success: boolean, result: T | null, attempts: number, elapsedMs: number}`

**Dependencies**: None

#### Step 8: Progress Feedback Integration

**File**: Modify `src/utils/workflow-state.ts`

**Changes**:

- Add `progress?: {currentStep: string; totalSteps: number; elapsedMs: number}` to `WorkflowState`
- Add `updateProgress(step: string, total: number, elapsed: number)` method
- Add `getProgressReport(): string` method for formatted progress output

**File**: Modify `src/index.ts`

**Changes**:

- For long-running tools (docker build, npm install, container startup):
  - Call `workflowStateManager.updateProgress()` before starting
  - Use `pollUntil` with `onProgress` callback that updates workflow state
  - Return progress report in tool output

**Dependencies**: Step 7 (polling.ts)

#### Step 9: Apply Sandbox Env to npm/npx Commands

**File**: Modify `src/index.ts`

**Changes**:

- Import `getNpmEnvironment` from `npm-sandbox.ts`
- For ALL `npx` and `npm` commands in tool wrappers:
  - Add `env: getNpmEnvironment(workdir)` to `CommandOptions`
  - Add `ensureCwdExists: true` to `CommandOptions`
- Tools to update (18+ total):
  - `dhti_create_elixir`, `dhti_install_elixir`, `dhti_start_elixir`
  - `dhti_install_conch`, `dhti_init_conch_workspace`, `dhti_start_conch`
  - `dhti_compose_add`, `dhti_compose_start`, `dhti_compose_stop`
  - `dhti_docker_build`, `dhti_synthea_generate`, `dhti_synthea_upload`
  - `dhti_mimic_load`, `dhti_bootstrap_update`, `dhti_doctor_run`
  - All skill loading tools

**Dependencies**: Step 4 (npm-sandbox.ts), Step 2 (ensureCwdExists)

---

### Phase 4: Integration & Testing

#### Step 10: Add Polling to Docker Operations

**File**: Modify `src/index.ts`

**Changes**:

- For `dhti_compose_start`: Use `pollUntil` to check container health
- For `dhti_docker_build`: Use `pollUntil` to verify image creation
- For `dhti_start_elixir`/`dhti_start_conch`: Poll for service readiness
- Add `onProgress` callbacks to show "Waiting for container to start..." messages

**Dependencies**: Step 7 (polling.ts), Step 8 (progress feedback)

#### Step 11: Update Error Messages with Context

**File**: Modify `src/utils/command-runner.ts`

**Changes**:

- In error handling, include `command` and `args` in error messages
- Add duration to timeout errors: `timed out after ${timeout}ms (ran for ${durationMs}ms)`
- Add exit code to generic errors when available

**Dependencies**: Step 6 (enhanced CommandResult)

#### Step 12: Add Comprehensive Tests

**Files**: Create/Modify `test/utils/`

**Tests to Add**:

1. `path-utils.test.ts`:
   - `normalizePath` with relative/absolute paths
   - `ensureDirectoryExists` with nested paths
   - `validateWorkspacePath` with traversal attempts

2. `npm-sandbox.test.ts`:
   - `getNpmEnvironment` sets correct variables
   - Preserves existing environment variables

3. `polling.test.ts`:
   - Success on first attempt
   - Success after retries
   - Timeout before max attempts
   - `onProgress` callback called correctly

4. `command-runner.test.ts`:
   - Auto-directory creation with `ensureCwdExists`
   - Path normalization
   - Command-specific timeouts
   - Enhanced error context

**Dependencies**: All previous steps

---

## Relevant Files

### Files to Create

- `src/utils/path-utils.ts` - Path normalization and directory creation
- `src/utils/polling.ts` - Polling with progress callbacks
- `src/utils/npm-sandbox.ts` - Sandbox-aware npm environment
- `test/utils/path-utils.test.ts` - Tests for path utilities
- `test/utils/polling.test.ts` - Tests for polling logic
- `test/utils/npm-sandbox.test.ts` - Tests for sandbox config

### Files to Modify

- `src/utils/command-runner.ts` - Core changes (timeout, path, directory, error context)
- `src/utils/workflow-state.ts` - Add progress tracking
- `src/index.ts` - Update all 18+ tool wrappers to use new features
- `test/utils/command-runner.test.ts` - Add tests for new features

### Files to Reference (No Changes)

- `src/utils/skill-cache.ts` - Example of existing `mkdir` usage
- `package.json` - For dependency verification

---

## Verification

### Automated Tests

1. **Run Unit Tests**: `cd packages/dsh-dhti && npm test`
   - Verify all new test files pass
   - Verify existing tests still pass

2. **Type Checking**: `npm run build`
   - Verify TypeScript compilation succeeds
   - Check for type errors in new files

3. **Linting**: `npm run lint`
   - Verify no ESLint errors in new/modified files

### Manual Testing

1. **Sandbox Test**:

   ```bash
   cd /tmp/test-dhti
   npx dsh-dhti dhti_create_elixir --name test-elixir --workdir ./elixirs
   # Verify: Directory created, npm cache in ./elixirs/.npm
   ```

2. **Timeout Test**:

   ```bash
   # Simulate slow docker build
   time npx dsh-dhti dhti_docker_build --name test-image
   # Verify: No timeout error for builds < 10 min
   ```

3. **Progress Feedback Test**:

   ```bash
   # Start long-running workflow
   npx dsh-dhti dhti_compose_start --modules langserve,openmrs
   # Verify: Progress messages shown during startup
   ```

4. **Path Resolution Test**:
   ```bash
   cd /tmp
   npx dsh-dhti dhti_create_elixir --name test --workdir ../another/dir/elixirs
   # Verify: Works with relative paths, creates all parent directories
   ```

### Integration Testing

1. **Full Workflow Test**:
   - Run complete elixir creation workflow
   - Verify no permission errors in sandboxed environments
   - Verify progress feedback shown at each step

2. **Error Handling Test**:
   - Trigger timeout (use very short timeout override)
   - Trigger permission error (read-only directory)
   - Verify enhanced error messages include context

---

## Decisions

### Design Decisions Made

1. **Use `execFile` not `exec`**: Maintains security (no shell injection)
2. **Sandbox via environment variables**: Cleaner than `--prefix` flags, works for both npm and npx
3. **Exponential backoff for polling**: Prevents overwhelming services during retries
4. **Auto-directory creation optional**: Backward compatible, opt-in via `ensureCwdExists`
5. **Command-specific timeout presets**: Balances automation with manual override capability

### Scope Boundaries

**Included**:

- All 5 requested fixes (sandbox, polling, directories, paths, timeouts)
- Unit tests for new utilities
- Integration with existing tool wrappers
- Progress feedback for long-running operations

**Excluded**:

- Changes to DHTI CLI itself (`dhti-cli` package)
- Changes to Docker Compose templates
- Changes to skill documentation
- GUI/CLI progress bars (text-only feedback)
- Network retry logic for GitHub API (out of scope, can be added later)

---

## Further Considerations

### Optional Enhancements (Future)

1. **Progress Bars**: Consider `cli-progress` or `ora` for nicer UX (adds dependency)
2. **Network Retry**: Add retry logic for GitHub API calls with circuit breaker pattern
3. **Cache Cleanup**: Add `npm cache clean` option for sandbox environments
4. **Parallel Directory Creation**: Use `Promise.all()` for multiple directory creations
5. **Timeout Warnings**: Log warning at 80% timeout before expiration

### Trade-offs

1. **Environment Variable Approach**:
   - ✅ Works for both npm and npx
   - ✅ No flag parsing needed
   - ⚠️ May conflict with user's global npm config
   - **Recommendation**: Document in README, add `--no-sandbox` flag option

2. **Auto-Directory Creation**:
   - ✅ Prevents common errors
   - ✅ Better UX
   - ⚠️ May hide misconfiguration
   - **Recommendation**: Log warning when auto-creating directories

3. **Command-Specific Timeouts**:
   - ✅ Prevents premature timeouts
   - ✅ No user configuration needed
   - ⚠️ Hard-coded values may not fit all use cases
   - **Recommendation**: Allow override via `timeoutOverride` option

---

## Implementation Order Recommendation

1. **Phase 1** (Foundation) - Days 1-2
   - Low risk, high impact
   - Enables other phases

2. **Phase 2** (Sandbox & Timeouts) - Days 2-3
   - Addresses critical sandbox issues
   - Independent of Phase 3

3. **Phase 3** (Polling & Feedback) - Days 3-4
   - Most complex, new features
   - Depends on Phase 1

4. **Phase 4** (Integration & Testing) - Days 4-5
   - Validates all changes
   - Ensures backward compatibility

**Total Estimated Time**: 4-5 days (depending on test coverage depth)
