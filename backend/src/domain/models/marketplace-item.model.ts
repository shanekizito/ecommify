import { Product } from './product.model';

export enum MarketplaceItemStatus {
    DRAFT = 'draft',
    PENDING = 'pending',
    ACTIVE = 'active',
    PAUSED = 'paused',
    INACTIVE = 'inactive',
    CLOSED = 'closed',
}

export enum Marketplace {
    MERCADO_LIVRE = 'mercado_livre',
    SHOPEE = 'shopee',
}

export class MarketplaceItem {
    constructor(
        public readonly id: string,
        public readonly productId: string,
        public readonly marketplace: Marketplace,
        public readonly marketplaceItemId: string, // External listing ID
        public readonly title: string,
        public readonly description: string,
        public readonly price: number,
        public readonly stock: number,
        public readonly status: MarketplaceItemStatus,
        public readonly url: string | null,
        public readonly categoryId: string,
        public readonly images: string[],
        public readonly attributes: Record<string, any>,
        public readonly lastSyncedAt: Date | null,
        public readonly createdAt: Date,
        public readonly updatedAt: Date
    ) { }

    public needsSync(product: Product): boolean {
        return (
            this.price !== product.price.amount ||
            this.stock !== product.stock ||
            !this.lastSyncedAt ||
            product.updatedAt > this.lastSyncedAt
        );
    }

    public toJSON() {
        return {
            id: this.id,
            productId: this.productId,
            marketplace: this.marketplace,
            marketplaceItemId: this.marketplaceItemId,
            title: this.title,
            description: this.description,
            price: this.price,
            stock: this.stock,
            status: this.status,
            url: this.url,
            categoryId: this.categoryId,
            images: this.images,
            attributes: this.attributes,
            lastSyncedAt: this.lastSyncedAt,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
        };
    }
}

export interface PublishProductRequest {
    productId: string;
    marketplace: Marketplace;
    categoryId: string;
    attributes?: Record<string, any>;
}

export interface MarketplaceOrderImport {
    marketplace: Marketplace;
    externalOrderId: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    customerDocument: string;
    items: Array<{
        sku: string;
        name: string;
        quantity: number;
        price: number;
    }>;
    totalAmount: number;
    shippingCost: number;
    shippingAddress: {
        street: string;
        number: string;
        complement: string;
        neighborhood: string;
        city: string;
        state: string;
        zipCode: string;
    };
}
