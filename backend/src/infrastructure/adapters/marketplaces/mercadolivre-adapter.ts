/**
 * Mercado Livre Marketplace Adapter
 * Brazil's largest e-commerce marketplace
 */

import axios from 'axios';
import { IMarketplaceAdapter } from '../../../domain/interfaces/marketplace.interface';
import { PublishProductRequest } from '../../../domain/models/marketplace-item.model';
import { credentialStore } from '../../../infrastructure/security/credential-store';
import { createLogger } from '../../../infrastructure/logging/logger';
import { IntegrationError } from '../../../domain/errors';

const logger = createLogger('MercadoLivreAdapter');

export class MercadoLivreAdapter implements IMarketplaceAdapter {
    private apiUrl = 'https://api.mercadolibre.com';
    private credentials: any = null;
    private accessToken: string | null = null;

    async initialize(): Promise<void> {
        this.credentials = await credentialStore.getCredentials('mercadolivre');
        if (!this.credentials?.client_id || !this.credentials?.client_secret) {
            throw new Error('Mercado Livre credentials not found');
        }

        await this.refreshAccessToken();
    }

    getName(): string {
        return 'mercadolivre';
    }

    /**
     * OAuth 2.0 token refresh
     */
    private async refreshAccessToken(): Promise<void> {
        try {
            const response = await axios.post(`${this.apiUrl}/oauth/token`, {
                grant_type: 'refresh_token',
                client_id: this.credentials.client_id,
                client_secret: this.credentials.client_secret,
                refresh_token: this.credentials.refresh_token,
            });

            this.accessToken = response.data.access_token;
            logger.info('Mercado Livre access token refreshed');
        } catch (error: any) {
            logger.error('Failed to refresh Mercado Livre token', error);
            throw new IntegrationError('Failed to authenticate with Mercado Livre', 'mercadolivre', error);
        }
    }

