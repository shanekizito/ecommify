/**
 * Health Check Controller
 */

import { Request, Response } from 'express';
import { database } from '../../../infrastructure/database/connection';
import { cacheManager } from '../../../infrastructure/cache/cache-manager';
import { circuitBreakerManager } from '../../../infrastructure/resilience/circuit-breaker';
import { queueManager } from '../../../infrastructure/queue/queue-manager';
import { HealthCheckResponse } from '../../../shared/types';

export class HealthController {
    /**
     * Overall health check
     */
    async getHealth(req: Request, res: Response) {
        const services: HealthCheckResponse['services'] = {};

        // Check database
        const dbStart = Date.now();
        try {
            const isHealthy = database.isHealthy();
            services.database = {
                status: isHealthy ? 'up' : 'down',
                responseTime: Date.now() - dbStart,
            };
        } catch (error) {
            services.database = {
                status: 'down',
                error: (error as Error).message,
            };
        }

        // Check Redis cache
        const cacheStart = Date.now();
        try {
            await cacheManager.set('health:check', 'ok', { ttl: 10 });
            const value = await cacheManager.get('health:check');
            services.cache = {
                status: value === 'ok' ? 'up' : 'down',
                responseTime: Date.now() - cacheStart,
            };
        } catch (error) {
            services.cache = {
                status: 'down',
                error: (error as Error).message,
            };
        }

        // Check queue
        try {
            const stats = await queueManager.getAllStats();
            services.queue = {
                status: 'up',
                ...stats,
            };
        } catch (error) {
            services.queue = {
                status: 'down',
                error: (error as Error).message,
            };
        }

        // Determine overall status
        const allUp = Object.values(services).every(s => s.status === 'up');
        const someDown = Object.values(services).some(s => s.status === 'down');

        const response: HealthCheckResponse = {
            status: allUp ? 'healthy' : someDown ? 'unhealthy' : 'degraded',
            timestamp: new Date(),
            services,
        };

        const statusCode = response.status === 'healthy' ? 200 : 503;
        res.status(statusCode).json(response);
    }

    /**
     * Circuit breaker status
     */
    async getCircuitBreakers(req: Request, res: Response) {
        const status = circuitBreakerManager.getStatus();

        res.json({
            success: true,
            data: status,
            metadata: {
                timestamp: new Date(),
            },
        });
    }

    /**
     * Queue stats
     */
    async getQueueStats(req: Request, res: Response) {
        const stats = await queueManager.getAllStats();

        res.json({
            success: true,
            data: stats,
            metadata: {
                timestamp: new Date(),
            },
        });
    }
}

export const healthController = new HealthController();
