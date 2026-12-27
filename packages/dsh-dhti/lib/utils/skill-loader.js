/**
 * Skill loader with fallback strategy
 * Fetch order: memory cache → file cache → GitHub → local fallback → null
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { getSkillWebUrl } from './github-config.js';
import { fetchSkillFromGitHub, isValidSkillContent } from './github-fetcher.js';
import { skillCache } from './skill-cache.js';
/**
 * Load a skill with fallback strategy
 * 1. Check cache (memory/file)
 * 2. Fetch from GitHub
 * 3. Try local fallback (backward compatibility)
 * 4. Return null if all fail
 */
export async function loadSkill(skillName) {
    console.log(`[SkillLoader] Loading skill: ${skillName}`);
    // Step 1: Check cache
    const cachedContent = await skillCache.get(skillName);
    if (cachedContent && isValidSkillContent(cachedContent)) {
        console.log(`[SkillLoader] Loaded ${skillName} from cache`);
        return {
            cached: true,
            content: cachedContent,
            name: skillName,
            source: 'cache',
            timestamp: Date.now(),
            url: getSkillWebUrl(skillName),
        };
    }
    // Step 2: Fetch from GitHub
    const githubContent = await fetchSkillFromGitHub(skillName);
    if (githubContent && isValidSkillContent(githubContent)) {
        // Cache for future use
        await skillCache.set(skillName, githubContent);
        console.log(`[SkillLoader] Loaded ${skillName} from GitHub`);
        return {
            cached: false,
            content: githubContent,
            name: skillName,
            source: 'github',
            timestamp: Date.now(),
            url: getSkillWebUrl(skillName),
        };
    }
    // Step 3: Local fallback (backward compatibility)
    const localContent = await tryLoadLocalSkill(skillName);
    if (localContent && isValidSkillContent(localContent)) {
        console.log(`[SkillLoader] Loaded ${skillName} from local fallback`);
        return {
            cached: false,
            content: localContent,
            name: skillName,
            source: 'local',
            timestamp: Date.now(),
        };
    }
    console.log(`[SkillLoader] Failed to load skill: ${skillName}`);
    return null;
}
/**
 * Try to load skill from local directories (backward compatibility)
 */
async function tryLoadLocalSkill(skillName) {
    const searchPaths = [
        path.join(process.cwd(), '.agents', 'skills', skillName, 'SKILL.md'),
        path.join(process.cwd(), 'skills', skillName, 'SKILL.md'),
        `.agents/skills/${skillName}/SKILL.md`,
        `skills/${skillName}/SKILL.md`,
    ];
    for (const searchPath of searchPaths) {
        try {
            const content = await fs.readFile(searchPath, 'utf8');
            if (content && isValidSkillContent(content)) {
                return content;
            }
        }
        catch (error) {
            if (error.code !== 'ENOENT') {
                console.error(`[SkillLoader] Error reading local skill from ${searchPath}:`, error.message);
            }
        }
    }
    return null;
}
/**
 * Load multiple skills in parallel
 */
export async function loadSkills(skillNames) {
    const results = {};
    const promises = skillNames.map(async (skillName) => {
        const skill = await loadSkill(skillName);
        results[skillName] = skill;
    });
    await Promise.all(promises);
    return results;
}
/**
 * Parse skill metadata from markdown content
 */
export function parseSkillMetadata(content) {
    const metadata = {
        description: null,
        name: null,
        phases: [],
        tools: [],
    };
    // Extract name from first heading
    const nameMatch = content.match(/^#\s+(.+)$/m);
    if (nameMatch) {
        metadata.name = nameMatch[1].trim();
    }
    // Extract description (first paragraph after heading)
    const lines = content.split('\n');
    let foundHeading = false;
    for (const line of lines) {
        if (line.startsWith('# ')) {
            foundHeading = true;
            continue;
        }
        if (foundHeading && line.trim()) {
            metadata.description = line.trim();
            break;
        }
    }
    // Extract phases from "## Steps" or "## Workflow" sections
    const phaseMatches = content.matchAll(/###\s+(\d+\.\s+)?([A-Za-z][^\n]+)/g);
    for (const match of phaseMatches) {
        if (match[2]) {
            metadata.phases.push(match[2].trim());
        }
    }
    // Extract tools mentioned in content
    const toolMatches = content.matchAll(/`dhti_[^`]+`/g);
    for (const match of toolMatches) {
        if (match[0]) {
            metadata.tools.push(match[0].replaceAll('`', ''));
        }
    }
    return metadata;
}
/**
 * Refresh a skill from GitHub (bypass cache)
 */
export async function refreshSkill(skillName) {
    console.log(`[SkillLoader] Refreshing skill from GitHub: ${skillName}`);
    const staleContent = await skillCache.getStale(skillName);
    const githubContent = await fetchSkillFromGitHub(skillName);
    if (githubContent && isValidSkillContent(githubContent)) {
        await skillCache.set(skillName, githubContent);
        return {
            cached: false,
            content: githubContent,
            name: skillName,
            source: 'github',
            timestamp: Date.now(),
            url: getSkillWebUrl(skillName),
        };
    }
    if (staleContent) {
        await skillCache.set(skillName, staleContent);
        return {
            cached: true,
            content: staleContent,
            name: skillName,
            source: 'cache',
            timestamp: Date.now(),
            url: getSkillWebUrl(skillName),
        };
    }
    return null;
}
/**
 * Refresh all known skills
 */
export async function refreshAllSkills(skillNames) {
    const results = {};
    for (const skillName of skillNames) {
        const result = await refreshSkill(skillName);
        results[skillName] = result !== null;
    }
    return results;
}
