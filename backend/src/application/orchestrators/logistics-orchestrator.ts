/**
 * Logistics Orchestrator
 * Handles freight quotes, shipping labels, and tracking
 */

import { ILogisticsAdapter } from '../../domain/interfaces/logistics.interface';
import { FreightQuoteRequest, FreightQuote, ShippingLabelRequest, TrackingUpdate, ShipmentStatus } from '../../domain/models/shipment.model';
import { ShipmentModel } from '../../infrastructure/database/schemas';
import { cacheManager } from '../../infrastructure/cache/cache-manager';
import { retryEngine } from '../../infrastructure/resilience/retry-engine';
import { circuitBreakerManager } from '../../infrastructure/resilience/circuit-breaker';
import { createLogger } from '../../infrastructure/logging/logger';
import { IntegrationError } from '../../domain/errors';

const logger = createLogger('LogisticsOrchestrator');

export class LogisticsOrchestrator {
    private adapters = new Map<string, ILogisticsAdapter>();

    /**
     * Register logistics adapter
     */
    registerAdapter(adapter: ILogisticsAdapter): void {
        this.adapters.set(adapter.getName(), adapter);
        logger.info(`Logistics adapter registered: ${adapter.getName()}`);
    }

    /**
     * Get freight quotes from all available providers
     */
    async getFreightQuotes(request: FreightQuoteRequest): Promise<FreightQuote[]> {
        const cacheKey = this.buildQuoteCacheKey(request);

        // Try cache first
        const cached = await cacheManager.get<FreightQuote[]>(cacheKey);
        if (cached) {
            logger.info('Freight quotes retrieved from cache', { cacheKey });
            return cached;
        }

        logger.info('Fetching freight quotes from providers', {
            origin: request.origin.city,
            destination: request.destination.city,
            weight: request.dimensions.weight,
        });

        // Query all adapters in parallel
        const promises = Array.from(this.adapters.entries()).map(([name, adapter]) => {
            return this.getQuoteFromProvider(adapter, request);
        });

        const results = await Promise.allSettled(promises);

        // Collect successful quotes
        const quotes: FreightQuote[] = [];
        results.forEach((result, index) => {
            if (result.status === 'fulfilled' && result.value) {
                quotes.push(...result.value);
            } else if (result.status === 'rejected') {
                const providerName = Array.from(this.adapters.keys())[index];
                logger.warn(`Failed to get quote from ${providerName}`, {
                    error: result.reason?.message,
                });
            }
        });

        if (quotes.length === 0) {
            throw new IntegrationError('No freight quotes available', 'logistics');
        }

        // Sort by price (cheapest first)
        quotes.sort((a, b) => a.price - b.price);

        // Cache results for 1 hour
        await cacheManager.set(cacheKey, quotes, { ttl: 3600 });

        logger.info(`Retrieved ${quotes.length} freight quotes`);
        return quotes;
    }

    /**
     * Generate shipping label
     */
    async generateLabel(request: ShippingLabelRequest): Promise<{
        trackingCode: string;
        labelUrl: string;
        shipmentId: string;
    }> {
        const adapter = this.adapters.get(request.carrier);
        if (!adapter) {
            throw new IntegrationError(`Carrier ${request.carrier} not found`, 'logistics');
        }

        logger.info('Generating shipping label', {
            orderId: request.orderId,
            carrier: request.carrier,
            service: request.service,
        });

        try {
            // Generate label with retry
            const result = await retryEngine.execute(
                () => adapter.generateLabel(request),
                `label:${request.carrier}:${request.orderId}`
            );

            // Create shipment record
            const shipment = new ShipmentModel({
                orderId: request.orderId,
                carrier: request.carrier,
                trackingCode: result.trackingCode,
                status: ShipmentStatus.LABEL_GENERATED,
                origin: request.origin,
                destination: request.destination,
                dimensions: request.dimensions,
                shippingCost: result.cost,
                estimatedDeliveryDays: 0, // Will be updated from tracking
                labelUrl: result.labelUrl,
            });

            await shipment.save();

            logger.info('Shipping label generated', {
                shipmentId: shipment._id,
                trackingCode: result.trackingCode,
            });

            return {
                trackingCode: result.trackingCode,
                labelUrl: result.labelUrl,
                shipmentId: shipment._id.toString(),
            };
        } catch (error) {
            logger.error('Failed to generate shipping label', error as Error, {
                orderId: request.orderId,
                carrier: request.carrier,
            });
            throw error;
        }
    }

