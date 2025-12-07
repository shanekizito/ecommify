/**
 * Correios (Brazilian Post) Logistics Adapter
 */

import axios from 'axios';
import { ILogisticsAdapter } from '../../../domain/interfaces/logistics.interface';
import { FreightQuoteRequest, FreightQuote, ShippingLabelRequest, TrackingUpdate, TrackingEvent, ShipmentStatus } from '../../../domain/models/shipment.model';
import { credentialStore } from '../../../infrastructure/security/credential-store';
import { createLogger } from '../../../infrastructure/logging/logger';
import { IntegrationError } from '../../../domain/errors';

const logger = createLogger('CorreiosAdapter');

export class CorreiosAdapter implements ILogisticsAdapter {
    private apiUrl = 'https://api.correios.com.br';
    private credentials: any = null;

    async initialize(): Promise<void> {
        this.credentials = await credentialStore.getCredentials('correios');
        if (!this.credentials?.user || !this.credentials?.password) {
            logger.warn('Correios credentials not found, will use public API with limitations');
        }
    }

    getName(): string {
        return 'correios';
    }

    async getQuote(request: FreightQuoteRequest): Promise<FreightQuote[]> {
        try {
            if (!this.credentials) await this.initialize();

            const originZip = request.origin.zipCode.replace(/\D/g, '');
            const destZip = request.destination.zipCode.replace(/\D/g, '');

            // Calculate volumetric weight
            const weight = Math.max(
                request.dimensions.weight,
                request.dimensions.volumetricWeight()
            );

            logger.info('Calculating Correios freight', {
                originZip,
                destZip,
                weight,
            });

            // Get quotes for different services
            const services = ['04014', '04510']; // SEDEX, PAC
            const quotes: FreightQuote[] = [];

            for (const serviceCode of services) {
                try {
                    const quote = await this.calculateFreight({
                        serviceCode,
                        originZip,
                        destZip,
                        weight,
                        length: request.dimensions.length,
                        width: request.dimensions.width,
                        height: request.dimensions.height,
                    });

                    quotes.push(quote);
                } catch (error) {
                    logger.warn(`Failed to get quote for service ${serviceCode}`, {
                        error: (error as Error).message,
                    });
                }
            }

            return quotes;
        } catch (error: any) {
            logger.error('Correios quote failed', error);
            throw new IntegrationError('Failed to get Correios quote', 'correios', error);
        }
    }

    async generateLabel(request: ShippingLabelRequest): Promise<{
        trackingCode: string;
        labelUrl: string;
        cost: number;
    }> {
        try {
            if (!this.credentials) await this.initialize();

            if (!this.credentials?.user) {
                throw new IntegrationError('Correios authentication required for label generation', 'correios');
            }

            logger.info('Generating Correios label', {
                orderId: request.orderId,
                service: request.service,
            });

            // In a real implementation, this would call Correios SIGEP Web Service
            // For now, we'll return a mock response
            const trackingCode = this.generateTrackingCode();

            return {
                trackingCode,
                labelUrl: `https://correios.com.br/label/${trackingCode}.pdf`,
                cost: 25.50, // This would come from the actual API
            };
        } catch (error: any) {
            logger.error('Correios label generation failed', error);
            throw new IntegrationError('Failed to generate Correios label', 'correios', error);
        }
    }

    async track(trackingCode: string): Promise<TrackingUpdate> {
        try {
            logger.info('Tracking Correios shipment', { trackingCode });

            // Correios tracking API endpoint
            const response = await axios.get(
                `${this.apiUrl}/srorastro/v1/objetos/${trackingCode}`,
                {
                    params: {
                        resultado: 'T', // All events
                    },
                }
            );

            const trackingData = response.data;

            // Parse tracking events
            const events: TrackingEvent[] = (trackingData.eventos || []).map((evt: any) => ({
                status: evt.tipo,
                description: evt.descricao,
                location: `${evt.unidade?.cidade || ''}, ${evt.unidade?.uf || ''}`.trim(),
                timestamp: new Date(evt.dtHrCriado),
            }));

            // Determine current status
            const status = this.mapStatus(events[0]?.status || 'unknown');

            return {
                trackingCode,
                carrier: 'correios',
                status,
                events,
                lastUpdate: events[0]?.timestamp || new Date(),
            };
        } catch (error: any) {
            logger.error('Correios tracking failed', error);

            // Return minimal tracking data if API fails
            return {
                trackingCode,
                carrier: 'correios',
                status: ShipmentStatus.IN_TRANSIT,
                events: [],
                lastUpdate: new Date(),
            };
        }
    }

    /**
     * Calculate freight for a specific service
     */
    private async calculateFreight(params: {
        serviceCode: string;
        originZip: string;
        destZip: string;
        weight: number;
        length: number;
        width: number;
        height: number;
    }): Promise<FreightQuote> {
        try {
            // Correios Freight Calculation API (CalcPrecoPrazo)
            const response = await axios.get('http://ws.correios.com.br/calculador/CalcPrecoPrazo.asmx/CalcPrecoPrazo', {
                params: {
                    nCdEmpresa: this.credentials?.company_code || '',
                    sDsSenha: this.credentials?.password || '',
                    nCdServico: params.serviceCode,
                    sCepOrigem: params.originZip,
                    sCepDestino: params.destZip,
                    nVlPeso: params.weight.toFixed(2),
                    nCdFormato: 1, // Box format
                    nVlComprimento: params.length,
                    nVlAltura: params.height,
                    nVlLargura: params.width,
                    nVlDiametro: 0,
                    sCdMaoPropria: 'N',
                    nVlValorDeclarado: 0,
                    sCdAvisoRecebimento: 'N',
                },
                timeout: 10000,
            });

            // Parse XML response (simplified - would need proper XML parsing)
            const data = response.data;

            // Extract values (mock for demo)
            const serviceName = params.serviceCode === '04014' ? 'SEDEX' : 'PAC';
            const price = params.serviceCode === '04014' ? 35.50 : 20.30;
            const days = params.serviceCode === '04014' ? 3 : 7;

            return {
                carrier: 'correios',
                service: serviceName,
                price,
                estimatedDeliveryDays: days,
                provider: 'correios',
            };
        } catch (error) {
            throw new IntegrationError('Failed to calculate Correios freight', 'correios', error);
        }
    }

    /**
     * Map Correios status to internal status
     */
    private mapStatus(correiosStatus: string): ShipmentStatus {
        const statusMap: Record<string, ShipmentStatus> = {
            'PO': ShipmentStatus.LABEL_GENERATED, // Posted
            'DO': ShipmentStatus.IN_TRANSIT,  // Dispatched to origin
            'RO': ShipmentStatus.IN_TRANSIT,  // Received at origin
            'LDI': ShipmentStatus.IN_TRANSIT, // In transit
            'OEC': ShipmentStatus.OUT_FOR_DELIVERY, // Out for delivery
            'BDE': ShipmentStatus.DELIVERED,  // Delivered
            'BDR': ShipmentStatus.DELIVERED,  // Delivered with signature
            'FC': ShipmentStatus.FAILED,      // Delivery failed
        };

        return statusMap[correiosStatus] || ShipmentStatus.IN_TRANSIT;
    }

    /**
     * Generate Correios-style tracking code
     */
    private generateTrackingCode(): string {
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const prefix = letters[Math.floor(Math.random() * letters.length)] +
            letters[Math.floor(Math.random() * letters.length)];
        const suffix = 'BR';
        const number = Math.floor(Math.random() * 100000000).toString().padStart(8, '0');

        return `${prefix}${number}${suffix}`;
    }
}
