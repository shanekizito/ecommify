/**
 * Credential Store with AES-256-GCM Encryption
 * Custom implementation without heavy dependencies
 */

import crypto from 'crypto';
import { createLogger } from '../logging/logger';

const logger = createLogger('CredentialStore');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;

export interface EncryptedCredential {
    provider: string;
    environment: 'sandbox' | 'production';
    encryptedData: string;
    createdAt: Date;
    updatedAt: Date;
}

export class CredentialStore {
    private masterKey: Buffer;
    private inMemoryStore: Map<string, any> = new Map();

    constructor(masterKeyString?: string) {
        const keyString = masterKeyString || process.env.MASTER_ENCRYPTION_KEY;

        if (!keyString) {
            throw new Error('MASTER_ENCRYPTION_KEY is required');
        }

        // Derive key from master key string
        this.masterKey = crypto.scryptSync(keyString, 'salt', KEY_LENGTH);
    }

    /**
     * Encrypt sensitive data
     */
    private encrypt(plaintext: string): string {
        try {
            // Generate random IV
            const iv = crypto.randomBytes(IV_LENGTH);

            // Create cipher
            const cipher = crypto.createCipheriv(ALGORITHM, this.masterKey, iv);

            // Encrypt
            let encrypted = cipher.update(plaintext, 'utf8', 'hex');
            encrypted += cipher.final('hex');

            // Get authentication tag
            const tag = cipher.getAuthTag();

            // Combine IV + encrypted + tag
            const combined = Buffer.concat([iv, Buffer.from(encrypted, 'hex'), tag]);

            return combined.toString('base64');
        } catch (error) {
            logger.error('Encryption error', error);
            throw new Error('Failed to encrypt data');
        }
    }

    /**
     * Decrypt sensitive data
     */
    private decrypt(encryptedData: string): string {
        try {
            // Decode from base64
            const combined = Buffer.from(encryptedData, 'base64');

            // Extract IV, encrypted data, and tag
            const iv = combined.subarray(0, IV_LENGTH);
            const tag = combined.subarray(combined.length - TAG_LENGTH);
            const encrypted = combined.subarray(IV_LENGTH, combined.length - TAG_LENGTH);

            // Create decipher
            const decipher = crypto.createDecipheriv(ALGORITHM, this.masterKey, iv);
            decipher.setAuthTag(tag);

            // Decrypt
            let decrypted = decipher.update(encrypted.toString('hex'), 'hex', 'utf8');
            decrypted += decipher.final('utf8');

            return decrypted;
        } catch (error) {
            logger.error('Decryption error', error);
            throw new Error('Failed to decrypt data');
        }
    }

    /**
     * Store credentials (in-memory for now, extend to DB later)
     */
    async storeCredentials(
        provider: string,
        environment: 'sandbox' | 'production',
        credentials: Record<string, any>
    ): Promise<void> {
        const key = `${provider}:${environment}`;
        const plaintext = JSON.stringify(credentials);
        const encrypted = this.encrypt(plaintext);

        this.inMemoryStore.set(key, {
            provider,
            environment,
            encryptedData: encrypted,
            createdAt: new Date(),
            updatedAt: new Date(),
        });

        logger.info('Credentials stored', { provider, environment });
    }

    /**
     * Retrieve credentials
     */
    async getCredentials(
        provider: string,
        environment: 'sandbox' | 'production' = 'sandbox'
    ): Promise<Record<string, any> | null> {
        const key = `${provider}:${environment}`;
        const stored = this.inMemoryStore.get(key);

        if (!stored) {
            // Fallback to environment variables
            return this.getCredentialsFromEnv(provider);
        }

        const decrypted = this.decrypt(stored.encryptedData);
        return JSON.parse(decrypted);
    }

    /**
     * Get credentials from environment variables (fallback)
     */
    private getCredentialsFromEnv(provider: string): Record<string, any> | null {
        const providerUpper = provider.toUpperCase().replace(/-/g, '_');

        // Try to find environment variables for this provider
        const envVars: Record<string, any> = {};

        Object.keys(process.env).forEach(key => {
            if (key.startsWith(providerUpper + '_')) {
                const credKey = key.replace(providerUpper + '_', '').toLowerCase();
                envVars[credKey] = process.env[key];
            }
        });

        return Object.keys(envVars).length > 0 ? envVars : null;
    }

    /**
     * Delete credentials
     */
    async deleteCredentials(
        provider: string,
        environment: 'sandbox' | 'production'
    ): Promise<void> {
        const key = `${provider}:${environment}`;
        this.inMemoryStore.delete(key);
        logger.info('Credentials deleted', { provider, environment });
    }

    /**
     * List all stored providers
     */
    async listProviders(): Promise<Array<{ provider: string; environment: string }>> {
        return Array.from(this.inMemoryStore.keys()).map(key => {
            const [provider, environment] = key.split(':');
            return { provider, environment };
        });
    }
}

// Export singleton instance
export const credentialStore = new CredentialStore();
