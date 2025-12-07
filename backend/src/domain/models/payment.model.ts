import { Money } from './value-objects';

export enum PaymentStatus {
    PENDING = 'pending',
    PROCESSING = 'processing',
    APPROVED = 'approved',
    DECLINED = 'declined',
    REFUNDED = 'refunded',
    PARTIALLY_REFUNDED = 'partially_refunded',
    CANCELLED = 'cancelled',
}

export enum PaymentMethod {
    CREDIT_CARD = 'credit_card',
    DEBIT_CARD = 'debit_card',
    BOLETO = 'boleto',
    PIX = 'pix',
    PAYPAL = 'paypal',
    BANK_TRANSFER = 'bank_transfer',
}

export interface PaymentMetadata {
    [key: string]: any;
}

export class Payment {
    constructor(
        public readonly id: string,
        public readonly orderId: string,
        public readonly gateway: string,
        public readonly gatewayTransactionId: string | null,
        public readonly amount: Money,
        public readonly status: PaymentStatus,
        public readonly method: PaymentMethod,
        public readonly customerEmail: string,
        public readonly metadata: PaymentMetadata,
        public readonly createdAt: Date,
        public readonly updatedAt: Date,
        public readonly paidAt: Date | null = null
    ) { }

    public isPaid(): boolean {
        return this.status === PaymentStatus.APPROVED;
    }

    public canRefund(): boolean {
        return this.status === PaymentStatus.APPROVED;
    }

    public toJSON() {
        return {
            id: this.id,
            orderId: this.orderId,
            gateway: this.gateway,
            gatewayTransactionId: this.gatewayTransactionId,
            amount: this.amount.toJSON(),
            status: this.status,
            method: this.method,
            customerEmail: this.customerEmail,
            metadata: this.metadata,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
            paidAt: this.paidAt,
        };
    }
}

export interface PaymentRequest {
    orderId: string;
    amount: Money;
    method: PaymentMethod;
    customerEmail: string;
    customerName: string;
    customerDocument: string; // CPF/CNPJ
    metadata?: PaymentMetadata;
}

export interface PaymentResult {
    success: boolean;
    transactionId?: string;
    payment?: Payment;
    error?: string;
    providerResponse?: any;
}

export interface RefundRequest {
    paymentId: string;
    amount?: Money; // Partial refund if specified
    reason?: string;
}

export interface RefundResult {
    success: boolean;
    refundId?: string;
    amount?: Money;
    error?: string;
}
