/**
 * Express Application Setup
 */

import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { requestLogger } from './presentation/api/middlewares/request-logger';
import { errorHandler, notFoundHandler } from './presentation/api/middlewares/error-handler';
import apiRoutes from './presentation/api/routes';
import webhookRoutes from './presentation/webhooks/routes';
import { database } from './infrastructure/database/connection';
import { queueManager, QueueName } from './infrastructure/queue/queue-manager';
import { webhookHandler } from './presentation/webhooks/webhook-handler';
import { paymentOrchestrator } from './application/orchestrators/payment-orchestrator';
import { logisticsOrchestrator } from './application/orchestrators/logistics-orchestrator';
import { StripeAdapter } from './infrastructure/adapters/payments/stripe-adapter';
import { MercadoPagoAdapter } from './infrastructure/adapters/payments/mercadopago-adapter';
import { CorreiosAdapter } from './infrastructure/adapters/logistics/correios-adapter';
import { MelhorEnvioAdapter } from './infrastructure/adapters/logistics/melhor-envio-adapter';
import { createLogger } from './infrastructure/logging/logger';

dotenv.config();

const logger = createLogger('App');

export class App {
    public app: Application;
    private port: number;

    constructor() {
        this.app = express();
        this.port = parseInt(process.env.PORT || '3000');

        this.initializeMiddlewares();
        this.initializeRoutes();
        this.initializeErrorHandling();
    }

    private initializeMiddlewares(): void {
        this.app.use(helmet());
        this.app.use(cors());
        this.app.use(express.json());
        this.app.use(express.urlencoded({ extended: true }));
        this.app.use(requestLogger);
    }

    private initializeRoutes(): void {
        this.app.use('/api/v1', apiRoutes);
        this.app.use('/webhooks', webhookRoutes);

        this.app.get('/', (req, res) => {
            res.json({
                service: 'E-commerce Integration System',
                version: '1.0.0',
                status: 'running',
                timestamp: new Date(),
            });
        });
    }

    private initializeErrorHandling(): void {
        this.app.use(notFoundHandler);
        this.app.use(errorHandler);
    }

    private async initializeDatabase(): Promise<void> {
        try {
            await database.connect();
            logger.info('Database initialized');
        } catch (error) {
            logger.error('Failed to initialize database', error as Error);
            throw error;
        }
    }

    private async initializePaymentAdapters(): Promise<void> {
        try {
            const stripeAdapter = new StripeAdapter();
            await stripeAdapter.initialize();
            paymentOrchestrator.registerAdapter(stripeAdapter);

            const mercadoPagoAdapter = new MercadoPagoAdapter();
            await mercadoPagoAdapter.initialize();
            paymentOrchestrator.registerAdapter(mercadoPagoAdapter);

            logger.info('Payment adapters initialized');
        } catch (error) {
            logger.error('Failed to initialize payment adapters', error as Error);
        }
    }

    private async initializeLogisticsAdapters(): Promise<void> {
        try {
            const correiosAdapter = new CorreiosAdapter();
            await correiosAdapter.initialize();
            logisticsOrchestrator.registerAdapter(correiosAdapter);

            const melhorEnvioAdapter = new MelhorEnvioAdapter();
            await melhorEnvioAdapter.initialize();
            logisticsOrchestrator.registerAdapter(melhorEnvioAdapter);

            logger.info('Logistics adapters initialized');
        } catch (error) {
            logger.error('Failed to initialize logistics adapters', error as Error);
        }
    }

    private initializeQueueProcessors(): void {
        queueManager.process(
            QueueName.WEBHOOKS_INCOMING,
            async (job) => {
                await webhookHandler.processWebhookJob(job);
            },
            5
        );

        logger.info('Queue processors initialized');
    }

    public async start(): Promise<void> {
        try {
            logger.info('Starting E-commerce Integration System...');

            await this.initializeDatabase();
            await this.initializePaymentAdapters();
            await this.initializeLogisticsAdapters();
            this.initializeQueueProcessors();

            this.app.listen(this.port, () => {
                logger.info(`✅ Server started successfully!`, {
                    port: this.port,
                    environment: process.env.NODE_ENV || 'development',
                });
                console.log(`\n🚀 Server running at http://localhost:${this.port}\n`);
            });
        } catch (error) {
            logger.error('Failed to start server', error as Error);
            process.exit(1);
        }
    }

    public async stop(): Promise<void> {
        try {
            await database.disconnect();
            await queueManager.closeAll();
            logger.info('Server stopped gracefully');
        } catch (error) {
            logger.error('Error during shutdown', error as Error);
        }
    }
}

export const app = new App();
