/**
 * Add skill context to tool execution
 * Provides skill-specific validation and guidance
 */

import {defineTool} from '@deepseek-ai/dsh-tools'

export interface SkillContext {
  context?: Record<string, any>
  phase?: string
  skillName: string
}

/**
 * Wrap a tool with skill context
 * Logs which skill/workflow phase is being executed
 */
export function withSkillContext(skillName: string, phase?: string) {
  return <T extends (...args: any[]) => any>(toolFn: T): T => ((...args: Parameters<T>) => {
      console.log(`[SkillContext] Executing with skill: ${skillName}${phase ? ` (phase: ${phase})` : ''}`)
      return toolFn(...args)
    }) as T
}
