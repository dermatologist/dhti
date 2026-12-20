# DHTI Workflow Execution Flow

## Visual Workflow

```
┌─────────────────────────────────────────────────────────────────┐
│                     DHTI Skill Execution                        │
└─────────────────────────────────────────────────────────────────┘

Step 1: Start Workflow
┌─────────────────────────────────────────────────────────────┐
│ dhti_execute_skill({                                        │
│   skillName: "start-dhti",                                  │
│   context: { modules: ["openmrs", "langserve"] }            │
│ })                                                           │
└─────────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│ Returns immediately:                                        │
│ {                                                           │
│   success: true,                                            │
│   workflowId: "workflow-1703097600000-abc123",              │
│   skillName: "start-dhti",                                  │
│   status: "in-progress",                                    │
│   progress: 0                                               │
│ }                                                           │
└─────────────────────────────────────────────────────────────┘
                           │
                           ├──► Workflow runs in background
                           │
                           ▼
              ┌──────────────────────┐
              │  Choose monitoring:   │
              └──────────────────────┘
                       │
        ┌──────────────┼──────────────┐
        │              │              │
        ▼              ▼              ▼
   ┌────────┐    ┌──────────┐    ┌─────────┐
   │  Wait  │    │  Monitor │    │   List  │
   └────────┘    └──────────┘    └─────────┘
        │              │              │
        ▼              ▼              ▼
   ┌────────────────────────────────────────┐
   │  dhti_wait_for_workflow({             │
   │    workflowId: workflowId,            │
   │    timeout: 600000,                   │
   │    pollInterval: 5000                 │
   │  })                                   │
   └────────────────────────────────────────┘
        │
        │ (Blocks until complete/failed/timeout)
        │
        ▼
┌─────────────────────────────────────────────────────────────┐
│ Final Result:                                               │
│ {                                                           │
│   success: true,                                            │
│   workflowId: "workflow-1703097600000-abc123",              │
│   skillName: "start-dhti",                                  │
│   status: "completed",                                      │
│   progress: 100,                                            │
│   steps: [                                                  │
│     { name: "Preflight", status: "completed" },            │
│     { name: "Environment", status: "completed" },          │
│     { name: "Execution", status: "completed" }             │
│   ],                                                        │
│   timedOut: false                                           │
│ }                                                           │
└─────────────────────────────────────────────────────────────┘
```

## Alternative: Manual Monitoring

```
Start Workflow
      │
      ▼
┌─────────────────────────────────┐
│ dhti_execute_skill(...)         │
│ Returns: workflowId             │
└─────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────┐
│ Loop (with delay):              │
│                                 │
│ dhti_get_workflow_status({     │
│   workflowId: workflowId       │
│ })                             │
│                                 │
│ Check: status == "completed"   │
│ or status == "failed"          │
└─────────────────────────────────┘
      │
      ├──► If not complete → Wait 5 sec → Repeat
      │
      └──► If complete/failed → Exit loop
```

## Alternative: List All Workflows

```
┌─────────────────────────────────┐
│ dhti_list_workflows({})         │
└─────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────────────────┐
│ Returns:                                        │
│ {                                               │
│   success: true,                                │
│   workflows: [                                  │
│     {                                           │
│       workflowId: "wf-123",                     │
│       skillName: "start-dhti",                  │
│       progress: 100                             │
│     },                                          │
│     {                                           │
│       workflowId: "wf-456",                     │
│       skillName: "elixir-generator",            │
│       progress: 40                              │
│     }                                           │
│   ],                                            │
│   count: 2                                      │
│ }                                               │
└─────────────────────────────────────────────────┘
```

## Workflow State Machine

```
                    ┌──────────┐
                    │  pending │
                    └────┬─────┘
                         │
                         ▼
                ┌────────────────┐
                │ in-progress    │◄─── Start step
                └────────┬───────┘
                         │
         ┌───────────────┼───────────────┐
         │               │               │
         ▼               ▼               ▼
   ┌──────────┐  ┌──────────┐  ┌──────────┐
   │ completed│  │  failed  │  │  timeout │
   └──────────┘  └──────────┘  └──────────┘
         │               │               │
         └───────────────┴───────────────┘
                         │
                         ▼
                  ┌─────────────┐
                  │   Final     │
                  │   Result    │
                  └─────────────┘
```

## Step Progression Example

