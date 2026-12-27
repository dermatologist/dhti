export interface CommandOptions {
    cwd: string;
    ensureCwdExists?: boolean;
    env?: NodeJS.ProcessEnv;
    outputCap?: number;
    signal?: AbortSignal;
    timeout?: number;
    timeoutOverride?: number;
}
export interface CommandResult {
    args?: string[];
    command?: string;
    durationMs?: number;
    error?: string;
    exitCode?: number;
    output?: string;
    success: boolean;
}
/**
 * Safely execute a command with allowlist validation, timeout, and output bounds
 * Uses execFile (not shell) for security - no command injection possible
 */
export declare function runCommand(command: string, args: string[], options: CommandOptions): Promise<CommandResult>;
