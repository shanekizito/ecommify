import { Address, Dimensions } from './value-objects';

export enum ShipmentStatus {
    PENDING = 'pending',
    LABEL_GENERATED = 'label_generated',
    IN_TRANSIT = 'in_transit',
    OUT_FOR_DELIVERY = 'out_for_delivery',
    DELIVERED = 'delivered',
    FAILED = 'failed',
    RETURNED = 'returned',
}

export class Shipment {
    constructor(
        public readonly id: string,
        public readonly orderId: string,
        public readonly carrier: string,
        public readonly trackingCode: string | null,
        public readonly status: ShipmentStatus,
        public readonly origin: Address,
        public readonly destination: Address,
        public readonly dimensions: Dimensions,
        public readonly shippingCost: number,
        public readonly estimatedDeliveryDays: number,
        public readonly labelUrl: string | null,
        public readonly createdAt: Date,
        public readonly updatedAt: Date,
        public readonly deliveredAt: Date | null = null
    ) { }

    public isDelivered(): boolean {
        return this.status === ShipmentStatus.DELIVERED;
    }

    public toJSON() {
        return {
            id: this.id,
            orderId: this.orderId,
            carrier: this.carrier,
            trackingCode: this.trackingCode,
            status: this.status,
            origin: this.origin.toJSON(),
            destination: this.destination.toJSON(),
            dimensions: this.dimensions.toJSON(),
            shippingCost: this.shippingCost,
            estimatedDeliveryDays: this.estimatedDeliveryDays,
            labelUrl: this.labelUrl,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
            deliveredAt: this.deliveredAt,
        };
    }
}

export interface FreightQuoteRequest {
    origin: Address;
    destination: Address;
    dimensions: Dimensions;
}

export interface FreightQuote {
    carrier: string;
    service: string;
    price: number;
    estimatedDeliveryDays: number;
    provider: string;
}

export interface ShippingLabelRequest {
    orderId: string;
    carrier: string;
    service: string;
    origin: Address;
    destination: Address;
    dimensions: Dimensions;
}

export interface TrackingEvent {
    status: string;
    description: string;
    location: string;
    timestamp: Date;
}

export interface TrackingUpdate {
    trackingCode: string;
    carrier: string;
    status: ShipmentStatus;
    events: TrackingEvent[];
    lastUpdate: Date;
}
