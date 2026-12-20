# Deprecated Features Removal

## Summary

Removed all deprecated features from the DHTI plugin. Since these features were never released, there are no breaking changes for users.

## Changes Made

### 1. Removed Deprecated Parameters from `dhti_wait_for_workflow`

**Removed Parameters:**

- `timeout` - Maximum time to wait in milliseconds
- `pollInterval` - Time between status checks in milliseconds

**Reason:** These parameters were deprecated because DHTI workflows are guidance-based and don't auto-execute. The tool now returns immediately without polling.

### Code Changes

**File:** `packages/dsh-dhti/src/index.ts`

**Before:**

```typescript
parameters: {
  workflowId: { required: true },
  timeout: {
    type: 'integer',
    description: 'Maximum time to wait in milliseconds (deprecated - workflows require manual execution)',
  },
  pollInterval: {
    type: 'integer',
    description: 'Time between status checks in milliseconds (deprecated - workflows require manual execution)',
  },
},
```

**After:**

```typescript
parameters: {
  workflowId: {
    type: 'string',
    description: 'The workflow ID returned by dhti_execute_skill',
    required: true,
  },
},
```

**Tool Description Updated:**

**Before:**

```
'Check workflow status and provide guidance. Note: DHTI skill workflows are guidance-based and require manual execution of each phase. This tool checks the current status and provides next steps.'
```

**After:**

```
'Check workflow status and provide guidance. DHTI skill workflows are guidance-based and require manual execution of each phase. This tool returns the current status immediately.'
```

## Impact

### No Breaking Changes

✅ **These features were never released** - No users affected
✅ **Cleaner API** - Simpler tool with only necessary parameters
✅ **Clearer intent** - Tool name may be misleading but behavior is now obvious

### Tool Usage

**Current Usage (Unchanged):**

```javascript
// Check workflow status
dhti_wait_for_workflow({
  workflowId: 'workflow-123'
})

// Returns immediately with:
{
  success: true,
  workflowId: 'workflow-123',
  skillName: 'start-dhti',
  status: 'pending',
  progress: 0,
  steps: [...],
  message: 'DHTI skill workflows are guidance-based...'
}
```

**Removed Usage (Deprecated):**

```javascript
// ❌ No longer supported
dhti_wait_for_workflow({
  workflowId: 'workflow-123',
  timeout: 600000, // Removed
  pollInterval: 5000, // Removed
})
```

## Verification

```bash
# Build successful
cd packages/dsh-dhti
npm run build  # ✓ No errors

# Tool signature updated
# - Removed: timeout parameter
# - Removed: pollInterval parameter
# - Kept: workflowId parameter (required)
```

## Future Considerations

### Tool Name

The tool name `dhti_wait_for_workflow` may be misleading since it doesn't actually wait. Consider renaming in a future major version:

- **Option 1:** `dhti_check_workflow_status` (clearer)
- **Option 2:** Keep current name for simplicity (returns immediately anyway)

### Alternative Approaches

If auto-executing workflows are needed in the future:

1. **Create new tool:** `dhti_execute_workflow_phases`
2. **Add execution flag:** `dhti_execute_skill({ autoExecute: true })`
3. **Separate concern:** Keep guidance and execution separate (current approach)

## Summary

✅ **Removed:** Deprecated `timeout` and `pollInterval` parameters
✅ **Cleaned:** Tool signature now matches actual behavior
✅ **Verified:** Build successful, no errors
✅ **Safe:** No breaking changes (features never released)

**Status:** ✓ Complete
**Date:** 2026-12-20
**Version:** 0.1.0
