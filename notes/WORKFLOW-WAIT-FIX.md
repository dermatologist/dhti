# Workflow Wait Fix - Guidance-Based Workflows

## Problem

`dhti_wait_for_workflow` was hanging indefinitely because it was polling forever waiting for workflow steps to complete, but **the steps were never actually executed**.

### Root Cause

The `dhti_execute_skill` tool creates a workflow with all steps in "pending" state, but DHTI skill workflows are **guidance-based**, not auto-executing. The workflow tracks phases, but nothing actually runs them.

```typescript
// dhti_execute_skill creates workflow but doesn't execute steps
const workflow = workflowStateManager.createWorkflow(args.skillName, phasesToRun)
// All steps are "pending" - nothing progresses them!

// dhti_wait_for_workflow polls forever
while (Date.now() - startTime < timeout) {
  const summary = workflowStateManager.getSummary(args.workflowId)
  if (summary.status === 'completed') return // Never reached!
  await sleep(pollInterval) // Infinite loop
}
```

## Solution

Changed `dhti_wait_for_workflow` to **return immediately** with a helpful message explaining that workflows are guidance-based and require manual execution.

### Before (Broken)

```typescript
// Infinite polling loop
while (Date.now() - startTime < timeout) {
  const summary = workflowStateManager.getSummary(args.workflowId)
  if (summary.status === 'completed' || summary.status === 'failed') {
    return { success: ..., status: summary.status }
  }
  await new Promise(resolve => setTimeout(resolve, pollInterval))
}
// Never returns because status is always "pending"
```

### After (Fixed)

```typescript
// Return immediately with guidance
try {
  const summary = workflowStateManager.getSummary(args.workflowId)
  return {
    success: true,
    workflowId: summary.workflowId,
    skillName: summary.skillName,
    status: summary.status,
    progress: summary.progress,
    steps: summary.steps,
    message: 'DHTI skill workflows are guidance-based. Execute each phase manually...',
  }
} catch (error) {
  return {success: false, message: 'Workflow not found...'}
}
```

## Changes Made

### 1. Updated Tool Description

**Before:**

```
'Wait for a workflow to complete and return the final result. Polls the workflow status until completion, failure, or timeout.'
```

**After:**

```
'Check workflow status and provide guidance. Note: DHTI skill workflows are guidance-based and require manual execution of each phase.'
```

### 2. Deprecated Timeout Parameters

The `timeout` and `pollInterval` parameters are now deprecated since workflows don't auto-execute:

```typescript
parameters: {
  workflowId: { required: true },
  timeout: { description: '... (deprecated - workflows require manual execution)' },
  pollInterval: { description: '... (deprecated - workflows require manual execution)' },
}
```

### 3. Added Guidance Message

Response now includes a `message` field with helpful guidance:

```json
{
  "success": true,
  "workflowId": "workflow-123",
  "skillName": "start-dhti",
  "status": "pending",
  "progress": 0,
  "steps": [...],
  "message": "DHTI skill workflows are guidance-based. Execute each phase manually using the appropriate dhti_* tools."
}
```

### 4. Updated Documentation

Updated README examples to reflect guidance-based workflow execution.

## Correct Usage Pattern

### ❌ Wrong (Old Pattern)

```javascript
// This won't work - workflows don't auto-execute
const start = dhti_execute_skill({skillName: 'start-dhti'})
const result = dhti_wait_for_workflow({workflowId: start.workflowId})
// result.status will always be "pending"
```

### ✓ Correct (New Pattern)

```javascript
// 1. Start workflow (creates tracking)
const start = dhti_execute_skill({
  skillName: 'start-dhti',
  context: {modules: ['openmrs', 'langserve']},
})

// 2. Check status and get guidance
const status = dhti_get_workflow_status({workflowId: start.workflowId})
console.log(status.message)
// "DHTI skill workflows are guidance-based. Execute each phase manually..."

// 3. Execute phases manually using appropriate tools
// (See skill documentation for phase-by-phase guidance)
// For start-dhti:
// - Use dhti_compose_add to add modules
// - Use dhti_compose_up to start services

// 4. Monitor progress
const updated = dhti_get_workflow_status({workflowId: start.workflowId})
```

## Workflow Types

### Guidance-Based Workflows (Current)

DHTI workflows provide **structured guidance** for multi-step tasks:

1. **Track phases** - Workflow shows what phases exist
2. **Provide context** - Store parameters and user inputs
3. **Guide execution** - Skill documentation explains each phase
4. **Manual execution** - User calls appropriate `dhti_*` tools

**Example:** `elixir-generator` workflow

- Phase 1: Preflight → Read skill docs, validate environment
- Phase 2: Environment → Call `dhti_validate_skill_prerequisites`
- Phase 3: Planning → Review requirements, plan implementation
- Phase 4: Implementation → Call `dhti_create_elixir`
- Phase 5: Testing → Test the elixir manually
- Phase 6: Documentation → Update docs

### Auto-Executing Workflows (Future?)

If auto-executing workflows are needed in the future, they would require:

1. **Step execution logic** - Each phase needs an executor function
2. **Error handling** - Handle failures and retries
3. **State persistence** - Save progress across restarts
4. **Tool integration** - Call appropriate tools for each phase

This is a significant enhancement beyond the current guidance-based model.

## Impact

### Benefits

✅ **No more hanging** - `dhti_wait_for_workflow` returns immediately
✅ **Clear guidance** - Users understand workflows are manual
✅ **Better UX** - Helpful message explains next steps
✅ **Accurate docs** - Documentation matches implementation

### Breaking Changes

⚠️ **Deprecated parameters** - `timeout` and `pollInterval` no longer functional
⚠️ **Different behavior** - Returns immediately instead of waiting
⚠️ **Status always "pending"** - Unless manually updated

### Migration

If you were using `dhti_wait_for_workflow`:

**Before:**

```javascript
const result = dhti_wait_for_workflow({
  workflowId: workflowId,
  timeout: 600000,
})
// Waited forever...
```

**After:**

```javascript
const status = dhti_wait_for_workflow({workflowId: workflowId})
// Returns immediately with guidance
console.log(status.message)

// Execute phases manually
// (See skill documentation)
```

## Testing

```bash
# Build successful
cd packages/dsh-dhti
npm run build  # ✓ No errors

# Test workflow tools
# 1. Start workflow
dhti_execute_skill({ skillName: 'start-dhti' })
# Returns: workflowId

# 2. Check status
dhti_wait_for_workflow({ workflowId: 'workflow-123' })
# Returns immediately with guidance message
```

## Summary

✅ **Fixed:** `dhti_wait_for_workflow` no longer hangs
✅ **Clarified:** Workflows are guidance-based, not auto-executing
✅ **Documented:** Updated README with correct usage patterns
✅ **Guided:** Added helpful messages for manual execution

**Status:** ✓ Complete
**Date:** 2026-12-20
**Version:** 0.1.0
