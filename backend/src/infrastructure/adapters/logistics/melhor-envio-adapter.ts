/**
 * Melhor Envio Logistics Adapter
 * Multi-carrier shipping aggregator for Brazil
 */

import axios from 'axios';
import { ILogisticsAdapter } from '../../../domain/interfaces/logistics.interface';
import { FreightQuoteRequest, FreightQuote, ShippingLabelRequest, TrackingUpdate, TrackingEvent, ShipmentStatus } from '../../../domain/models/shipment.model';
import { credentialStore } from '../../../infrastructure/security/credential-store';
import { createLogger } from '../../../infrastructure/logging/logger';
import { IntegrationError } from '../../../domain/errors';

const logger = createLogger('MelhorEnvioAdapter');

export class MelhorEnvioAdapter implements ILogisticsAdapter {
    private apiUrl = 'https://melhorenvio.com.br/api/v2';
    private sandboxUrl = 'https://sandbox.melhorenvio.com.br/api/v2';
    private credentials: any = null;
    private isSandbox = true;

    async initialize(): Promise<void> {
        this.credentials = await credentialStore.getCredentials('melhorenvio');
        if (!this.credentials?.token) {
            throw new Error('Melhor Envio credentials not found');
        }
        this.isSandbox = this.credentials.sandbox === 'true' || this.credentials.sandbox === true;
    }

    getName(): string {
        return 'melhorenvio';
    }

    private getBaseUrl(): string {
        return this.isSandbox ? this.sandboxUrl : this.apiUrl;
    }

    async getQuote(request: FreightQuoteRequest): Promise<FreightQuote[]> {
        try {
            if (!this.credentials) await this.initialize();

            logger.info('Getting Melhor Envio quotes', {
                origin: request.origin.zipCode,
                destination: request.destination.zipCode,
            });

            const response = await axios.post(
                `${this.getBaseUrl()}/me/shipment/calculate`,
                {
                    from: {
                        postal_code: request.origin.zipCode.replace(/\D/g, ''),
                    },
                    to: {
                        postal_code: request.destination.zipCode.replace(/\D/g, ''),
                    },
                    package: {
                        height: request.dimensions.height,
                        width: request.dimensions.width,
                        length: request.dimensions.length,
                        weight: request.dimensions.weight,
                    },
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.credentials.token}`,
                        'Accept': 'application/json',
                        'Content-Type': 'application/json',
                    },
                }
            );

            const quotes: FreightQuote[] = response.data.map((item: any) => ({
                carrier: 'melhorenvio',
                service: `${item.company.name} - ${item.name}`,
                price: item.price,
                estimatedDeliveryDays: item.delivery_time,
                provider: 'melhorenvio',
            }));

            logger.info(`Retrieved ${quotes.length} quotes from Melhor Envio`);
            return quotes;
        } catch (error: any) {
            logger.error('Melhor Envio quote failed', error);
            throw new IntegrationError(
                error.response?.data?.message || 'Failed to get Melhor Envio quote',
                'melhorenvio',
                error
            );
        }
    }

    async generateLabel(request: ShippingLabelRequest): Promise<{
        trackingCode: string;
        labelUrl: string;
        cost: number;
    }> {
        try {
            if (!this.credentials) await this.initialize();

            logger.info('Generating Melhor Envio label', {
                orderId: request.orderId,
            });

            // Step 1: Create cart
            const cartResponse = await axios.post(
                `${this.getBaseUrl()}/me/cart`,
                {
                    service: this.extractServiceId(request.service),
                    from: {
                        name: 'Sender',
                        postal_code: request.origin.zipCode.replace(/\D/g, ''),
                        address: request.origin.street,
                        number: request.origin.number,
                        complement: request.origin.complement,
                        district: request.origin.neighborhood,
                        city: request.origin.city,
                        state_abbr: request.origin.state,
                        country_id: 'BR',
                    },
                    to: {
                        name: 'Recipient',
                        postal_code: request.destination.zipCode.replace(/\D/g, ''),
                        address: request.destination.street,
                        number: request.destination.number,
                        complement: request.destination.complement,
                        district: request.destination.neighborhood,
                        city: request.destination.city,
                        state_abbr: request.destination.state,
                        country_id: 'BR',
                    },
                    package: {
                        height: request.dimensions.height,
                        width: request.dimensions.width,
                        length: request.dimensions.length,
                        weight: request.dimensions.weight,
                    },
                    options: {
                        insurance_value: 0,
                        receipt: false,
                        own_hand: false,
                    },
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.credentials.token}`,
                        'Accept': 'application/json',
                        'Content-Type': 'application/json',
                    },
                }
            );

