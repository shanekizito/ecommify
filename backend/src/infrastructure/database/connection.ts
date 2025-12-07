/**
 * MongoDB Database Connection and Configuration
 */

import mongoose from 'mongoose';
import { createLogger } from '../logging/logger';

const logger = createLogger('Database');

class Database {
    private isConnected = false;

    async connect(uri?: string): Promise<void> {
        if (this.isConnected) {
            logger.info('Database already connected');
            return;
        }

        const mongoUri = uri || process.env.MONGODB_URI || 'mongodb://localhost:27017/ecommerce-integration';

        try {
            await mongoose.connect(mongoUri, {
                maxPoolSize: 10,
                serverSelectionTimeoutMS: 5000,
                socketTimeoutMS: 45000,
            });

            this.isConnected = true;
            logger.info('Database connected successfully', { uri: mongoUri.replace(/\/\/.*@/, '//***:***@') });

            // Handle connection events
            mongoose.connection.on('error', (error) => {
                logger.error('Database connection error', error);
            });

            mongoose.connection.on('disconnected', () => {
                logger.warn('Database disconnected');
                this.isConnected = false;
            });

            mongoose.connection.on('reconnected', () => {
                logger.info('Database reconnected');
                this.isConnected = true;
            });

        } catch (error) {
            logger.error('Failed to connect to database', error as Error);
            throw error;
        }
    }

    async disconnect(): Promise<void> {
        if (!this.isConnected) {
            return;
        }

        await mongoose.disconnect();
        this.isConnected = false;
        logger.info('Database disconnected');
    }

    getConnection() {
        return mongoose.connection;
    }

    isHealthy(): boolean {
        return this.isConnected && mongoose.connection.readyState === 1;
    }
}

export const database = new Database();
export default mongoose;
