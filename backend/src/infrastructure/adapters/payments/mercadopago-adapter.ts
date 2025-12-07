/**
 * Mercado Pago Payment Gateway Adapter
 */

import axios from 'axios';
import crypto from 'crypto';
import { IPaymentGatewayAdapter } from '../../../domain/interfaces/payment-gateway.interface';
import { Payment, PaymentRequest, PaymentResult, RefundRequest, RefundResult, PaymentStatus, PaymentMethod } from '../../../domain/models/payment.model';
import { Money } from '../../../domain/models/value-objects';
import { credentialStore } from '../../../infrastructure/security/credential-store';
import { createLogger } from '../../../infrastructure/logging/logger';
import { IntegrationError } from '../../../domain/errors';

const logger = createLogger('MercadoPagoAdapter');

export class MercadoPagoAdapter implements IPaymentGatewayAdapter {
    private apiUrl = 'https://api.mercadopago.com/v1';
    private credentials: any = null;

    async initialize(): Promise<void> {
        this.credentials = await credentialStore.getCredentials('mercadopago');
        if (!this.credentials?.access_token) {
            throw new Error('Mercado Pago credentials not found');
        }
    }

    getName(): string {
        return 'mercadopago';
    }

    async processPayment(request: PaymentRequest): Promise<PaymentResult> {
        try {
            if (!this.credentials) await this.initialize();

            // Create payment based on method
            let payment;

            if (request.method === PaymentMethod.PIX) {
                payment = await this.createPixPayment(request);
            } else if (request.method === PaymentMethod.BOLETO) {
                payment = await this.createBoletoPayment(request);
            } else {
                payment = await this.createCardPayment(request);
            }

            logger.info('Mercado Pago payment created', {
                paymentId: payment.id,
                orderId: request.orderId,
                method: request.method,
            });

            return {
                success: payment.status === 'approved',
                transactionId: payment.id.toString(),
                payment: new Payment(
                    payment.id.toString(),
                    request.orderId,
                    'mercadopago',
                    payment.id.toString(),
                    request.amount,
                    this.mapStatus(payment.status),
                    request.method,
                    request.customerEmail,
                    {
                        ...request.metadata,
                        pixQrCode: payment.point_of_interaction?.transaction_data?.qr_code,
                        pixQrCodeBase64: payment.point_of_interaction?.transaction_data?.qr_code_base64,
                        boletoUrl: payment.transaction_details?.external_resource_url,
                    },
                    new Date(payment.date_created),
                    new Date(),
                    payment.status === 'approved' ? new Date() : null
                ),
                providerResponse: payment,
            };
        } catch (error: any) {
            logger.error('Mercado Pago payment failed', error);

            return {
                success: false,
                error: error.response?.data?.message || error.message,
                providerResponse: error.response?.data,
            };
        }
    }

    async refund(request: RefundRequest): Promise<RefundResult> {
        try {
            if (!this.credentials) await this.initialize();

            const refundData: any = {};

            if (request.amount) {
                refundData.amount = request.amount.amount;
            }

            const refund = await this.createRefund(request.paymentId, refundData);

            logger.info('Mercado Pago refund created', {
                refundId: refund.id,
                paymentId: request.paymentId,
            });

            return {
                success: refund.status === 'approved',
                refundId: refund.id.toString(),
                amount: request.amount || new Money(refund.amount, 'BRL'),
            };
        } catch (error: any) {
            logger.error('Mercado Pago refund failed', error);

            return {
                success: false,
                error: error.response?.data?.message || error.message,
            };
        }
    }

    async queryTransaction(transactionId: string): Promise<PaymentResult> {
        try {
            if (!this.credentials) await this.initialize();

            const payment = await this.getPayment(transactionId);

            return {
                success: payment.status === 'approved',
                transactionId: payment.id.toString(),
                payment: new Payment(
                    payment.id.toString(),
                    payment.external_reference || '',
                    'mercadopago',
                    payment.id.toString(),
                    new Money(payment.transaction_amount, payment.currency_id),
                    this.mapStatus(payment.status),
                    this.mapPaymentMethod(payment.payment_type_id),
                    payment.payer?.email || '',
                    payment.metadata,
                    new Date(payment.date_created),
                    new Date(),
                    payment.status === 'approved' ? new Date(payment.date_approved) : null
                ),
            };
        } catch (error: any) {
            logger.error('Mercado Pago query failed', error);
            throw new IntegrationError('Failed to query Mercado Pago transaction', 'mercadopago', error);
        }
    }

