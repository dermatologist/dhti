/**
 * Polling options for retry operations
 */
export interface PollingOptions {
  maxAttempts?: number // Maximum number of attempts (default: 10)
  intervalMs?: number // Initial interval between attempts in ms (default: 1000)
  timeoutMs?: number // Overall timeout in ms (default: 30000)
  backoffMultiplier?: number // Multiplier for exponential backoff (default: 1.5)
  onProgress?: (attempt: number, info: ProgressInfo) => void // Progress callback
}

/**
 * Progress information for polling operations
 */
export interface ProgressInfo {
  attempt: number
  maxAttempts: number
  elapsedMs: number
  timeoutMs: number
  nextIntervalMs: number
}

/**
 * Result of a polling operation
 */
export interface PollResult<T> {
  success: boolean
  result: T | null
  attempts: number
  elapsedMs: number
  error?: string
}

/**
 * Poll until a condition returns a non-null value
 * Implements exponential backoff with progress callbacks
 *
 * @param condition - Async function that returns the result or null to continue polling
 * @param options - Polling configuration
 * @returns PollResult with success status, result, and metadata
 */
export async function pollUntil<T>(
  condition: () => Promise<T | null>,
  options: PollingOptions = {},
): Promise<PollResult<T>> {
  const {maxAttempts = 10, intervalMs = 1000, timeoutMs = 30000, backoffMultiplier = 1.5, onProgress} = options

  let attempts = 0
  let currentInterval = intervalMs
  const startTime = Date.now()

  while (attempts < maxAttempts) {
    const elapsedMs = Date.now() - startTime

    // Check overall timeout
    if (elapsedMs > timeoutMs) {
      return {
        success: false,
        result: null,
        attempts,
        elapsedMs,
        error: `Polling timed out after ${elapsedMs}ms (max: ${timeoutMs}ms)`,
      }
    }

    attempts++

    // Call progress callback before attempt
    if (onProgress) {
      onProgress(attempts, {
        attempt: attempts,
        maxAttempts,
        elapsedMs,
        timeoutMs,
        nextIntervalMs: currentInterval,
      })
    }

    // Execute condition
    try {
      const result = await condition()

      // Success if non-null result
      if (result !== null) {
        return {
          success: true,
          result,
          attempts,
          elapsedMs: Date.now() - startTime,
        }
      }
    } catch (error: any) {
      // Return error immediately for unexpected exceptions
      return {
        success: false,
        result: null,
        attempts,
        elapsedMs: Date.now() - startTime,
        error: `Polling failed: ${error.message}`,
      }
    }

    // Wait before next attempt (except after last attempt)
    if (attempts < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, currentInterval))
      currentInterval *= backoffMultiplier // Exponential backoff
    }
  }

  // Max attempts reached
  return {
    success: false,
    result: null,
    attempts: maxAttempts,
    elapsedMs: Date.now() - startTime,
    error: `Max polling attempts (${maxAttempts}) reached`,
  }
}

/**
 * Poll with a simple boolean condition (true = success)
 * Convenience wrapper for boolean-based polling
 */
export async function pollUntilTrue(
  condition: () => Promise<boolean>,
  options: PollingOptions = {},
): Promise<PollResult<boolean>> {
  return pollUntil(async () => ((await condition()) ? true : null), options)
}

/**
 * Sleep for a specified duration
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
