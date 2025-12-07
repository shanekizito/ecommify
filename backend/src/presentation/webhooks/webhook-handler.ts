/**
 * Webhook Handler for Payment Gateways
 */

import { Request, Response } from 'express';
import { paymentOrchestrator } from '../../application/orchestrators/payment-orchestrator';
import { PaymentModel } from '../../infrastructure/database/schemas';
import { queueManager, QueueName } from '../../infrastructure/queue/queue-manager';
import { createLogger } from '../../infrastructure/logging/logger';

const logger = createLogger('WebhookHandler');

export class WebhookHandler {
    /**
     * Handle incoming webhook from payment gateway
     */
    async handleWebhook(req: Request, res: Response) {
        const { provider } = req.params;
        const signature = req.headers['x-signature'] || req.headers['stripe-signature'] || '';
        const payload = req.body;

        try {
            logger.info(`Webhook received from ${provider}`, {
                signature: signature ? '***' : 'none',
            });

            // Get adapter
            const adapters = paymentOrchestrator.getAdapters();
            const adapter = adapters.get(provider);

            if (!adapter) {
                logger.warn(`Unknown webhook provider: ${provider}`);
                return res.status(400).json({ error: 'Unknown provider' });
            }

            // Validate signature
            const isValid = adapter.validateWebhookSignature(payload, signature as string);

            if (!isValid) {
                logger.error(`Invalid webhook signature from ${provider}`);
                return res.status(401).json({ error: 'Invalid signature' });
            }

            // Parse webhook payload
            const parsedEvent = adapter.parseWebhookPayload(payload);

            logger.info(`Webhook validated from ${provider}`, {
                event: parsedEvent.event,
                transactionId: parsedEvent.transactionId,
            });

            // Queue webhook processing
            await queueManager.addJob(QueueName.WEBHOOKS_INCOMING, {
                provider,
                event: parsedEvent.event,
                transactionId: parsedEvent.transactionId,
                status: parsedEvent.status,
                data: parsedEvent.data,
                receivedAt: new Date(),
            });

            // Return 200 OK immediately
            res.status(200).json({ received: true });
        } catch (error) {
            logger.error(`Webhook processing error for ${provider}`, error as Error);

            // Return 200 to prevent retries for invalid webhooks
            res.status(200).json({ received: true, error: 'Processing error' });
        }
    }

    /**
     * Process webhook from queue (background job)
     */
    async processWebhookJob(job: any) {
        const { provider, event, transactionId, status, data } = job.data;

        try {
            logger.info(`Processing webhook job`, {
                provider,
                event,
                transactionId,
            });

            // Find payment by gateway transaction ID
            const payment = await PaymentModel.findOne({
                gateway: provider,
                gatewayTransactionId: transactionId,
            });

            if (!payment) {
                logger.warn(`Payment not found for webhook`, {
                    provider,
                    transactionId,
                });
                return;
            }

            // Update payment status based on webhook event
            const updated = await this.updatePaymentStatus(payment, status, data);

            if (updated) {
                logger.info(`Payment updated from webhook`, {
                    paymentId: payment._id,
                    oldStatus: payment.status,
                    newStatus: status,
                });
            }
        } catch (error) {
            logger.error(`Failed to process webhook job`, error as Error, {
                provider,
                transactionId,
            });
            throw error; // Re-throw to trigger retry
        }
    }

    /**
     * Update payment status
     */
    private async updatePaymentStatus(payment: any, newStatus: string, webhookData: any): Promise<boolean> {
        // Map webhook status to internal status
        const statusMap: Record<string, string> = {
            'succeeded': 'approved',
            'approved': 'approved',
            'failed': 'declined',
            'rejected': 'declined',
            'refunded': 'refunded',
            'cancelled': 'cancelled',
        };

        const mappedStatus = statusMap[newStatus] || newStatus;

        // Only update if status changed
        if (payment.status === mappedStatus) {
            return false;
        }

        payment.status = mappedStatus;

        if (mappedStatus === 'approved' && !payment.paidAt) {
            payment.paidAt = new Date();
        }

        // Store provider webhook data in metadata
        if (!payment.metadata) {
            payment.metadata = {};
        }
        payment.metadata.lastWebhook = {
            receivedAt: new Date(),
            data: webhookData,
        };

        await payment.save();
        return true;
    }
}

export const webhookHandler = new WebhookHandler();
