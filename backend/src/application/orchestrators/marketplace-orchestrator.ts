/**
 * Marketplace Orchestrator
 * Manages product publishing, inventory sync, and order imports across marketplaces
 */

import { IMarketplaceAdapter, MarketplaceListing, MarketplaceOrder } from '../../domain/interfaces/marketplace.interface';
import { ProductModel, OrderModel } from '../../infrastructure/database/schemas';
import { ProductStatus } from '../../domain/models/product.model';
import { OrderStatus, OrderSource } from '../../domain/models/order.model';
import { cacheManager } from '../../infrastructure/cache/cache-manager';
import { retryEngine } from '../../infrastructure/resilience/retry-engine';
import { circuitBreakerManager } from '../../infrastructure/resilience/circuit-breaker';
import { queueManager, QueueName } from '../../infrastructure/queue/queue-manager';
import { createLogger } from '../../infrastructure/logging/logger';
import { IntegrationError } from '../../domain/errors';

const logger = createLogger('MarketplaceOrchestrator');

export class MarketplaceOrchestrator {
    private adapters = new Map<string, IMarketplaceAdapter>();

    /**
     * Register marketplace adapter
     */
    registerAdapter(adapter: IMarketplaceAdapter): void {
        this.adapters.set(adapter.getName(), adapter);
        logger.info(`Marketplace adapter registered: ${adapter.getName()}`);
    }

    /**
     * Publish product to marketplace
     */
    async publishProduct(sku: string, marketplaceName: string): Promise<{ listingId: string }> {
        const adapter = this.adapters.get(marketplaceName);
        if (!adapter) {
            throw new IntegrationError(`Marketplace ${marketplaceName} not found`, 'marketplace');
        }

        logger.info('Publishing product to marketplace', { sku, marketplace: marketplaceName });

        try {
            // Get product from database
            const product = await ProductModel.findOne({ sku });
            if (!product) {
                throw new IntegrationError(`Product not found: ${sku}`, 'marketplace');
            }

            // Build listing data
            const listing: MarketplaceListing = {
                sku: product.sku,
                title: product.name,
                description: product.description,
                price: product.price,
                stock: product.stock,
                images: product.images?.map(img => img.url) || [],
                category: product.category,
                brand: product.brand,
                dimensions: product.dimensions ? {
                    weight: product.dimensions.weight,
                    length: product.dimensions.length,
                    width: product.dimensions.width,
                    height: product.dimensions.height,
                } : undefined,
            };

            // Publish with retry and circuit breaker
            const circuitBreaker = circuitBreakerManager.getOrCreate(`marketplace:${marketplaceName}`);

            const result = await circuitBreaker.execute(async () => {
                return await retryEngine.execute(
                    () => adapter.publishProduct(listing),
                    `publish:${marketplaceName}:${sku}`
                );
            });

            // Update product with marketplace listing ID
            if (!product.marketplaceListings) {
                product.marketplaceListings = [];
            }

            const existingIndex = product.marketplaceListings.findIndex(
                (l: any) => l.marketplace === marketplaceName
            );

            if (existingIndex >= 0) {
                product.marketplaceListings[existingIndex].listingId = result.listingId;
                product.marketplaceListings[existingIndex].status = 'active';
            } else {
                product.marketplaceListings.push({
                    marketplace: marketplaceName,
                    listingId: result.listingId,
                    status: 'active',
                });
            }

            await product.save();

            logger.info('Product published to marketplace', {
                sku,
                marketplace: marketplaceName,
                listingId: result.listingId,
            });

            return { listingId: result.listingId };
        } catch (error) {
            logger.error('Failed to publish product to marketplace', error as Error, {
                sku,
                marketplace: marketplaceName,
            });
            throw error;
        }
    }

    /**
     * Update inventory across all marketplaces for a product
     */
    async updateInventory(sku: string, newStock: number): Promise<{ updated: number; errors: number }> {
        logger.info('Updating inventory across marketplaces', { sku, newStock });

        const product = await ProductModel.findOne({ sku });
        if (!product || !product.marketplaceListings || product.marketplaceListings.length === 0) {
            logger.warn('No marketplace listings found for product', { sku });
            return { updated: 0, errors: 0 };
        }

        let updated = 0;
        let errors = 0;

        for (const listing of product.marketplaceListings as any[]) {
            try {
                const adapter = this.adapters.get(listing.marketplace);
                if (!adapter) {
                    logger.warn(`Marketplace adapter not found: ${listing.marketplace}`);
                    errors++;
                    continue;
                }

                await adapter.updateInventory(listing.listingId, newStock);
                updated++;

                logger.info('Inventory updated on marketplace', {
                    sku,
                    marketplace: listing.marketplace,
                    listingId: listing.listingId,
                    newStock,
                });
            } catch (error) {
                logger.error('Failed to update inventory on marketplace', error as Error, {
                    sku,
                    marketplace: listing.marketplace,
                });
                errors++;
            }
        }

        return { updated, errors };
    }

