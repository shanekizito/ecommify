/**
 * Marketplace Adapter Interface
 */

import { PublishProductRequest, MarketplaceOrderImport } from '../../domain/models/marketplace-item.model';

export interface IMarketplaceAdapter {
    /**
     * Publish product to marketplace
     */
    publishProduct(request: PublishProductRequest): Promise<{
        marketplaceItemId: string;
        url: string;
        status: string;
    }>;

    /**
     * Update product inventory
     */
    updateInventory(marketplaceItemId: string, stock: number): Promise<void>;

    /**
     * Update product price
     */
    updatePrice(marketplaceItemId: string, price: number): Promise<void>;

    /**
     * Fetch new orders
     */
    fetchOrders(since?: Date): Promise<MarketplaceOrderImport[]>;

    /**
     * Update order status
     */
    updateOrderStatus(externalOrderId: string, status: string): Promise<void>;

    /**
     * Get adapter name
     */
    getName(): string;
}
