/**
 * Add skill context to tool execution
 * Provides skill-specific validation and guidance
 */
export interface SkillContext {
    context?: Record<string, any>;
    phase?: string;
    skillName: string;
}
/**
 * Wrap a tool with skill context
 * Logs which skill/workflow phase is being executed
 */
export declare function withSkillContext(skillName: string, phase?: string): <T extends (...args: any[]) => any>(toolFn: T) => T;
