import { defineTool } from '@deepseek-ai/dsh-tools';
import { runCommand } from './utils/command-runner.js';
import { loadSkill, loadSkills, refreshSkill, parseSkillMetadata } from './utils/skill-loader.js';
import { workflowStateManager } from './utils/workflow-state.js';
import { buildComposeCommand, buildConchCommand, buildDockerCommand, buildElixirCommand, buildMimicCommand, buildSyntheaCommand, buildDockerBootstrapCommand, } from './utils/dhti-command.js';
export const name = 'dsh-dhti';
export const inject = ['tools'];
// Known DHTI skills (fetched from GitHub)
const KNOWN_SKILLS = ['conch-generator', 'elixir-generator', 'start-dhti'];
export async function apply(ctx) {
    // Pre-fetch all known skills from GitHub (non-blocking)
    prefetchSkills().catch((err) => console.error('[dsh-dhti] Error pre-fetching skills:', err));
    // Register all DHTI tools
    registerElixirTools(ctx);
    registerConchTools(ctx);
    registerEnvironmentTools(ctx);
    registerDataTools(ctx);
    registerUtilityTools(ctx);
    registerSkillTools(ctx); // NEW: Skill orchestration tools
}
/**
 * Pre-fetch all known skills from GitHub at plugin initialization
 * Runs asynchronously without blocking plugin load
 */
