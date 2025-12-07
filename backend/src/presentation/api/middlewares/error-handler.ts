/**
 * Global error handler middleware
 */

import { Request, Response, NextFunction } from 'express';
import { DomainError } from '../../../domain/errors';
import { createLogger } from '../../../infrastructure/logging/logger';

const logger = createLogger('ErrorHandler');

export const errorHandler = (
    error: Error,
    req: Request,
    res: Response,
    next: NextFunction
) => {
    // Log error
    logger.error('Request error', error, {
        method: req.method,
        url: req.url,
        body: req.body,
    });

    // Handle domain errors
    if (error instanceof DomainError) {
        return res.status(error.statusCode).json({
            success: false,
            error: {
                code: error.code,
                message: error.message,
            },
            metadata: {
                timestamp: new Date(),
                requestId: (req as any).id,
            },
        });
    }

    // Handle unknown errors
    return res.status(500).json({
        success: false,
        error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: process.env.NODE_ENV === 'production'
                ? 'An unexpected error occurred'
                : error.message,
        },
        metadata: {
            timestamp: new Date(),
            requestId: (req as any).id,
        },
    });
};

export const notFoundHandler = (req: Request, res: Response) => {
    res.status(404).json({
        success: false,
        error: {
            code: 'NOT_FOUND',
            message: `Route ${req.method} ${req.url} not found`,
        },
        metadata: {
            timestamp: new Date(),
        },
    });
};
