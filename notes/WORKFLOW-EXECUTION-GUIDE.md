# DHTI Workflow Execution Guide

## Problem Statement

When using `dhti_execute_skill`, the workflow starts asynchronously and returns immediately with a `workflowId`. If you don't monitor or wait for the workflow to complete, you'll lose track of its progress and results.

### Common Mistake

```python
# ❌ WRONG: Starting workflow but never checking results
result = dhti_execute_skill(skillName="start-dhti")
# Workflow is running in background, but we never check its status!
# If we call wait_agent or any other tool, we lose the workflow context
```

## Correct Workflow Execution Pattern

### Pattern 1: Wait for Completion (Recommended)

Use `dhti_wait_for_workflow` to block until the workflow completes or times out:

```python
# 1. Start the workflow
start_result = dhti_execute_skill({
    "skillName": "start-dhti",
    "context": {
        "modules": ["openmrs", "langserve"],
    }
})

# 2. Extract the workflow ID
workflow_id = start_result.get("workflowId")

# 3. Wait for completion (blocks until done or timeout)
final_result = dhti_wait_for_workflow({
    "workflowId": workflow_id,
    "timeout": 600000,  # 10 minutes
    "pollInterval": 5000  # Check every 5 seconds
})

# 4. Check the result
if final_result.get("success"):
    print(f"✓ Workflow completed: {final_result.get('skillName')}")
    print(f"Progress: {final_result.get('progress')}%")
    for step in final_result.get("steps", []):
        print(f"  - {step['name']}: {step['status']}")
else:
    print(f"✗ Workflow failed or timed out: {final_result.get('status')}")
    if final_result.get("timedOut"):
        print("⚠️ Workflow timed out - check manually")
```

### Pattern 2: Monitor Progress Manually

If you need to check progress without blocking:

```python
# 1. Start the workflow
start_result = dhti_execute_skill({
    "skillName": "elixir-generator",
    "context": {
        "elixirName": "my-chatbot",
    }
})

workflow_id = start_result.get("workflowId")

# 2. Poll for status periodically
import time

for _ in range(20):  # Check up to 20 times
    status = dhti_get_workflow_status({
        "workflowId": workflow_id
    })

    print(f"Status: {status.get('status')} ({status.get('progress')}%)")

    # Check if complete
    if status.get("status") in ["completed", "failed"]:
        break

    # Wait before next check
    time.sleep(5)

# 3. Final status check
if status.get("status") == "completed":
    print("✓ Workflow completed successfully")
else:
    print(f"✗ Workflow status: {status.get('status')}")
```

### Pattern 3: List and Monitor Multiple Workflows

If you have multiple workflows running:

```python
# List all active workflows
workflows = dhti_list_workflows({})

print(f"Found {workflows.get('count')} active workflows:")
for wf in workflows.get("workflows", []):
    print(f"  - {wf['workflowId']} ({wf['skillName']}): {wf['progress']}%")

# Get detailed status for each
for wf in workflows.get("workflows", []):
    status = dhti_get_workflow_status({
        "workflowId": wf["workflowId"]
    })
    print(f"\n{status.get('skillName')}:")
    print(f"  Status: {status.get('status')}")
    print(f"  Progress: {status.get('progress')}%")
```

## Tool Reference

### `dhti_execute_skill`

Starts a multi-step skill workflow asynchronously.

**Parameters:**

- `skillName` (required): Name of the skill (`conch-generator`, `elixir-generator`, or `start-dhti`)
- `phase` (optional): Specific phase to execute (runs all phases if omitted)
- `context` (optional): Workflow context parameters

**Returns:**

```json
{
  "success": true,
  "workflowId": "workflow-1703097600000-abc123",
  "skillName": "start-dhti",
  "phase": "all",
  "status": "in-progress",
  "progress": 0
}
```

### `dhti_wait_for_workflow`

Waits for a workflow to complete, fail, or timeout.

**Parameters:**

- `workflowId` (required): The workflow ID from `dhti_execute_skill`
- `timeout` (optional): Max wait time in ms (default: 300000 = 5 min)
- `pollInterval` (optional): Check interval in ms (default: 5000 = 5 sec)

**Returns:**

```json
{
  "success": true,
  "workflowId": "workflow-1703097600000-abc123",
  "skillName": "start-dhti",
  "status": "completed",
  "progress": 100,
  "steps": [
    {"name": "Preflight", "status": "completed"},
    {"name": "Environment", "status": "completed"},
    {"name": "Execution", "status": "completed"}
  ],
  "timedOut": false
}
```

### `dhti_get_workflow_status`

Gets current status of a workflow without blocking.

**Parameters:**

- `workflowId` (required): The workflow ID to check

**Returns:**

```json
{
  "success": true,
  "workflowId": "workflow-1703097600000-abc123",
  "skillName": "start-dhti",
  "status": "in-progress",
  "progress": 66,
  "steps": [
    {"name": "Preflight", "status": "completed"},
    {"name": "Environment", "status": "completed"},
    {"name": "Execution", "status": "in-progress"}
  ]
}
```

