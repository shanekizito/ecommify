/**
 * Main application bootstrap script
 * Demonstrates payment orchestrator usage
 */

import dotenv from 'dotenv';
dotenv.config();

import { App } from './app';
import { paymentOrchestrator } from './application/orchestrators/payment-orchestrator';
import { Money } from './domain/models/value-objects';
import { PaymentMethod } from './domain/models/payment.model';
import { createLogger } from './infrastructure/logging/logger';

const logger = createLogger('Bootstrap');

async function demonstratePayment() {
    // Wait for app to start
    await new Promise(resolve => setTimeout(resolve, 2000));

    logger.info('=== Payment Orchestrator Demonstration ===');

    try {
        // Example payment request
        const paymentRequest = {
            orderId: 'ORDER-DEMO-001',
            amount: new Money(100.50, 'BRL'),
            method: PaymentMethod.CREDIT_CARD,
            customerEmail: 'customer@example.com',
            customerName: 'João Silva',
            customerDocument: '12345678900',
            metadata: {
                demo: true,
            },
        };

        logger.info('Processing demo payment...', {
            orderId: paymentRequest.orderId,
            amount: paymentRequest.amount.amount,
        });

        // Note: This will fail in demo mode without real credentials
        // In production, ensure payment gateway credentials are configured
        const result = await paymentOrchestrator.processPayment(paymentRequest);

        logger.info('Payment result', {
            success: result.success,
            transactionId: result.transactionId,
        });
    } catch (error) {
        logger.error('Demo payment failed (expected without credentials)', error as Error);
    }
}

// Bootstrap the application
const app = new App();

app.start().then(() => {
    logger.info('✅ Application started successfully!');
    logger.info('📡 API server running at http://localhost:3000');
    logger.info('🔍 Health check: http://localhost:3000/api/v1/health');
    logger.info('📊 Circuit breakers: http://localhost:3000/api/v1/health/circuit-breakers');

    // Uncomment to run demo payment
    // demonstratePayment();
}).catch((error) => {
    logger.error('Failed to start application', error);
    process.exit(1);
});

// ... rest of graceful shutdown code is in src/index.ts
