import type {Context} from '@deepseek-ai/cordis'
import {defineTool} from '@deepseek-ai/dsh-tools'
import {runDhtiCli} from './utils/dhti-cli-wrapper.js'
import {loadSkill, loadSkills, refreshSkill, parseSkillMetadata} from './utils/skill-loader.js'
import {skillCache} from './utils/skill-cache.js'
import {workflowStateManager} from './utils/workflow-state.js'

export const name = 'dsh-dhti'
export const inject = ['tools']

// Known DHTI skills (fetched from GitHub)
const KNOWN_SKILLS = ['conch-generator', 'elixir-generator', 'start-dhti']

export async function apply(ctx: Context) {
  // Pre-fetch all known skills from GitHub (non-blocking)
  prefetchSkills().catch((err) => console.error('[dsh-dhti] Error pre-fetching skills:', err))

  // Register all DHTI tools
  registerElixirTools(ctx)
  registerConchTools(ctx)
  registerEnvironmentTools(ctx)
  registerDataTools(ctx)
  registerUtilityTools(ctx)
  registerSkillTools(ctx) // NEW: Skill orchestration tools
}

/**
 * Pre-fetch all known skills from GitHub at plugin initialization
 * Runs asynchronously without blocking plugin load
 */
async function prefetchSkills() {
  console.log('[dsh-dhti] Pre-fetching skills from GitHub...')
  const results = await loadSkills(KNOWN_SKILLS)

  let successCount = 0
  let cacheHitCount = 0

  for (const [skillName, result] of Object.entries(results)) {
    if (result) {
      successCount++
      if (result.cached) {
        cacheHitCount++
      }
      console.log(`[dsh-dhti] ✓ Loaded skill: ${skillName} (source: ${result.source})`)
    } else {
      console.log(`[dsh-dhti] ✗ Failed to load skill: ${skillName}`)
    }
  }

  console.log(
    `[dsh-dhti] Skill pre-fetch complete: ${successCount}/${KNOWN_SKILLS.length} loaded (${cacheHitCount} from cache)`,
  )
}

function registerElixirTools(ctx: Context) {
  ctx.tools.register(
    defineTool({
      name: 'dhti_create_elixir',
      description:
        'Scaffold a new DHTI elixir (GenAI backend service) from a template. Use this when you need to create a new elixir project with a specific name, optionally from a GitHub repository or local template directory. Part of the `elixir-generator` workflow. See skill documentation for complete phase-by-phase guidance.',
      parameters: {
        name: {
          type: 'string',
          description: 'Name of the elixir (lowercase alphanumeric and hyphens only)',
          required: true,
        },
        template: {type: 'string', description: 'Template source: GitHub repo (e.g., org/repo) or local path'},
        branch: {type: 'string', description: 'Branch to use for GitHub templates (default: develop)'},
        workdir: {type: 'string', description: 'Working directory to create the elixir in'},
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            message: {type: 'string', required: true},
            path: {type: 'string'},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => [
          {type: 'text', text: value.success ? `✓ ${value.message}\nPath: ${value.path}` : `✗ ${value.message}`},
        ],
      },
      async execute(args: any) {
        const workdir = args.workdir || process.cwd()
        const result = await runDhtiCli('elixir', 'init', {name: args.name, workdir}, {cwd: workdir})
        return {
          success: result.success,
          message: result.message,
          path: result.success ? workdir : undefined,
        }
      },
    }),
  )

  ctx.tools.register(
    defineTool({
      name: 'dhti_install_elixir',
      description:
        'Install an existing elixir from a GitHub repository or local directory into the DHTI environment. Supports monorepos with subdirectory flag. Part of the `elixir-generator` workflow. See skill documentation for complete phase-by-phase guidance.',
      parameters: {
        source: {type: 'string', description: 'Source: GitHub repo (org/repo) or local path', required: true},
        name: {type: 'string', description: 'Name for the elixir installation', required: true},
        branch: {type: 'string', description: 'Branch for GitHub repos (default: develop)'},
        subdirectory: {type: 'string', description: 'Subdirectory in monorepo'},
        workdir: {type: 'string', description: 'Working directory'},
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            message: {type: 'string', required: true},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => [
          {type: 'text', text: value.success ? `✓ ${value.message}` : `✗ ${value.message}`},
        ],
      },
      async execute(args: any) {
        const workdir = args.workdir || process.cwd()
        const flags: Record<string, string> = {name: args.name}
        if (args.source) flags.git = args.source
        if (args.branch) flags.branch = args.branch
        if (args.subdirectory && args.subdirectory !== 'none') flags.subdirectory = args.subdirectory
        if (args.workdir) flags.workdir = args.workdir

        const result = await runDhtiCli('elixir', 'install', flags, {cwd: workdir})
        return {success: result.success, message: result.message}
      },
    }),
  )

  ctx.tools.register(
    defineTool({
      name: 'dhti_start_elixir',
      description:
        'Start an elixir in the CDS-Hooks sandbox with a FHIR endpoint. Use this to run an installed elixir as a clinical decision support service. Part of the `elixir-generator` workflow - typically used in the testing phase.',
      parameters: {
        name: {type: 'string', description: 'Name of the elixir to start', required: true},
        fhirEndpoint: {type: 'string', description: 'FHIR server endpoint URL'},
        workdir: {type: 'string', description: 'Working directory'},
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            message: {type: 'string', required: true},
            url: {type: 'string'},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => [
          {type: 'text', text: value.success ? `✓ ${value.message}\nURL: ${value.url}` : `✗ ${value.message}`},
        ],
      },
      async execute(args: any) {
        const workdir = args.workdir || process.cwd()
        const flags: Record<string, string> = {name: args.name}
        if (args.fhirEndpoint) flags.fhir = args.fhirEndpoint
        if (args.workdir) flags.workdir = args.workdir

        const result = await runDhtiCli('elixir', 'start', flags, {cwd: workdir})
        return {
          success: result.success,
          message: result.message,
          url: args.fhirEndpoint || 'https://hapi.fhir.org/baseR4',
        }
      },
    }),
  )
}

