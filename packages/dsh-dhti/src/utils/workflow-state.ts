/**
 * Workflow state management for multi-step skill execution
 * Supports checkpoint/resume for long-running workflows
 */

export interface WorkflowStep {
  error?: string
  id: string
  name: string
  result?: any
  status: 'completed' | 'failed' | 'in-progress' | 'pending'
  timestamp?: number
}

export interface WorkflowState {
  context: Record<string, any>
  currentStep: number
  skillName: string
  startedAt: number
  steps: WorkflowStep[]
  updatedAt: number
  workflowId: string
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
      context: {},
      currentStep: 0,
      skillName,
      startedAt: Date.now(),
      steps,
      updatedAt: Date.now(),
      workflowId,
    }

    this.workflows.set(workflowId, workflow)
    console.log(`[WorkflowState] Created workflow ${workflowId} for skill ${skillName} with ${steps.length} steps`)

    return workflow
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
   * Get workflow progress
   */
  getProgress(workflowId: string): {
    completed: number
    current: number
    percent: number
    total: number
  } {
    const workflow = this.getWorkflow(workflowId)
    if (!workflow) {
      return {completed: 0, current: 0, percent: 0, total: 0}
    }

    const completed = workflow.steps.filter((s) => s.status === 'completed').length
    const total = workflow.steps.length
    const percent = Math.round((completed / total) * 100)

    return {
      completed,
      current: workflow.currentStep,
      percent,
      total,
    }
  }

  /**
   * Get workflow summary
   */
  getSummary(workflowId: string): {
    progress: number
    skillName: string
    status: 'completed' | 'failed' | 'in-progress' | 'pending'
    steps: Array<{name: string; status: string}>
    workflowId: string
  } {
    const workflow = this.getWorkflow(workflowId)
    if (!workflow) {
      throw new Error(`Workflow ${workflowId} not found`)
    }

    const progress = this.getProgress(workflowId)
    const hasFailed = workflow.steps.some((s) => s.status === 'failed')
    const hasInProgress = workflow.steps.some((s) => s.status === 'in-progress')

    let status: 'completed' | 'failed' | 'in-progress' | 'pending' = 'pending'
    if (progress.completed === progress.total) {
      status = 'completed'
    } else if (hasFailed) {
      status = 'failed'
    } else if (hasInProgress || progress.completed > 0) {
      status = 'in-progress'
    }

    return {
      progress: progress.percent,
      skillName: workflow.skillName,
      status,
      steps: workflow.steps.map((s) => ({name: s.name, status: s.status})),
      workflowId,
    }
  }

  /**
   * Get workflow by ID
   */
  getWorkflow(workflowId: string): WorkflowState | null {
    return this.workflows.get(workflowId) || null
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
   * List all active workflows
   */
  listWorkflows(): Array<{progress: number; skillName: string; workflowId: string}> {
    const result: Array<{progress: number; skillName: string; workflowId: string}> = []

    for (const [workflowId, workflow] of this.workflows.entries()) {
      const progress = this.getProgress(workflowId)
      result.push({
        progress: progress.percent,
        skillName: workflow.skillName,
        workflowId,
      })
    }

    return result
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
   * Generate unique workflow ID
   */
  private generateWorkflowId(): string {
    return `workflow-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
  }
}

// Export singleton instance
export const workflowStateManager = new WorkflowStateManager()
