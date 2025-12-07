/**
 * Bling ERP Adapter
 * Bidirectional synchronization for products, orders, inventory, and invoices
 */

import axios from 'axios';
import { IERPAdapter, ERPOrder, ERPInvoice } from '../../../domain/interfaces/erp.interface';
import { ProductSyncData } from '../../../domain/models/product.model';
import { credentialStore } from '../../../infrastructure/security/credential-store';
import { createLogger } from '../../../infrastructure/logging/logger';
import { IntegrationError } from '../../../domain/errors';

const logger = createLogger('BlingAdapter');

export class BlingAdapter implements IERPAdapter {
    private apiUrl = 'https://api.bling.com.br/Api/v3';
    private credentials: any = null;
    private accessToken: string | null = null;

    async initialize(): Promise<void> {
        this.credentials = await credentialStore.getCredentials('bling');
        if (!this.credentials?.client_id || !this.credentials?.client_secret) {
            throw new Error('Bling credentials not found');
        }

        // Get access token
        await this.refreshAccessToken();
    }

    getName(): string {
        return 'bling';
    }

    /**
     * OAuth 2.0 token refresh
     */
    private async refreshAccessToken(): Promise<void> {
        try {
            const response = await axios.post('https://api.bling.com.br/Api/v3/oauth/token', {
                grant_type: 'client_credentials',
                client_id: this.credentials.client_id,
                client_secret: this.credentials.client_secret,
            });

            this.accessToken = response.data.access_token;
            logger.info('Bling access token refreshed');
        } catch (error: any) {
            logger.error('Failed to refresh Bling access token', error);
            throw new IntegrationError('Failed to authenticate with Bling', 'bling', error);
        }
    }

