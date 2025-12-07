/**
 * Simple Logger using Winston
 * Structured logging with different levels
 */

import winston from 'winston';

const { combine, timestamp, printf, colorize, errors } = winston.format;

// Custom format for console logging
const consoleFormat = printf(({ level, message, timestamp, ...metadata }) => {
    let msg = `${timestamp} [${level}]: ${message}`;

    // Add metadata if present
    if (Object.keys(metadata).length > 0) {
        msg += ` ${JSON.stringify(metadata)}`;
    }

    return msg;
});

// Create logger instance
const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: combine(
        errors({ stack: true }),
        timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        winston.format.json()
    ),
    defaultMeta: { service: 'ecommerce-integration' },
    transports: [
        // Console transport
        new winston.transports.Console({
            format: combine(
                colorize(),
                timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
                consoleFormat
            ),
        }),
        // File transport for errors
        new winston.transports.File({
            filename: 'logs/error.log',
            level: 'error',
            maxsize: 5242880, // 5MB
            maxFiles: 5,
        }),
        // File transport for all logs
        new winston.transports.File({
            filename: 'logs/combined.log',
            maxsize: 5242880,
            maxFiles: 5,
        }),
    ],
});

/**
 * Mask sensitive data in logs
 */
function maskSensitiveData(data: any): any {
    if (!data || typeof data !== 'object') return data;

    const masked = { ...data };
    const sensitiveFields = ['password', 'token', 'apiKey', 'secret', 'creditCard', 'cvv'];

    Object.keys(masked).forEach(key => {
        if (sensitiveFields.some(field => key.toLowerCase().includes(field))) {
            masked[key] = '***MASKED***';
        } else if (typeof masked[key] === 'object') {
            masked[key] = maskSensitiveData(masked[key]);
        }
    });

    return masked;
}

/**
 * Logger class with convenience methods
 */
export class Logger {
    private context: string;

    constructor(context: string = 'App') {
        this.context = context;
    }

    debug(message: string, meta?: any) {
        logger.debug(message, { context: this.context, ...maskSensitiveData(meta) });
    }

    info(message: string, meta?: any) {
        logger.info(message, { context: this.context, ...maskSensitiveData(meta) });
    }

    warn(message: string, meta?: any) {
        logger.warn(message, { context: this.context, ...maskSensitiveData(meta) });
    }

    error(message: string, error?: Error | any, meta?: any) {
        logger.error(message, {
            context: this.context,
            error: error?.message,
            stack: error?.stack,
            ...maskSensitiveData(meta),
        });
    }

    /**
     * Log HTTP request
     */
    logRequest(method: string, url: string, statusCode: number, duration: number) {
        this.info('HTTP Request', {
            method,
            url,
            statusCode,
            duration: `${duration}ms`,
        });
    }

    /**
     * Log external API call
     */
    logExternalCall(provider: string, operation: string, duration: number, success: boolean) {
        const level = success ? 'info' : 'error';
        logger.log(level, `External API Call: ${provider}.${operation}`, {
            context: this.context,
            provider,
            operation,
            duration: `${duration}ms`,
            success,
        });
    }
}

// Export default logger instance
export const createLogger = (context: string) => new Logger(context);
export default logger;