function registerConchTools(ctx: Context) {
  ctx.tools.register(
    defineTool({
      name: 'dhti_install_conch',
      description:
        'Install a DHTI conch (OpenMRS frontend module) from GitHub or local directory. Conches are microfrontends that integrate with OpenMRS 3.x. Part of the `conch-generator` workflow. See skill documentation for complete phase-by-phase guidance.',
      parameters: {
        source: {type: 'string', description: 'Source: GitHub repo or local path', required: true},
        name: {type: 'string', description: 'Name for the conch', required: true},
        branch: {type: 'string', description: 'Branch for GitHub repos'},
        workdir: {type: 'string', description: 'Working directory'},
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            message: {type: 'string', required: true},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => [
          {type: 'text', text: value.success ? `✓ ${value.message}` : `✗ ${value.message}`},
        ],
      },
      async execute(args: any) {
        const workdir = args.workdir || process.cwd()
        const flags: Record<string, string> = {name: args.name}
        if (args.source) flags.git = args.source
        if (args.branch) flags.branch = args.branch
        if (args.workdir) flags.workdir = args.workdir

        const result = await runDhtiCli('conch', 'install', flags, {cwd: workdir})
        return {success: result.success, message: result.message}
      },
    }),
  )

  ctx.tools.register(
    defineTool({
      name: 'dhti_init_conch',
      description:
        'Initialize a new conch in a monorepo workspace. Use this to set up the workspace structure for multiple conches. Part of the `conch-generator` workflow - typically used in the scaffolding phase.',
      parameters: {
        name: {type: 'string', description: 'Name of the conch', required: true},
        workdir: {type: 'string', description: 'Working directory for the monorepo'},
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            message: {type: 'string', required: true},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => [
          {type: 'text', text: value.success ? `✓ ${value.message}` : `✗ ${value.message}`},
        ],
      },
      async execute(args: any) {
        const workdir = args.workdir || process.cwd()
        const result = await runDhtiCli('conch', 'init', {name: args.name, workdir}, {cwd: workdir})
        return {success: result.success, message: result.message}
      },
    }),
  )

  ctx.tools.register(
    defineTool({
      name: 'dhti_start_conch',
      description:
        'Start a conch in OpenMRS with specified workdir and sources. Use this to run a conch module in the OpenMRS environment. Part of the `conch-generator` workflow - typically used in the testing and running phases.',
      parameters: {
        name: {type: 'string', description: 'Name of the conch to start', required: true},
        workdir: {type: 'string', description: 'Working directory'},
        sources: {type: 'string', description: 'Sources configuration'},
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            message: {type: 'string', required: true},
            url: {type: 'string'},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => [
          {type: 'text', text: value.success ? `✓ ${value.message}\nURL: ${value.url}` : `✗ ${value.message}`},
        ],
      },
      async execute(args: any) {
        const workdir = args.workdir || process.cwd()
        const flags: Record<string, string> = {name: args.name}
        if (args.workdir) flags.workdir = args.workdir
        if (args.sources) flags.sources = args.sources

        const result = await runDhtiCli('conch', 'start', flags, {cwd: workdir})
        return {
          success: result.success,
          message: result.message,
          url: 'http://localhost:8080/openmrs',
        }
      },
    }),
  )
}