### `dhti_list_workflows`

Lists all active workflows.

**Parameters:** None

**Returns:**

```json
{
  "success": true,
  "workflows": [
    {
      "workflowId": "workflow-1703097600000-abc123",
      "skillName": "start-dhti",
      "progress": 100
    },
    {
      "workflowId": "workflow-1703097700000-def456",
      "skillName": "elixir-generator",
      "progress": 40
    }
  ],
  "count": 2
}
```

## Best Practices

1. **Always capture the workflow ID** from `dhti_execute_skill`
2. **Use `dhti_wait_for_workflow`** for simple cases - it handles polling automatically
3. **Set appropriate timeouts** based on the skill complexity:
   - `start-dhti`: 5-10 minutes
   - `elixir-generator`: 10-15 minutes
   - `conch-generator`: 10-15 minutes
4. **Check for timeouts** - if `timedOut` is true, the workflow may still be running
5. **Use `dhti_list_workflows`** to track multiple concurrent workflows
6. **Validate prerequisites first** using `dhti_validate_skill_prerequisites` to avoid failures

## Example: Complete Skill Execution

```python
# Complete example: Generate a new elixir with full workflow management

# Step 1: Validate prerequisites
prereqs = dhti_validate_skill_prerequisites({
    "skillName": "elixir-generator"
})

if not prereqs.get("canProceed"):
    print("✗ Prerequisites not met:")
    for check in prereqs.get("checks", []):
        if check["status"] != "✓ OK":
            print(f"  - {check['name']}: {check['message']}")
    exit(1)

print("✓ All prerequisites met")

# Step 2: Start the workflow
start_result = dhti_execute_skill({
    "skillName": "elixir-generator",
    "context": {
        "elixirName": "patient-chatbot",
        "fhirEndpoint": "http://localhost:8080/fhir",
        "template": "basic-chatbot"
    }
})

workflow_id = start_result.get("workflowId")
print(f"✓ Started workflow: {workflow_id}")

# Step 3: Wait for completion
final_result = dhti_wait_for_workflow({
    "workflowId": workflow_id,
    "timeout": 900000,  # 15 minutes
    "pollInterval": 10000  # Check every 10 seconds
})

# Step 4: Report results
if final_result.get("success"):
    print(f"\n✓ Elixir generation completed!")
    print(f"Skill: {final_result.get('skillName')}")
    print(f"Progress: {final_result.get('progress')}%")
    print("\nCompleted steps:")
    for step in final_result.get("steps", []):
        if step["status"] == "completed":
            print(f"  ✓ {step['name']}")
else:
    print(f"\n✗ Workflow failed: {final_result.get('status')}")
    if final_result.get("timedOut"):
        print("⚠️ Workflow timed out - check manually")
    print("\nStep status:")
    for step in final_result.get("steps", []):
        print(f"  {'✓' if step['status'] == 'completed' else '✗'} {step['name']}: {step['status']}")
```

## Troubleshooting

### Workflow Not Found

**Error:** `Workflow {workflowId} not found`

**Cause:** The workflow ID is invalid or the workflow was deleted.

**Solution:**

- Verify the workflow ID from `dhti_execute_skill` response
- Use `dhti_list_workflows` to see active workflows
- Start a new workflow if needed

### Workflow Timed Out

**Error:** `timedOut: true` in response

**Cause:** The workflow took longer than the specified timeout.

**Solution:**

- Increase the timeout value (e.g., `timeout: 900000` for 15 minutes)
- Check workflow status with `dhti_get_workflow_status`
- The workflow may still be running - check again later

### Workflow Failed

**Error:** `status: "failed"` in response

**Cause:** One or more workflow steps failed.

**Solution:**

- Check the `steps` array to see which step failed
- Validate prerequisites with `dhti_validate_skill_prerequisites`
- Review skill documentation for requirements
- Fix the issue and restart the workflow

## Migration from Old Pattern

### Before (Broken)

```python
# Old pattern - loses workflow context
result = dhti_execute_skill(skillName="start-dhti")
wait_agent()  # ❌ Aborted, workflow status lost!
```

### After (Fixed)

```python
# New pattern - proper workflow management
start_result = dhti_execute_skill({
    "skillName": "start-dhti"
})

workflow_id = start_result.get("workflowId")

# Option 1: Wait for completion
final_result = dhti_wait_for_workflow({
    "workflowId": workflow_id,
    "timeout": 600000
})

# Option 2: Monitor manually
status = dhti_get_workflow_status({
    "workflowId": workflow_id
})
```

## Summary

The key to successful skill workflow execution is:

1. **Start** with `dhti_execute_skill` → get `workflowId`
2. **Monitor** with `dhti_get_workflow_status` or `dhti_list_workflows`
3. **Wait** with `dhti_wait_for_workflow` for completion
4. **Collect** the final result and check for success/failure/timeout

By following this pattern, you'll never lose track of your workflow execution again!
