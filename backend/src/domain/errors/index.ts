// Base domain error class
export class DomainError extends Error {
    constructor(
        message: string,
        public readonly code: string,
        public readonly statusCode: number = 400
    ) {
        super(message);
        this.name = this.constructor.name;
        Error.captureStackTrace(this, this.constructor);
    }
}

// Validation errors
export class ValidationError extends DomainError {
    constructor(message: string, public readonly field?: string) {
        super(message, 'VALIDATION_ERROR', 400);
    }
}

// Business logic errors
export class BusinessRuleError extends DomainError {
    constructor(message: string) {
        super(message, 'BUSINESS_RULE_ERROR', 422);
    }
}

// Resource not found
export class NotFoundError extends DomainError {
    constructor(resource: string, identifier: string | number) {
        super(`${resource} with identifier ${identifier} not found`, 'NOT_FOUND', 404);
    }
}

// Integration errors
export class IntegrationError extends DomainError {
    constructor(
        message: string,
        public readonly provider: string,
        public readonly originalError?: any
    ) {
        super(message, 'INTEGRATION_ERROR', 502);
    }
}

// Payment specific errors
export class PaymentError extends DomainError {
    constructor(
        message: string,
        public readonly gateway: string,
        public readonly transactionId?: string
    ) {
        super(message, 'PAYMENT_ERROR', 402);
    }
}

// Rate limit error
export class RateLimitError extends DomainError {
    constructor(provider: string, retryAfter?: number) {
        super(`Rate limit exceeded for ${provider}`, 'RATE_LIMIT_ERROR', 429);
        this.retryAfter = retryAfter;
    }
    retryAfter?: number;
}

// Circuit breaker open error
export class CircuitBreakerOpenError extends DomainError {
    constructor(provider: string) {
        super(`Circuit breaker is open for ${provider}`, 'CIRCUIT_BREAKER_OPEN', 503);
    }
}
