/**
 * Add skill context to tool execution
 * Provides skill-specific validation and guidance
 */
/**
 * Wrap a tool with skill context
 * Logs which skill/workflow phase is being executed
 */
export function withSkillContext(skillName, phase) {
    return (toolFn) => ((...args) => {
        console.log(`[SkillContext] Executing with skill: ${skillName}${phase ? ` (phase: ${phase})` : ''}`);
        return toolFn(...args);
    });
}
