/**
 * Payment Gateway Adapter Interface
 * All payment gateway adapters must implement this interface
 */

import { PaymentRequest, PaymentResult, RefundRequest, RefundResult } from '../../domain/models/payment.model';

export interface IPaymentGatewayAdapter {
    /**
     * Process a payment transaction
     */
    processPayment(request: PaymentRequest): Promise<PaymentResult>;

    /**
     * Refund a payment
     */
    refund(request: RefundRequest): Promise<RefundResult>;

    /**
     * Query transaction status
     */
    queryTransaction(transactionId: string): Promise<PaymentResult>;

    /**
     * Validate webhook signature
     */
    validateWebhookSignature(payload: any, signature: string): boolean;

    /**
     * Parse webhook payload into unified format
     */
    parseWebhookPayload(payload: any): {
        event: string;
        transactionId: string;
        status: string;
        data: any;
    };

    /**
     * Get adapter name
     */
    getName(): string;
}
