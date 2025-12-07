/**
 * Sync Scheduler
 * Manages periodic synchronization jobs for products, orders, and inventory
 */

import cron from 'node-cron';
import { createLogger } from '../../infrastructure/logging/logger';
import { queueManager, QueueName } from '../../infrastructure/queue/queue-manager';

const logger = createLogger('SyncScheduler');

export class SyncScheduler {
    private jobs: Map<string, cron.ScheduledTask> = new Map();

    /**
     * Start all scheduled sync jobs
     */
    start(): void {
        logger.info('Starting sync scheduler');

        // Product sync every 30 minutes
        this.scheduleJob('product-sync', '*/30 * * * *', async () => {
            await queueManager.addJob(QueueName.SYNC_PRODUCTS, {
                type: 'full-sync',
                since: new Date(Date.now() - 30 * 60 * 1000), // Last 30 minutes
            });
        });

        // Inventory sync every 15 minutes
        this.scheduleJob('inventory-sync', '*/15 * * * *', async () => {
            await queueManager.addJob(QueueName.SYNC_INVENTORY, {
                type: 'full-sync',
            });
        });

        // Order sync every 5 minutes
        this.scheduleJob('order-sync', '*/5 * * * *', async () => {
            await queueManager.addJob(QueueName.SYNC_ORDERS, {
                type: 'pending-orders',
            });
        });

        // Tracking updates every 6 hours
        this.scheduleJob('tracking-updates', '0 */6 * * *', async () => {
            // This will be handled by logistics orchestrator
            logger.info('Scheduled tracking update');
        });

        logger.info('Sync scheduler started with 4 jobs');
    }

    /**
     * Schedule a cron job
     */
    private scheduleJob(name: string, cronExpression: string, handler: () => Promise<void>): void {
        if (this.jobs.has(name)) {
            logger.warn(`Job ${name} already scheduled, skipping`);
            return;
        }

        const job = cron.schedule(cronExpression, async () => {
            logger.info(`Running scheduled job: ${name}`);
            try {
                await handler();
            } catch (error) {
                logger.error(`Scheduled job ${name} failed`, error as Error);
            }
        });

        this.jobs.set(name, job);
        logger.info(`Scheduled job: ${name} (${cronExpression})`);
    }

    /**
     * Stop all scheduled jobs
     */
    stop(): void {
        logger.info('Stopping sync scheduler');

        this.jobs.forEach((job, name) => {
            job.stop();
            logger.info(`Stopped job: ${name}`);
        });

        this.jobs.clear();
        logger.info('Sync scheduler stopped');
    }

    /**
     * Get status of all jobs
     */
    getStatus(): Array<{ name: string; running: boolean }> {
        return Array.from(this.jobs.entries()).map(([name, job]) => ({
            name,
            running: job.getStatus() === 'scheduled',
        }));
    }
}

// Export singleton instance
export const syncScheduler = new SyncScheduler();
