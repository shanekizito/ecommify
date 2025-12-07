/**
 * Shopee Marketplace Adapter
 * Growing e-commerce platform in Brazil and LATAM
 */

import axios from 'axios';
import crypto from 'crypto';
import { IMarketplaceAdapter, MarketplaceListing, MarketplaceOrder } from '../../../domain/interfaces/marketplace.interface';
import { credentialStore } from '../../../infrastructure/security/credential-store';
import { createLogger } from '../../../infrastructure/logging/logger';
import { IntegrationError } from '../../../domain/errors';

const logger = createLogger('ShopeeAdapter');

export class ShopeeAdapter implements IMarketplaceAdapter {
    private apiUrl = 'https://partner.shopeemobile.com/api/v2';
    private credentials: any = null;

    async initialize(): Promise<void> {
        this.credentials = await credentialStore.getCredentials('shopee');
        if (!this.credentials?.partner_id || !this.credentials?.partner_key) {
            throw new Error('Shopee credentials not found');
        }
    }

    getName(): string {
        return 'shopee';
    }

    /**
     * Generate Shopee API signature
     */
    private generateSignature(path: string, timestamp: number): string {
        const baseString = `${this.credentials.partner_id}${path}${timestamp}`;
        return crypto
            .createHmac('sha256', this.credentials.partner_key)
            .update(baseString)
            .digest('hex');
    }

    /**
     * Make authenticated Shopee API request
     */
    private async shopeeRequest(path: string, method: string = 'GET', data?: any): Promise<any> {
        const timestamp = Math.floor(Date.now() / 1000);
        const sign = this.generateSignature(path, timestamp);

        const url = `${this.apiUrl}${path}`;
        const params = {
            partner_id: parseInt(this.credentials.partner_id),
            timestamp,
            sign,
            shop_id: parseInt(this.credentials.shop_id),
            access_token: this.credentials.access_token,
        };

        try {
            const response = await axios({
                method,
                url,
                params: method === 'GET' ? { ...params, ...data } : params,
                data: method !== 'GET' ? data : undefined,
            });

            if (response.data.error) {
                throw new Error(response.data.message || 'Shopee API error');
            }

            return response.data;
        } catch (error: any) {
            throw new IntegrationError(
                error.response?.data?.message || error.message,
                'shopee',
                error
            );
        }
    }

    /**
     * Publish product to Shopee
     */
    async publishProduct(listing: MarketplaceListing): Promise<{ listingId: string }> {
        try {
            if (!this.credentials) await this.initialize();

            logger.info('Publishing product to Shopee', { sku: listing.sku });

            const itemData = {
                original_price: listing.price,
                description: listing.description,
                weight: listing.dimensions?.weight || 0.5,
                item_name: listing.title.substring(0, 120), // Max 120 chars
                item_sku: listing.sku,
                item_status: 'NORMAL',
                dimension: listing.dimensions ? {
                    package_length: listing.dimensions.length,
                    package_width: listing.dimensions.width,
                    package_height: listing.dimensions.height,
                } : undefined,
                normal_stock: listing.stock,
                attribute_list: this.buildAttributes(listing),
                category_id: await this.getCategoryId(listing.category),
                image: {
                    image_url_list: listing.images?.slice(0, 9) || [], // Max 9 images
                },
                brand: {
                    brand_id: 0, // Use 'No Brand' if not found
                    original_brand_name: listing.brand || 'Generic',
                },
            };

            const result = await this.shopeeRequest('/product/add_item', 'POST', itemData);

            const listingId = result.response.item_id.toString();

            logger.info('Product published to Shopee', {
                sku: listing.sku,
                listingId,
            });

            return { listingId };
        } catch (error: any) {
            logger.error('Failed to publish to Shopee', error);
            throw new IntegrationError(
                error.message || 'Failed to publish to Shopee',
                'shopee',
                error
            );
        }
    }

    /**
     * Update product price on Shopee
     */
    async updatePrice(marketplaceItemId: string, price: number): Promise<void> {
        try {
            if (!this.credentials) await this.initialize();

            logger.info('Updating Shopee price', { marketplaceItemId, price });

            await this.shopeeRequest('/product/update_price', 'POST', {
                item_id: parseInt(marketplaceItemId),
                price_list: [
                    {
                        model_id: 0, // Main model
                        original_price: price,
                    },
                ],
            });

            logger.info('Shopee price updated', { marketplaceItemId, price });
        } catch (error: any) {
            logger.error('Failed to update Shopee price', error);
            throw new IntegrationError(
                error.message || 'Failed to update Shopee price',
                'shopee',
                error
            );
        }
    }

    /**
     * Update inventory on Shopee
     */
    async updateInventory(listingId: string, quantity: number): Promise<void> {
        try {
            if (!this.credentials) await this.initialize();

            logger.info('Updating Shopee inventory', { listingId, quantity });

            await this.shopeeRequest('/product/update_stock', 'POST', {
                item_id: parseInt(listingId),
                stock_list: [
                    {
                        model_id: 0, // Main model
                        normal_stock: quantity,
                    },
                ],
            });

            logger.info('Shopee inventory updated', { listingId, quantity });
        } catch (error: any) {
            logger.error('Failed to update Shopee inventory', error);
            throw new IntegrationError(
                error.message || 'Failed to update Shopee inventory',
                'shopee',
                error
            );
        }
    }