            const orderId = cartResponse.data.id;

            // Step 2: Checkout
            await axios.post(
                `${this.getBaseUrl()}/me/shipment/checkout`,
                {
                    orders: [orderId],
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.credentials.token}`,
                        'Accept': 'application/json',
                        'Content-Type': 'application/json',
                    },
                }
            );

            // Step 3: Generate label
            const labelResponse = await axios.post(
                `${this.getBaseUrl()}/me/shipment/generate`,
                {
                    orders: [orderId],
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.credentials.token}`,
                        'Accept': 'application/json',
                        'Content-Type': 'application/json',
                    },
                }
            );

            // Step 4: Print label
            const printResponse = await axios.post(
                `${this.getBaseUrl()}/me/shipment/print`,
                {
                    orders: [orderId],
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.credentials.token}`,
                        'Accept': 'application/json',
                        'Content-Type': 'application/json',
                    },
                }
            );

            const trackingCode = labelResponse.data[0].tracking || `ME${orderId}`;
            const labelUrl = printResponse.data.url;

            logger.info('Melhor Envio label generated', {
                orderId: request.orderId,
                trackingCode,
            });

            return {
                trackingCode,
                labelUrl,
                cost: cartResponse.data.price || 0,
            };
        } catch (error: any) {
            logger.error('Melhor Envio label generation failed', error);
            throw new IntegrationError(
                error.response?.data?.message || 'Failed to generate Melhor Envio label',
                'melhorenvio',
                error
            );
        }
    }

    async track(trackingCode: string): Promise<TrackingUpdate> {
        try {
            if (!this.credentials) await this.initialize();

            logger.info('Tracking Melhor Envio shipment', { trackingCode });

            const response = await axios.get(
                `${this.getBaseUrl()}/me/shipment/tracking`,
                {
                    params: {
                        orders: trackingCode,
                    },
                    headers: {
                        'Authorization': `Bearer ${this.credentials.token}`,
                        'Accept': 'application/json',
                    },
                }
            );

            const trackingData = response.data[trackingCode];

            // Parse tracking events
            const events: TrackingEvent[] = (trackingData.tracking || []).map((evt: any) => ({
                status: evt.status,
                description: evt.description,
                location: evt.location || '',
                timestamp: new Date(evt.created_at),
            }));

            // Determine current status
            const status = this.mapStatus(trackingData.status);

            return {
                trackingCode,
                carrier: 'melhorenvio',
                status,
                events,
                lastUpdate: new Date(trackingData.updated_at || Date.now()),
            };
        } catch (error: any) {
            logger.error('Melhor Envio tracking failed', error);

            // Return minimal tracking data
            return {
                trackingCode,
                carrier: 'melhorenvio',
                status: ShipmentStatus.IN_TRANSIT,
                events: [],
                lastUpdate: new Date(),
            };
        }
    }

    /**
     * Map Melhor Envio status to internal status
     */
    private mapStatus(meStatus: string): ShipmentStatus {
        const statusMap: Record<string, ShipmentStatus> = {
            'pending': ShipmentStatus.PENDING,
            'released': ShipmentStatus.LABEL_GENERATED,
            'posted': ShipmentStatus.IN_TRANSIT,
            'delivered': ShipmentStatus.DELIVERED,
            'undelivered': ShipmentStatus.FAILED,
            'cancelled': ShipmentStatus.FAILED,
        };

        return statusMap[meStatus] || ShipmentStatus.IN_TRANSIT;
    }

    /**
     * Extract service ID from service name
     * In production, maintain a mapping of service names to IDs
     */
    private extractServiceId(serviceName: string): number {
        // This is a simplified version - in production, you'd maintain a proper mapping
        // or fetch available services and match by name
        if (serviceName.includes('SEDEX')) return 1;
        if (serviceName.includes('PAC')) return 2;
        if (serviceName.includes('Jadlog')) return 3;

        return 1; // Default to first service
    }
}
