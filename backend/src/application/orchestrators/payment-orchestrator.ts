/**
 * Payment Orchestrator
 * Handles payment processing with intelligent gateway routing and fallback
 */

import { IPaymentGatewayAdapter } from '../../domain/interfaces/payment-gateway.interface';
import { PaymentRequest, PaymentResult, RefundRequest, RefundResult, PaymentStatus } from '../../domain/models/payment.model';
import { PaymentModel } from '../../infrastructure/database/schemas';
import { retryEngine } from '../../infrastructure/resilience/retry-engine';
import { circuitBreakerManager } from '../../infrastructure/resilience/circuit-breaker';
import { createLogger } from '../../infrastructure/logging/logger';
import { PaymentError, CircuitBreakerOpenError } from '../../domain/errors';

const logger = createLogger('PaymentOrchestrator');

export interface GatewayConfig {
    name: string;
    priority: number;
    feePercentage: number;
    supportedMethods: string[];
    minAmount?: number;
    maxAmount?: number;
}

export class PaymentOrchestrator {
    private adapters = new Map<string, IPaymentGatewayAdapter>();
    private gatewayConfigs: GatewayConfig[] = [];

    constructor() {
        this.initializeGatewayConfigs();
    }

    /**
     * Register payment gateway adapter
     */
    registerAdapter(adapter: IPaymentGatewayAdapter): void {
        this.adapters.set(adapter.getName(), adapter);
        logger.info(`Payment adapter registered: ${adapter.getName()}`);
    }

    /**
     * Initialize gateway configurations
     */
    private initializeGatewayConfigs(): void {
        this.gatewayConfigs = [
            {
                name: 'stripe',
                priority: 1,
                feePercentage: 2.9,
                supportedMethods: ['credit_card', 'debit_card'],
                minAmount: 0.5,
            },
            {
                name: 'mercadopago',
                priority: 2,
                feePercentage: 3.49,
                supportedMethods: ['credit_card', 'debit_card', 'boleto', 'pix'],
            },
            {
                name: 'pagarme',
                priority: 3,
                feePercentage: 2.99,
                supportedMethods: ['credit_card', 'boleto', 'pix'],
            },
            {
                name: 'paypal',
                priority: 4,
                feePercentage: 4.4,
                supportedMethods: ['paypal'],
            },
            {
                name: 'appmax',
                priority: 5,
                feePercentage: 3.2,
                supportedMethods: ['credit_card', 'pix', 'boleto'],
            },
        ];
    }

    /**
     * Process payment with intelligent routing
     */
    async processPayment(request: PaymentRequest): Promise<PaymentResult> {
        const startTime = Date.now();

        try {
            // Select best gateway
            const gateway = this.selectGateway(request);
            logger.info(`Selected gateway: ${gateway} for payment`, {
                orderId: request.orderId,
                amount: request.amount.amount,
                method: request.method,
            });

            // Process payment with retry and circuit breaker
            const result = await this.executePayment(gateway, request);

            // If failed and gateway available, try fallback
            if (!result.success) {
                const fallbackGateway = this.selectFallbackGateway(gateway, request);
                if (fallbackGateway) {
                    logger.warn(`Primary gateway failed, trying fallback: ${fallbackGateway}`);
                    const fallbackResult = await this.executePayment(fallbackGateway, request);

                    if (fallbackResult.success) {
                        return fallbackResult;
                    }
                }
            }

            // Save transaction
            if (result.payment) {
                await this.savePayment(result.payment);
            }

            const duration = Date.now() - startTime;
            logger.logExternalCall(gateway, 'processPayment', duration, result.success);

            return result;
        } catch (error) {
            logger.error('Payment processing failed', error as Error, {
                orderId: request.orderId,
            });
            throw error;
        }
    }

    /**
     * Execute payment with retry and circuit breaker
     */
    private async executePayment(
        gatewayName: string,
        request: PaymentRequest
    ): Promise<PaymentResult> {
        const adapter = this.adapters.get(gatewayName);
        if (!adapter) {
            throw new PaymentError(`Gateway ${gatewayName} not found`, gatewayName);
        }

        // Get circuit breaker for this gateway
        const circuitBreaker = circuitBreakerManager.getOrCreate(`payment:${gatewayName}`);

        try {
            // Execute with circuit breaker and retry
            const result = await circuitBreaker.execute(async () => {
                return await retryEngine.execute(
                    () => adapter.processPayment(request),
                    `payment:${gatewayName}:${request.orderId}`
                );
            });

            return result;
        } catch (error) {
            if ((error as Error).message.includes('Circuit breaker')) {
                throw new CircuitBreakerOpenError(gatewayName);
            }
            throw error;
        }
    }

