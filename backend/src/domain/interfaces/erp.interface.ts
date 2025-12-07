/**
 * ERP Adapter Interface - Bidirectional Sync
 */

import { ProductSyncData } from '../../domain/models/product.model';

export interface ERPOrder {
    externalId: string;
    items: Array<{
        sku: string;
        quantity: number;
        price: number;
    }>;
    customer: {
        name: string;
        email: string;
        document: string;
    };
    total: number;
}

export interface ERPInvoice {
    orderId: string;
    invoiceNumber: string;
    invoiceKey: string;
    pdfUrl: string;
    issuedAt: Date;
}

export interface IERPAdapter {
    /**
     * Sync products from ERP
     */
    fetchProducts(since?: Date): Promise<ProductSyncData[]>;

    /**
     * Create order in ERP
     */
    createOrder(order: ERPOrder): Promise<{ externalId: string }>;

    /**
     * Fetch invoices
     */
    fetchInvoices(orderIds: string[]): Promise<ERPInvoice[]>;

    /**
     * Update stock in ERP
     */
    updateStock(sku: string, quantity: number): Promise<void>;

    /**
     * Fetch stock levels
     */
    fetchStock(skus: string[]): Promise<Record<string, number>>;

    /**
     * Get adapter name
     */
    getName(): string;
}