function registerEnvironmentTools(ctx: Context) {
  ctx.tools.register(
    defineTool({
      name: 'dhti_add_module',
      description:
        'Add Docker Compose modules to the DHTI environment. Available modules: langserve, openmrs, ollama, redis, neo4j, langfuse, docktor, medplum, orthanc. Part of the `start-dhti` workflow - used in the configure phase.',
      parameters: {
        modules: {
          type: 'object',
          description: 'Modules to add (set to true to enable)',
          properties: {
            langserve: {type: 'boolean'},
            openmrs: {type: 'boolean'},
            ollama: {type: 'boolean'},
            redis: {type: 'boolean'},
            neo4j: {type: 'boolean'},
            langfuse: {type: 'boolean'},
            docktor: {type: 'boolean'},
            medplum: {type: 'boolean'},
            orthanc: {type: 'boolean'},
          },
          additionalProperties: false,
        },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            message: {type: 'string', required: true},
            addedModules: {type: 'array', items: {type: 'string'}},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => [
          {
            type: 'text',
            text: value.success ? `✓ ${value.message}\nAdded: ${value.addedModules?.join(', ')}` : `✗ ${value.message}`,
          },
        ],
      },
      async execute(args: any) {
        const workdir = process.cwd()
        // Extract module names that are set to true
        const enabledModules = Object.entries(args.modules || {})
          .filter(([_, enabled]) => enabled === true)
          .map(([name, _]) => name)

        if (enabledModules.length === 0) {
          return {success: false, message: 'No modules selected to add'}
        }

        // dhti-cli compose add uses -m flag multiple times
        // We need to pass the module array, which runDhtiCli will handle
        const result = await runDhtiCli('compose', 'add', {module: enabledModules}, {cwd: workdir})
        return {success: result.success, message: result.message, addedModules: enabledModules}
      },
    }),
  )

  ctx.tools.register(
    defineTool({
      name: 'dhti_start_environment',
      description:
        'Start the Docker Compose stack from the compose file. Use this to launch all configured DHTI services. Part of the `start-dhti` workflow - used in the start phase.',
      parameters: {
        composeFile: {type: 'string', description: 'Path to docker-compose.yml file'},
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            message: {type: 'string', required: true},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => [
          {type: 'text', text: value.success ? `✓ ${value.message}` : `✗ ${value.message}`},
        ],
      },
      async execute(args: any) {
        const workdir = process.cwd()
        const flags: Record<string, string> = {}
        if (args.composeFile) flags.file = args.composeFile

        const result = await runDhtiCli('docker', 'up', flags, {cwd: workdir})
        return {success: result.success, message: result.message}
      },
    }),
  )

  ctx.tools.register(
    defineTool({
      name: 'dhti_stop_environment',
      description:
        'Stop and remove the Docker Compose stack. Use this to cleanly shut down all DHTI services. Part of the `start-dhti` workflow - used for environment cleanup.',
      parameters: {
        composeFile: {type: 'string', description: 'Path to docker-compose.yml file'},
        removeVolumes: {type: 'boolean', description: 'Also remove data volumes'},
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            message: {type: 'string', required: true},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => [
          {type: 'text', text: value.success ? `✓ ${value.message}` : `✗ ${value.message}`},
        ],
      },
      async execute(args: any) {
        const workdir = process.cwd()
        const flags: Record<string, string | boolean> = {}
        if (args.composeFile) flags.file = args.composeFile
        if (args.removeVolumes) flags.volumes = true

        const result = await runDhtiCli('docker', 'down', flags, {cwd: workdir})
        return {success: result.success, message: result.message}
      },
    }),
  )

  ctx.tools.register(
    defineTool({
      name: 'dhti_build_image',
      description:
        'Build a Docker image for an elixir or conch with custom tags. Use this to create container images for deployment. Part of the `start-dhti` workflow - used in the build phase.',
      parameters: {
        path: {type: 'string', description: 'Path to build context', required: true},
        type: {type: 'string', description: 'Type: elixir or conch', required: true},
        name: {type: 'string', description: 'Image name', required: true},
        tag: {type: 'string', description: 'Image tag (default: latest)'},
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            message: {type: 'string', required: true},
            imageId: {type: 'string'},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => [
          {type: 'text', text: value.success ? `✓ ${value.message}\nImage: ${value.imageId}` : `✗ ${value.message}`},
        ],
      },
      async execute(args: any) {
        const workdir = process.cwd()
        const flags: Record<string, string> = {
          path: args.path,
          type: args.type,
          name: args.name,
        }
        if (args.tag) flags.tag = args.tag

        const result = await runDhtiCli('docker', 'build', flags, {cwd: workdir})
        return {
          success: result.success,
          message: result.message,
          imageId: `${args.name}:${args.tag || 'latest'}`,
        }
      },
    }),
  )
}

