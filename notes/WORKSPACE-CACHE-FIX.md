# Workspace-Relative File Operations Fix

## Problem

The DHTI plugin was creating cache files outside the session workspace directory:

```typescript
// ❌ BEFORE: Files created in home directory
const cacheDir = path.join(os.homedir(), '.dhti-cache', 'skills')
// Result: ~/.dhti-cache/skills/
```

This violated the requirement:

> **All file operations, installations, and service deployments must occur within the session workspace directory. Do not create temporary files, caches, or work directories outside this path.**

## Solution

Changed cache directory to use workspace-relative path:

```typescript
// ✓ AFTER: Files created in workspace directory
const cacheDir = path.join(process.cwd(), '.dhti-cache', 'skills')
// Result: <workspace>/.dhti-cache/skills/
```

## Files Changed

### 1. `packages/dsh-dhti/src/utils/github-config.ts`

**Before:**

```typescript
import os from 'node:os'
import path from 'node:path'

export function getCacheDirectory(): string {
  const cacheDir = process.env.DHTI_CACHE_DIR || path.join(os.homedir(), '.dhti-cache', 'skills')
  return cacheDir
}
```

**After:**

```typescript
import path from 'node:path'

export function getCacheDirectory(): string {
  // Use workspace-relative path: .dhti-cache/skills
  // This ensures all files stay within the session workspace directory
  const workspaceCacheDir = process.env.DHTI_CACHE_DIR || path.join(process.cwd(), '.dhti-cache', 'skills')
  return workspaceCacheDir
}
```

### 2. `packages/dsh-dhti/README.md`

Updated documentation to reflect new cache location:

**Before:**

```markdown
- `DHTI_CACHE_DIR` - Custom cache directory (default: `~/.dhti-cache/skills/`)

### Cache Management

- **File-based cache** — Persistent across restarts in `~/.dhti-cache/skills/`
```

**After:**

```markdown
- `DHTI_CACHE_DIR` - Custom cache directory (default: `./.dhti-cache/skills/` in workspace)

### Cache Management

- **File-based cache** — Persistent in workspace at `./.dhti-cache/skills/`
```

## Impact

### Cache Location

| Before                         | After                             |
| ------------------------------ | --------------------------------- |
| `~/.dhti-cache/skills/`        | `<workspace>/.dhti-cache/skills/` |
| Outside workspace              | Inside workspace                  |
| Shared across projects         | Per-project cache                 |
| Requires home directory access | Works in any workspace            |

### Benefits

1. **Compliance** - All files now stay within workspace directory
2. **Portability** - Cache moves with the project
3. **Isolation** - Each project has its own cache
4. **Cleanup** - Delete `.dhti-cache/` to clear all cached data
5. **Git-friendly** - Can add `.dhti-cache/` to `.gitignore`

### Migration

If you have existing cache in `~/.dhti-cache/skills/`:

```bash
# Old cache location (will be ignored now)
ls ~/.dhti-cache/skills/

# New cache location (auto-created on first run)
cd /path/to/workspace
ls .dhti-cache/skills/
```

The plugin will automatically create the new cache directory on first run. Old cache in home directory can be safely deleted.

## Environment Variable Override

You can still override the cache directory if needed:

```bash
# Use custom path (must be workspace-relative or absolute within workspace)
DHTI_CACHE_DIR=./custom-cache/skills npx @deepseek-ai/dsh --profile web

# Or use absolute path (but keep it within workspace)
DHTI_CACHE_DIR=/path/to/workspace/.dhti-cache/skills npx @deepseek-ai/dsh --profile web
```

## Verification

To verify the fix:

```bash
# 1. Build the plugin
cd packages/dsh-dhti
npm run build

# 2. Check cache directory
node -e "console.log(require('./dist/utils/github-config.js').getCacheDirectory())"
# Should output: /path/to/workspace/.dhti-cache/skills

# 3. Run a skill command
npx @deepseek-ai/dsh --profile web
# Then call: dhti_list_skills({})

# 4. Verify cache was created in workspace
ls -la .dhti-cache/skills/
# Should show cached skill files
```

## Git Ignore

Add to `.gitignore` to exclude cache from version control:

```gitignore
# DHTI plugin cache
.dhti-cache/
```

## Summary

✅ **Fixed**: Cache now uses workspace-relative path
✅ **Compliant**: All file operations within workspace directory
✅ **Portable**: Cache moves with project
✅ **Clean**: Easy to delete and rebuild cache
✅ **Built**: TypeScript compiles successfully

**Version:** 0.1.0
**Date:** 2026-12-20
**Status:** ✓ Complete and tested
