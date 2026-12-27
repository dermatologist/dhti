/**
 * Polling options for retry operations
 */
export interface PollingOptions {
    maxAttempts?: number;
    intervalMs?: number;
    timeoutMs?: number;
    backoffMultiplier?: number;
    onProgress?: (attempt: number, info: ProgressInfo) => void;
}
/**
 * Progress information for polling operations
 */
export interface ProgressInfo {
    attempt: number;
    maxAttempts: number;
    elapsedMs: number;
    timeoutMs: number;
    nextIntervalMs: number;
}
/**
 * Result of a polling operation
 */
export interface PollResult<T> {
    success: boolean;
    result: T | null;
    attempts: number;
    elapsedMs: number;
    error?: string;
}
/**
 * Poll until a condition returns a non-null value
 * Implements exponential backoff with progress callbacks
 *
 * @param condition - Async function that returns the result or null to continue polling
 * @param options - Polling configuration
 * @returns PollResult with success status, result, and metadata
 */
export declare function pollUntil<T>(condition: () => Promise<T | null>, options?: PollingOptions): Promise<PollResult<T>>;
/**
 * Poll with a simple boolean condition (true = success)
 * Convenience wrapper for boolean-based polling
 */
export declare function pollUntilTrue(condition: () => Promise<boolean>, options?: PollingOptions): Promise<PollResult<boolean>>;
/**
 * Sleep for a specified duration
 */
export declare function sleep(ms: number): Promise<void>;