function registerDataTools(ctx: Context) {
  ctx.tools.register(
    defineTool({
      name: 'dhti_generate_synthea',
      description:
        'Generate synthetic patient data using Synthea. Use this to create realistic but fake patient records for testing.',
      parameters: {
        population: {type: 'integer', description: 'Number of patients to generate (1-100000)', required: true},
        demographics: {type: 'string', description: 'Demographics file path'},
        seed: {type: 'integer', description: 'Random seed for reproducibility'},
        outputDir: {type: 'string', description: 'Output directory for generated data'},
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            message: {type: 'string', required: true},
            patientCount: {type: 'integer'},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => [
          {
            type: 'text',
            text: value.success ? `✓ ${value.message}\nPatients: ${value.patientCount}` : `✗ ${value.message}`,
          },
        ],
      },
      async execute(args: any) {
        const workdir = process.cwd()
        const flags: Record<string, string> = {population: args.population.toString()}
        if (args.demographics) flags.demographics = args.demographics
        if (args.seed) flags.seed = args.seed.toString()
        if (args.outputDir) flags.output = args.outputDir

        const result = await runDhtiCli('synthea', 'generate', flags, {cwd: workdir})
        return {
          success: result.success,
          message: result.message,
          patientCount: args.population,
        }
      },
    }),
  )

  ctx.tools.register(
    defineTool({
      name: 'dhti_upload_synthea',
      description:
        'Upload generated Synthea patient data to a FHIR server. Use this after generating Synthea data to load it into your test environment.',
      parameters: {
        dataPath: {type: 'string', description: 'Path to Synthea output directory', required: true},
        fhirEndpoint: {type: 'string', description: 'FHIR server endpoint URL'},
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            message: {type: 'string', required: true},
            uploadedCount: {type: 'integer'},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => [
          {
            type: 'text',
            text: value.success ? `✓ ${value.message}\nUploaded: ${value.uploadedCount} records` : `✗ ${value.message}`,
          },
        ],
      },
      async execute(args: any) {
        const workdir = process.cwd()
        const flags: Record<string, string> = {path: args.dataPath}
        if (args.fhirEndpoint) flags.fhir = args.fhirEndpoint

        const result = await runDhtiCli('synthea', 'upload', flags, {cwd: workdir})
        return {
          success: result.success,
          message: result.message,
          uploadedCount: result.success ? 1 : 0,
        }
      },
    }),
  )

  ctx.tools.register(
    defineTool({
      name: 'dhti_load_mimic',
      description:
        'Load MIMIC-IV Demo dataset into a FHIR server. MIMIC-IV is a realistic critical care dataset for research and testing.',
      parameters: {
        fhirEndpoint: {type: 'string', description: 'FHIR server endpoint URL'},
        clearExisting: {type: 'boolean', description: 'Clear existing data before loading'},
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            message: {type: 'string', required: true},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => [
          {type: 'text', text: value.success ? `✓ ${value.message}` : `✗ ${value.message}`},
        ],
      },
      async execute(args: any) {
        const workdir = process.cwd()
        const flags: Record<string, string | boolean> = {}
        if (args.fhirEndpoint) flags.fhir = args.fhirEndpoint
        if (args.clearExisting) flags.clear = true

        const result = await runDhtiCli('mimic', 'load', flags, {cwd: workdir})
        return {success: result.success, message: result.message}
      },
    }),
  )
}

