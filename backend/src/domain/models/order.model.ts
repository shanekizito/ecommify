import { Money, Address } from './value-objects';

export enum OrderStatus {
    PENDING = 'pending',
    PAYMENT_PENDING = 'payment_pending',
    PAID = 'paid',
    PROCESSING = 'processing',
    SHIPPED = 'shipped',
    DELIVERED = 'delivered',
    CANCELLED = 'cancelled',
    REFUNDED = 'refunded',
}

export enum OrderSource {
    DIRECT = 'direct',
    MERCADO_LIVRE = 'mercado_livre',
    SHOPEE = 'shopee',
}

export interface OrderItem {
    productId: string;
    sku: string;
    name: string;
    quantity: number;
    unitPrice: Money;
    totalPrice: Money;
}

export interface Customer {
    name: string;
    email: string;
    phone: string;
    document: string; // CPF/CNPJ
}

export class Order {
    constructor(
        public readonly id: string,
        public readonly orderNumber: string,
        public readonly source: OrderSource,
        public readonly externalOrderId: string | null, // Marketplace order ID
        public readonly customer: Customer,
        public readonly items: OrderItem[],
        public readonly subtotal: Money,
        public readonly shippingCost: Money,
        public readonly total: Money,
        public readonly status: OrderStatus,
        public readonly shippingAddress: Address,
        public readonly paymentId: string | null,
        public readonly shipmentId: string | null,
        public readonly erpOrderId: string | null, // Bling order ID
        public readonly metadata: Record<string, any>,
        public readonly createdAt: Date,
        public readonly updatedAt: Date
    ) { }

    public isPaid(): boolean {
        return [OrderStatus.PAID, OrderStatus.PROCESSING, OrderStatus.SHIPPED, OrderStatus.DELIVERED].includes(
            this.status
        );
    }

    public canCancel(): boolean {
        return [OrderStatus.PENDING, OrderStatus.PAYMENT_PENDING, OrderStatus.PAID].includes(this.status);
    }

    public canShip(): boolean {
        return this.status === OrderStatus.PAID || this.status === OrderStatus.PROCESSING;
    }

    public toJSON() {
        return {
            id: this.id,
            orderNumber: this.orderNumber,
            source: this.source,
            externalOrderId: this.externalOrderId,
            customer: this.customer,
            items: this.items.map(item => ({
                ...item,
                unitPrice: item.unitPrice.toJSON(),
                totalPrice: item.totalPrice.toJSON(),
            })),
            subtotal: this.subtotal.toJSON(),
            shippingCost: this.shippingCost.toJSON(),
            total: this.total.toJSON(),
            status: this.status,
            shippingAddress: this.shippingAddress.toJSON(),
            paymentId: this.paymentId,
            shipmentId: this.shipmentId,
            erpOrderId: this.erpOrderId,
            metadata: this.metadata,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
        };
    }
}
