/**
 * Logistics API Controller
 */

import { Request, Response, NextFunction } from 'express';
import { logisticsOrchestrator } from '../../../application/orchestrators/logistics-orchestrator';
import { Address, Dimensions } from '../../../domain/models/value-objects';
import { createLogger } from '../../../infrastructure/logging/logger';

const logger = createLogger('LogisticsController');

export class LogisticsController {
    /**
     * Get freight quotes
     */
    async getFreightQuotes(req: Request, res: Response, next: NextFunction) {
        try {
            const { origin, destination, dimensions } = req.body;

            // Validate required fields
            if (!origin || !destination || !dimensions) {
                return res.status(400).json({
                    success: false,
                    error: {
                        code: 'VALIDATION_ERROR',
                        message: 'Missing required fields: origin, destination, dimensions',
                    },
                });
            }

            // Create value objects
            const originAddress = new Address(
                origin.street,
                origin.number,
                origin.complement || '',
                origin.neighborhood,
                origin.city,
                origin.state,
                origin.zipCode,
                origin.country || 'BR'
            );

            const destAddress = new Address(
                destination.street,
                destination.number,
                destination.complement || '',
                destination.neighborhood,
                destination.city,
                destination.state,
                destination.zipCode,
                destination.country || 'BR'
            );

            const packageDims = new Dimensions(
                dimensions.length,
                dimensions.width,
                dimensions.height,
                dimensions.weight
            );

            // Get quotes
            const quotes = await logisticsOrchestrator.getFreightQuotes({
                origin: originAddress,
                destination: destAddress,
                dimensions: packageDims,
            });

            res.json({
                success: true,
                data: quotes,
                metadata: {
                    timestamp: new Date(),
                    requestId: (req as any).id,
                },
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Generate shipping label
     */
    async generateLabel(req: Request, res: Response, next: NextFunction) {
        try {
            const { orderId, carrier, service, origin, destination, dimensions } = req.body;

            if (!orderId || !carrier || !service || !origin || !destination || !dimensions) {
                return res.status(400).json({
                    success: false,
                    error: {
                        code: 'VALIDATION_ERROR',
                        message: 'Missing required fields',
                    },
                });
            }

            const originAddress = new Address(
                origin.street,
                origin.number,
                origin.complement || '',
                origin.neighborhood,
                origin.city,
                origin.state,
                origin.zipCode,
                origin.country || 'BR'
            );

            const destAddress = new Address(
                destination.street,
                destination.number,
                destination.complement || '',
                destination.neighborhood,
                destination.city,
                destination.state,
                destination.zipCode,
                destination.country || 'BR'
            );

            const packageDims = new Dimensions(
                dimensions.length,
                dimensions.width,
                dimensions.height,
                dimensions.weight
            );

            const result = await logisticsOrchestrator.generateLabel({
                orderId,
                carrier,
                service,
                origin: originAddress,
                destination: destAddress,
                dimensions: packageDims,
            });

            res.json({
                success: true,
                data: result,
                metadata: {
                    timestamp: new Date(),
                    requestId: (req as any).id,
                },
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Track shipment
     */
    async trackShipment(req: Request, res: Response, next: NextFunction) {
        try {
            const { trackingCode } = req.params;

            if (!trackingCode) {
                return res.status(400).json({
                    success: false,
                    error: {
                        code: 'VALIDATION_ERROR',
                        message: 'Tracking code is required',
                    },
                });
            }

            const tracking = await logisticsOrchestrator.trackShipment(trackingCode);

            res.json({
                success: true,
                data: tracking,
                metadata: {
                    timestamp: new Date(),
                    requestId: (req as any).id,
                },
            });
        } catch (error) {
            next(error);
        }
    }
}

export const logisticsController = new LogisticsController();