    /**
     * Import orders from all marketplaces
     */
    async importOrders(marketplaceName?: string): Promise<{ imported: number; errors: number }> {
        logger.info('Importing orders from marketplaces', { marketplace: marketplaceName });

        const adaptersToProcess = marketplaceName
            ? [this.adapters.get(marketplaceName)]
            : Array.from(this.adapters.values());

        let imported = 0;
        let errors = 0;

        for (const adapter of adaptersToProcess) {
            if (!adapter) continue;

            try {
                const orders = await adapter.getOrders();

                for (const marketplaceOrder of orders) {
                    try {
                        // Check if order already exists
                        const existing = await OrderModel.findOne({
                            'metadata.marketplaceOrderId': marketplaceOrder.orderId,
                            source: adapter.getName() as OrderSource,
                        });

                        if (existing) {
                            logger.debug('Order already imported', {
                                marketplaceOrderId: marketplaceOrder.orderId,
                                marketplace: adapter.getName(),
                            });
                            continue;
                        }

                        // Create new order
                        const newOrder = new OrderModel({
                            orderNumber: `MP-${marketplaceOrder.orderId}`,
                            source: adapter.getName(),
                            customer: marketplaceOrder.customer,
                            items: marketplaceOrder.items,
                            total: marketplaceOrder.total,
                            status: this.mapMarketplaceStatus(marketplaceOrder.status),
                            metadata: {
                                marketplaceOrderId: marketplaceOrder.orderId,
                                marketplaceName: adapter.getName(),
                            },
                        });

                        await newOrder.save();
                        imported++;

                        logger.info('Order imported from marketplace', {
                            marketplaceOrderId: marketplaceOrder.orderId,
                            marketplace: adapter.getName(),
                            orderId: newOrder._id,
                        });
                    } catch (error) {
                        logger.error('Failed to import order', error as Error, {
                            marketplaceOrderId: marketplaceOrder.orderId,
                        });
                        errors++;
                    }
                }
            } catch (error) {
                logger.error('Failed to fetch orders from marketplace', error as Error, {
                    marketplace: adapter?.getName(),
                });
                errors++;
            }
        }

        logger.info('Order import completed', { imported, errors });
        return { imported, errors };
    }

    /**
     * Sync all products to marketplace
     */
    async syncAllProducts(marketplaceName: string): Promise<{ published: number; errors: number }> {
        logger.info('Syncing all products to marketplace', { marketplace: marketplaceName });

        const products = await ProductModel.find({
            status: ProductStatus.ACTIVE,
            stock: { $gt: 0 },
        });

        let published = 0;
        let errors = 0;

        for (const product of products) {
            try {
                // Check if already published
                const hasListing = product.marketplaceListings?.some(
                    (l: any) => l.marketplace === marketplaceName && l.status === 'active'
                );

                if (!hasListing) {
                    await this.publishProduct(product.sku, marketplaceName);
                    published++;

                    // Delay to avoid rate limiting
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
            } catch (error) {
                logger.error('Failed to publish product', error as Error, {
                    sku: product.sku,
                });
                errors++;
            }
        }

        return { published, errors };
    }

    /**
     * Map marketplace-specific status to internal status
     */
    private mapMarketplaceStatus(marketplaceStatus: string): OrderStatus {
        const statusMap: Record<string, OrderStatus> = {
            'pending': OrderStatus.PENDING,
            'paid': OrderStatus.PAID,
            'processing': OrderStatus.PROCESSING,
            'shipped': OrderStatus.SHIPPED,
            'delivered': OrderStatus.DELIVERED,
            'cancelled': OrderStatus.CANCELLED,
        };

        return statusMap[marketplaceStatus.toLowerCase()] || OrderStatus.PENDING;
    }

    /**
     * Get all registered adapters
     */
    getAdapters(): Map<string, IMarketplaceAdapter> {
        return this.adapters;
    }
}

// Export singleton instance
export const marketplaceOrchestrator = new MarketplaceOrchestrator();