    /**
     * Track shipment by tracking code
     */
    async trackShipment(trackingCode: string): Promise<TrackingUpdate> {
        // Find shipment
        const shipment = await ShipmentModel.findOne({ trackingCode });
        if (!shipment) {
            throw new IntegrationError(`Shipment not found: ${trackingCode}`, 'logistics');
        }

        const adapter = this.adapters.get(shipment.carrier);
        if (!adapter) {
            throw new IntegrationError(`Carrier ${shipment.carrier} not found`, 'logistics');
        }

        logger.info('Tracking shipment', {
            trackingCode,
            carrier: shipment.carrier,
        });

        try {
            // Get tracking update with circuit breaker
            const circuitBreaker = circuitBreakerManager.getOrCreate(`logistics:${shipment.carrier}`);

            const update = await circuitBreaker.execute(async () => {
                return await retryEngine.execute(
                    () => adapter.track(trackingCode),
                    `tracking:${shipment.carrier}:${trackingCode}`
                );
            });

            // Update shipment status if changed
            if (update.status !== shipment.status as any) {
                shipment.status = update.status;

                if (update.status === ShipmentStatus.DELIVERED) {
                    shipment.deliveredAt = new Date();
                }

                await shipment.save();

                logger.info('Shipment status updated', {
                    trackingCode,
                    oldStatus: shipment.status,
                    newStatus: update.status,
                });
            }

            return update;
        } catch (error) {
            logger.error('Failed to track shipment', error as Error, {
                trackingCode,
                carrier: shipment.carrier,
            });
            throw error;
        }
    }

    /**
     * Update tracking for all active shipments (background job)
     */
    async updateAllTrackings(): Promise<void> {
        logger.info('Starting bulk tracking update');

        // Find active shipments
        const activeShipments = await ShipmentModel.find({
            status: {
                $in: [
                    ShipmentStatus.LABEL_GENERATED,
                    ShipmentStatus.IN_TRANSIT,
                    ShipmentStatus.OUT_FOR_DELIVERY,
                ],
            },
        });

        logger.info(`Found ${activeShipments.length} active shipments to update`);

        let updated = 0;
        let failed = 0;

        for (const shipment of activeShipments) {
            try {
                if (shipment.trackingCode) {
                    await this.trackShipment(shipment.trackingCode);
                    updated++;
                }
            } catch (error) {
                logger.error('Failed to update tracking', error as Error, {
                    shipmentId: shipment._id,
                    trackingCode: shipment.trackingCode,
                });
                failed++;
            }

            // Small delay to avoid rate limiting
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        logger.info('Bulk tracking update complete', {
            total: activeShipments.length,
            updated,
            failed,
        });
    }

    /**
     * Get quote from a single provider with circuit breaker
     */
    private async getQuoteFromProvider(
        adapter: ILogisticsAdapter,
        request: FreightQuoteRequest
    ): Promise<FreightQuote[]> {
        const circuitBreaker = circuitBreakerManager.getOrCreate(`logistics:${adapter.getName()}`);

        return await circuitBreaker.execute(async () => {
            return await retryEngine.execute(
                () => adapter.getQuote(request),
                `quote:${adapter.getName()}`
            );
        });
    }

    /**
     * Build cache key for freight quote
     */
    private buildQuoteCacheKey(request: FreightQuoteRequest): string {
        return `freight:quote:${request.origin.zipCode}:${request.destination.zipCode}:${request.dimensions.weight}:${request.dimensions.volumetricWeight()}`;
    }

    /**
     * Get all registered adapters
     */
    getAdapters(): Map<string, ILogisticsAdapter> {
        return this.adapters;
    }
}

// Export singleton instance
export const logisticsOrchestrator = new LogisticsOrchestrator();
