import { Money, Dimensions } from './value-objects';

export enum ProductStatus {
    ACTIVE = 'active',
    INACTIVE = 'inactive',
    OUT_OF_STOCK = 'out_of_stock',
    DISCONTINUED = 'discontinued',
}

export interface ProductImage {
    url: string;
    order: number;
    alt?: string;
}

export class Product {
    constructor(
        public readonly id: string,
        public readonly sku: string,
        public readonly name: string,
        public readonly description: string,
        public readonly price: Money,
        public readonly costPrice: Money,
        public readonly stock: number,
        public readonly dimensions: Dimensions | null,
        public readonly images: ProductImage[],
        public readonly category: string,
        public readonly brand: string,
        public readonly status: ProductStatus,
        public readonly erpId: string | null, // Bling ID
        public readonly metadata: Record<string, any>,
        public readonly createdAt: Date,
        public readonly updatedAt: Date
    ) { }

    public isAvailable(): boolean {
        return this.status === ProductStatus.ACTIVE && this.stock > 0;
    }

    public hasStock(quantity: number): boolean {
        return this.stock >= quantity;
    }

    public toJSON() {
        return {
            id: this.id,
            sku: this.sku,
            name: this.name,
            description: this.description,
            price: this.price.toJSON(),
            costPrice: this.costPrice.toJSON(),
            stock: this.stock,
            dimensions: this.dimensions?.toJSON(),
            images: this.images,
            category: this.category,
            brand: this.brand,
            status: this.status,
            erpId: this.erpId,
            metadata: this.metadata,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
        };
    }
}

export interface ProductSyncData {
    sku: string;
    name: string;
    description: string;
    price: number;
    costPrice: number;
    stock: number;
    images: string[];
    category?: string;
    brand?: string;
    weight?: number;
    length?: number;
    width?: number;
    height?: number;
}
