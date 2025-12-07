/**
 * Logistics Provider Adapter Interface
 */

import { FreightQuoteRequest, FreightQuote, ShippingLabelRequest, TrackingUpdate } from '../../domain/models/shipment.model';

export interface ILogisticsAdapter {
    /**
     * Get freight quotes
     */
    getQuote(request: FreightQuoteRequest): Promise<FreightQuote[]>;

    /**
     * Generate shipping label
     */
    generateLabel(request: ShippingLabelRequest): Promise<{
        trackingCode: string;
        labelUrl: string;
        cost: number;
    }>;

    /**
     * Track shipment
     */
    track(trackingCode: string): Promise<TrackingUpdate>;

    /**
     * Get adapter name
     */
    getName(): string;
}