    /**
     * Publish product to Mercado Livre
     */
    async publishProduct(request: PublishProductRequest): Promise<{ marketplaceItemId: string; url: string; status: string }> {
        try {
            if (!this.accessToken) await this.initialize();

            logger.info('Publishing product to Mercado Livre', { sku: request.sku });

            // Build Mercado Livre item
            const mlItem = {
                title: this.truncateTitle(request.title),
                category_id: await this.getCategoryId(request.category),
                price: request.price,
                currency_id: 'BRL',
                available_quantity: request.stock,
                buying_mode: 'buy_it_now',
                listing_type_id: 'gold_special', // Premium listing
                condition: 'new',
                description: {
                    plain_text: request.description,
                },
                pictures: request.images?.map((url: string) => ({ source: url })) || [],
                attributes: this.buildAttributes(request),
                shipping: {
                    mode: 'me2',
                    free_shipping: false,
                    dimensions: request.dimensions ? {
                        width: `${request.dimensions.width}`,
                        height: `${request.dimensions.height}`,
                        length: `${request.dimensions.length}`,
                        weight: `${request.dimensions.weight * 1000}`, // Convert kg to grams
                    } : undefined,
                },
            };

            const response = await axios.post(`${this.apiUrl}/items`, mlItem, {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json',
                },
            });

            const listingId = response.data.id;

            logger.info('Product published to Mercado Livre', {
                sku: request.sku,
                listingId,
            });

            return {
                marketplaceItemId: listingId,
                url: `https://produto.mercadolivre.com.br/${listingId}`,
                status: 'active',
            };
        } catch (error: any) {
            logger.error('Failed to publish to Mercado Livre', error);
            throw new IntegrationError(
                error.response?.data?.message || 'Failed to publish to Mercado Livre',
                'mercadolivre',
                error
            );
        }
    }

    /**
     * Update product price on Mercado Livre
     */
    async updatePrice(marketplaceItemId: string, price: number): Promise<void> {
        try {
            if (!this.accessToken) await this.initialize();

            logger.info('Updating Mercado Livre price', { marketplaceItemId, price });

            await axios.put(
                `${this.apiUrl}/items/${marketplaceItemId}`,
                { price },
                {
                    headers: {
                        'Authorization': `Bearer ${this.accessToken}`,
                        'Content-Type': 'application/json',
                    },
                }
            );

            logger.info('Mercado Livre price updated', { marketplaceItemId, price });
        } catch (error: any) {
            logger.error('Failed to update Mercado Livre price', error);
            throw new IntegrationError(
                error.response?.data?.message || 'Failed to update Mercado Livre price',
                'mercadolivre',
                error
            );
        }
    }

    /**
     * Update inventory on Mercado Livre
     */
    async updateInventory(listingId: string, quantity: number): Promise<void> {
        try {
            if (!this.accessToken) await this.initialize();

            logger.info('Updating Mercado Livre inventory', { listingId, quantity });

            await axios.put(
                `${this.apiUrl}/items/${listingId}`,
                {
                    available_quantity: quantity,
                    status: quantity > 0 ? 'active' : 'paused',
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.accessToken}`,
                        'Content-Type': 'application/json',
                    },
                }
            );

            logger.info('Mercado Livre inventory updated', { listingId, quantity });
        } catch (error: any) {
            logger.error('Failed to update Mercado Livre inventory', error);
            throw new IntegrationError(
                error.response?.data?.message || 'Failed to update Mercado Livre inventory',
                'mercadolivre',
                error
            );
        }
    }

    /**
     * Fetch new orders from Mercado Livre
     */
    async fetchOrders(since?: Date): Promise<any[]> {
        try {
            if (!this.accessToken) await this.initialize();

            logger.info('Fetching orders from Mercado Livre');

            const params: any = {
                seller: this.credentials.seller_id,
                sort: 'date_desc',
                offset: 0,
                limit: 50,
            };

            if (since) {
                params.order.date_created = {
                    from: since.toISOString(),
                };
            }

            const response = await axios.get(`${this.apiUrl}/orders/search`, {
                params,
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                },
            });

            const orders = response.data.results.map((order: any) => ({
                externalOrderId: order.id.toString(),
                marketplace: 'mercadolivre',
                customer: {
                    name: order.buyer.nickname,
                    email: order.buyer.email || '',
                    document: '',
                },
                items: order.order_items.map((item: any) => ({
                    sku: item.item.seller_sku || item.item.id,
                    quantity: item.quantity,
                    price: item.unit_price,
                })),
                total: order.total_amount,
                status: this.mapOrderStatus(order.status),
                createdAt: new Date(order.date_created),
            }));

            logger.info(`Fetched ${orders.length} orders from Mercado Livre`);
            return orders;
        } catch (error: any) {
            logger.error('Failed to fetch Mercado Livre orders', error);
            throw new IntegrationError(
                error.response?.data?.message || 'Failed to fetch Mercado Livre orders',
                'mercadolivre',
                error
            );
        }
    }

    /**
     * Update order status on Mercado Livre
     */
    async updateOrderStatus(externalOrderId: string, status: string): Promise<void> {
        try {
            if (!this.accessToken) await this.initialize();

            logger.info('Updating Mercado Livre order status', { externalOrderId, status });

            // Mercado Livre uses shipment tracking to update order status
            const response = await axios.get(`${this.apiUrl}/orders/${externalOrderId}`, {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                },
            });

            const shipmentId = response.data.shipping?.id;
            if (shipmentId && status === 'shipped') {
                await axios.post(
                    `${this.apiUrl}/shipments/${shipmentId}/deliver`,
                    {},
                    {
                        headers: {
                            'Authorization': `Bearer ${this.accessToken}`,
                        },
                    }
                );
            }

            logger.info('Mercado Livre order status updated', { externalOrderId, status });
        } catch (error: any) {
            logger.error('Failed to update Mercado Livre order status', error);
            throw new IntegrationError(
                error.response?.data?.message || 'Failed to update Mercado Livre order status',
                'mercadolivre',
                error
            );
        }
    }

    /**
     * Legacy method - use fetchOrders instead
     * @deprecated
     */
    async getOrders(): Promise<any[]> {
        try {
            if (!this.accessToken) await this.initialize();

            logger.info('Fetching orders from Mercado Livre');

            const response = await axios.get(`${this.apiUrl}/orders/search`, {
                params: {
                    seller: this.credentials.seller_id,
                    sort: 'date_desc',
                    offset: 0,
                    limit: 50,
                },
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                },
            });

            const orders: MarketplaceOrder[] = response.data.results.map((order: any) => ({
                orderId: order.id.toString(),
                customer: {
                    name: order.buyer.nickname,
                    email: order.buyer.email || '',
                    document: '',
                },
                items: order.order_items.map((item: any) => ({
                    sku: item.item.seller_sku || item.item.id,
                    quantity: item.quantity,
                    price: item.unit_price,
                })),
                total: order.total_amount,
                status: this.mapOrderStatus(order.status),
            }));

            logger.info(`Fetched ${orders.length} orders from Mercado Livre`);
            return orders;
        } catch (error: any) {
            logger.error('Failed to fetch Mercado Livre orders', error);
            throw new IntegrationError(
                error.response?.data?.message || 'Failed to fetch Mercado Livre orders',
                'mercadolivre',
                error
            );
        }
    }

    /**
     * Truncate title to Mercado Livre's 60-character limit
     */
    private truncateTitle(title: string): string {
        return title.length > 60 ? title.substring(0, 57) + '...' : title;
    }

    /**
     * Get category ID (simplified - in production, implement category mapping)
     */
    private async getCategoryId(category?: string): Promise<string> {
        // Default to "Others" category
        // In production, implement proper category mapping
        return 'MLB1430'; // Others
    }

    /**
     * Build product attributes
     */
    private buildAttributes(request: PublishProductRequest): any[] {
        const attributes = [];

        if (request.brand) {
            attributes.push({
                id: 'BRAND',
                value_name: request.brand,
            });
        }

        return attributes;
    }

    /**
     * Map Mercado Livre order status to internal status
     */
    private mapOrderStatus(mlStatus: string): string {
        const statusMap: Record<string, string> = {
            'confirmed': 'paid',
            'payment_required': 'pending',
            'payment_in_process': 'pending',
            'paid': 'paid',
            'cancelled': 'cancelled',
        };

        return statusMap[mlStatus] || 'pending';
    }
}
