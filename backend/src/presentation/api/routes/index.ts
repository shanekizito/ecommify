/**
 * API Routes Configuration
/**
 * API Routes Configuration
 */

import { Router } from 'express';
import { paymentController } from '../controllers/payment-controller';
import { healthController } from '../controllers/health-controller';
import { logisticsController } from '../controllers/logistics-controller';
// import { marketplaceController } from '../controllers/marketplace-controller';

const router = Router();

// Health endpoints
router.get('/health', healthController.getHealth.bind(healthController));
router.get('/health/circuit-breakers', healthController.getCircuitBreakers.bind(healthController));
router.get('/health/queues', healthController.getQueueStats.bind(healthController));

// Payment endpoints
router.post('/payments', paymentController.processPayment.bind(paymentController));
router.post('/payments/:paymentId/refund', paymentController.refundPayment.bind(paymentController));
router.get('/payments/:gateway/:transactionId', paymentController.queryPayment.bind(paymentController));

// Logistics endpoints
router.post('/logistics/quotes', logisticsController.getFreightQuotes.bind(logisticsController));
router.post('/logistics/labels', logisticsController.generateLabel.bind(logisticsController));
router.get('/logistics/track/:trackingCode', logisticsController.trackShipment.bind(logisticsController));

// Marketplace endpoints - temporarily disabled due to type errors
// router.post('/marketplace/publish', marketplaceController.publishProduct.bind(marketplaceController));
// router.put('/marketplace/inventory/:sku', marketplaceController.updateInventory.bind(marketplaceController));
// router.post('/marketplace/import-orders', marketplaceController.importOrders.bind(marketplaceController));
// router.post('/marketplace/sync-all', marketplaceController.syncAllProducts.bind(marketplaceController));

export default router;