    validateWebhookSignature(payload: any, signature: string): boolean {
        try {
            if (!this.credentials?.webhook_secret) {
                logger.warn('Mercado Pago webhook secret not configured');
                return false;
            }

            // Mercado Pago uses HMAC-SHA256
            const expectedSignature = crypto
                .createHmac('sha256', this.credentials.webhook_secret)
                .update(JSON.stringify(payload))
                .digest('hex');

            return signature === expectedSignature;
        } catch (error) {
            logger.error('Mercado Pago webhook validation failed', error as Error);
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
            event: payload.action || payload.type,
            transactionId: payload.data?.id || '',
            status: payload.data?.status || '',
            data: payload.data,
        };
    }

    /**
     * Create PIX payment
     */
    private async createPixPayment(request: PaymentRequest): Promise<any> {
        const paymentData = {
            transaction_amount: request.amount.amount,
            description: `Order ${request.orderId}`,
            payment_method_id: 'pix',
            payer: {
                email: request.customerEmail,
                first_name: request.customerName.split(' ')[0],
                last_name: request.customerName.split(' ').slice(1).join(' '),
                identification: {
                    type: 'CPF',
                    number: request.customerDocument,
                },
            },
            external_reference: request.orderId,
            metadata: request.metadata,
        };

        return await this.createPayment(paymentData);
    }

    /**
     * Create Boleto payment
     */
    private async createBoletoPayment(request: PaymentRequest): Promise<any> {
        const paymentData = {
            transaction_amount: request.amount.amount,
            description: `Order ${request.orderId}`,
            payment_method_id: 'bolbradesco',
            payer: {
                email: request.customerEmail,
                first_name: request.customerName.split(' ')[0],
                last_name: request.customerName.split(' ').slice(1).join(' '),
                identification: {
                    type: 'CPF',
                    number: request.customerDocument,
                },
            },
            external_reference: request.orderId,
            metadata: request.metadata,
        };

        return await this.createPayment(paymentData);
    }

    /**
     * Create card payment
     */
    private async createCardPayment(request: PaymentRequest): Promise<any> {
        const paymentData = {
            transaction_amount: request.amount.amount,
            description: `Order ${request.orderId}`,
            payment_method_id: 'visa', // This should come from tokenization
            payer: {
                email: request.customerEmail,
            },
            external_reference: request.orderId,
            metadata: request.metadata,
        };

        return await this.createPayment(paymentData);
    }

    /**
     * Map Mercado Pago status to internal status
     */
    private mapStatus(mpStatus: string): PaymentStatus {
        const statusMap: Record<string, PaymentStatus> = {
            'pending': PaymentStatus.PENDING,
            'in_process': PaymentStatus.PROCESSING,
            'approved': PaymentStatus.APPROVED,
            'rejected': PaymentStatus.DECLINED,
            'refunded': PaymentStatus.REFUNDED,
            'cancelled': PaymentStatus.CANCELLED,
            'charged_back': PaymentStatus.REFUNDED,
        };

        return statusMap[mpStatus] || PaymentStatus.PENDING;
    }

    /**
     * Map Mercado Pago payment type to internal method
     */
    private mapPaymentMethod(paymentType: string): PaymentMethod {
        const methodMap: Record<string, PaymentMethod> = {
            'credit_card': PaymentMethod.CREDIT_CARD,
            'debit_card': PaymentMethod.DEBIT_CARD,
            'ticket': PaymentMethod.BOLETO,
            'bank_transfer': PaymentMethod.PIX,
        };

        return methodMap[paymentType] || PaymentMethod.CREDIT_CARD;
    }

    /**
     * Mercado Pago API helpers
     */
    private async createPayment(data: any): Promise<any> {
        const response = await axios.post(`${this.apiUrl}/payments`, data, {
            headers: {
                'Authorization': `Bearer ${this.credentials.access_token}`,
                'Content-Type': 'application/json',
            },
        });
        return response.data;
    }

    private async getPayment(id: string): Promise<any> {
        const response = await axios.get(`${this.apiUrl}/payments/${id}`, {
            headers: {
                'Authorization': `Bearer ${this.credentials.access_token}`,
            },
        });
        return response.data;
    }

    private async createRefund(paymentId: string, data: any): Promise<any> {
        const response = await axios.post(`${this.apiUrl}/payments/${paymentId}/refunds`, data, {
            headers: {
                'Authorization': `Bearer ${this.credentials.access_token}`,
                'Content-Type': 'application/json',
            },
        });
        return response.data;
    }
}
