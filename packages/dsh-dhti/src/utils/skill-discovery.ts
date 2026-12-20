import yaml from 'js-yaml'
import fs from 'node:fs'
import path from 'node:path'

export interface Skill {
  description: string
  name: string
  path: string
  type: 'agents' | 'skill'
}

export interface DiscoveryOptions {
  maxSkills?: number
}

const DEFAULT_MAX_SKILLS = 20

/**
 * Discover DHTI skills from repository
 * Searches .agents/, .agents/skills/, and skills/ directories
 */
export function discoverSkills(rootDir: string, options: DiscoveryOptions = {}): Skill[] {
  const {maxSkills = DEFAULT_MAX_SKILLS} = options
  const skills: Skill[] = []

  // Directories to search
  const searchDirs = [
    path.join(rootDir, '.agents', 'skills'),
    path.join(rootDir, 'skills'),
    path.join(rootDir, '.agents'), // For AGENTS.md
  ]

  for (const searchDir of searchDirs) {
    if (!fs.existsSync(searchDir)) {
      continue
    }

    // Check for AGENTS.md in .agents directory
    if (searchDir.endsWith('.agents')) {
      const agentsMdPath = path.join(searchDir, 'AGENTS.md')
      if (fs.existsSync(agentsMdPath)) {
        const skill = parseSkillFile(agentsMdPath, rootDir, 'agents')
        if (skill) {
          skills.push(skill)
        }
      }

      continue
    }

    // Recursively search for SKILL.md files
    searchDirectory(searchDir, rootDir, skills, maxSkills)
  }

  // Deduplicate by name (keep first occurrence)
  const seenNames = new Set<string>()
  const deduplicated: Skill[] = []

  for (const skill of skills) {
    if (!seenNames.has(skill.name)) {
      seenNames.add(skill.name)
      deduplicated.push(skill)
    }
  }

  // Apply max skills cap
  return deduplicated.slice(0, maxSkills)
}

/**
 * Recursively search directory for SKILL.md files
 */
function searchDirectory(dir: string, rootDir: string, skills: Skill[], maxSkills: number): void {
  if (skills.length >= maxSkills) {
    return
  }

  try {
    const entries = fs.readdirSync(dir, {withFileTypes: true})

    for (const entry of entries) {
      if (skills.length >= maxSkills) {
        return
      }

      const fullPath = path.join(dir, entry.name)

      if (entry.isDirectory()) {
        // Recurse into subdirectory
        searchDirectory(fullPath, rootDir, skills, maxSkills)
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        // Parse markdown file
        const skill = parseSkillFile(fullPath, rootDir, 'skill')
        if (skill) {
          skills.push(skill)
        }
      }
    }
  } catch (error) {
    // Skip directories we can't read
    console.error(`Warning: Could not read directory ${dir}: ${error}`)
  }
}

/**
 * Parse a skill file and extract metadata from YAML frontmatter
 */
function parseSkillFile(filePath: string, rootDir: string, type: 'agents' | 'skill'): Skill | null {
  try {
    const content = fs.readFileSync(filePath, 'utf8')

    // Extract YAML frontmatter (between --- markers)
    const frontmatterMatch = content.match(/^---\n([\S\s]*?)\n---/)

    if (!frontmatterMatch) {
      // No frontmatter, skip
      return null
    }

    const frontmatterYaml = frontmatterMatch[1]

    try {
      const frontmatter = yaml.load(frontmatterYaml) as any

      if (!frontmatter || typeof frontmatter !== 'object') {
        return null
      }

      const name = frontmatter.name || path.basename(path.dirname(filePath))
      const description = frontmatter.description || ''

      // Calculate relative path from root
      const relativePath = path.relative(rootDir, filePath)

      return {
        description,
        name,
        path: relativePath,
        type,
      }
    } catch (yamlError) {
      // Malformed YAML, skip this file
      console.error(`Warning: Could not parse YAML in ${filePath}: ${yamlError}`)
      return null
    }
  } catch (error) {
    // Could not read file, skip
    console.error(`Warning: Could not read file ${filePath}: ${error}`)
    return null
  }
}

/**
 * Format skills list for prompt injection
 * Returns a concise markdown summary
 */
export function formatSkillsForPrompt(skills: Skill[], maxChars: number = 2000): string {
  let output = '## Available DHTI Skills\n\n'

  for (const skill of skills) {
    const skillLine = `- **${skill.name}**: ${skill.description}\n`

    // Check if adding this would exceed limit
    if (output.length + skillLine.length > maxChars) {
      output += `\n... and more (truncated at ${maxChars} chars)\n`
      break
    }

    output += skillLine
  }

  return output
}
