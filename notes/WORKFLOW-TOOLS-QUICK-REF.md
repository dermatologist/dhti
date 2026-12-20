# DHTI Workflow Tools - Quick Reference

## Tools Overview

| Tool                       | Purpose             | Blocking     |
| -------------------------- | ------------------- | ------------ |
| `dhti_execute_skill`       | Start a workflow    | No (async)   |
| `dhti_wait_for_workflow`   | Wait for completion | Yes (blocks) |
| `dhti_get_workflow_status` | Check status        | No           |
| `dhti_list_workflows`      | List all workflows  | No           |

## Quick Start

### 1. Start a Workflow

```javascript
const result = dhti_execute_skill({
  skillName: 'start-dhti', // or 'elixir-generator', 'conch-generator'
  context: {
    modules: ['openmrs', 'langserve'],
  },
})

const workflowId = result.workflowId
```

### 2. Wait for Completion (Recommended)

```javascript
const final = dhti_wait_for_workflow({
  workflowId: workflowId,
  timeout: 600000, // 10 min
  pollInterval: 5000, // 5 sec
})

if (final.success) {
  console.log('✓ Done!')
}
```

### 3. Check Status (Optional)

```javascript
const status = dhti_get_workflow_status({
  workflowId: workflowId,
})

console.log(`${status.progress}% - ${status.status}`)
```

### 4. List All Workflows

```javascript
const workflows = dhti_list_workflows({})
console.log(`${workflows.count} active workflows`)
```

## Complete Pattern

```javascript
// 1. Start
const start = dhti_execute_skill({skillName: 'start-dhti'})

// 2. Wait
const result = dhti_wait_for_workflow({
  workflowId: start.workflowId,
  timeout: 600000,
})

// 3. Check
if (result.success) {
  console.log('✓ Completed')
} else if (result.timedOut) {
  console.log('⚠️ Timed out')
} else {
  console.log('✗ Failed')
}
```

## Parameters

### dhti_execute_skill

- `skillName` (required): `'start-dhti' | 'elixir-generator' | 'conch-generator'`
- `phase` (optional): Specific phase name
- `context` (optional): Object with workflow parameters

### dhti_wait_for_workflow

- `workflowId` (required): From `dhti_execute_skill` response
- `timeout` (optional): Max wait in ms (default: 300000)
- `pollInterval` (optional): Check interval in ms (default: 5000)

### dhti_get_workflow_status

- `workflowId` (required): From `dhti_execute_skill` response

### dhti_list_workflows

- No parameters

## Return Values

### Workflow Status Object

```javascript
{
  success: true,
  workflowId: 'workflow-1703097600000-abc123',
  skillName: 'start-dhti',
  status: 'in-progress',  // | 'completed' | 'failed' | 'pending'
  progress: 66,           // 0-100
  steps: [
    { name: 'Preflight', status: 'completed' },
    { name: 'Execution', status: 'in-progress' }
  ],
  timedOut: false         // Only in wait_for_workflow
}
```

## Timeout Recommendations

| Skill              | Recommended Timeout          |
| ------------------ | ---------------------------- |
| `start-dhti`       | 5-10 min (300000-600000 ms)  |
| `elixir-generator` | 10-15 min (600000-900000 ms) |
| `conch-generator`  | 10-15 min (600000-900000 ms) |

## Common Patterns

### Fire and Forget (Not Recommended)

```javascript
// Only use for testing
dhti_execute_skill({skillName: 'start-dhti'})
```

### Wait with Short Timeout

```javascript
const start = dhti_execute_skill({skillName: 'start-dhti'})
const result = dhti_wait_for_workflow({
  workflowId: start.workflowId,
  timeout: 60000, // 1 min
})
```

### Monitor Without Blocking

```javascript
const start = dhti_execute_skill({skillName: 'start-dhti'})

// Check periodically
setInterval(() => {
  const status = dhti_get_workflow_status({
    workflowId: start.workflowId,
  })
  console.log(`Progress: ${status.progress}%`)
}, 10000)
```

### Handle Multiple Workflows

```javascript
const workflows = [
  dhti_execute_skill({skillName: 'elixir-generator'}),
  dhti_execute_skill({skillName: 'conch-generator'}),
]

// Wait for all
const results = workflows.map((wf) => dhti_wait_for_workflow({workflowId: wf.workflowId}))
```

## Error Handling

```javascript
try {
  const start = dhti_execute_skill({skillName: 'start-dhti'})

  if (!start.success) {
    console.error('Failed to start:', start.status)
    return
  }

  const result = dhti_wait_for_workflow({
    workflowId: start.workflowId,
    timeout: 600000,
  })

  if (result.timedOut) {
    console.warn('Workflow timed out, check manually')
  } else if (!result.success) {
    console.error('Workflow failed:', result.status)
  }
} catch (error) {
  console.error('Exception:', error.message)
}
```

## Tips

1. **Always capture `workflowId`** from `dhti_execute_skill`
2. **Use `dhti_wait_for_workflow`** for simple cases
3. **Set appropriate timeouts** based on skill complexity
4. **Check `timedOut` flag** to distinguish from failures
5. **Use `dhti_list_workflows`** to track concurrent executions

## See Also

- Full guide: `notes/WORKFLOW-EXECUTION-GUIDE.md`
- Fix summary: `notes/WORKFLOW-FIX-SUMMARY.md`
- Plugin docs: `packages/dsh-dhti/README.md`
