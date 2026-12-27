export interface ElixirCommandArgs {
    branch?: string;
    dryRun?: boolean;
    fhirEndpoint?: string;
    git?: string;
    name: string;
    subdirectory?: string;
    workdir: string;
}
export interface ConchCommandArgs {
    branch?: string;
    dryRun?: boolean;
    git?: string;
    name: string;
    sources?: string | string[];
    workdir: string;
}
export interface DockerCommandArgs {
    composeFile: string;
    down?: boolean;
    dryRun?: boolean;
    name?: string;
    path?: string;
    type?: string;
    up?: boolean;
}
export interface SyntheaCommandArgs {
    dryRun?: boolean;
    endpoint?: string;
    population?: number;
    seed?: number;
    workdir: string;
}
export interface MimicCommandArgs {
    dryRun?: boolean;
    server: string;
}
export declare function buildElixirCommand(operation: 'init' | 'install' | 'start', input: ElixirCommandArgs): string[];
export declare function buildConchCommand(operation: 'install' | 'init' | 'start', input: ConchCommandArgs): string[];
export declare function buildComposeCommand(modules: string[], composeFile: string, dryRun?: boolean): string[];
export declare function buildDockerCommand(input: DockerCommandArgs): string[];
export declare function buildSyntheaCommand(operation: 'generate' | 'upload', input: SyntheaCommandArgs & {
    dataPath?: string;
}): string[];
export declare function buildMimicCommand(input: MimicCommandArgs): string[];
export declare function buildDockerBootstrapCommand(bootstrapFile: string, container: string | undefined, dryRun?: boolean): string[];