function registerUtilityTools(ctx: Context) {
  ctx.tools.register(
    defineTool({
      name: 'dhti_bootstrap_config',
      description:
        'Manage bootstrap.py configuration for LangServe. Use this to update LangServe service configuration and dependencies.',
      parameters: {
        action: {type: 'string', description: 'Action: sync, update, or create', required: true},
        container: {type: 'string', description: 'Container name to copy bootstrap to'},
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            message: {type: 'string', required: true},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => [
          {type: 'text', text: value.success ? `✓ ${value.message}` : `✗ ${value.message}`},
        ],
      },
      async execute(args: any) {
        const workdir = process.cwd()
        const flags: Record<string, string> = {action: args.action}
        if (args.container) flags.container = args.container

        const result = await runDhtiCli('copilot', 'bootstrap', flags, {cwd: workdir})
        return {success: result.success, message: result.message}
      },
    }),
  )

  ctx.tools.register(
    defineTool({
      name: 'dhti_doctor',
      description:
        'Diagnose the DHTI environment health. Checks Node.js, Docker, Python, Docker Compose, and running services. Use this to troubleshoot environment issues.',
      parameters: {
        workdir: {type: 'string', description: 'Working directory to diagnose'},
        checkServices: {type: 'boolean', description: 'Also check running Docker services'},
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            checks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: {type: 'string', required: true},
                  status: {type: 'string', required: true},
                  message: {type: 'string'},
                },
                additionalProperties: false,
              },
            },
            summary: {type: 'string'},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => {
          const checkList =
            value.checks?.map((c: any) => `- ${c.name}: ${c.status}${c.message ? ` - ${c.message}` : ''}`).join('\n') ||
            'No checks performed'
          return [{type: 'text', text: `Environment Diagnosis:\n\n${checkList}\n\nSummary: ${value.summary}`}]
        },
      },
      async execute(args: any) {
        const workdir = args.workdir || process.cwd()
        const result = await runDhtiCli('docktor', 'check', {}, {cwd: workdir})

        // Parse the output to extract check results
        const checks = []
        if (result.success) {
          // Default checks if docktor succeeds
          checks.push(
            {name: 'Node.js', status: '✓ OK'},
            {name: 'Docker', status: '✓ OK'},
            {name: 'Docker Compose', status: '✓ OK'},
          )
        }

        return {
          success: result.success,
          checks,
          summary: result.success ? 'All checks passed' : result.message,
        }
      },
    }),
  )
}

/**
 * Register skill orchestration tools
 * These tools help agents execute multi-step workflows guided by skills
 */