    /**
     * Refund payment
     */
    async refundPayment(request: RefundRequest): Promise<RefundResult> {
        try {
            // Fetch original payment
            const payment = await PaymentModel.findById(request.paymentId);
            if (!payment) {
                throw new PaymentError('Payment not found', '', request.paymentId);
            }

            // Get adapter
            const adapter = this.adapters.get(payment.gateway);
            if (!adapter) {
                throw new PaymentError(`Gateway ${payment.gateway} not found`, payment.gateway);
            }

            // Execute refund with retry
            const result = await retryEngine.execute(
                () => adapter.refund(request),
                `refund:${payment.gateway}:${payment.gatewayTransactionId}`
            );

            // Update payment status
            if (result.success) {
                payment.status = request.amount
                    ? PaymentStatus.PARTIALLY_REFUNDED
                    : PaymentStatus.REFUNDED;
                await payment.save();
            }

            logger.info('Refund processed', {
                paymentId: request.paymentId,
                success: result.success,
            });

            return result;
        } catch (error) {
            logger.error('Refund failed', error as Error, {
                paymentId: request.paymentId,
            });
            throw error;
        }
    }

    /**
     * Select best gateway based on routing logic
     */
    private selectGateway(request: PaymentRequest): string {
        // Filter gateways by supported methods
        const eligible = this.gatewayConfigs.filter(config => {
            // Check if method is supported
            if (!config.supportedMethods.includes(request.method)) {
                return false;
            }

            // Check amount limits
            if (config.minAmount && request.amount.amount < config.minAmount) {
                return false;
            }
            if (config.maxAmount && request.amount.amount > config.maxAmount) {
                return false;
            }

            // Check if adapter is registered
            if (!this.adapters.has(config.name)) {
                return false;
            }

            // Check circuit breaker status
            const breaker = circuitBreakerManager.getOrCreate(`payment:${config.name}`);
            if (breaker.getState() === 'open') {
                return false;
            }

            return true;
        });

        if (eligible.length === 0) {
            throw new PaymentError('No eligible payment gateway found', '', '');
        }

        // Sort by fee (lowest first), then priority
        eligible.sort((a, b) => {
            const feeCompare = a.feePercentage - b.feePercentage;
            return feeCompare !== 0 ? feeCompare : a.priority - b.priority;
        });

        return eligible[0].name;
    }

    /**
     * Select fallback gateway
     */
    private selectFallbackGateway(
        failedGateway: string,
        request: PaymentRequest
    ): string | null {
        const eligible = this.gatewayConfigs.filter(config => {
            return (
                config.name !== failedGateway &&
                config.supportedMethods.includes(request.method) &&
                this.adapters.has(config.name) &&
                circuitBreakerManager.getOrCreate(`payment:${config.name}`).getState() !== 'open'
            );
        });

        if (eligible.length === 0) {
            return null;
        }

        // Return highest priority available
        eligible.sort((a, b) => a.priority - b.priority);
        return eligible[0].name;
    }

    /**
     * Save payment to database
     */
    private async savePayment(payment: any): Promise<void> {
        const paymentDoc = new PaymentModel({
            orderId: payment.orderId,
            gateway: payment.gateway,
            gatewayTransactionId: payment.gatewayTransactionId,
            amount: payment.amount.amount,
            currency: payment.amount.currency,
            status: payment.status,
            method: payment.method,
            customerEmail: payment.customerEmail,
            metadata: payment.metadata,
            paidAt: payment.paidAt,
        });

        await paymentDoc.save();
        logger.info('Payment saved', { id: paymentDoc._id, orderId: payment.orderId });
    }

    /**
     * Query transaction status
     */
    async queryTransaction(gateway: string, transactionId: string): Promise<PaymentResult> {
        const adapter = this.adapters.get(gateway);
        if (!adapter) {
            throw new PaymentError(`Gateway ${gateway} not found`, gateway);
        }

        return await adapter.queryTransaction(transactionId);
    }

    /**
     * Get all registered adapters
     */
    getAdapters(): Map<string, IPaymentGatewayAdapter> {
        return this.adapters;
    }
}

// Export singleton instance
export const paymentOrchestrator = new PaymentOrchestrator();
