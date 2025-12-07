/**
 * Queue Manager using Bull
 * Handles async job processing with Redis
 */

import Bull, { Queue, Job, JobOptions } from 'bull';
import { createLogger } from '../logging/logger';

const logger = createLogger('QueueManager');

export enum QueueName {
    PAYMENT_PROCESSING = 'payment.processing',
    LOGISTICS_TRACKING = 'logistics.tracking',
    SYNC_PRODUCTS = 'sync.products',
    SYNC_ORDERS = 'sync.orders',
    SYNC_INVENTORY = 'sync.inventory',
    WEBHOOKS_INCOMING = 'webhooks.incoming',
}

export interface QueueJobData {
    [key: string]: any;
}

export class QueueManager {
    private queues = new Map<string, Queue>();
    private redisConfig: Bull.QueueOptions;

    constructor() {
        this.redisConfig = {
            redis: {
                host: process.env.REDIS_HOST || 'localhost',
                port: parseInt(process.env.REDIS_PORT || '6379'),
                password: process.env.REDIS_PASSWORD || undefined,
            },
            defaultJobOptions: {
                removeOnComplete: 100, // Keep last 100 completed jobs
                removeOnFail: 500,     // Keep last 500 failed jobs
                attempts: 3,
                backoff: {
                    type: 'exponential',
                    delay: 2000,
                },
            },
        };
    }

    /**
     * Get or create a queue
     */
    getQueue(name: QueueName | string): Queue {
        if (!this.queues.has(name)) {
            const queue = new Bull(name, this.redisConfig);

            // Event listeners
            queue.on('error', (error) => {
                logger.error(`Queue ${name} error`, error);
            });

            queue.on('waiting', (jobId) => {
                logger.debug(`Job ${jobId} is waiting in queue ${name}`);
            });

            queue.on('active', (job) => {
                logger.debug(`Job ${job.id} started in queue ${name}`);
            });

            queue.on('completed', (job, result) => {
                logger.info(`Job ${job.id} completed in queue ${name}`, { result });
            });

            queue.on('failed', (job, err) => {
                logger.error(`Job ${job.id} failed in queue ${name}`, err, {
                    jobData: job.data,
                    attempts: job.attemptsMade,
                });
            });

            queue.on('stalled', (job) => {
                logger.warn(`Job ${job.id} stalled in queue ${name}`);
            });

            this.queues.set(name, queue);
        }

        return this.queues.get(name)!;
    }

    /**
     * Add job to queue
     */
    async addJob(
        queueName: QueueName | string,
        data: QueueJobData,
        options?: JobOptions
    ): Promise<Job> {
        const queue = this.getQueue(queueName);

        const job = await queue.add(data, {
            ...options,
            jobId: options?.jobId || undefined,
        });

        logger.info(`Job ${job.id} added to queue ${queueName}`, { data });
        return job;
    }

    /**
     * Add delayed job
     */
    async addDelayedJob(
        queueName: QueueName | string,
        data: QueueJobData,
        delayMs: number
    ): Promise<Job> {
        return this.addJob(queueName, data, { delay: delayMs });
    }

    /**
     * Process jobs in a queue
     */
    process(
        queueName: QueueName | string,
        processor: (job: Job<QueueJobData>) => Promise<any>,
        concurrency: number = 1
    ): void {
        const queue = this.getQueue(queueName);

        queue.process(concurrency, async (job) => {
            logger.info(`Processing job ${job.id} from queue ${queueName}`);
            return await processor(job);
        });

        logger.info(`Processor registered for queue ${queueName} with concurrency ${concurrency}`);
    }

    /**
     * Get queue stats
     */
    async getStats(queueName: QueueName | string) {
        const queue = this.getQueue(queueName);

        const [waiting, active, completed, failed, delayed] = await Promise.all([
            queue.getWaitingCount(),
            queue.getActiveCount(),
            queue.getCompletedCount(),
            queue.getFailedCount(),
            queue.getDelayedCount(),
        ]);

        return {
            waiting,
            active,
            completed,
            failed,
            delayed,
            total: waiting + active + completed + failed + delayed,
        };
    }

    /**
     * Get all queue stats
     */
    async getAllStats() {
        const stats: Record<string, any> = {};

        for (const [name, queue] of this.queues) {
            stats[name] = await this.getStats(name);
        }

        return stats;
    }

    /**
     * Clean old jobs
     */
    async cleanQueue(queueName: QueueName | string, olderThanMs: number = 86400000) {
        const queue = this.getQueue(queueName);

        await queue.clean(olderThanMs, 'completed');
        await queue.clean(olderThanMs, 'failed');

        logger.info(`Cleaned jobs older than ${olderThanMs}ms from queue ${queueName}`);
    }

    /**
     * Pause queue
     */
    async pauseQueue(queueName: QueueName | string): Promise<void> {
        const queue = this.getQueue(queueName);
        await queue.pause();
        logger.info(`Queue ${queueName} paused`);
    }

    /**
     * Resume queue
     */
    async resumeQueue(queueName: QueueName | string): Promise<void> {
        const queue = this.getQueue(queueName);
        await queue.resume();
        logger.info(`Queue ${queueName} resumed`);
    }

    /**
     * Close all queues
     */
    async closeAll(): Promise<void> {
        for (const [name, queue] of this.queues) {
            await queue.close();
            logger.info(`Queue ${name} closed`);
        }
        this.queues.clear();
    }
}

// Export singleton instance
export const queueManager = new QueueManager();
