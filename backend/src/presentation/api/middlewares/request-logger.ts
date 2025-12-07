/**
 * Request logging middleware
 */

import { Request, Response, NextFunction } from 'express';
import { createLogger } from '../../../infrastructure/logging/logger';
import { v4 as uuidv4 } from 'uuid';

const logger = createLogger('API');

export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
    // Generate request ID
    const requestId = uuidv4();
    (req as any).id = requestId;

    // Track start time
    const startTime = Date.now();

    // Log request
    logger.info('Incoming request', {
        requestId,
        method: req.method,
        url: req.url,
        ip: req.ip,
        userAgent: req.get('user-agent'),
    });

    // Log response when finished
    res.on('finish', () => {
        const duration = Date.now() - startTime;

        logger.logRequest(req.method, req.url, res.statusCode, duration);
    });

    next();
};
