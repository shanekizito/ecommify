/**
 * MongoDB Schemas for all domain models
 */

import mongoose, { Schema, Document } from 'mongoose';

// Payment Schema
export interface PaymentDocument extends Document {
    orderId: string;
    gateway: string;
    gatewayTransactionId?: string;
    amount: number;
    currency: string;
    status: string;
    method: string;
    customerEmail: string;
    metadata: Record<string, any>;
    paidAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const PaymentSchema = new Schema<PaymentDocument>(
    {
        orderId: { type: String, required: true, index: true },
        gateway: { type: String, required: true },
        gatewayTransactionId: { type: String, index: true, sparse: true },
        amount: { type: Number, required: true },
        currency: { type: String, required: true, default: 'BRL' },
        status: { type: String, required: true, enum: ['pending', 'processing', 'approved', 'declined', 'refunded', 'partially_refunded', 'cancelled'] },
        method: { type: String, required: true },
        customerEmail: { type: String, required: true },
        metadata: { type: Schema.Types.Mixed, default: {} },
        paidAt: { type: Date },
    },
    { timestamps: true }
);

export const PaymentModel = mongoose.model<PaymentDocument>('Payment', PaymentSchema);

// Order Schema
export interface OrderDocument extends Document {
    orderNumber: string;
    source: string;
    externalOrderId?: string;
    customer: {
        name: string;
        email: string;
        phone: string;
        document: string;
    };
    items: Array<{
        productId: string;
        sku: string;
        name: string;
        quantity: number;
        unitPrice: number;
        totalPrice: number;
    }>;
    subtotal: number;
    shippingCost: number;
    total: number;
    status: string;
    shippingAddress: Record<string, any>;
    paymentId?: string;
    shipmentId?: string;
    erpOrderId?: string;
    metadata: Record<string, any>;
    createdAt: Date;
    updatedAt: Date;
}

const OrderSchema = new Schema<OrderDocument>(
    {
        orderNumber: { type: String, required: true, unique: true },
        source: { type: String, required: true, enum: ['direct', 'mercado_livre', 'shopee'] },
        externalOrderId: { type: String, index: true, sparse: true, unique: true },
        customer: {
            name: { type: String, required: true },
            email: { type: String, required: true },
            phone: { type: String, required: true },
            document: { type: String, required: true },
        },
        items: [
            {
                productId: { type: String, required: true },
                sku: { type: String, required: true },
                name: { type: String, required: true },
                quantity: { type: Number, required: true },
                unitPrice: { type: Number, required: true },
                totalPrice: { type: Number, required: true },
            },
        ],
        subtotal: { type: Number, required: true },
        shippingCost: { type: Number, required: true },
        total: { type: Number, required: true },
        status: { type: String, required: true, enum: ['pending', 'payment_pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'] },
        shippingAddress: { type: Schema.Types.Mixed, required: true },
        paymentId: { type: String, index: true },
        shipmentId: { type: String, index: true },
        erpOrderId: { type: String, index: true },
        metadata: { type: Schema.Types.Mixed, default: {} },
    },
    { timestamps: true }
);

export const OrderModel = mongoose.model<OrderDocument>('Order', OrderSchema);

// Product Schema
export interface ProductDocument extends Document {
    sku: string;
    name: string;
    description: string;
    price: number;
    costPrice: number;
    stock: number;
    dimensions?: {
        length: number;
        width: number;
        height: number;
        weight: number;
    };
    images: Array<{ url: string; order: number; alt?: string }>;
    category: string;
    brand: string;
    status: string;
    erpId?: string;
    metadata: Record<string, any>;
    createdAt: Date;
    updatedAt: Date;
}

const ProductSchema = new Schema<ProductDocument>(
    {
        sku: { type: String, required: true, unique: true },
        name: { type: String, required: true },
        description: { type: String, required: true },
        price: { type: Number, required: true },
        costPrice: { type: Number, required: true },
        stock: { type: Number, required: true, default: 0 },
        dimensions: {
            length: Number,
            width: Number,
            height: Number,
            weight: Number,
        },
        images: [{
            url: String,
            order: Number,
            alt: String,
        }],
        category: { type: String, required: true },
        brand: { type: String, required: true },
        status: { type: String, required: true, enum: ['active', 'inactive', 'out_of_stock', 'discontinued'], default: 'active' },
        erpId: { type: String, index: true, sparse: true },
        metadata: { type: Schema.Types.Mixed, default: {} },
    },
    { timestamps: true }
);

ProductSchema.index({ name: 'text', description: 'text' });

export const ProductModel = mongoose.model<ProductDocument>('Product', ProductSchema);

// Shipment Schema
export interface ShipmentDocument extends Document {
    orderId: string;
    carrier: string;
    trackingCode?: string;
    status: string;
    origin: Record<string, any>;
    destination: Record<string, any>;
    dimensions: {
        length: number;
        width: number;
        height: number;
        weight: number;
    };
    shippingCost: number;
    estimatedDeliveryDays: number;
    labelUrl?: string;
    deliveredAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const ShipmentSchema = new Schema<ShipmentDocument>(
    {
        orderId: { type: String, required: true, index: true },
        carrier: { type: String, required: true },
        trackingCode: { type: String, index: true, sparse: true },
        status: { type: String, required: true, enum: ['pending', 'label_generated', 'in_transit', 'out_for_delivery', 'delivered', 'failed', 'returned'] },
        origin: { type: Schema.Types.Mixed, required: true },
        destination: { type: Schema.Types.Mixed, required: true },
        dimensions: {
            length: { type: Number, required: true },
            width: { type: Number, required: true },
            height: { type: Number, required: true },
            weight: { type: Number, required: true },
        },
        shippingCost: { type: Number, required: true },
        estimatedDeliveryDays: { type: Number, required: true },
        labelUrl: String,
        deliveredAt: Date,
    },
    { timestamps: true }
);

export const ShipmentModel = mongoose.model<ShipmentDocument>('Shipment', ShipmentSchema);

// MarketplaceItem Schema
export interface MarketplaceItemDocument extends Document {
    productId: string;
    marketplace: string;
    marketplaceItemId: string;
    title: string;
    description: string;
    price: number;
    stock: number;
    status: string;
    url?: string;
    categoryId: string;
    images: string[];
    attributes: Record<string, any>;
    lastSyncedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const MarketplaceItemSchema = new Schema<MarketplaceItemDocument>(
    {
        productId: { type: String, required: true, index: true },
        marketplace: { type: String, required: true, enum: ['mercado_livre', 'shopee'] },
        marketplaceItemId: { type: String, required: true },
        title: { type: String, required: true },
        description: { type: String, required: true },
        price: { type: Number, required: true },
        stock: { type: Number, required: true },
        status: { type: String, required: true, enum: ['draft', 'pending', 'active', 'paused', 'inactive', 'closed'] },
        url: String,
        categoryId: { type: String, required: true },
        images: [String],
        attributes: { type: Schema.Types.Mixed, default: {} },
        lastSyncedAt: Date,
    },
    { timestamps: true }
);

MarketplaceItemSchema.index({ productId: 1, marketplace: 1 }, { unique: true });
MarketplaceItemSchema.index({ marketplaceItemId: 1, marketplace: 1 }, { unique: true });

export const MarketplaceItemModel = mongoose.model<MarketplaceItemDocument>('MarketplaceItem', MarketplaceItemSchema);
