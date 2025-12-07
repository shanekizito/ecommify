/**
 * Marketplace API Controller
 */

import { Request, Response, NextFunction } from 'express';
import { marketplaceOrchestrator } from '../../../application/orchestrators/marketplace-orchestrator';
import { createLogger } from '../../../infrastructure/logging/logger';

const logger = createLogger('MarketplaceController');

export class MarketplaceController {
    /**
     * Publish product to marketplace
     */
    async publishProduct(req: Request, res: Response, next: NextFunction) {
        try {
            const { sku, marketplace } = req.body;

            if (!sku || !marketplace) {
                return res.status(400).json({
                    success: false,
                    error: {
                        code: 'VALIDATION_ERROR',
                        message: 'SKU and marketplace are required',
                    },
                });
            }

            const result = await marketplaceOrchestrator.publishProduct(sku, marketplace);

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
     * Update inventory across marketplaces
     */
    async updateInventory(req: Request, res: Response, next: NextFunction) {
        try {
            const { sku } = req.params;
            const { stock } = req.body;

            if (!sku || stock === undefined) {
                return res.status(400).json({
                    success: false,
                    error: {
                        code: 'VALIDATION_ERROR',
                        message: 'SKU and stock are required',
                    },
                });
            }

            const result = await marketplaceOrchestrator.updateInventory(sku, stock);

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
     * Import orders from marketplaces
     */
    async importOrders(req: Request, res: Response, next: NextFunction) {
        try {
            const { marketplace } = req.query;

            const result = await marketplaceOrchestrator.importOrders(marketplace as string);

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
     * Sync all products to marketplace
     */
    async syncAllProducts(req: Request, res: Response, next: NextFunction) {
        try {
            const { marketplace } = req.body;

            if (!marketplace) {
                return res.status(400).json({
                    success: false,
                    error: {
                        code: 'VALIDATION_ERROR',
                        message: 'Marketplace is required',
                    },
                });
            }

            const result = await marketplaceOrchestrator.syncAllProducts(marketplace);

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
}

export const marketplaceController = new MarketplaceController();
