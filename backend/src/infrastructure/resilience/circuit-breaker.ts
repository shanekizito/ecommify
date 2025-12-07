/**
 * Custom Circuit Breaker Implementation
 * Prevents cascading failures by stopping requests to failing services
 */

export enum CircuitBreakerState {
    CLOSED = 'closed',     // Normal operation
    OPEN = 'open',         // Failing, reject all requests
    HALF_OPEN = 'half_open', // Testing if service recovered
}

export interface CircuitBreakerOptions {
    failureThreshold?: number;  // Number of failures before opening
    failureWindow?: number;      // Time window for counting failures (ms)
    openDuration?: number;       // How long to stay open (ms)
    halfOpenRequests?: number;   // Test requests in half-open state
}

interface CircuitMetrics {
    failures: number;
    successes: number;
    lastFailureTime: number | null;
    lastStateChange: number;
    halfOpenAttempts: number;
}

const DEFAULT_OPTIONS: Required<CircuitBreakerOptions> = {
    failureThreshold: 5,
    failureWindow: 60000,     // 1 minute
    openDuration: 30000,      // 30 seconds
    halfOpenRequests: 1,
};

export class CircuitBreaker {
    private state: CircuitBreakerState = CircuitBreakerState.CLOSED;
    private options: Required<CircuitBreakerOptions>;
    private metrics: CircuitMetrics = {
        failures: 0,
        successes: 0,
        lastFailureTime: null,
        lastStateChange: Date.now(),
        halfOpenAttempts: 0,
    };

    constructor(
        private readonly name: string,
        options: CircuitBreakerOptions = {}
    ) {
        this.options = { ...DEFAULT_OPTIONS, ...options };
    }

    /**
     * Execute a function with circuit breaker protection
     */
    async execute<T>(fn: () => Promise<T>): Promise<T> {
        // Check if we should attempt the request
        this.checkState();

        if (this.state === CircuitBreakerState.OPEN) {
            throw new Error(`Circuit breaker ${this.name} is OPEN`);
        }

        try {
            const result = await fn();
            this.onSuccess();
            return result;
        } catch (error) {
            this.onFailure();
            throw error;
        }
    }

    /**
     * Check and update circuit state based on time
     */
    private checkState(): void {
        const now = Date.now();

        if (this.state === CircuitBreakerState.OPEN) {
            // Check if we should transition to half-open
            const timeSinceStateChange = now - this.metrics.lastStateChange;
            if (timeSinceStateChange >= this.options.openDuration) {
                this.transitionTo(CircuitBreakerState.HALF_OPEN);
                this.metrics.halfOpenAttempts = 0;
            }
        }

        // Reset failure count if outside window
        if (this.metrics.lastFailureTime) {
            const timeSinceLastFailure = now - this.metrics.lastFailureTime;
            if (timeSinceLastFailure > this.options.failureWindow) {
                this.metrics.failures = 0;
            }
        }
    }

    /**
     * Handle successful execution
     */
    private onSuccess(): void {
        this.metrics.successes++;

        if (this.state === CircuitBreakerState.HALF_OPEN) {
            this.metrics.halfOpenAttempts++;

            // If enough successful requests, close the circuit
            if (this.metrics.halfOpenAttempts >= this.options.halfOpenRequests) {
                this.transitionTo(CircuitBreakerState.CLOSED);
                this.metrics.failures = 0;
                this.metrics.halfOpenAttempts = 0;
            }
        }
    }

    /**
     * Handle failed execution
     */
    private onFailure(): void {
        this.metrics.failures++;
        this.metrics.lastFailureTime = Date.now();

        if (this.state === CircuitBreakerState.HALF_OPEN) {
            // Immediate transition back to open on failure
            this.transitionTo(CircuitBreakerState.OPEN);
        } else if (this.state === CircuitBreakerState.CLOSED) {
            // Check if we should open the circuit
            if (this.metrics.failures >= this.options.failureThreshold) {
                this.transitionTo(CircuitBreakerState.OPEN);
            }
        }
    }

    /**
     * Transition to a new state
     */
    private transitionTo(newState: CircuitBreakerState): void {
        const oldState = this.state;
        this.state = newState;
        this.metrics.lastStateChange = Date.now();

        console.log(
            `[CircuitBreaker] ${this.name}: ${oldState} → ${newState} ` +
            `(failures: ${this.metrics.failures}, successes: ${this.metrics.successes})`
        );
    }

    /**
     * Get current state
     */
    getState(): CircuitBreakerState {
        this.checkState();
        return this.state;
    }

    /**
     * Get metrics
     */
    getMetrics(): Readonly<CircuitMetrics> {
        return { ...this.metrics };
    }

    /**
     * Manually reset the circuit breaker
     */
    reset(): void {
        this.state = CircuitBreakerState.CLOSED;
        this.metrics = {
            failures: 0,
            successes: 0,
            lastFailureTime: null,
            lastStateChange: Date.now(),
            halfOpenAttempts: 0,
        };
        console.log(`[CircuitBreaker] ${this.name}: Manually reset to CLOSED`);
    }
}

/**
 * Circuit Breaker Manager for multiple services
 */
export class CircuitBreakerManager {
    private breakers = new Map<string, CircuitBreaker>();

    getOrCreate(name: string, options?: CircuitBreakerOptions): CircuitBreaker {
        if (!this.breakers.has(name)) {
            this.breakers.set(name, new CircuitBreaker(name, options));
        }
        return this.breakers.get(name)!;
    }

    getAll(): Map<string, CircuitBreaker> {
        return new Map(this.breakers);
    }

    getStatus(): Record<string, { state: CircuitBreakerState; metrics: CircuitMetrics }> {
        const status: Record<string, any> = {};
        this.breakers.forEach((breaker, name) => {
            status[name] = {
                state: breaker.getState(),
                metrics: breaker.getMetrics(),
            };
        });
        return status;
    }
}

// Export singleton instance
export const circuitBreakerManager = new CircuitBreakerManager();