    /**
     * Fetch products from Bling
     */
    async fetchProducts(since?: Date): Promise<ProductSyncData[]> {
        try {
            if (!this.accessToken) await this.initialize();

            logger.info('Fetching products from Bling', { since });

            const params: any = {
                pagina: 1,
                limite: 100,
            };

            if (since) {
                params.dataAlteracaoInicial = since.toISOString().split('T')[0];
            }

            const response = await axios.get(`${this.apiUrl}/produtos`, {
                params,
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Accept': 'application/json',
                },
            });

            const products: ProductSyncData[] = response.data.data.map((item: any) => ({
                sku: item.codigo || item.id.toString(),
                name: item.nome,
                description: item.descricaoCurta || item.nome,
                price: parseFloat(item.preco) || 0,
                costPrice: parseFloat(item.precoCusto) || 0,
                stock: item.estoque?.saldoFisicoTotal || 0,
                images: item.imagens?.map((img: any) => img.link).filter(Boolean) || [],
                category: item.categoria?.descricao,
                brand: item.marca,
                weight: item.dimensoes?.peso,
                length: item.dimensoes?.profundidade,
                width: item.dimensoes?.largura,
                height: item.dimensoes?.altura,
            }));

            logger.info(`Fetched ${products.length} products from Bling`);
            return products;
        } catch (error: any) {
            logger.error('Failed to fetch products from Bling', error);
            throw new IntegrationError(
                error.response?.data?.error?.message || 'Failed to fetch Bling products',
                'bling',
                error
            );
        }
    }

    /**
     * Create order in Bling
     */
    async createOrder(order: ERPOrder): Promise<{ externalId: string }> {
        try {
            if (!this.accessToken) await this.initialize();

            logger.info('Creating order in Bling', { externalId: order.externalId });

            const blingOrder = {
                numero: order.externalId,
                data: new Date().toISOString(),
                cliente: {
                    nome: order.customer.name,
                    email: order.customer.email,
                    cpfCnpj: order.customer.document,
                },
                itens: order.items.map(item => ({
                    codigo: item.sku,
                    descricao: item.sku,
                    quantidade: item.quantity,
                    valor: item.price,
                })),
                totalProdutos: order.total,
                total: order.total,
            };

            const response = await axios.post(`${this.apiUrl}/pedidos`, blingOrder, {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                },
            });

            const blingOrderId = response.data.data.id;

            logger.info('Order created in Bling', {
                externalId: order.externalId,
                blingId: blingOrderId,
            });

            return { externalId: blingOrderId.toString() };
        } catch (error: any) {
            logger.error('Failed to create order in Bling', error);
            throw new IntegrationError(
                error.response?.data?.error?.message || 'Failed to create Bling order',
                'bling',
                error
            );
        }
    }

    /**
     * Fetch invoices from Bling
     */
    async fetchInvoices(orderIds: string[]): Promise<ERPInvoice[]> {
        try {
            if (!this.accessToken) await this.initialize();

            logger.info('Fetching invoices from Bling', { orderCount: orderIds.length });

            const invoices: ERPInvoice[] = [];

            for (const orderId of orderIds) {
                try {
                    const response = await axios.get(`${this.apiUrl}/nfe`, {
                        params: {
                            idPedido: orderId,
                        },
                        headers: {
                            'Authorization': `Bearer ${this.accessToken}`,
                            'Accept': 'application/json',
                        },
                    });

                    if (response.data.data && response.data.data.length > 0) {
                        const nfe = response.data.data[0];
                        invoices.push({
                            orderId,
                            invoiceNumber: nfe.numero,
                            invoiceKey: nfe.chaveAcesso,
                            pdfUrl: nfe.linkDanfe,
                            issuedAt: new Date(nfe.dataEmissao),
                        });
                    }
                } catch (error) {
                    logger.warn(`No invoice found for order ${orderId}`);
                }
            }

            logger.info(`Fetched ${invoices.length} invoices from Bling`);
            return invoices;
        } catch (error: any) {
            logger.error('Failed to fetch invoices from Bling', error);
            throw new IntegrationError(
                error.response?.data?.error?.message || 'Failed to fetch Bling invoices',
                'bling',
                error
            );
        }
    }

    /**
     * Update stock in Bling
     */
    async updateStock(sku: string, quantity: number): Promise<void> {
        try {
            if (!this.accessToken) await this.initialize();

            logger.info('Updating stock in Bling', { sku, quantity });

            // Find product by SKU
            const productsResponse = await axios.get(`${this.apiUrl}/produtos`, {
                params: {
                    codigo: sku,
                },
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Accept': 'application/json',
                },
            });

            if (!productsResponse.data.data || productsResponse.data.data.length === 0) {
                throw new Error(`Product not found in Bling: ${sku}`);
            }

            const productId = productsResponse.data.data[0].id;

            // Update stock
            await axios.put(
                `${this.apiUrl}/estoques/${productId}`,
                {
                    saldo: quantity,
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.accessToken}`,
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                    },
                }
            );

            logger.info('Stock updated in Bling', { sku, quantity });
        } catch (error: any) {
            logger.error('Failed to update stock in Bling', error);
            throw new IntegrationError(
                error.response?.data?.error?.message || 'Failed to update Bling stock',
                'bling',
                error
            );
        }
    }

    /**
     * Fetch stock levels from Bling
     */
    async fetchStock(skus: string[]): Promise<Record<string, number>> {
        try {
            if (!this.accessToken) await this.initialize();

            logger.info('Fetching stock levels from Bling', { skuCount: skus.length });

            const stockLevels: Record<string, number> = {};

            // Fetch in batches to avoid rate limits
            for (const sku of skus) {
                try {
                    const response = await axios.get(`${this.apiUrl}/produtos`, {
                        params: {
                            codigo: sku,
                        },
                        headers: {
                            'Authorization': `Bearer ${this.accessToken}`,
                            'Accept': 'application/json',
                        },
                    });

                    if (response.data.data && response.data.data.length > 0) {
                        const product = response.data.data[0];
                        stockLevels[sku] = product.estoque?.saldoFisicoTotal || 0;
                    }
                } catch (error) {
                    logger.warn(`Failed to fetch stock for SKU ${sku}`);
                    stockLevels[sku] = 0;
                }

                // Small delay to avoid rate limiting
                await new Promise(resolve => setTimeout(resolve, 200));
            }

            logger.info(`Fetched stock for ${Object.keys(stockLevels).length} SKUs from Bling`);
            return stockLevels;
        } catch (error: any) {
            logger.error('Failed to fetch stock from Bling', error);
            throw new IntegrationError(
                error.response?.data?.error?.message || 'Failed to fetch Bling stock',
                'bling',
                error
            );
        }
    }
}
