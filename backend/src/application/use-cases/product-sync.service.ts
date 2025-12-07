/**
 * Product Sync Service
 * Handles bidirectional product synchronization between ERP and e-commerce
 */

import { BlingAdapter } from '../../infrastructure/adapters/erp/bling-adapter';
import { ProductModel } from '../../infrastructure/database/schemas';
import { ProductStatus } from '../../domain/models/product.model';
import { Money, Dimensions } from '../../domain/models/value-objects';
import { createLogger } from '../../infrastructure/logging/logger';

const logger = createLogger('ProductSyncService');

export class ProductSyncService {
    private erpAdapter: BlingAdapter;

    constructor() {
        this.erpAdapter = new BlingAdapter();
    }

    async initialize(): Promise<void> {
        await this.erpAdapter.initialize();
    }

    /**
     * Sync products from ERP to local database
     */
    async syncFromERP(since?: Date): Promise<{ created: number; updated: number; errors: number }> {
        logger.info('Starting product sync from ERP', { since });

        try {
            const products = await this.erpAdapter.fetchProducts(since);

            let created = 0;
            let updated = 0;
            let errors = 0;

            for (const productData of products) {
                try {
                    // Check if product exists
                    const existing = await ProductModel.findOne({ sku: productData.sku });

                    if (existing) {
                        // Update existing product
                        existing.name = productData.name;
                        existing.description = productData.description;
                        existing.price = productData.price;
                        existing.costPrice = productData.costPrice;
                        existing.stock = productData.stock;

                        if (productData.weight && productData.length && productData.width && productData.height) {
                            existing.dimensions = {
                                weight: productData.weight,
                                length: productData.length,
                                width: productData.width,
                                height: productData.height,
                            };
                        }

                        if (productData.images && productData.images.length > 0) {
                            existing.images = productData.images.map((url, index) => ({
                                url,
                                order: index,
                            }));
                        }

                        if (productData.category) existing.category = productData.category;
                        if (productData.brand) existing.brand = productData.brand;

                        // Update status based on stock
                        existing.status = productData.stock > 0 ? ProductStatus.ACTIVE : ProductStatus.OUT_OF_STOCK;

                        await existing.save();
                        updated++;
                    } else {
                        // Create new product
                        const newProduct = new ProductModel({
                            sku: productData.sku,
                            name: productData.name,
                            description: productData.description,
                            price: productData.price,
                            costPrice: productData.costPrice,
                            stock: productData.stock,
                            dimensions: productData.weight && productData.length && productData.width && productData.height ? {
                                weight: productData.weight,
                                length: productData.length,
                                width: productData.width,
                                height: productData.height,
                            } : undefined,
                            images: productData.images?.map((url, index) => ({
                                url,
                                order: index,
                            })) || [],
                            category: productData.category || 'Uncategorized',
                            brand: productData.brand || 'Unknown',
                            status: productData.stock > 0 ? ProductStatus.ACTIVE : ProductStatus.OUT_OF_STOCK,
                            metadata: {},
                        });

                        await newProduct.save();
                        created++;
                    }
                } catch (error) {
                    logger.error('Failed to sync product', error as Error, {
                        sku: productData.sku,
                    });
                    errors++;
                }
            }

            logger.info('Product sync from ERP completed', { created, updated, errors });
            return { created, updated, errors };
        } catch (error) {
            logger.error('Product sync from ERP failed', error as Error);
            throw error;
        }
    }

    /**
     * Sync inventory levels from ERP
     */
    async syncInventory(): Promise<{ updated: number; errors: number }> {
        logger.info('Starting inventory sync from ERP');

        try {
            // Get all active products
            const products = await ProductModel.find({
                status: { $in: [ProductStatus.ACTIVE, ProductStatus.OUT_OF_STOCK] },
            });

            const skus = products.map(p => p.sku);

            if (skus.length === 0) {
                logger.info('No products to sync inventory');
                return { updated: 0, errors: 0 };
            }

            // Fetch stock levels from ERP
            const stockLevels = await this.erpAdapter.fetchStock(skus);

            let updated = 0;
            let errors = 0;

            for (const product of products) {
                try {
                    const erpStock = stockLevels[product.sku];

                    if (erpStock !== undefined && erpStock !== product.stock) {
                        product.stock = erpStock;
                        product.status = erpStock > 0 ? ProductStatus.ACTIVE : ProductStatus.OUT_OF_STOCK;
                        await product.save();
                        updated++;

                        logger.debug('Inventory updated', {
                            sku: product.sku,
                            newStock: erpStock,
                        });
                    }
                } catch (error) {
                    logger.error('Failed to update inventory', error as Error, {
                        sku: product.sku,
                    });
                    errors++;
                }
            }

            logger.info('Inventory sync completed', { updated, errors });
            return { updated, errors };
        } catch (error) {
            logger.error('Inventory sync failed', error as Error);
            throw error;
        }
    }
}

// Export singleton instance
export const productSyncService = new ProductSyncService();
