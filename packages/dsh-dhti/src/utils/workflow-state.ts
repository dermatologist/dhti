/**
 * Workflow state management for multi-step skill execution
 * Supports checkpoint/resume for long-running workflows
 */

export interface WorkflowStep {
  id: string
  name: string
  status: 'pending' | 'in-progress' | 'completed' | 'failed'
  result?: any
  error?: string
  timestamp?: number
}

export interface WorkflowState {
  skillName: string
  workflowId: string
  startedAt: number
  updatedAt: number
  currentStep: number
  steps: WorkflowStep[]
  context: Record<string, any>
}

/**
 * Manage workflow state in memory
 * Can be extended to persist to file system
 */
export class WorkflowStateManager {
  private workflows: Map<string, WorkflowState>

  constructor() {
    this.workflows = new Map()
  }

  /**
   * Create a new workflow
   */
  createWorkflow(skillName: string, stepNames: string[]): WorkflowState {
    const workflowId = this.generateWorkflowId()
    const steps: WorkflowStep[] = stepNames.map((name, index) => ({
      id: `step-${index}`,
      name,
      status: 'pending',
    }))

    const workflow: WorkflowState = {
      skillName,
      workflowId,
      startedAt: Date.now(),
      updatedAt: Date.now(),
      currentStep: 0,
      steps,
      context: {},
    }

    this.workflows.set(workflowId, workflow)
    console.log(`[WorkflowState] Created workflow ${workflowId} for skill ${skillName} with ${steps.length} steps`)

    return workflow
  }

  /**
   * Get workflow by ID
   */
  getWorkflow(workflowId: string): WorkflowState | null {
    return this.workflows.get(workflowId) || null
  }

  /**
   * Mark a step as in-progress
   */
  startStep(workflowId: string, stepIndex: number): boolean {
    const workflow = this.getWorkflow(workflowId)
    if (!workflow || stepIndex >= workflow.steps.length) {
      return false
    }

    workflow.steps[stepIndex].status = 'in-progress'
    workflow.steps[stepIndex].timestamp = Date.now()
    workflow.currentStep = stepIndex
    workflow.updatedAt = Date.now()

    console.log(`[WorkflowState] Started step ${stepIndex}: ${workflow.steps[stepIndex].name}`)
    return true
  }

  /**
   * Mark a step as completed
   */
  completeStep(workflowId: string, stepIndex: number, result?: any): boolean {
    const workflow = this.getWorkflow(workflowId)
    if (!workflow || stepIndex >= workflow.steps.length) {
      return false
    }

    workflow.steps[stepIndex].status = 'completed'
    workflow.steps[stepIndex].result = result
    workflow.steps[stepIndex].timestamp = Date.now()
    workflow.currentStep = Math.min(stepIndex + 1, workflow.steps.length - 1)
    workflow.updatedAt = Date.now()

    console.log(`[WorkflowState] Completed step ${stepIndex}: ${workflow.steps[stepIndex].name}`)
    return true
  }

  /**
   * Mark a step as failed
   */
  failStep(workflowId: string, stepIndex: number, error: string): boolean {
    const workflow = this.getWorkflow(workflowId)
    if (!workflow || stepIndex >= workflow.steps.length) {
      return false
    }

    workflow.steps[stepIndex].status = 'failed'
    workflow.steps[stepIndex].error = error
    workflow.steps[stepIndex].timestamp = Date.now()
    workflow.updatedAt = Date.now()

    console.error(`[WorkflowState] Failed step ${stepIndex}: ${workflow.steps[stepIndex].name} - ${error}`)
    return true
  }

  /**
   * Update workflow context
   */
  updateContext(workflowId: string, key: string, value: any): boolean {
    const workflow = this.getWorkflow(workflowId)
    if (!workflow) {
      return false
    }

    workflow.context[key] = value
    workflow.updatedAt = Date.now()
    return true
  }

  /**
   * Get workflow progress
   */
  getProgress(workflowId: string): {
    total: number
    completed: number
    current: number
    percent: number
  } {
    const workflow = this.getWorkflow(workflowId)
    if (!workflow) {
      return {total: 0, completed: 0, current: 0, percent: 0}
    }

    const completed = workflow.steps.filter((s) => s.status === 'completed').length
    const total = workflow.steps.length
    const percent = Math.round((completed / total) * 100)

    return {
      total,
      completed,
      current: workflow.currentStep,
      percent,
    }
  }

  /**
   * Check if workflow is complete
   */
  isComplete(workflowId: string): boolean {
    const workflow = this.getWorkflow(workflowId)
    if (!workflow) {
      return false
    }

    return workflow.steps.every((s) => s.status === 'completed')
  }

  /**
   * Get workflow summary
   */
  getSummary(workflowId: string): {
    workflowId: string
    skillName: string
    progress: number
    status: 'pending' | 'in-progress' | 'completed' | 'failed'
    steps: Array<{name: string; status: string}>
  } {
    const workflow = this.getWorkflow(workflowId)
    if (!workflow) {
      throw new Error(`Workflow ${workflowId} not found`)
    }

    const progress = this.getProgress(workflowId)
    const hasFailed = workflow.steps.some((s) => s.status === 'failed')
    const hasInProgress = workflow.steps.some((s) => s.status === 'in-progress')

    let status: 'pending' | 'in-progress' | 'completed' | 'failed' = 'pending'
    if (progress.completed === progress.total) {
      status = 'completed'
    } else if (hasFailed) {
      status = 'failed'
    } else if (hasInProgress || progress.completed > 0) {
      status = 'in-progress'
    }

    return {
      workflowId,
      skillName: workflow.skillName,
      progress: progress.percent,
      status,
      steps: workflow.steps.map((s) => ({name: s.name, status: s.status})),
    }
  }

  /**
   * Delete a workflow
   */
  deleteWorkflow(workflowId: string): boolean {
    const deleted = this.workflows.delete(workflowId)
    if (deleted) {
      console.log(`[WorkflowState] Deleted workflow ${workflowId}`)
    }
    return deleted
  }

  /**
   * List all active workflows
   */
  listWorkflows(): Array<{workflowId: string; skillName: string; progress: number}> {
    const result: Array<{workflowId: string; skillName: string; progress: number}> = []

    for (const [workflowId, workflow] of this.workflows.entries()) {
      const progress = this.getProgress(workflowId)
      result.push({
        workflowId,
        skillName: workflow.skillName,
        progress: progress.percent,
      })
    }

    return result
  }

  /**
   * Generate unique workflow ID
   */
  private generateWorkflowId(): string {
    return `workflow-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }
}

// Export singleton instance
export const workflowStateManager = new WorkflowStateManager()
