function appendFlag(args, flag, value) {
    if (value)
        args.push(flag, value);
}
function appendBoolean(args, flag, enabled) {
    if (enabled)
        args.push(flag);
}
export function buildElixirCommand(operation, input) {
    const args = ['elixir', operation];
    if (operation === 'init') {
        appendFlag(args, '--name', input.name);
    }
    else if (operation === 'install') {
        appendFlag(args, '--name', input.name);
        appendFlag(args, '--git', input.git);
        appendFlag(args, '--branch', input.branch);
        appendFlag(args, '--subdirectory', input.subdirectory);
    }
    else {
        appendFlag(args, '--name', input.name);
        appendFlag(args, '--fhir', input.fhirEndpoint);
    }
    appendFlag(args, '--workdir', input.workdir);
    appendBoolean(args, '--dry-run', input.dryRun);
    return args;
}
export function buildConchCommand(operation, input) {
    const args = ['conch', operation];
    if (operation === 'install') {
        appendFlag(args, '--git', input.git);
    }
    appendFlag(args, '--name', input.name);
    appendFlag(args, '--branch', input.branch);
    appendFlag(args, '--workdir', input.workdir);
    if (operation === 'start') {
        const sources = Array.isArray(input.sources)
            ? input.sources
            : input.sources?.split(',').map((source) => source.trim());
        for (const source of sources || []) {
            if (source)
                args.push('--sources', source);
        }
    }
    appendBoolean(args, '--dry-run', input.dryRun);
    return args;
}
export function buildComposeCommand(modules, composeFile, dryRun) {
    const args = ['compose', 'add', '--file', composeFile];
    for (const module of modules)
        args.push('--module', module);
    appendBoolean(args, '--dry-run', dryRun);
    return args;
}
export function buildDockerCommand(input) {
    const args = ['docker', input.path || process.cwd()];
    appendFlag(args, '--file', input.composeFile);
    appendBoolean(args, '--up', input.up);
    appendBoolean(args, '--down', input.down);
    appendFlag(args, '--name', input.name);
    appendFlag(args, '--type', input.type);
    appendBoolean(args, '--dry-run', input.dryRun);
    return args;
}
export function buildSyntheaCommand(operation, input) {
    const args = ['synthea', operation];
    if (operation === 'generate') {
        appendFlag(args, '--population', input.population?.toString());
        appendFlag(args, '--seed', input.seed?.toString());
    }
    else {
        appendFlag(args, '--endpoint', input.endpoint);
    }
    appendFlag(args, '--workdir', input.workdir);
    appendBoolean(args, '--dry-run', input.dryRun);
    return args;
}
export function buildMimicCommand(input) {
    const args = ['mimic', input.server];
    appendBoolean(args, '--dry-run', input.dryRun);
    return args;
}
export function buildDockerBootstrapCommand(bootstrapFile, container, dryRun) {
    const args = ['docker', 'bootstrap', '--file', bootstrapFile];
    appendFlag(args, '--container', container);
    appendBoolean(args, '--dry-run', dryRun);
    return args;
}
