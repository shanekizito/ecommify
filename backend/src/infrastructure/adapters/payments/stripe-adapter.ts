/**
 * Stripe Payment Gateway Adapter
 */

import axios from 'axios';
import crypto from 'crypto';
import { IPaymentGatewayAdapter } from '../../../domain/interfaces/payment-gateway.interface';
import { Payment, PaymentRequest, PaymentResult, RefundRequest, RefundResult, PaymentStatus, PaymentMethod } from '../../../domain/models/payment.model';
import { Money } from '../../../domain/models/value-objects';
import { credentialStore } from '../../../infrastructure/security/credential-store';
import { createLogger } from '../../../infrastructure/logging/logger';
import { IntegrationError } from '../../../domain/errors';

const logger = createLogger('StripeAdapter');

export class StripeAdapter implements IPaymentGatewayAdapter {
    private apiUrl = 'https://api.stripe.com/v1';
    private credentials: any = null;

    async initialize(): Promise<void> {
        this.credentials = await credentialStore.getCredentials('stripe');
        if (!this.credentials?.secret_key) {
            throw new Error('Stripe credentials not found');
        }
    }

    getName(): string {
        return 'stripe';
    }

    async processPayment(request: PaymentRequest): Promise<PaymentResult> {
        try {
            if (!this.credentials) await this.initialize();

            // Convert amount to cents (Stripe uses smallest currency unit)
            const amountInCents = Math.round(request.amount.amount * 100);

            // Create PaymentIntent
            const paymentIntent = await this.createPaymentIntent({
                amount: amountInCents,
                currency: request.amount.currency.toLowerCase(),
                customer_email: request.customerEmail,
                description: `Order ${request.orderId}`,
                metadata: {
                    orderId: request.orderId,
                    customerName: request.customerName,
                    customerDocument: request.customerDocument,
                    ...(request.metadata || {}),
                },
            });

            logger.info('Stripe PaymentIntent created', {
                paymentIntentId: paymentIntent.id,
                orderId: request.orderId,
            });

            return {
                success: paymentIntent.status === 'succeeded',
                transactionId: paymentIntent.id,
                payment: new Payment(
                    paymentIntent.id,
                    request.orderId,
                    'stripe',
                    paymentIntent.id,
                    request.amount,
                    this.mapStatus(paymentIntent.status),
                    request.method,
                    request.customerEmail,
                    paymentIntent.metadata,
                    new Date(paymentIntent.created * 1000),
                    new Date(),
                    paymentIntent.status === 'succeeded' ? new Date() : null
                ),
                providerResponse: paymentIntent,
            };
        } catch (error: any) {
            logger.error('Stripe payment failed', error);

            return {
                success: false,
                error: error.response?.data?.error?.message || error.message,
                providerResponse: error.response?.data,
            };
        }
    }

    async refund(request: RefundRequest): Promise<RefundResult> {
        try {
            if (!this.credentials) await this.initialize();

            const refundData: any = {
                payment_intent: request.paymentId,
            };

            if (request.amount) {
                refundData.amount = Math.round(request.amount.amount * 100);
            }

            if (request.reason) {
                refundData.reason = request.reason;
            }

            const refund = await this.createRefund(refundData);

            logger.info('Stripe refund created', {
                refundId: refund.id,
                paymentIntentId: request.paymentId,
            });

            return {
                success: refund.status === 'succeeded',
                refundId: refund.id,
                amount: request.amount || new Money(refund.amount / 100, 'USD'),
            };
        } catch (error: any) {
            logger.error('Stripe refund failed', error);

            return {
                success: false,
                error: error.response?.data?.error?.message || error.message,
            };
        }
    }

    async queryTransaction(transactionId: string): Promise<PaymentResult> {
        try {
            if (!this.credentials) await this.initialize();

            const paymentIntent = await this.retrievePaymentIntent(transactionId);

            return {
                success: paymentIntent.status === 'succeeded',
                transactionId: paymentIntent.id,
                payment: new Payment(
                    paymentIntent.id,
                    paymentIntent.metadata?.orderId || '',
                    'stripe',
                    paymentIntent.id,
                    new Money(paymentIntent.amount / 100, paymentIntent.currency.toUpperCase()),
                    this.mapStatus(paymentIntent.status),
                    PaymentMethod.CREDIT_CARD,
                    paymentIntent.receipt_email || '',
                    paymentIntent.metadata,
                    new Date(paymentIntent.created * 1000),
                    new Date(),
                    paymentIntent.status === 'succeeded' ? new Date() : null
                ),
            };
        } catch (error: any) {
            logger.error('Stripe query failed', error);
            throw new IntegrationError('Failed to query Stripe transaction', 'stripe', error);
        }
    }

    validateWebhookSignature(payload: any, signature: string): boolean {
        try {
            if (!this.credentials?.webhook_secret) {
                logger.warn('Stripe webhook secret not configured');
                return false;
            }

            const expectedSignature = crypto
                .createHmac('sha256', this.credentials.webhook_secret)
                .update(JSON.stringify(payload))
                .digest('hex');

            return signature === expectedSignature;
        } catch (error) {
            logger.error('Stripe webhook validation failed', error as Error);
            return false;
        }
    }

    parseWebhookPayload(payload: any): {
        event: string;
        transactionId: string;
        status: string;
        data: any;
    } {
        return {
            event: payload.type,
            transactionId: payload.data?.object?.id || '',
            status: payload.data?.object?.status || '',
            data: payload.data?.object,
        };
    }

    /**
     * Map Stripe status to internal status
     */
    private mapStatus(stripeStatus: string): PaymentStatus {
        const statusMap: Record<string, PaymentStatus> = {
            'requires_payment_method': PaymentStatus.PENDING,
            'requires_confirmation': PaymentStatus.PENDING,
            'requires_action': PaymentStatus.PENDING,
            'processing': PaymentStatus.PROCESSING,
            'requires_capture': PaymentStatus.PROCESSING,
            'succeeded': PaymentStatus.APPROVED,
            'canceled': PaymentStatus.CANCELLED,
        };

        return statusMap[stripeStatus] || PaymentStatus.PENDING;
    }

    /**
     * Stripe API call helpers
     */
    private async createPaymentIntent(data: any): Promise<any> {
        const response = await axios.post(`${this.apiUrl}/payment_intents`,
            new URLSearchParams(data).toString(),
            {
                headers: {
                    'Authorization': `Bearer ${this.credentials.secret_key}`,
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
            }
        );
        return response.data;
    }

    private async retrievePaymentIntent(id: string): Promise<any> {
        const response = await axios.get(`${this.apiUrl}/payment_intents/${id}`, {
            headers: {
                'Authorization': `Bearer ${this.credentials.secret_key}`,
            },
        });
        return response.data;
    }

    private async createRefund(data: any): Promise<any> {
        const response = await axios.post(`${this.apiUrl}/refunds`,
            new URLSearchParams(data).toString(),
            {
                headers: {
                    'Authorization': `Bearer ${this.credentials.secret_key}`,
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
            }
        );
        return response.data;
    }
}