```
Workflow: start-dhti
ID: workflow-1703097600000-abc123

Time 0s:  [pending] Preflight
          [pending] Environment
          [pending] Execution
          Progress: 0%

Time 30s: [completed] Preflight ✓
          [in-progress] Environment
          [pending] Execution
          Progress: 33%

Time 60s: [completed] Preflight ✓
          [completed] Environment ✓
          [in-progress] Execution
          Progress: 66%

Time 90s: [completed] Preflight ✓
          [completed] Environment ✓
          [completed] Execution ✓
          Progress: 100%
          Status: completed
```

## Error Flow

```
┌─────────────────────────────────────────┐
│ dhti_execute_skill(...)                 │
└─────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│ Workflow starts                         │
└─────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│ Step fails (e.g., Docker not running)   │
└─────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│ Status: "failed"                        │
│ Progress: 33%                           │
│ Steps: [                                │
│   { name: "Preflight", status: "completed" },
│   { name: "Environment", status: "failed" },
│   { name: "Execution", status: "pending" }
│ ]                                       │
└─────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│ dhti_wait_for_workflow returns:        │
│ { success: false, status: "failed" }   │
└─────────────────────────────────────────┘
```

## Timeout Flow

```
┌─────────────────────────────────────────┐
│ dhti_wait_for_workflow({               │
│   workflowId: "wf-123",                 │
│   timeout: 60000  // 1 minute           │
│ })                                      │
└─────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│ Workflow still running after 60s...     │
│ Progress: 66%                           │
│ Status: "in-progress"                   │
└─────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│ Timeout reached!                        │
└─────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│ Returns:                                │
│ {                                       │
│   success: false,                       │
│   status: "in-progress",                │
│   progress: 66,                         │
│   timedOut: true  // ⚠️ Important!     │
│ }                                       │
└─────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│ Workflow may still complete later!      │
│ Check with dhti_get_workflow_status    │
└─────────────────────────────────────────┘
```

## Best Practices Flow

```
┌─────────────────────────────────────────┐
│ 1. Validate Prerequisites               │
│    dhti_validate_skill_prerequisites    │
└─────────────────────────────────────────┘
         │
         ▼ (if canProceed)
┌─────────────────────────────────────────┐
│ 2. Start Workflow                       │
│    dhti_execute_skill                   │
└─────────────────────────────────────────┘
         │
         ▼ (capture workflowId)
┌─────────────────────────────────────────┐
│ 3. Wait for Completion                  │
│    dhti_wait_for_workflow               │
│    (with appropriate timeout)           │
└─────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│ 4. Check Result                         │
│    if success: ✓ Done                  │
│    if timedOut: ⚠️ Check manually       │
│    if failed: ✗ Review steps           │
└─────────────────────────────────────────┘
```

## Tool Comparison

| Tool                       | Use Case          | Blocking | Returns           |
| -------------------------- | ----------------- | -------- | ----------------- |
| `dhti_execute_skill`       | Start workflow    | No       | workflowId        |
| `dhti_wait_for_workflow`   | Wait for result   | Yes      | Final status      |
| `dhti_get_workflow_status` | Check progress    | No       | Current status    |
| `dhti_list_workflows`      | See all workflows | No       | List of workflows |

## Code Examples

### Simple (Recommended)

```javascript
const start = dhti_execute_skill({skillName: 'start-dhti'})
const result = dhti_wait_for_workflow({
  workflowId: start.workflowId,
  timeout: 600000,
})
```

### Advanced (Manual Monitoring)

```javascript
const start = dhti_execute_skill({skillName: 'start-dhti'})

for (let i = 0; i < 60; i++) {
  const status = dhti_get_workflow_status({
    workflowId: start.workflowId,
  })

  console.log(`Progress: ${status.progress}%`)

  if (status.status === 'completed' || status.status === 'failed') {
    break
  }

  await sleep(5000)
}
```

### Multiple Workflows

```javascript
const wf1 = dhti_execute_skill({skillName: 'elixir-generator'})
const wf2 = dhti_execute_skill({skillName: 'conch-generator'})

const all = dhti_list_workflows({})
// all.workflows contains both wf1 and wf2

const result1 = dhti_wait_for_workflow({workflowId: wf1.workflowId})
const result2 = dhti_wait_for_workflow({workflowId: wf2.workflowId})
```
