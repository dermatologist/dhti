/**
 * Poll until a condition returns a non-null value
 * Implements exponential backoff with progress callbacks
 *
 * @param condition - Async function that returns the result or null to continue polling
 * @param options - Polling configuration
 * @returns PollResult with success status, result, and metadata
 */
export async function pollUntil(condition, options = {}) {
    const { maxAttempts = 10, intervalMs = 1000, timeoutMs = 30000, backoffMultiplier = 1.5, onProgress } = options;
    let attempts = 0;
    let currentInterval = intervalMs;
    const startTime = Date.now();
    while (attempts < maxAttempts) {
        const elapsedMs = Date.now() - startTime;
        // Check overall timeout
        if (elapsedMs > timeoutMs) {
            return {
                success: false,
                result: null,
                attempts,
                elapsedMs,
                error: `Polling timed out after ${elapsedMs}ms (max: ${timeoutMs}ms)`,
            };
        }
        attempts++;
        // Call progress callback before attempt
        if (onProgress) {
            onProgress(attempts, {
                attempt: attempts,
                maxAttempts,
                elapsedMs,
                timeoutMs,
                nextIntervalMs: currentInterval,
            });
        }
        // Execute condition
        try {
            const result = await condition();
            // Success if non-null result
            if (result !== null) {
                return {
                    success: true,
                    result,
                    attempts,
                    elapsedMs: Date.now() - startTime,
                };
            }
        }
        catch (error) {
            // Return error immediately for unexpected exceptions
            return {
                success: false,
                result: null,
                attempts,
                elapsedMs: Date.now() - startTime,
                error: `Polling failed: ${error.message}`,
            };
        }
        // Wait before next attempt (except after last attempt)
        if (attempts < maxAttempts) {
            await new Promise((resolve) => setTimeout(resolve, currentInterval));
            currentInterval *= backoffMultiplier; // Exponential backoff
        }
    }
    // Max attempts reached
    return {
        success: false,
        result: null,
        attempts: maxAttempts,
        elapsedMs: Date.now() - startTime,
        error: `Max polling attempts (${maxAttempts}) reached`,
    };
}
/**
 * Poll with a simple boolean condition (true = success)
 * Convenience wrapper for boolean-based polling
 */
export async function pollUntilTrue(condition, options = {}) {
    return pollUntil(async () => ((await condition()) ? true : null), options);
}
/**
 * Sleep for a specified duration
 */
export function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
