/**
 * Workflow state management for multi-step skill execution
 * Supports checkpoint/resume for long-running workflows
 */
export interface WorkflowStep {
    error?: string;
    id: string;
    name: string;
    result?: any;
    status: 'completed' | 'failed' | 'in-progress' | 'pending';
    timestamp?: number;
}
export interface WorkflowState {
    context: Record<string, any>;
    currentStep: number;
    progress?: {
        currentStepName: string;
        elapsedMs: number;
        totalSteps: number;
    };
    skillName: string;
    startedAt: number;
    steps: WorkflowStep[];
    updatedAt: number;
    workflowId: string;
}
/**
 * Manage workflow state in memory
 * Can be extended to persist to file system
 */
export declare class WorkflowStateManager {
    private workflows;
    constructor();
    /**
     * Update progress for a workflow step
     */
    updateProgress(workflowId: string, currentStepName: string, totalSteps: number): boolean;
    /**
     * Get progress report as formatted string
     */
    getProgressReport(workflowId: string): string;
    /**
     * Mark a step as completed
     */
    completeStep(workflowId: string, stepIndex: number, result?: any): boolean;
    /**
     * Create a new workflow
     */
    createWorkflow(skillName: string, stepNames: string[]): WorkflowState;
    /**
     * Delete a workflow
     */
    deleteWorkflow(workflowId: string): boolean;
    /**
     * Mark a step as failed
     */
    failStep(workflowId: string, stepIndex: number, error: string): boolean;
    /**
     * Get workflow progress
     */
    getProgress(workflowId: string): {
        completed: number;
        current: number;
        percent: number;
        total: number;
    };
    /**
     * Get workflow summary
     */
    getSummary(workflowId: string): {
        progress: number;
        skillName: string;
        status: 'completed' | 'failed' | 'in-progress' | 'pending';
        steps: Array<{
            name: string;
            status: string;
        }>;
        workflowId: string;
    };
    /**
     * Get workflow by ID
     */
    getWorkflow(workflowId: string): WorkflowState | null;
    /**
     * Check if workflow is complete
     */
    isComplete(workflowId: string): boolean;
    /**
     * List all active workflows
     */
    listWorkflows(): Array<{
        progress: number;
        skillName: string;
        workflowId: string;
    }>;
    /**
     * Mark a step as in-progress
     */
    startStep(workflowId: string, stepIndex: number): boolean;
    /**
     * Update workflow context
     */
    updateContext(workflowId: string, key: string, value: any): boolean;
    /**
     * Generate unique workflow ID
     */
    private generateWorkflowId;
}
export declare const workflowStateManager: WorkflowStateManager;
