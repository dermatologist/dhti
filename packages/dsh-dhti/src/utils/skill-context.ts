/**
 * Add skill context to tool execution
 * Provides skill-specific validation and guidance
 */

import {defineTool} from '@deepseek-ai/dsh-tools'

export interface SkillContext {
  skillName: string
  phase?: string
  context?: Record<string, any>
}

/**
 * Wrap a tool with skill context
 * Logs which skill/workflow phase is being executed
 */
export function withSkillContext(skillName: string, phase?: string) {
  return <T extends (...args: any[]) => any>(toolFn: T): T => {
    return ((...args: Parameters<T>) => {
      console.log(`[SkillContext] Executing with skill: ${skillName}${phase ? ` (phase: ${phase})` : ''}`)
      return toolFn(...args)
    }) as T
  }
}
