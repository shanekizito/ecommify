/**
 * Custom Retry Engine with Exponential Backoff
 * Simple implementation without external dependencies
 */

export interface RetryOptions {
    maxAttempts?: number;
    baseDelay?: number; // milliseconds
    maxDelay?: number;
    factor?: number;
    jitter?: boolean;
    retryableErrors?: string[];
}

export interface RetryMetadata {
    attempt: number;
    lastError?: Error;
    totalDelay: number;
}

const DEFAULT_OPTIONS: Required<RetryOptions> = {
    maxAttempts: 3,
    baseDelay: 1000,
    maxDelay: 30000,
    factor: 2,
    jitter: true,
    retryableErrors: ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'ENETUNREACH'],
};

export class RetryEngine {
    private options: Required<RetryOptions>;

    constructor(options: RetryOptions = {}) {
        this.options = { ...DEFAULT_OPTIONS, ...options };
    }

    /**
     * Execute a function with automatic retry logic
     */
    async execute<T>(
        fn: () => Promise<T>,
        context: string = 'operation'
    ): Promise<T> {
        let lastError: Error | undefined;
        let totalDelay = 0;

        for (let attempt = 1; attempt <= this.options.maxAttempts; attempt++) {
            try {
                return await fn();
            } catch (error) {
                lastError = error as Error;

                // Check if error is retryable
                if (!this.isRetryable(error as Error)) {
                    throw error;
                }

                // Last attempt, don't wait
                if (attempt === this.options.maxAttempts) {
                    break;
                }

                // Calculate delay with exponential backoff
                const delay = this.calculateDelay(attempt);
                totalDelay += delay;

                console.log(
                    `[RetryEngine] ${context} failed (attempt ${attempt}/${this.options.maxAttempts}). ` +
                    `Retrying in ${delay}ms... Error: ${(error as Error).message}`
                );

                await this.sleep(delay);
            }
        }

        throw new Error(
            `[RetryEngine] ${context} failed after ${this.options.maxAttempts} attempts. ` +
            `Last error: ${lastError?.message}`
        );
    }

    /**
     * Check if an error is retryable
     */
    private isRetryable(error: Error): boolean {
        // Check error code
        if ('code' in error && typeof error.code === 'string') {
            if (this.options.retryableErrors.includes(error.code)) {
                return true;
            }
        }

        // Check HTTP status codes (if available)
        if ('status' in error && typeof error.status === 'number') {
            const status = error.status;
            // Retry on 5xx errors and 429 (rate limit)
            if (status >= 500 || status === 429 || status === 408) {
                return true;
            }
        }

        // Check error message patterns
        const message = error.message.toLowerCase();
        const retryablePatterns = [
            'timeout',
            'econnreset',
            'socket hang up',
            'network',
            'rate limit',
        ];

        return retryablePatterns.some(pattern => message.includes(pattern));
    }

    /**
     * Calculate delay with exponential backoff and optional jitter
     */
    private calculateDelay(attempt: number): number {
        // Exponential backoff: delay = baseDelay * (factor ^ (attempt - 1))
        let delay = this.options.baseDelay * Math.pow(this.options.factor, attempt - 1);

        // Cap at max delay
        delay = Math.min(delay, this.options.maxDelay);

        // Add jitter to prevent thundering herd
        if (this.options.jitter) {
            delay = delay * (0.5 + Math.random() * 0.5);
        }

        return Math.floor(delay);
    }

    /**
     * Sleep utility
     */
    private sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Export singleton instance with default options
export const retryEngine = new RetryEngine();
