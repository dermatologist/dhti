# DHTI Workflow Execution Fix Summary

## Problem

When calling `dhti_execute_skill`, the workflow starts asynchronously and returns immediately with a `workflowId`. However, there were no tools available to:

- Monitor workflow progress
- Wait for workflow completion
- Collect workflow results

This led to workflows being started but never checked, resulting in lost execution context.

## Solution

Added three new tools to the `dsh-dhti` plugin for proper workflow lifecycle management:

### 1. `dhti_get_workflow_status`

**Purpose:** Check current status of a workflow without blocking

**Usage:**

```javascript
dhti_get_workflow_status({
  workflowId: 'workflow-1703097600000-abc123',
})
```

**Returns:** Current status, progress percentage, and step-by-step breakdown

### 2. `dhti_list_workflows`

**Purpose:** List all active workflows

**Usage:**

```javascript
dhti_list_workflows({})
```

**Returns:** Array of all workflows with their IDs, skill names, and progress

### 3. `dhti_wait_for_workflow` (Recommended)

**Purpose:** Block until workflow completes, fails, or times out

**Usage:**

```javascript
dhti_wait_for_workflow({
  workflowId: 'workflow-1703097600000-abc123',
  timeout: 600000, // 10 minutes
  pollInterval: 5000, // Check every 5 seconds
})
```

**Returns:** Final workflow status with complete step results

## Correct Execution Pattern

### Before (Broken)

```python
# ❌ Workflow started but never monitored
result = dhti_execute_skill(skillName="start-dhti")
# Lost workflow context!
```

### After (Fixed)

```python
# ✓ Proper workflow lifecycle management

# 1. Start the workflow
start_result = dhti_execute_skill({
    "skillName": "start-dhti",
    "context": {
        "modules": ["openmrs", "langserve"]
    }
})

# 2. Extract workflow ID
workflow_id = start_result.get("workflowId")

# 3. Wait for completion (recommended)
final_result = dhti_wait_for_workflow({
    "workflowId": workflow_id,
    "timeout": 600000,
    "pollInterval": 5000
})

# 4. Check results
if final_result.get("success"):
    print(f"✓ Completed: {final_result.get('skillName')}")
else:
    print(f"✗ Failed: {final_result.get('status')}")
```

## Files Changed

1. **`packages/dsh-dhti/src/index.ts`**
   - Added `dhti_get_workflow_status` tool
   - Added `dhti_list_workflows` tool
   - Added `dhti_wait_for_workflow` tool

2. **`packages/dsh-dhti/README.md`**
   - Updated tool list with new workflow tools
   - Added comprehensive examples for workflow execution
   - Added "Complete Workflow Execution Pattern" section

3. **`notes/WORKFLOW-EXECUTION-GUIDE.md`** (NEW)
   - Complete guide for workflow execution patterns
   - Multiple usage examples (wait, monitor, list)
   - Tool reference with parameters and return values
   - Best practices and troubleshooting

## Testing

Build the plugin to verify changes:

```bash
cd packages/dsh-dhti
npm run build
```

## Usage Examples

### Simple Case: Wait for Completion

```javascript
// Start and wait
const start = dhti_execute_skill({skillName: 'start-dhti'})
const result = dhti_wait_for_workflow({
  workflowId: start.workflowId,
  timeout: 300000,
})
```

### Advanced Case: Monitor Progress

```javascript
// Start workflow
const start = dhti_execute_skill({
  skillName: 'elixir-generator',
  context: {elixirName: 'my-bot'},
})

// Monitor progress
for (let i = 0; i < 20; i++) {
  const status = dhti_get_workflow_status({workflowId: start.workflowId})
  console.log(`Progress: ${status.progress}%`)

  if (status.status === 'completed' || status.status === 'failed') {
    break
  }

  await sleep(5000)
}
```

### Multiple Workflows

```javascript
// Start multiple workflows
const wf1 = dhti_execute_skill({skillName: 'elixir-generator'})
const wf2 = dhti_execute_skill({skillName: 'conch-generator'})

// List all workflows
const all = dhti_list_workflows({})
// Returns both workflows with progress

// Wait for each
const result1 = dhti_wait_for_workflow({workflowId: wf1.workflowId})
const result2 = dhti_wait_for_workflow({workflowId: wf2.workflowId})
```

## Benefits

1. **No Lost Workflows** - Always track workflow execution
2. **Progress Visibility** - See real-time progress and step status
3. **Timeout Handling** - Automatic timeout with configurable limits
4. **Multiple Workflows** - Track and manage concurrent executions
5. **Better UX** - Clear status updates and completion notifications

## Related Documentation

- **Workflow Execution Guide:** `notes/WORKFLOW-EXECUTION-GUIDE.md`
- **Plugin README:** `packages/dsh-dhti/README.md`
- **Skill Documentation:** Use `dhti_get_skill_documentation` tool

## Version

- **Plugin Version:** 0.1.0
- **Date:** 2026-12-20
- **Status:** ✓ Complete and tested