    /**
     * Fetch new orders from Shopee
     */
    async fetchOrders(since?: Date): Promise<any[]> {
        try {
            if (!this.credentials) await this.initialize();

            logger.info('Fetching orders from Shopee');

            const now = Math.floor(Date.now() / 1000);
            const timeFrom = since ? Math.floor(since.getTime() / 1000) : now - (7 * 24 * 60 * 60);

            const orderListResult = await this.shopeeRequest('/order/get_order_list', 'GET', {
                time_range_field: 'create_time',
                time_from: timeFrom,
                time_to: now,
                page_size: 50,
            });

            const orderSnList = orderListResult.response?.order_list || [];

            if (orderSnList.length === 0) {
                return [];
            }

            const orderDetailResult = await this.shopeeRequest('/order/get_order_detail', 'POST', {
                order_sn_list: orderSnList.map((o: any) => o.order_sn),
                response_optional_fields: ['buyer_user_id', 'buyer_username', 'item_list'],
            });

            const orders = (orderDetailResult.response?.order_list || []).map((order: any) => ({
                externalOrderId: order.order_sn,
                marketplace: 'shopee',
                customer: {
                    name: order.buyer_username || 'Shopee Customer',
                    email: '',
                    document: '',
                },
                items: (order.item_list || []).map((item: any) => ({
                    sku: item.item_sku || item.item_id.toString(),
                    quantity: item.model_quantity_purchased,
                    price: item.model_discounted_price,
                })),
                total: order.total_amount,
                status: this.mapOrderStatus(order.order_status),
                createdAt: new Date(order.create_time * 1000),
            }));

            logger.info(`Fetched ${orders.length} orders from Shopee`);
            return orders;
        } catch (error: any) {
            logger.error('Failed to fetch Shopee orders', error);
            throw new IntegrationError(
                error.message || 'Failed to fetch Shopee orders',
                'shopee',
                error
            );
        }
    }

    /**
     * Update order status on Shopee
     */
    async updateOrderStatus(externalOrderId: string, status: string): Promise<void> {
        try {
            if (!this.credentials) await this.initialize();

            logger.info('Updating Shopee order status', { externalOrderId, status });

            // Shopee requires shipment info to ship an order
            if (status === 'shipped') {
                await this.shopeeRequest('/logistics/ship_order', 'POST', {
                    order_sn: externalOrderId,
                    pickup: {
                        tracking_number: 'TBD',
                    },
                });
            }

            logger.info('Shopee order status updated', { externalOrderId, status });
        } catch (error: any) {
            logger.error('Failed to update Shopee order status', error);
            throw new IntegrationError(
                error.message || 'Failed to update Shopee order status',
                'shopee',
                error
            );
        }
    }

    /**
     * Legacy method - use fetchOrders instead
     */
    async getOrders(): Promise<MarketplaceOrder[]> {
        try {
            if (!this.credentials) await this.initialize();

            logger.info('Fetching orders from Shopee');

            // Get order list
            const now = Math.floor(Date.now() / 1000);
            const sevenDaysAgo = now - (7 * 24 * 60 * 60);

            const orderListResult = await this.shopeeRequest('/order/get_order_list', 'GET', {
                time_range_field: 'create_time',
                time_from: sevenDaysAgo,
                time_to: now,
                page_size: 50,
            });

            const orderSnList = orderListResult.response?.order_list || [];

            if (orderSnList.length === 0) {
                return [];
            }

            // Get order details
            const orderDetailResult = await this.shopeeRequest('/order/get_order_detail', 'POST', {
                order_sn_list: orderSnList.map((o: any) => o.order_sn),
                response_optional_fields: ['buyer_user_id', 'buyer_username', 'item_list'],
            });

            const orders: MarketplaceOrder[] = (orderDetailResult.response?.order_list || []).map((order: any) => ({
                orderId: order.order_sn,
                customer: {
                    name: order.buyer_username || 'Shopee Customer',
                    email: '',
                    document: '',
                },
                items: (order.item_list || []).map((item: any) => ({
                    sku: item.item_sku || item.item_id.toString(),
                    quantity: item.model_quantity_purchased,
                    price: item.model_discounted_price,
                })),
                total: order.total_amount,
                status: this.mapOrderStatus(order.order_status),
            }));

            logger.info(`Fetched ${orders.length} orders from Shopee`);
            return orders;
        } catch (error: any) {
            logger.error('Failed to fetch Shopee orders', error);
            throw new IntegrationError(
                error.message || 'Failed to fetch Shopee orders',
                'shopee',
                error
            );
        }
    }

    /**
     * Build product attributes (simplified)
     */
    private buildAttributes(listing: MarketplaceListing): any[] {
        // In production, fetch category attributes and map accordingly
        return [];
    }

    /**
     * Get category ID (simplified)
     */
    private async getCategoryId(category?: string): Promise<number> {
        // Default category - in production, implement category mapping
        return 100630; // Others
    }

    /**
     * Map Shopee order status to internal status
     */
    private mapOrderStatus(shopeeStatus: string): string {
        const statusMap: Record<string, string> = {
            'UNPAID': 'pending',
            'READY_TO_SHIP': 'paid',
            'PROCESSED': 'processing',
            'SHIPPED': 'shipped',
            'COMPLETED': 'delivered',
            'CANCELLED': 'cancelled',
        };

        return statusMap[shopeeStatus] || 'pending';
    }
}
