/**
 * Order Sync Service  
 * Handles synchronization of orders to ERP
 */

import { BlingAdapter } from '../../infrastructure/adapters/erp/bling-adapter';
import { OrderModel } from '../../infrastructure/database/schemas';
import { OrderStatus } from '../../domain/models/order.model';
import { createLogger } from '../../infrastructure/logging/logger';

const logger = createLogger('OrderSyncService');

export class OrderSyncService {
    private erpAdapter: BlingAdapter;

    constructor() {
        this.erpAdapter = new BlingAdapter();
    }

    async initialize(): Promise<void> {
        await this.erpAdapter.initialize();
    }

    /**
     * Sync orders to ERP (one-way: E-commerce → ERP)
     */
    async syncToERP(): Promise<{ synced: number; errors: number }> {
        logger.info('Starting order sync to ERP');

        try {
            // Find orders that need to be synced (paid but not yet synced to ERP)
            const orders = await OrderModel.find({
                status: { $in: [OrderStatus.PAID, OrderStatus.PROCESSING] },
                erpOrderId: { $exists: false },
            }).limit(50); // Process in batches

            logger.info(`Found ${orders.length} orders to sync to ERP`);

            let synced = 0;
            let errors = 0;

            for (const order of orders) {
                try {
                    // Create order in ERP
                    const result = await this.erpAdapter.createOrder({
                        externalId: order.orderNumber,
                        customer: {
                            name: order.customer.name,
                            email: order.customer.email,
                            document: order.customer.document,
                        },
                        items: order.items.map(item => ({
                            sku: item.sku,
                            quantity: item.quantity,
                            price: item.unitPrice,
                        })),
                        total: order.total,
                    });

                    // Update order with ERP ID
                    order.erpOrderId = result.externalId;
                    await order.save();

                    synced++;
                    logger.info('Order synced to ERP', {
                        orderNumber: order.orderNumber,
                        erpOrderId: result.externalId,
                    });

                    // Small delay to avoid rate limiting
                    await new Promise(resolve => setTimeout(resolve, 500));
                } catch (error) {
                    logger.error('Failed to sync order to ERP', error as Error, {
                        orderNumber: order.orderNumber,
                    });
                    errors++;
                }
            }

            logger.info('Order sync to ERP completed', { synced, errors });
            return { synced, errors };
        } catch (error) {
            logger.error('Order sync to ERP failed', error as Error);
            throw error;
        }
    }

    /**
     * Fetch invoices for orders
     */
    async fetchInvoices(): Promise<{ fetched: number; errors: number }> {
        logger.info('Starting invoice fetch from ERP');

        try {
            // Find orders with ERP ID but no invoice metadata
            const orders = await OrderModel.find({
                erpOrderId: { $exists: true, $ne: null },
                'metadata.invoice': { $exists: false },
            }).limit(20); // Process in batches

            if (orders.length === 0) {
                logger.info('No orders waiting for invoices');
                return { fetched: 0, errors: 0 };
            }

            const erpOrderIds = orders.map(o => o.erpOrderId as string);
            const invoices = await this.erpAdapter.fetchInvoices(erpOrderIds);

            let fetched = 0;
            let errors = 0;

            for (const invoice of invoices) {
                try {
                    const order = orders.find(o => o.erpOrderId === invoice.orderId);
                    if (order) {
                        if (!order.metadata) order.metadata = {};
                        order.metadata.invoice = {
                            number: invoice.invoiceNumber,
                            key: invoice.invoiceKey,
                            pdfUrl: invoice.pdfUrl,
                            issuedAt: invoice.issuedAt,
                        };
                        await order.save();
                        fetched++;

                        logger.info('Invoice fetched for order', {
                            orderNumber: order.orderNumber,
                            invoiceNumber: invoice.invoiceNumber,
                        });
                    }
                } catch (error) {
                    logger.error('Failed to save invoice', error as Error);
                    errors++;
                }
            }

            logger.info('Invoice fetch completed', { fetched, errors });
            return { fetched, errors };
        } catch (error) {
            logger.error('Invoice fetch failed', error as Error);
            throw error;
        }
    }
}

// Export singleton instance
export const orderSyncService = new OrderSyncService();