async function prefetchSkills() {
    console.log('[dsh-dhti] Pre-fetching skills from GitHub...');
    const results = await loadSkills(KNOWN_SKILLS);
    let successCount = 0;
    let cacheHitCount = 0;
    for (const [skillName, result] of Object.entries(results)) {
        if (result) {
            successCount++;
            if (result.cached) {
                cacheHitCount++;
            }
            console.log(`[dsh-dhti] ✓ Loaded skill: ${skillName} (source: ${result.source})`);
        }
        else {
            console.log(`[dsh-dhti] ✗ Failed to load skill: ${skillName}`);
        }
    }
    console.log(`[dsh-dhti] Skill pre-fetch complete: ${successCount}/${KNOWN_SKILLS.length} loaded (${cacheHitCount} from cache)`);
}
function registerElixirTools(ctx) {
    ctx.tools.register(defineTool({
        name: 'dhti_create_elixir',
        description: '⚠️ Uses dhti-cli exclusively. Scaffold a new DHTI elixir (GenAI backend service) from a template. Use this when you need to create a new elixir project with a specific name, optionally from a GitHub repository or local template directory. For complete workflow guidance, use dhti_get_skill_documentation to retrieve the elixir-generator skill.',
        parameters: {
            name: {
                type: 'string',
                description: 'Name of the elixir (lowercase alphanumeric and hyphens only)',
                required: true,
            },
            template: { type: 'string', description: 'Template source: GitHub repo (e.g., org/repo) or local path' },
            branch: { type: 'string', description: 'Branch to use for GitHub templates (default: develop)' },
            workdir: { type: 'string', description: 'Working directory to create the elixir in' },
            dryRun: { type: 'boolean', description: 'Show what would be done without making changes' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    message: { type: 'string', required: true },
                    path: { type: 'string' },
                },
                additionalProperties: false,
            },
            render: (_args, value) => [
                { type: 'text', text: value.success ? `✓ ${value.message}\nPath: ${value.path}` : `✗ ${value.message}` },
            ],
        },
        async execute(args) {
            const workdir = args.workdir || process.cwd();
            const argsArray = buildElixirCommand('init', { name: args.name, workdir, dryRun: args.dryRun });
            const result = await runCommand('dhti-cli', argsArray, {
                cwd: workdir,
                ensureCwdExists: true,
            });
            // Only include path in response if successful
            if (result.success) {
                return {
                    success: true,
                    message: result.output?.trim() || 'Elixir created successfully',
                    path: workdir,
                };
            }
            // Omit path on failure
            return {
                success: false,
                message: result.error || 'Command failed',
            };
        },
    }));
    ctx.tools.register(defineTool({
        name: 'dhti_install_elixir',
        description: '⚠️ Uses dhti-cli exclusively. Install an existing elixir from a GitHub repository or local directory into the DHTI environment. Supports monorepos with subdirectory flag. For complete workflow guidance, use dhti_get_skill_documentation to retrieve the elixir-generator skill.',
        parameters: {
            source: { type: 'string', description: 'Source: GitHub repo (org/repo) or local path', required: true },
            name: { type: 'string', description: 'Name for the elixir installation', required: true },
            branch: { type: 'string', description: 'Branch for GitHub repos (default: develop)' },
            subdirectory: { type: 'string', description: 'Subdirectory in monorepo' },
            workdir: { type: 'string', description: 'Working directory' },
            dryRun: { type: 'boolean', description: 'Show what would be done without making changes' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    message: { type: 'string', required: true },
                },
                additionalProperties: false,
            },
            render: (_args, value) => [
                { type: 'text', text: value.success ? `✓ ${value.message}` : `✗ ${value.message}` },
            ],
        },
        async execute(args) {
            const workdir = args.workdir || process.cwd();
            const argsArray = buildElixirCommand('install', {
                name: args.name,
                git: args.source,
                branch: args.branch,
                subdirectory: args.subdirectory,
                workdir,
                dryRun: args.dryRun,
            });
            const result = await runCommand('dhti-cli', argsArray, {
                cwd: workdir,
                ensureCwdExists: true,
            });
            return {
                success: result.success,
                message: result.success
                    ? result.output?.trim() || 'Elixir installed successfully'
                    : result.error || 'Command failed',
            };
        },
    }));
    ctx.tools.register(defineTool({
        name: 'dhti_start_elixir',
        description: '⚠️ Uses dhti-cli exclusively. Start an elixir in the CDS-Hooks sandbox with a FHIR endpoint. Use this to run an installed elixir as a clinical decision support service. For complete workflow guidance, use dhti_get_skill_documentation to retrieve the elixir-generator skill.',
        parameters: {
            name: { type: 'string', description: 'Name of the elixir to start', required: true },
            fhirEndpoint: { type: 'string', description: 'FHIR server endpoint URL' },
            workdir: { type: 'string', description: 'Working directory' },
            dryRun: { type: 'boolean', description: 'Show what would be done without making changes' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    message: { type: 'string', required: true },
                    url: { type: 'string' },
                },
                additionalProperties: false,
            },
            render: (_args, value) => [
                { type: 'text', text: value.success ? `✓ ${value.message}\nURL: ${value.url}` : `✗ ${value.message}` },
            ],
        },
        async execute(args) {
            const workdir = args.workdir || process.cwd();
            const argsArray = buildElixirCommand('start', {
                name: args.name,
                fhirEndpoint: args.fhirEndpoint,
                workdir,
                dryRun: args.dryRun,
            });
            const result = await runCommand('dhti-cli', argsArray, {
                cwd: workdir,
                ensureCwdExists: true,
            });
            return {
                success: result.success,
                message: result.success
                    ? result.output?.trim() || 'Elixir started successfully'
                    : result.error || 'Command failed',
                url: args.fhirEndpoint || 'https://hapi.fhir.org/baseR4',
            };
        },
    }));
}
function registerConchTools(ctx) {
    ctx.tools.register(defineTool({
        name: 'dhti_install_conch',
        description: '⚠️ Uses dhti-cli exclusively. Install a DHTI conch (OpenMRS frontend module) from GitHub or local directory. Conches are microfrontends that integrate with OpenMRS 3.x. For complete workflow guidance, use dhti_get_skill_documentation to retrieve the conch-generator skill.',
        parameters: {
            source: { type: 'string', description: 'Source: GitHub repo or local path', required: true },
            name: { type: 'string', description: 'Name for the conch', required: true },
            branch: { type: 'string', description: 'Branch for GitHub repos' },
            workdir: { type: 'string', description: 'Working directory' },
            dryRun: { type: 'boolean', description: 'Show what would be done without making changes' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    message: { type: 'string', required: true },
                },
                additionalProperties: false,
            },
            render: (_args, value) => [
                { type: 'text', text: value.success ? `✓ ${value.message}` : `✗ ${value.message}` },
            ],
        },
        async execute(args) {
            const workdir = args.workdir || process.cwd();
            const argsArray = buildConchCommand('install', {
                name: args.name,
                git: args.source,
                branch: args.branch,
                workdir,
                dryRun: args.dryRun,
            });
            const result = await runCommand('dhti-cli', argsArray, {
                cwd: workdir,
                ensureCwdExists: true,
            });
            return {
                success: result.success,
                message: result.success
                    ? result.output?.trim() || 'Conch installed successfully'
                    : result.error || 'Command failed',
            };
        },
    }));
    ctx.tools.register(defineTool({
        name: 'dhti_init_conch',
        description: '⚠️ Uses dhti-cli exclusively. Initialize a new conch in a monorepo workspace. Use this to set up the workspace structure for multiple conches. For complete workflow guidance, use dhti_get_skill_documentation to retrieve the conch-generator skill.',
        parameters: {
            name: { type: 'string', description: 'Name of the conch', required: true },
            workdir: { type: 'string', description: 'Working directory for the monorepo' },
            dryRun: { type: 'boolean', description: 'Show what would be done without making changes' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    message: { type: 'string', required: true },
                },
                additionalProperties: false,
            },
            render: (_args, value) => [
                { type: 'text', text: value.success ? `✓ ${value.message}` : `✗ ${value.message}` },
            ],
        },
        async execute(args) {
            const workdir = args.workdir || process.cwd();
            const argsArray = buildConchCommand('init', { name: args.name, workdir, dryRun: args.dryRun });
            const result = await runCommand('dhti-cli', argsArray, {
                cwd: workdir,
                ensureCwdExists: true,
            });
            return {
                success: result.success,
                message: result.success
                    ? result.output?.trim() || 'Conch initialized successfully'
                    : result.error || 'Command failed',
            };
        },
    }));
    ctx.tools.register(defineTool({
        name: 'dhti_start_conch',
        description: '⚠️ Uses dhti-cli exclusively. Start a conch in OpenMRS with specified workdir and sources. Use this to run a conch module in the OpenMRS environment. For complete workflow guidance, use dhti_get_skill_documentation to retrieve the conch-generator skill.',
        parameters: {
            name: { type: 'string', description: 'Name of the conch to start', required: true },
            workdir: { type: 'string', description: 'Working directory' },
            sources: { type: 'string', description: 'Sources configuration' },
            dryRun: { type: 'boolean', description: 'Show what would be done without making changes' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    message: { type: 'string', required: true },
                    url: { type: 'string' },
                },
                additionalProperties: false,
            },
            render: (_args, value) => [
                { type: 'text', text: value.success ? `✓ ${value.message}\nURL: ${value.url}` : `✗ ${value.message}` },
            ],
        },
        async execute(args) {
            const workdir = args.workdir || process.cwd();
            const argsArray = buildConchCommand('start', {
                name: args.name,
                workdir,
                sources: args.sources,
                dryRun: args.dryRun,
            });
            const result = await runCommand('dhti-cli', argsArray, {
                cwd: workdir,
                ensureCwdExists: true,
            });
            return {
                success: result.success,
                message: result.success
                    ? result.output?.trim() || 'Conch started successfully'
                    : result.error || 'Command failed',
                url: 'http://localhost:8080/openmrs',
            };
        },
    }));
}
function registerEnvironmentTools(ctx) {
    ctx.tools.register(defineTool({
        name: 'dhti_add_module',
        description: '⚠️ Uses dhti-cli exclusively. Add Docker Compose modules to the DHTI environment. Available modules: langserve, openmrs, ollama, redis, neo4j, langfuse, docktor, medplum, orthanc. Part of the `start-dhti` workflow - used in the configure phase.',
        parameters: {
            modules: {
                type: 'object',
                description: 'Modules to add (set to true to enable)',
                properties: {
                    langserve: { type: 'boolean' },
                    openmrs: { type: 'boolean' },
                    ollama: { type: 'boolean' },
                    redis: { type: 'boolean' },
                    neo4j: { type: 'boolean' },
                    langfuse: { type: 'boolean' },
                    docktor: { type: 'boolean' },
                    medplum: { type: 'boolean' },
                    orthanc: { type: 'boolean' },
                },
                additionalProperties: false,
            },
            dryRun: { type: 'boolean', description: 'Show what would be done without making changes' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    message: { type: 'string', required: true },
                    addedModules: { type: 'array', items: { type: 'string' } },
                },
                additionalProperties: false,
            },
            render: (_args, value) => [
                {
                    type: 'text',
                    text: value.success ? `✓ ${value.message}\nAdded: ${value.addedModules?.join(', ')}` : `✗ ${value.message}`,
                },
            ],
        },
        async execute(args) {
            const workdir = process.cwd();
            // Extract module names that are set to true
            const enabledModules = Object.entries(args.modules || {})
                .filter(([_, enabled]) => enabled === true)
                .map(([name, _]) => name);
            if (enabledModules.length === 0) {
                return { success: false, message: 'No modules selected to add' };
            }
            const argsArray = buildComposeCommand(enabledModules, './dhti/docker-compose.yml', args.dryRun);
            const result = await runCommand('dhti-cli', argsArray, {
                cwd: workdir,
                ensureCwdExists: true,
            });
            return {
                success: result.success,
                message: result.success
                    ? result.output?.trim() || 'Modules added successfully'
                    : result.error || 'Command failed',
                addedModules: enabledModules,
            };
        },
    }));
    ctx.tools.register(defineTool({
        name: 'dhti_start_environment',
        description: '⚠️ Uses dhti-cli exclusively. Start the Docker Compose stack from the compose file. Use this to launch all configured DHTI services. Part of the `start-dhti` workflow - used in the start phase.',
        parameters: {
            composeFile: { type: 'string', description: 'Path to docker-compose.yml file' },
            dryRun: { type: 'boolean', description: 'Show what would be done without making changes' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    message: { type: 'string', required: true },
                },
                additionalProperties: false,
            },
            render: (_args, value) => [
                { type: 'text', text: value.success ? `✓ ${value.message}` : `✗ ${value.message}` },
            ],
        },
        async execute(args) {
            const workdir = process.cwd();
            const composeFile = args.composeFile || './dhti/docker-compose.yml';
            const argsArray = buildDockerCommand({
                composeFile,
                path: workdir,
                up: true,
                dryRun: args.dryRun,
            });
            const result = await runCommand('dhti-cli', argsArray, {
                cwd: workdir,
                ensureCwdExists: true,
            });
            return {
                success: result.success,
                message: result.success
                    ? result.output?.trim() || 'Environment started successfully'
                    : result.error || 'Command failed',
            };
        },
    }));
    ctx.tools.register(defineTool({
        name: 'dhti_stop_environment',
        description: '⚠️ Uses dhti-cli exclusively. Stop and remove the Docker Compose stack. Use this to cleanly shut down all DHTI services. Part of the `start-dhti` workflow - used for environment cleanup.',
        parameters: {
            composeFile: { type: 'string', description: 'Path to docker-compose.yml file' },
            dryRun: { type: 'boolean', description: 'Show what would be done without making changes' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    message: { type: 'string', required: true },
                },
                additionalProperties: false,
            },
            render: (_args, value) => [
                { type: 'text', text: value.success ? `✓ ${value.message}` : `✗ ${value.message}` },
            ],
        },
        async execute(args) {
            const workdir = process.cwd();
            const composeFile = args.composeFile || './dhti/docker-compose.yml';
            const argsArray = buildDockerCommand({
                composeFile,
                path: workdir,
                down: true,
                dryRun: args.dryRun,
            });
            const result = await runCommand('dhti-cli', argsArray, {
                cwd: workdir,
                ensureCwdExists: true,
            });
            return {
                success: result.success,
                message: result.success
                    ? result.output?.trim() || 'Environment stopped successfully'
                    : result.error || 'Command failed',
            };
        },
    }));
    ctx.tools.register(defineTool({
        name: 'dhti_build_image',
        description: '⚠️ Uses dhti-cli exclusively. Build a Docker image for an elixir or conch with custom tags. Use this to create container images for deployment. Part of the `start-dhti` workflow - used in the build phase.',
        parameters: {
            path: { type: 'string', description: 'Path to build context', required: true },
            type: { type: 'string', description: 'Type: elixir or conch', required: true },
            name: { type: 'string', description: 'Image name', required: true },
            dryRun: { type: 'boolean', description: 'Show what would be done without making changes' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    message: { type: 'string', required: true },
                    imageId: { type: 'string' },
                },
                additionalProperties: false,
            },
            render: (_args, value) => [
                { type: 'text', text: value.success ? `✓ ${value.message}\nImage: ${value.imageId}` : `✗ ${value.message}` },
            ],
        },
        async execute(args) {
            const workdir = process.cwd();
            const argsArray = buildDockerCommand({
                composeFile: './dhti/docker-compose.yml',
                path: args.path,
                type: args.type,
                name: args.name,
                dryRun: args.dryRun,
            });
            const result = await runCommand('dhti-cli', argsArray, {
                cwd: workdir,
                ensureCwdExists: true,
            });
            return {
                success: result.success,
                message: result.success
                    ? result.output?.trim() || 'Image built successfully'
                    : result.error || 'Command failed',
                imageId: `${args.name}:${args.tag || 'latest'}`,
            };
        },
    }));
}
function registerDataTools(ctx) {
    ctx.tools.register(defineTool({
        name: 'dhti_generate_synthea',
        description: '⚠️ Uses dhti-cli exclusively. Generate synthetic patient data using Synthea. Use this to create realistic but fake patient records for testing.',
        parameters: {
            population: { type: 'integer', description: 'Number of patients to generate (1-100000)', required: true },
            seed: { type: 'integer', description: 'Random seed for reproducibility' },
            dryRun: { type: 'boolean', description: 'Show what would be done without making changes' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    message: { type: 'string', required: true },
                    patientCount: { type: 'integer' },
                },
                additionalProperties: false,
            },
            render: (_args, value) => [
                {
                    type: 'text',
                    text: value.success ? `✓ ${value.message}\nPatients: ${value.patientCount}` : `✗ ${value.message}`,
                },
            ],
        },
        async execute(args) {
            const workdir = args.outputDir || process.cwd();
            const argsArray = buildSyntheaCommand('generate', {
                population: args.population,
                seed: args.seed,
                workdir,
                dryRun: args.dryRun,
            });
            const result = await runCommand('dhti-cli', argsArray, {
                cwd: workdir,
                ensureCwdExists: true,
            });
            return {
                success: result.success,
                message: result.success
                    ? result.output?.trim() || 'Synthea data generated successfully'
                    : result.error || 'Command failed',
                patientCount: args.population,
            };
        },
    }));
    ctx.tools.register(defineTool({
        name: 'dhti_upload_synthea',
        description: '⚠️ Uses dhti-cli exclusively. Upload generated Synthea patient data to a FHIR server. Use this after generating Synthea data to load it into your test environment.',
        parameters: {
            dataPath: { type: 'string', description: 'Path to Synthea output directory', required: true },
            fhirEndpoint: { type: 'string', description: 'FHIR server endpoint URL' },
            dryRun: { type: 'boolean', description: 'Show what would be done without making changes' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    message: { type: 'string', required: true },
                    uploadedCount: { type: 'integer' },
                },
                additionalProperties: false,
            },
            render: (_args, value) => [
                {
                    type: 'text',
                    text: value.success ? `✓ ${value.message}\nUploaded: ${value.uploadedCount} records` : `✗ ${value.message}`,
                },
            ],
        },
        async execute(args) {
            const workdir = args.dataPath;
            const argsArray = buildSyntheaCommand('upload', {
                endpoint: args.fhirEndpoint,
                workdir,
                dryRun: args.dryRun,
            });
            const result = await runCommand('dhti-cli', argsArray, {
                cwd: workdir,
                ensureCwdExists: true,
            });
            return {
                success: result.success,
                message: result.success
                    ? result.output?.trim() || 'Synthea data uploaded successfully'
                    : result.error || 'Command failed',
                uploadedCount: result.success ? 1 : 0,
            };
        },
    }));
    ctx.tools.register(defineTool({
        name: 'dhti_load_mimic',
        description: '⚠️ Uses dhti-cli exclusively. Load MIMIC-IV Demo dataset into a FHIR server. MIMIC-IV is a realistic critical care dataset for research and testing.',
        parameters: {
            fhirEndpoint: { type: 'string', description: 'FHIR server endpoint URL' },
            dryRun: { type: 'boolean', description: 'Show what would be done without making changes' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    message: { type: 'string', required: true },
                },
                additionalProperties: false,
            },
            render: (_args, value) => [
                { type: 'text', text: value.success ? `✓ ${value.message}` : `✗ ${value.message}` },
            ],
        },
        async execute(args) {
            const workdir = process.cwd();
            const argsArray = buildMimicCommand({
                server: args.fhirEndpoint || 'http://localhost/fhir/$import',
                dryRun: args.dryRun,
            });
            const result = await runCommand('dhti-cli', argsArray, {
                cwd: workdir,
                ensureCwdExists: true,
            });
            return {
                success: result.success,
                message: result.success
                    ? result.output?.trim() || 'MIMIC data loaded successfully'
                    : result.error || 'Command failed',
            };
        },
    }));
}
function registerUtilityTools(ctx) {
    ctx.tools.register(defineTool({
        name: 'dhti_bootstrap_config',
        description: '⚠️ Uses dhti-cli exclusively. Manage bootstrap.py configuration for LangServe. Use this to update LangServe service configuration and dependencies.',
        parameters: {
            container: { type: 'string', description: 'Container name to copy bootstrap to' },
            dryRun: { type: 'boolean', description: 'Show what would be done without making changes' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    message: { type: 'string', required: true },
                },
                additionalProperties: false,
            },
            render: (_args, value) => [
                { type: 'text', text: value.success ? `✓ ${value.message}` : `✗ ${value.message}` },
            ],
        },
        async execute(args) {
            const workdir = process.cwd();
            const argsArray = buildDockerBootstrapCommand('./bootstrap.py', args.container, args.dryRun);
            const result = await runCommand('dhti-cli', argsArray, {
                cwd: workdir,
                ensureCwdExists: true,
            });
            return {
                success: result.success,
                message: result.success
                    ? result.output?.trim() || 'Bootstrap completed successfully'
                    : result.error || 'Command failed',
            };
        },
    }));
    ctx.tools.register(defineTool({
        name: 'dhti_doctor',
        description: '⚠️ Uses dhti-cli exclusively. Diagnose the DHTI environment health. Checks Node.js, Docker, Python, Docker Compose, and running services. Use this to troubleshoot environment issues.',
        parameters: {
            workdir: { type: 'string', description: 'Working directory to diagnose' },
            checkServices: { type: 'boolean', description: 'Also check running Docker services' },
            dryRun: { type: 'boolean', description: 'Show what would be done without making changes' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    checks: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                name: { type: 'string', required: true },
                                status: { type: 'string', required: true },
                                message: { type: 'string' },
                            },
                            additionalProperties: false,
                        },
                        required: true,
                    },
                    summary: { type: 'string', required: true },
                },
                additionalProperties: false,
            },
            render: (_args, value) => {
                const checkList = value.checks?.map((c) => `- ${c.name}: ${c.status}${c.message ? ` - ${c.message}` : ''}`).join('\n') ||
                    'No checks performed';
                return [{ type: 'text', text: `Environment Diagnosis:\n\n${checkList}\n\nSummary: ${value.summary}` }];
            },
        },
        async execute(args) {
            const workdir = args.workdir || process.cwd();
            const checks = [];
            // Check Node.js
            try {
                const nodeResult = await runCommand('node', ['--version'], { cwd: workdir, timeout: 5000 });
                checks.push({
                    name: 'Node.js',
                    status: nodeResult.success ? `OK (${nodeResult.output?.trim()})` : 'FAILED',
                    message: nodeResult.error || 'Check passed',
                });
            }
            catch (err) {
                checks.push({ name: 'Node.js', status: 'FAILED', message: err.message || 'Unknown error' });
            }
            // Check Docker
            try {
                const dockerResult = await runCommand('docker', ['--version'], { cwd: workdir, timeout: 5000 });
                checks.push({
                    name: 'Docker',
                    status: dockerResult.success ? `OK (${dockerResult.output?.trim()})` : 'FAILED',
                    message: dockerResult.error || 'Check passed',
                });
            }
            catch (err) {
                checks.push({ name: 'Docker', status: 'FAILED', message: err.message || 'Unknown error' });
            }
            // Check Docker Compose v2, then fall back to legacy docker-compose
            try {
                let composeResult = await runCommand('docker', ['compose', 'version'], { cwd: workdir, timeout: 5000 });
                if (!composeResult.success) {
                    composeResult = await runCommand('docker-compose', ['--version'], { cwd: workdir, timeout: 5000 });
                }
                checks.push({
                    name: 'Docker Compose',
                    status: composeResult.success ? `OK (${composeResult.output?.trim()})` : 'FAILED',
                    message: composeResult.error || 'Install Docker Compose v2 or docker-compose',
                });
            }
            catch (err) {
                checks.push({ name: 'Docker Compose', status: 'FAILED', message: err.message || 'Unknown error' });
            }
            // Check Python (optional for elixirs)
            try {
                const pythonResult = await runCommand('python3', ['--version'], { cwd: workdir, timeout: 5000 });
                checks.push({
                    name: 'Python 3',
                    status: pythonResult.success ? `OK (${pythonResult.output?.trim()})` : 'NOT_FOUND',
                    message: pythonResult.error || 'Optional - required for elixirs',
                });
            }
            catch (err) {
                checks.push({ name: 'Python 3', status: 'NOT_FOUND', message: 'Optional - required for elixirs' });
            }
            // Check running services if requested
            if (args.checkServices) {
                try {
                    let servicesResult = await runCommand('docker', ['compose', 'ps'], { cwd: workdir, timeout: 10000 });
                    if (!servicesResult.success) {
                        servicesResult = await runCommand('docker-compose', ['ps'], { cwd: workdir, timeout: 10000 });
                    }
                    checks.push({
                        name: 'Running Services',
                        status: servicesResult.success ? 'OK' : 'NO_SERVICES',
                        message: servicesResult.output?.trim().split('\n')[1] || 'No services running',
                    });
                }
                catch (err) {
                    checks.push({ name: 'Running Services', status: 'ERROR', message: 'Could not check services' });
                }
            }
            const allPassed = checks.every((c) => c.status.startsWith('OK'));
            const hasWarnings = checks.some((c) => c.status === 'NOT_FOUND');
            return {
                success: allPassed,
                checks,
                summary: allPassed ? 'All checks passed' : hasWarnings ? 'Some checks have warnings' : 'Some checks failed',
            };
        },
    }));
}
/**
 * Register skill orchestration tools
 * These tools help agents execute multi-step workflows guided by skills
 */
