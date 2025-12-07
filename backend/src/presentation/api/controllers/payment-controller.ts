/**
 * Payment API Controller
 */

import { Request, Response, NextFunction } from 'express';
import { paymentOrchestrator } from '../../../application/orchestrators/payment-orchestrator';
import { PaymentRequest, PaymentMethod, RefundRequest } from '../../../domain/models/payment.model';
import { Money } from '../../../domain/models/value-objects';
import { createLogger } from '../../../infrastructure/logging/logger';

const logger = createLogger('PaymentController');

export class PaymentController {
    /**
     * Process a new payment
     */
    async processPayment(req: Request, res: Response, next: NextFunction) {
        try {
            const { orderId, amount, currency, method, customerEmail, customerName, customerDocument, metadata } = req.body;

            // Validate required fields
            if (!orderId || !amount || !method || !customerEmail || !customerName || !customerDocument) {
                return res.status(400).json({
                    success: false,
                    error: {
                        code: 'VALIDATION_ERROR',
                        message: 'Missing required fields',
                    },
                });
            }

            // Create payment request
            const paymentRequest: PaymentRequest = {
                orderId,
                amount: new Money(amount, currency || 'BRL'),
                method: method as PaymentMethod,
                customerEmail,
                customerName,
                customerDocument,
                metadata: metadata || {},
            };

            // Process payment
            const result = await paymentOrchestrator.processPayment(paymentRequest);

            res.status(result.success ? 200 : 400).json({
                success: result.success,
                data: result.payment,
                error: result.error ? { message: result.error } : undefined,
                metadata: {
                    timestamp: new Date(),
                    requestId: (req as any).id,
                },
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Refund a payment
     */
    async refundPayment(req: Request, res: Response, next: NextFunction) {
        try {
            const { paymentId } = req.params;
            const { amount, currency, reason } = req.body;

            if (!paymentId) {
                return res.status(400).json({
                    success: false,
                    error: {
                        code: 'VALIDATION_ERROR',
                        message: 'Payment ID is required',
                    },
                });
            }

            const refundRequest: RefundRequest = {
                paymentId,
                amount: amount ? new Money(amount, currency || 'BRL') : undefined,
                reason,
            };

            const result = await paymentOrchestrator.refundPayment(refundRequest);

            res.status(result.success ? 200 : 400).json({
                success: result.success,
                data: {
                    refundId: result.refundId,
                    amount: result.amount,
                },
                error: result.error ? { message: result.error } : undefined,
                metadata: {
                    timestamp: new Date(),
                    requestId: (req as any).id,
                },
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Query payment status
     */
    async queryPayment(req: Request, res: Response, next: NextFunction) {
        try {
            const { gateway, transactionId } = req.params;

            if (!gateway || !transactionId) {
                return res.status(400).json({
                    success: false,
                    error: {
                        code: 'VALIDATION_ERROR',
                        message: 'Gateway and transaction ID are required',
                    },
                });
            }

            const result = await paymentOrchestrator.queryTransaction(gateway, transactionId);

            res.json({
                success: result.success,
                data: result.payment,
                metadata: {
                    timestamp: new Date(),
                    requestId: (req as any).id,
                },
            });
        } catch (error) {
            next(error);
        }
    }
}

export const paymentController = new PaymentController();