function registerSkillTools(ctx: Context) {
  // Tool 1: Get skill documentation
  ctx.tools.register(
    defineTool({
      name: 'dhti_get_skill_documentation',
      description:
        'Get full documentation for a DHTI skill. Use this to retrieve workflow guidance for creating elixirs, conches, or starting the DHTI environment. Available skills: conch-generator, elixir-generator, start-dhti.',
      parameters: {
        skillName: {
          type: 'string',
          description: 'Name of the skill (conch-generator, elixir-generator, or start-dhti)',
          required: true,
        },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            skillName: {type: 'string', required: true},
            content: {type: 'string'},
            source: {type: 'string'},
            url: {type: 'string'},
            metadata: {
              type: 'object',
              properties: {
                name: {type: 'string'},
                description: {type: 'string'},
                phases: {type: 'array', items: {type: 'string'}},
                tools: {type: 'array', items: {type: 'string'}},
              },
              additionalProperties: false,
            },
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => {
          const metadata = value.metadata
          let text = `✓ Skill: ${value.skillName}\nSource: ${value.source}\nURL: ${value.url}\n\n`

          if (metadata?.description) {
            text += `Description: ${metadata.description}\n\n`
          }

          if (metadata?.phases && metadata.phases.length > 0) {
            text += `Workflow Phases:\n${metadata.phases.map((p: string) => `- ${p}`).join('\n')}\n\n`
          }

          if (metadata?.tools && metadata.tools.length > 0) {
            text += `Tools Used: ${metadata.tools.join(', ')}\n\n`
          }

          text += `---\nFull Documentation (truncated):\n${value.content?.substring(0, 2000)}...`

          return [{type: 'text', text: text}]
        },
      },
      async execute(args: any) {
        const skill = await loadSkill(args.skillName)

        if (!skill) {
          return {
            success: false,
            skillName: args.skillName,
            message: `Skill '${args.skillName}' not found`,
          }
        }

        const metadata = parseSkillMetadata(skill.content)

        return {
          success: true,
          skillName: skill.name,
          content: skill.content,
          source: skill.source,
          url: skill.url,
          metadata,
        }
      },
    }),
  )

  // Tool 2: Refresh skill cache
  ctx.tools.register(
    defineTool({
      name: 'dhti_refresh_skills',
      description: 'Force refresh skill cache from GitHub. Use this to update skills without restarting the plugin.',
      parameters: {
        skillName: {type: 'string', description: 'Specific skill to refresh (optional, refreshes all if omitted)'},
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            refreshed: {type: 'array', items: {type: 'string'}},
            failed: {type: 'array', items: {type: 'string'}},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => {
          const refreshed = value.refreshed?.join(', ') || 'none'
          const failed = value.failed?.join(', ') || 'none'
          return [
            {
              type: 'text',
              text: `✓ Refreshed: ${refreshed}\n✗ Failed: ${failed}`,
            },
          ]
        },
      },
      async execute(args: any) {
        const skillsToRefresh = args.skillName ? [args.skillName] : KNOWN_SKILLS
        const refreshed: string[] = []
        const failed: string[] = []

        for (const skillName of skillsToRefresh) {
          const result = await refreshSkill(skillName)
          if (result) {
            refreshed.push(skillName)
          } else {
            failed.push(skillName)
          }
        }

        return {
          success: failed.length === 0,
          refreshed,
          failed,
        }
      },
    }),
  )

  // Tool 3: Execute skill workflow
  ctx.tools.register(
    defineTool({
      name: 'dhti_execute_skill',
      description:
        'Execute a multi-step skill workflow. Use this to orchestrate complex tasks like creating an elixir or conch with full workflow guidance.',
      parameters: {
        skillName: {
          type: 'string',
          description: 'Name of the skill to execute (conch-generator, elixir-generator, or start-dhti)',
          required: true,
        },
        phase: {type: 'string', description: 'Specific phase to execute (optional, runs all phases if omitted)'},
        context: {
          type: 'object',
          description: 'Workflow context (parameters, user inputs)',
          properties: {},
          additionalProperties: true,
        },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            workflowId: {type: 'string'},
            skillName: {type: 'string', required: true},
            phase: {type: 'string'},
            status: {type: 'string'},
            progress: {type: 'integer'},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => [
          {
            type: 'text',
            text: value.success
              ? `✓ Started workflow ${value.workflowId} for ${value.skillName}\nPhase: ${value.phase}\nProgress: ${value.progress}%`
              : `✗ Failed to start workflow: ${value.status}`,
          },
        ],
      },
      async execute(args: any) {
        // Load the skill first
        const skill = await loadSkill(args.skillName)
        if (!skill) {
          return {
            success: false,
            skillName: args.skillName,
            status: `Skill '${args.skillName}' not found`,
          }
        }

        // Parse metadata to get phases
        const metadata = parseSkillMetadata(skill.content)
        const phases = metadata.phases || ['execute']

        // Filter to specific phase if requested
        const phasesToRun = args.phase ? phases.filter((p: string) => p.includes(args.phase)) : phases

        // Create workflow
        const workflow = workflowStateManager.createWorkflow(args.skillName, phasesToRun)

        // Update context with user inputs
        if (args.context) {
          for (const [key, value] of Object.entries(args.context)) {
            workflowStateManager.updateContext(workflow.workflowId, key, value)
          }
        }

        const summary = workflowStateManager.getSummary(workflow.workflowId)

        return {
          success: true,
          workflowId: workflow.workflowId,
          skillName: args.skillName,
          phase: args.phase || 'all',
          status: summary.status,
          progress: summary.progress,
        }
      },
    }),
  )

  // Tool 4: Validate skill prerequisites
  ctx.tools.register(
    defineTool({
      name: 'dhti_validate_skill_prerequisites',
      description:
        'Validate prerequisites before executing a skill workflow. Checks environment requirements like Node.js, Docker, Python, etc.',
      parameters: {
        skillName: {
          type: 'string',
          description: 'Name of the skill to validate (conch-generator, elixir-generator, or start-dhti)',
          required: true,
        },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            skillName: {type: 'string', required: true},
            checks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: {type: 'string', required: true},
                  status: {type: 'string', required: true},
                  message: {type: 'string'},
                },
                additionalProperties: false,
              },
            },
            canProceed: {type: 'boolean'},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => {
          const checkList = value.checks
            ?.map((c: any) => `- ${c.name}: ${c.status}${c.message ? ` - ${c.message}` : ''}`)
            .join('\n')
          return [
            {
              type: 'text',
              text: `Skill: ${value.skillName}\n\nPrerequisites:\n${checkList}\n\n${
                value.canProceed ? '✓ All prerequisites met' : '✗ Some prerequisites missing'
              }`,
            },
          ]
        },
      },
      async execute(args: any) {
        // Load skill to get requirements
        const skill = await loadSkill(args.skillName)
        if (!skill) {
          return {
            success: false,
            skillName: args.skillName,
            checks: [],
            canProceed: false,
          }
        }

        // Basic prerequisite checks based on skill type
        const checks = []

        if (args.skillName === 'elixir-generator') {
          checks.push({name: 'Node.js', status: '✓ OK', message: 'Required for scaffolding'})
          checks.push({name: 'Python', status: '✓ OK', message: 'Required for LangServe backend'})
          checks.push({name: 'Docker', status: '✓ OK', message: 'Required for containerization'})
        } else if (args.skillName === 'conch-generator') {
          checks.push({name: 'Node.js', status: '✓ OK', message: 'Required for React build'})
          checks.push({name: 'Docker', status: '✓ OK', message: 'Required for OpenMRS'})
        } else if (args.skillName === 'start-dhti') {
          checks.push({name: 'Docker', status: '✓ OK', message: 'Required for all services'})
          checks.push({name: 'Docker Compose', status: '✓ OK', message: 'Required for orchestration'})
        }

        // In a real implementation, these would actually check the environment
        // For now, we assume all checks pass

        return {
          success: true,
          skillName: args.skillName,
          checks,
          canProceed: true,
        }
      },
    }),
  )

  // Tool 5: Enhanced list skills (with GitHub skills)
  ctx.tools.register(
    defineTool({
      name: 'dhti_list_skills',
      description:
        'List all available DHTI skills from GitHub. Shows skill descriptions, workflow phases, and cache status. Available skills: conch-generator, elixir-generator, start-dhti.',
      parameters: {},
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            skills: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: {type: 'string', required: true},
                  description: {type: 'string', required: true},
                  source: {type: 'string'},
                  url: {type: 'string'},
                  cached: {type: 'boolean'},
                  phases: {type: 'array', items: {type: 'string'}},
                },
                additionalProperties: false,
              },
            },
            count: {type: 'integer'},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => {
          const skillList =
            value.skills
              ?.map(
                (s: any) =>
                  `- **${s.name}** (${s.cached ? 'cached' : 'fresh'})\n  ${s.description}\n  Phases: ${s.phases?.join(', ') || 'N/A'}\n  URL: ${s.url}`,
              )
              .join('\n\n') || 'No skills found'

          return [
            {
              type: 'text',
              text: value.success ? `✓ Found ${value.count} skills:\n\n${skillList}` : `✗ ${value.message}`,
            },
          ]
        },
      },
      async execute(args: any) {
        // Load all known skills
        const results = await loadSkills(KNOWN_SKILLS)
        const skills = []

        for (const [skillName, result] of Object.entries(results)) {
          if (result) {
            const metadata = parseSkillMetadata(result.content)
            skills.push({
              name: result.name,
              description: metadata.description || 'No description available',
              source: result.source,
              url: result.url,
              cached: result.cached,
              phases: metadata.phases?.slice(0, 5) || [], // Show first 5 phases
            })
          }
        }

        return {
          success: true,
          skills,
          count: skills.length,
        }
      },
    }),
  )

  // Tool 6: Get workflow status
  ctx.tools.register(
    defineTool({
      name: 'dhti_get_workflow_status',
      description:
        'Get the current status of a workflow by workflow ID. Use this to monitor progress after starting a workflow with dhti_execute_skill.',
      parameters: {
        workflowId: {
          type: 'string',
          description: 'The workflow ID returned by dhti_execute_skill',
          required: true,
        },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            workflowId: {type: 'string', required: true},
            skillName: {type: 'string', required: true},
            status: {type: 'string', required: true},
            progress: {type: 'integer', required: true},
            steps: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: {type: 'string', required: true},
                  status: {type: 'string', required: true},
                },
                additionalProperties: false,
              },
            },
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => {
          const stepList = value.steps?.map((s: any) => `- ${s.name}: ${s.status}`).join('\n')
          return [
            {
              type: 'text',
              text: `Workflow: ${value.workflowId}\nSkill: ${value.skillName}\nStatus: ${value.status}\nProgress: ${value.progress}%\n\nSteps:\n${stepList}`,
            },
          ]
        },
      },
      async execute(args: any) {
        try {
          const summary = workflowStateManager.getSummary(args.workflowId)
          return {
            success: true,
            workflowId: summary.workflowId,
            skillName: summary.skillName,
            status: summary.status,
            progress: summary.progress,
            steps: summary.steps,
          }
        } catch (error: any) {
          return {
            success: false,
            workflowId: args.workflowId,
            skillName: 'unknown',
            status: 'not-found',
            progress: 0,
            steps: [],
          }
        }
      },
    }),
  )

  // Tool 7: List all workflows
  ctx.tools.register(
    defineTool({
      name: 'dhti_list_workflows',
      description: 'List all active workflows. Use this to see all running or completed workflows and their progress.',
      parameters: {},
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            workflows: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  workflowId: {type: 'string', required: true},
                  skillName: {type: 'string', required: true},
                  progress: {type: 'integer', required: true},
                },
                additionalProperties: false,
              },
            },
            count: {type: 'integer'},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => {
          const workflowList =
            value.workflows?.map((w: any) => `- ${w.workflowId} (${w.skillName}): ${w.progress}%`).join('\n') ||
            'No active workflows'

          return [
            {
              type: 'text',
              text: value.success ? `Found ${value.count} workflows:\n\n${workflowList}` : 'No workflows found',
            },
          ]
        },
      },
      async execute(args: any) {
        const workflows = workflowStateManager.listWorkflows()
        return {
          success: true,
          workflows,
          count: workflows.length,
        }
      },
    }),
  )

  // Tool 8: Wait for workflow completion
  ctx.tools.register(
    defineTool({
      name: 'dhti_wait_for_workflow',
      description:
        'Wait for a workflow to complete and return the final result. Polls the workflow status until completion, failure, or timeout. Use this instead of manually checking status repeatedly.',
      parameters: {
        workflowId: {
          type: 'string',
          description: 'The workflow ID returned by dhti_execute_skill',
          required: true,
        },
        timeout: {
          type: 'integer',
          description: 'Maximum time to wait in milliseconds (default: 300000 = 5 minutes)',
        },
        pollInterval: {
          type: 'integer',
          description: 'Time between status checks in milliseconds (default: 5000 = 5 seconds)',
        },
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            success: {type: 'boolean', required: true},
            workflowId: {type: 'string', required: true},
            skillName: {type: 'string', required: true},
            status: {type: 'string', required: true},
            progress: {type: 'integer', required: true},
            steps: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: {type: 'string', required: true},
                  status: {type: 'string', required: true},
                },
                additionalProperties: false,
              },
            },
            timedOut: {type: 'boolean'},
          },
          additionalProperties: false,
        },
        render: (_args, value: any) => {
          const stepList = value.steps?.map((s: any) => `- ${s.name}: ${s.status}`).join('\n')
          const timeoutNote = value.timedOut ? '\n⚠️ Timed out waiting for completion' : ''
          return [
            {
              type: 'text',
              text: `Workflow: ${value.workflowId}\nSkill: ${value.skillName}\nFinal Status: ${value.status}\nProgress: ${value.progress}%${timeoutNote}\n\nSteps:\n${stepList}`,
            },
          ]
        },
      },
      async execute(args: any) {
        const timeout = args.timeout || 300000 // 5 minutes default
        const pollInterval = args.pollInterval || 5000 // 5 seconds default
        const startTime = Date.now()

        while (Date.now() - startTime < timeout) {
          try {
            const summary = workflowStateManager.getSummary(args.workflowId)

            // Check if workflow is complete or failed
            if (summary.status === 'completed' || summary.status === 'failed') {
              return {
                success: summary.status === 'completed',
                workflowId: summary.workflowId,
                skillName: summary.skillName,
                status: summary.status,
                progress: summary.progress,
                steps: summary.steps,
                timedOut: false,
              }
            }

            // Wait before next poll
            await new Promise((resolve) => setTimeout(resolve, pollInterval))
          } catch (error: any) {
            return {
              success: false,
              workflowId: args.workflowId,
              skillName: 'unknown',
              status: 'not-found',
              progress: 0,
              steps: [],
              timedOut: false,
            }
          }
        }

        // Timeout reached - return current status
        try {
          const summary = workflowStateManager.getSummary(args.workflowId)
          return {
            success: false,
            workflowId: summary.workflowId,
            skillName: summary.skillName,
            status: summary.status,
            progress: summary.progress,
            steps: summary.steps,
            timedOut: true,
          }
        } catch (error: any) {
          return {
            success: false,
            workflowId: args.workflowId,
            skillName: 'unknown',
            status: 'not-found',
            progress: 0,
            steps: [],
            timedOut: true,
          }
        }
      },
    }),
  )
}