function registerSkillTools(ctx) {
    // Tool 1: Get skill documentation
    ctx.tools.register(defineTool({
        name: 'dhti_get_skill_documentation',
        description: 'Get full documentation for a DHTI skill. Use this to retrieve workflow guidance for creating elixirs, conches, or starting the DHTI environment. Available skills: conch-generator, elixir-generator, start-dhti.',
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
                    success: { type: 'boolean', required: true },
                    skillName: { type: 'string', required: true },
                    content: { type: 'string' },
                    source: { type: 'string' },
                    url: { type: 'string' },
                    metadata: {
                        type: 'object',
                        properties: {
                            name: { type: 'string' },
                            description: { type: 'string' },
                            phases: { type: 'array', items: { type: 'string' } },
                            tools: { type: 'array', items: { type: 'string' } },
                        },
                        additionalProperties: false,
                    },
                },
                additionalProperties: false,
            },
            render: (_args, value) => {
                const metadata = value.metadata;
                let text = `✓ Skill: ${value.skillName}\nSource: ${value.source}\nURL: ${value.url}\n\n`;
                if (metadata?.description) {
                    text += `Description: ${metadata.description}\n\n`;
                }
                if (metadata?.phases && metadata.phases.length > 0) {
                    text += `Workflow Phases:\n${metadata.phases.map((p) => `- ${p}`).join('\n')}\n\n`;
                }
                if (metadata?.tools && metadata.tools.length > 0) {
                    text += `Tools Used: ${metadata.tools.join(', ')}\n\n`;
                }
                text += `---\nFull Documentation (truncated):\n${value.content?.substring(0, 2000)}...`;
                return [{ type: 'text', text: text }];
            },
        },
        async execute(args) {
            const skill = await loadSkill(args.skillName);
            if (!skill) {
                // Return only required properties when skill not found
                return {
                    success: false,
                    skillName: args.skillName,
                };
            }
            const metadata = parseSkillMetadata(skill.content);
            // Filter out null values from metadata to match schema
            const cleanMetadata = {
                phases: metadata.phases || [],
                tools: metadata.tools || [],
            };
            if (metadata.name !== null && metadata.name !== undefined) {
                cleanMetadata.name = metadata.name;
            }
            if (metadata.description !== null && metadata.description !== undefined) {
                cleanMetadata.description = metadata.description;
            }
            // Build response object conditionally
            const response = {
                success: true,
                skillName: skill.name,
                content: skill.content,
                source: skill.source,
                metadata: cleanMetadata,
            };
            // Only include url if it exists
            if (skill.url) {
                response.url = skill.url;
            }
            return response;
        },
    }));
    // Tool 2: Refresh skill cache
    ctx.tools.register(defineTool({
        name: 'dhti_refresh_skills',
        description: 'Force refresh skill cache from GitHub. Use this to update skills without restarting the plugin.',
        parameters: {
            skillName: { type: 'string', description: 'Specific skill to refresh (optional, refreshes all if omitted)' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    refreshed: { type: 'array', items: { type: 'string' } },
                    failed: { type: 'array', items: { type: 'string' } },
                },
                additionalProperties: false,
            },
            render: (_args, value) => {
                const refreshed = value.refreshed?.join(', ') || 'none';
                const failed = value.failed?.join(', ') || 'none';
                return [
                    {
                        type: 'text',
                        text: `✓ Refreshed: ${refreshed}\n✗ Failed: ${failed}`,
                    },
                ];
            },
        },
        async execute(args) {
            const skillsToRefresh = args.skillName ? [args.skillName] : KNOWN_SKILLS;
            const refreshed = [];
            const failed = [];
            for (const skillName of skillsToRefresh) {
                const result = await refreshSkill(skillName);
                if (result) {
                    refreshed.push(skillName);
                }
                else {
                    failed.push(skillName);
                }
            }
            return {
                success: failed.length === 0,
                refreshed,
                failed,
            };
        },
    }));
    // Tool 3: Execute skill workflow
    ctx.tools.register(defineTool({
        name: 'dhti_execute_skill',
        description: 'Create a tracked multi-step plan for a DHTI skill. Use this to organize complex tasks like creating an elixir or conch; workflow steps remain pending until an implementation phase completes them.',
        parameters: {
            skillName: {
                type: 'string',
                description: 'Name of the skill to execute (conch-generator, elixir-generator, or start-dhti)',
                required: true,
            },
            phase: { type: 'string', description: 'Specific phase to execute (optional, runs all phases if omitted)' },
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
                    success: { type: 'boolean', required: true },
                    workflowId: { type: 'string' },
                    skillName: { type: 'string', required: true },
                    phase: { type: 'string' },
                    status: { type: 'string' },
                    progress: { type: 'integer' },
                },
                additionalProperties: false,
            },
            render: (_args, value) => [
                {
                    type: 'text',
                    text: value.success
                        ? `✓ Created workflow plan ${value.workflowId} for ${value.skillName}\nPhase: ${value.phase}\nProgress: ${value.progress}% (pending)`
                        : `✗ Failed to create workflow plan: ${value.status}`,
                },
            ],
        },
        async execute(args) {
            // Load the skill first
            const skill = await loadSkill(args.skillName);
            if (!skill) {
                // Return only required properties when skill not found
                return {
                    success: false,
                    skillName: args.skillName,
                    status: `Skill '${args.skillName}' not found`,
                };
            }
            // Parse metadata to get phases
            const metadata = parseSkillMetadata(skill.content);
            const phases = metadata.phases || ['execute'];
            // Filter to specific phase if requested
            const phasesToRun = args.phase ? phases.filter((p) => p.includes(args.phase)) : phases;
            // Create workflow
            const workflow = workflowStateManager.createWorkflow(args.skillName, phasesToRun);
            // Update context with user inputs
            if (args.context) {
                for (const [key, value] of Object.entries(args.context)) {
                    workflowStateManager.updateContext(workflow.workflowId, key, value);
                }
            }
            const summary = workflowStateManager.getSummary(workflow.workflowId);
            return {
                success: true,
                workflowId: workflow.workflowId,
                skillName: args.skillName,
                phase: args.phase || 'all',
                status: summary.status,
                progress: summary.progress,
            };
        },
    }));
    // Tool 4: Validate skill prerequisites
    ctx.tools.register(defineTool({
        name: 'dhti_validate_skill_prerequisites',
        description: 'Validate prerequisites before executing a skill workflow. Checks environment requirements like Node.js, Docker, Python, etc.',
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
                    success: { type: 'boolean', required: true },
                    skillName: { type: 'string', required: true },
                    checks: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                name: { type: 'string', required: true },
                                status: { type: 'string', required: true },
                                message: { type: 'string' },
                            },
                            additionalProperties: false,
                        },
                    },
                    canProceed: { type: 'boolean' },
                },
                additionalProperties: false,
            },
            render: (_args, value) => {
                const checkList = value.checks
                    ?.map((c) => `- ${c.name}: ${c.status}${c.message ? ` - ${c.message}` : ''}`)
                    .join('\n');
                return [
                    {
                        type: 'text',
                        text: `Skill: ${value.skillName}\n\nPrerequisites:\n${checkList}\n\n${value.canProceed ? '✓ All prerequisites met' : '✗ Some prerequisites missing'}`,
                    },
                ];
            },
        },
        async execute(args) {
            const skill = await loadSkill(args.skillName);
            if (!skill) {
                return {
                    success: false,
                    skillName: args.skillName,
                    checks: [],
                    canProceed: false,
                };
            }
            const workdir = process.cwd();
            const checks = [];
            const node = await runCommand('node', ['--version'], { cwd: workdir, timeout: 5000 });
            checks.push({
                name: 'Node.js',
                status: node.success ? 'OK' : 'MISSING',
                message: node.success ? node.output?.trim() : 'Required for DHTI CLI and package scaffolding',
            });
            if (args.skillName === 'elixir-generator') {
                const python = await runCommand('python3', ['--version'], { cwd: workdir, timeout: 5000 });
                checks.push({
                    name: 'Python',
                    status: python.success ? 'OK' : 'MISSING',
                    message: python.success ? python.output?.trim() : 'Required for LangServe backend development',
                });
            }
            const docker = await runCommand('docker', ['--version'], { cwd: workdir, timeout: 5000 });
            checks.push({
                name: 'Docker',
                status: docker.success ? 'OK' : 'MISSING',
                message: docker.success ? docker.output?.trim() : 'Required to build or start DHTI services',
            });
            if (args.skillName === 'start-dhti' || args.skillName === 'conch-generator') {
                let compose = await runCommand('docker', ['compose', 'version'], { cwd: workdir, timeout: 5000 });
                if (!compose.success) {
                    compose = await runCommand('docker-compose', ['--version'], { cwd: workdir, timeout: 5000 });
                }
                checks.push({
                    name: 'Docker Compose',
                    status: compose.success ? 'OK' : 'MISSING',
                    message: compose.success ? compose.output?.trim() : 'Required for the DHTI environment',
                });
            }
            const canProceed = checks.every((check) => check.status === 'OK');
            return {
                success: canProceed,
                skillName: args.skillName,
                checks,
                canProceed,
            };
        },
    }));
    // Tool 5: Enhanced list skills (with GitHub skills)
    ctx.tools.register(defineTool({
        name: 'dhti_list_skills',
        description: 'List all available DHTI skills from GitHub. Shows skill descriptions, workflow phases, and cache status. Available skills: conch-generator, elixir-generator, start-dhti.',
        parameters: {},
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    skills: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                name: { type: 'string', required: true },
                                description: { type: 'string', required: true },
                                source: { type: 'string' },
                                url: { type: 'string' },
                                cached: { type: 'boolean' },
                                phases: { type: 'array', items: { type: 'string' } },
                            },
                            additionalProperties: false,
                        },
                    },
                    count: { type: 'integer' },
                },
                additionalProperties: false,
            },
            render: (_args, value) => {
                const skillList = value.skills
                    ?.map((s) => `- **${s.name}** (${s.cached ? 'cached' : 'fresh'})\n  ${s.description}\n  Phases: ${s.phases?.join(', ') || 'N/A'}\n  URL: ${s.url}`)
                    .join('\n\n') || 'No skills found';
                return [
                    {
                        type: 'text',
                        text: value.success ? `✓ Found ${value.count} skills:\n\n${skillList}` : `✗ ${value.message}`,
                    },
                ];
            },
        },
        async execute(args) {
            // Load all known skills
            const results = await loadSkills(KNOWN_SKILLS);
            const skills = [];
            for (const [skillName, result] of Object.entries(results)) {
                if (result) {
                    const metadata = parseSkillMetadata(result.content);
                    skills.push({
                        name: result.name,
                        description: metadata.description || 'No description available',
                        source: result.source,
                        url: result.url,
                        cached: result.cached,
                        phases: metadata.phases?.slice(0, 5) || [], // Show first 5 phases
                    });
                }
            }
            return {
                success: true,
                skills,
                count: skills.length,
            };
        },
    }));
    // Tool 6: Get workflow status
    ctx.tools.register(defineTool({
        name: 'dhti_get_workflow_status',
        description: 'Get the current status of a workflow by workflow ID. Use this to monitor progress after starting a workflow with dhti_execute_skill.',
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
                    success: { type: 'boolean', required: true },
                    workflowId: { type: 'string', required: true },
                    skillName: { type: 'string', required: true },
                    status: { type: 'string', required: true },
                    progress: { type: 'integer', required: true },
                    steps: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                name: { type: 'string', required: true },
                                status: { type: 'string', required: true },
                            },
                            additionalProperties: false,
                        },
                    },
                },
                additionalProperties: false,
            },
            render: (_args, value) => {
                const stepList = value.steps?.map((s) => `- ${s.name}: ${s.status}`).join('\n');
                return [
                    {
                        type: 'text',
                        text: `Workflow: ${value.workflowId}\nSkill: ${value.skillName}\nStatus: ${value.status}\nProgress: ${value.progress}%\n\nSteps:\n${stepList}`,
                    },
                ];
            },
        },
        async execute(args) {
            try {
                const summary = workflowStateManager.getSummary(args.workflowId);
                return {
                    success: true,
                    workflowId: summary.workflowId,
                    skillName: summary.skillName,
                    status: summary.status,
                    progress: summary.progress,
                    steps: summary.steps,
                };
            }
            catch (error) {
                return {
                    success: false,
                    workflowId: args.workflowId,
                    skillName: 'unknown',
                    status: 'not-found',
                    progress: 0,
                    steps: [],
                };
            }
        },
    }));
    // Tool 7: List all workflows
    ctx.tools.register(defineTool({
        name: 'dhti_list_workflows',
        description: 'List all active workflows. Use this to see all running or completed workflows and their progress.',
        parameters: {},
        output: {
            schema: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', required: true },
                    workflows: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                workflowId: { type: 'string', required: true },
                                skillName: { type: 'string', required: true },
                                progress: { type: 'integer', required: true },
                            },
                            additionalProperties: false,
                        },
                    },
                    count: { type: 'integer' },
                },
                additionalProperties: false,
            },
            render: (_args, value) => {
                const workflowList = value.workflows?.map((w) => `- ${w.workflowId} (${w.skillName}): ${w.progress}%`).join('\n') ||
                    'No active workflows';
                return [
                    {
                        type: 'text',
                        text: value.success ? `Found ${value.count} workflows:\n\n${workflowList}` : 'No workflows found',
                    },
                ];
            },
        },
        async execute(args) {
            const workflows = workflowStateManager.listWorkflows();
            return {
                success: true,
                workflows,
                count: workflows.length,
            };
        },
    }));
    // Tool 8: Check workflow status
    ctx.tools.register(defineTool({
        name: 'dhti_wait_for_workflow',
        description: 'Get the current status of a DHTI skill workflow. Returns workflow progress, step status, and execution details immediately.',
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
                    success: { type: 'boolean', required: true },
                    workflowId: { type: 'string', required: true },
                    skillName: { type: 'string', required: true },
                    status: { type: 'string', required: true },
                    progress: { type: 'integer', required: true },
                    steps: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                name: { type: 'string', required: true },
                                status: { type: 'string', required: true },
                            },
                            additionalProperties: false,
                        },
                    },
                    message: { type: 'string' },
                },
                additionalProperties: false,
            },
            render: (_args, value) => {
                const stepList = value.steps?.map((s) => `- ${s.name}: ${s.status}`).join('\n');
                return [
                    {
                        type: 'text',
                        text: `Workflow: ${value.workflowId}\nSkill: ${value.skillName}\nStatus: ${value.status}\nProgress: ${value.progress}%\n\n${value.message}\n\nSteps:\n${stepList}`,
                    },
                ];
            },
        },
        async execute(args) {
            try {
                const summary = workflowStateManager.getSummary(args.workflowId);
                return {
                    success: true,
                    workflowId: summary.workflowId,
                    skillName: summary.skillName,
                    status: summary.status,
                    progress: summary.progress,
                    steps: summary.steps,
                };
            }
            catch (error) {
                return {
                    success: false,
                    workflowId: args.workflowId,
                    skillName: 'unknown',
                    status: 'not-found',
                    progress: 0,
                    steps: [],
                    message: `Workflow not found. Start a workflow first using dhti_execute_skill.`,
                };
            }
        },
    }));
}
