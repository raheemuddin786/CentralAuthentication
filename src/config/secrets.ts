// Secret management configuration using Doppler
// This file handles loading secrets from Doppler in production
// Falls back to environment variables in development

import dotenv from 'dotenv';

// Load environment variables for development
if (process.env.NODE_ENV !== 'production') {
  dotenv.config();
}

// Secret configuration interface
export interface SecretConfig {
  // Database secrets (optional when DATABASE_URL is provided)
  AUTH_DB_HOST?: string;
  AUTH_DB_PORT?: string;
  AUTH_DB_NAME?: string;
  AUTH_DB_USER?: string;
  AUTH_DB_PASSWORD?: string;
  DATABASE_URL: string;

  // JWT secrets
  JWT_SECRET: string;

  // Redis secrets
  REDIS_URL?: string;

  // Application secrets (optional with defaults)
  NODE_ENV?: string;
  PORT?: string;
}

// Load secrets from Doppler or environment variables
const loadSecrets = (): SecretConfig => {
  // In production, Doppler injects secrets as environment variables
  // In development, we use .env file

  const requiredSecrets = [
    'DATABASE_URL', 'JWT_SECRET'
  ];

  const optionalSecrets = [
    'AUTH_DB_HOST', 'AUTH_DB_PORT', 'AUTH_DB_NAME', 'AUTH_DB_USER', 'AUTH_DB_PASSWORD', 'REDIS_URL', 'NODE_ENV', 'PORT'
  ];

  const missingSecrets: string[] = [];

  const secrets: Partial<SecretConfig> = {};

  // Check required secrets
  for (const secret of requiredSecrets) {
    const value = process.env[secret];
    if (!value) {
      missingSecrets.push(secret);
    } else {
      secrets[secret as keyof SecretConfig] = value;
    }
  }

  // Load optional secrets (with defaults)
  for (const secret of optionalSecrets) {
    const value = process.env[secret];
    if (value) {
      secrets[secret as keyof SecretConfig] = value;
    }
  }

  // Set defaults for optional secrets
  if (!secrets.AUTH_DB_HOST) secrets.AUTH_DB_HOST = 'localhost';
  if (!secrets.AUTH_DB_PORT) secrets.AUTH_DB_PORT = '5432';
  if (!secrets.AUTH_DB_NAME) secrets.AUTH_DB_NAME = 'billiards';
  if (!secrets.AUTH_DB_USER) secrets.AUTH_DB_USER = 'postgres';
  if (!secrets.AUTH_DB_PASSWORD) secrets.AUTH_DB_PASSWORD = 'password123';
  if (!secrets.REDIS_URL) secrets.REDIS_URL = 'redis://localhost:6379';
  if (!secrets.NODE_ENV) secrets.NODE_ENV = 'development';
  if (!secrets.PORT) secrets.PORT = '3000';

  if (missingSecrets.length > 0) {
    throw new Error(`Missing required secrets: ${missingSecrets.join(', ')}`);
  }

  return secrets as SecretConfig;
};

// Export the loaded secrets
export const secrets = loadSecrets();

// Validation function
export const validateSecrets = (): boolean => {
  try {
    loadSecrets();
    return true;
  } catch (error) {
    console.error('Secret validation failed:', error);
    return false;
  }
};

// Log secret status (without exposing values)
export const logSecretStatus = (): void => {
  try {
    const loadedSecrets = loadSecrets();
    console.log('🔐 Secret Management Status:');
    console.log(`   Environment: ${loadedSecrets.NODE_ENV || 'development'}`);
    console.log(`   Database: ${loadedSecrets.AUTH_DB_HOST}:${loadedSecrets.AUTH_DB_PORT}/${loadedSecrets.AUTH_DB_NAME}`);
    console.log(`   Redis: ${loadedSecrets.REDIS_URL ? 'Configured' : 'Not configured'}`);
    console.log(`   JWT Secret: ${loadedSecrets.JWT_SECRET ? 'Configured' : 'Missing'}`);
    console.log(`   Port: ${loadedSecrets.PORT || '3001'}`);
  } catch (error) {
    console.log('🔐 Secret Management Status:');
    console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`   Database: ${process.env.AUTH_DB_HOST || process.env.AUTH_DB_HOST || 'undefined'}:${process.env.AUTH_DB_PORT || process.env.AUTH_DB_PORT || 'undefined'}/${process.env.AUTH_DB_NAME || process.env.AUTH_DB_NAME || 'undefined'}`);
    console.log(`   Redis: ${process.env.REDIS_URL ? 'Configured' : 'Not configured'}`);
    console.log(`   JWT Secret: ${process.env.JWT_SECRET ? 'Configured' : 'Missing'}`);
    console.log(`   Port: ${process.env.PORT || '3001'}`);
  }
};
