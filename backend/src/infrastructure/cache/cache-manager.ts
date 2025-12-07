/**
 * Redis Cache Manager
 * Simple cache implementation with TTL support
 */

import Redis from 'ioredis';
import { createLogger } from '../logging/logger';

const logger = createLogger('CacheManager');

export interface CacheOptions {
    ttl?: number; // Time to live in seconds
    prefix?: string;
}

export class CacheManager {
    private client: Redis;
    private defaultTTL: number = 3600; // 1 hour

    constructor(redisUrl?: string) {
        this.client = new Redis(redisUrl || process.env.REDIS_URL || 'redis://localhost:6379', {
            retryStrategy(times) {
                const delay = Math.min(times * 50, 2000);
                return delay;
            },
            maxRetriesPerRequest: 3,
        });

        this.client.on('error', (err) => {
            logger.error('Redis connection error', err);
        });

        this.client.on('connect', () => {
            logger.info('Redis connected successfully');
        });
    }

    /**
     * Get value from cache
     */
    async get<T>(key: string): Promise<T | null> {
        try {
            const value = await this.client.get(key);
            if (!value) return null;

            return JSON.parse(value) as T;
        } catch (error) {
            logger.error('Cache get error', error, { key });
            return null;
        }
    }

    /**
     * Set value in cache
     */
    async set(key: string, value: any, options?: CacheOptions): Promise<void> {
        try {
            const ttl = options?.ttl || this.defaultTTL;
            const serialized = JSON.stringify(value);

            await this.client.setex(key, ttl, serialized);
            logger.debug('Cache set', { key, ttl });
        } catch (error) {
            logger.error('Cache set error', error, { key });
        }
    }

    /**
     * Delete key from cache
     */
    async delete(key: string): Promise<void> {
        try {
            await this.client.del(key);
            logger.debug('Cache delete', { key });
        } catch (error) {
            logger.error('Cache delete error', error, { key });
        }
    }

    /**
     * Delete keys by pattern
     */
    async deleteByPattern(pattern: string): Promise<void> {
        try {
            const keys = await this.client.keys(pattern);
            if (keys.length > 0) {
                await this.client.del(...keys);
                logger.debug('Cache delete by pattern', { pattern, count: keys.length });
            }
        } catch (error) {
            logger.error('Cache delete by pattern error', error, { pattern });
        }
    }

    /**
     * Check if key exists
     */
    async exists(key: string): Promise<boolean> {
        try {
            const result = await this.client.exists(key);
            return result === 1;
        } catch (error) {
            logger.error('Cache exists error', error, { key });
            return false;
        }
    }

    /**
     * Get or set pattern - cache-aside
     */
    async getOrSet<T>(
        key: string,
        factory: () => Promise<T>,
        options?: CacheOptions
    ): Promise<T> {
        // Try to get from cache
        const cached = await this.get<T>(key);
        if (cached !== null) {
            logger.debug('Cache hit', { key });
            return cached;
        }

        // Cache miss - fetch from source
        logger.debug('Cache miss', { key });
        const value = await factory();

        // Store in cache
        await this.set(key, value, options);

        return value;
    }

    /**
     * Increment counter
     */
    async increment(key: string, ttl?: number): Promise<number> {
        try {
            const value = await this.client.incr(key);

            if (ttl && value === 1) {
                // Set TTL only on first increment
                await this.client.expire(key, ttl);
            }

            return value;
        } catch (error) {
            logger.error('Cache increment error', error, { key });
            throw error;
        }
    }

    /**
     * Acquire distributed lock
     */
    async acquireLock(key: string, ttl: number = 30): Promise<boolean> {
        try {
            const result = await this.client.set(`lock:${key}`, '1', 'EX', ttl, 'NX');
            return result === 'OK';
        } catch (error) {
            logger.error('Lock acquire error', error, { key });
            return false;
        }
    }

    /**
     * Release distributed lock
     */
    async releaseLock(key: string): Promise<void> {
        await this.delete(`lock:${key}`);
    }

    /**
     * Close connection
     */
    async close(): Promise<void> {
        await this.client.quit();
    }

    /**
     * Get Redis client for advanced operations
     */
    getClient(): Redis {
        return this.client;
    }
}

// Export singleton instance
export const cacheManager = new CacheManager();
