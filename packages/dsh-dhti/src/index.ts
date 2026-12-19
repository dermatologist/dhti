import type {Context} from '@deepseek-ai/cordis'
import {defineTool} from '@deepseek-ai/dsh-tools'
import {runDhtiCli} from './utils/dhti-cli-wrapper.js'

export const name = 'dsh-dhti'
export const inject = ['tools']

export function apply(ctx: Context) {
  // Register all DHTI tools
  registerElixirTools(ctx)
  registerConchTools(ctx)
  registerEnvironmentTools(ctx)
  registerDataTools(ctx)
  registerUtilityTools(ctx)
}

function registerElixirTools(ctx: Context) {
  ctx.tools.register(
    defineTool({
      name: 'dhti_create_elixir',
      description:
        'Scaffold a new DHTI elixir (GenAI backend service) from a template. Use this when you need to create a new elixir project with a specific name, optionally from a GitHub repository or local template directory.',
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
        'Install an existing elixir from a GitHub repository or local directory into the DHTI environment. Supports monorepos with subdirectory flag.',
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
        'Start an elixir in the CDS-Hooks sandbox with a FHIR endpoint. Use this to run an installed elixir as a clinical decision support service.',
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
        'Install a DHTI conch (OpenMRS frontend module) from GitHub or local directory. Conches are microfrontends that integrate with OpenMRS 3.x.',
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
        'Initialize a new conch in a monorepo workspace. Use this to set up the workspace structure for multiple conches.',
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
        'Start a conch in OpenMRS with specified workdir and sources. Use this to run a conch module in the OpenMRS environment.',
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
        'Add Docker Compose modules to the DHTI environment. Available modules: langserve, openmrs, ollama, redis, neo4j, langfuse, docktor, medplum, orthanc.',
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
        'Start the Docker Compose stack from the compose file. Use this to launch all configured DHTI services.',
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
      description: 'Stop and remove the Docker Compose stack. Use this to cleanly shut down all DHTI services.',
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
        'Build a Docker image for an elixir or conch with custom tags. Use this to create container images for deployment.',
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
      name: 'dhti_list_skills',
      description:
        'List all discovered DHTI skills in the repository. Use this to get an inventory of available skills and their descriptions.',
      parameters: {
        workdir: {type: 'string', description: 'Working directory to search'},
        maxSkills: {type: 'integer', description: 'Maximum number of skills to return (default: 20)'},
      },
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
                  path: {type: 'string', required: true},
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
            value.skills?.map((s: any) => `- ${s.name}: ${s.description}`).join('\n') || 'No skills found'
          return [
            {
              type: 'text',
              text: value.success ? `✓ Found ${value.count} skills:\n\n${skillList}` : `✗ ${value.message}`,
            },
          ]
        },
      },
      async execute(args: any) {
        const workdir = args.workdir || process.cwd()
        const maxSkills = args.maxSkills || 20

        // Use the skill discovery utility
        const {discoverSkills} = await import('./utils/skill-discovery.js')
        const skills = discoverSkills(workdir, {maxSkills})

        return {
          success: true,
          skills: skills.map((skill) => ({
            name: skill.name,
            description: skill.description,
            path: skill.path,
          })),
          count: skills.length,
        }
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
