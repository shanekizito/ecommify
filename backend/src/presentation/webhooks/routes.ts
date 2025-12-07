/**
 * Webhook Routes Configuration
 */

import { Router } from 'express';
import { webhookHandler } from '../webhooks/webhook-handler';

const router = Router();

// Webhook endpoint for all payment providers
router.post('/:provider', webhookHandler.handleWebhook.bind(webhookHandler));

export default router;
