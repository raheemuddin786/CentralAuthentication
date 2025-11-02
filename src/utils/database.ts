/**
 * Database URL parsing utilities
 * Parses PostgreSQL connection URLs and extracts individual components
 */

import { parse as parseUrl } from 'url';

export interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl?: boolean | object;
}

/**
 * Parses a PostgreSQL DATABASE_URL and extracts connection components
 * Expected format: postgresql://username:password@host:port/database
 *
 * @param databaseUrl - The DATABASE_URL to parse
 * @returns DatabaseConfig object with extracted components
 * @throws Error if URL is invalid or missing required components
 */
export function parseDatabaseUrl(databaseUrl: string): DatabaseConfig {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  let url;

  try {
    url = parseUrl(databaseUrl);
  } catch (error) {
    throw new Error(`Invalid DATABASE_URL format: ${databaseUrl}`);
  }

  // Validate protocol
  if (url.protocol !== 'postgresql:' && url.protocol !== 'postgres:') {
    throw new Error('DATABASE_URL must use postgresql:// or postgres:// protocol');
  }

  // Extract auth components
  const auth = url.auth;
  if (!auth) {
    throw new Error('DATABASE_URL must include username and password');
  }

  const [username, password] = auth.split(':');
  if (!username || !password) {
    throw new Error('DATABASE_URL must include both username and password');
  }

  // Extract components
  const host = url.hostname;
  const port = url.port ? parseInt(url.port, 10) : 5432;
  const database = url.pathname ? url.pathname.substring(1) : ''; // Remove leading slash

  // Validate required components
  if (!host) {
    throw new Error('DATABASE_URL must include a host');
  }

  if (!database) {
    throw new Error('DATABASE_URL must include a database name');
  }

  return {
    host,
    port,
    database,
    username: decodeURIComponent(username),
    password: decodeURIComponent(password),
  };
}

/**
 * Determines if SSL should be enabled for database connections
 * Controlled by DB_SSL_ENABLED environment variable
 *
 * @returns true if SSL should be enabled, false otherwise
 */
function shouldUseSSL(): boolean {
  const sslEnabled = process.env.DB_SSL_ENABLED;
  if (sslEnabled === undefined) {
    return false; // Default to no SSL if not specified
  }
  return sslEnabled.toLowerCase() === 'true' || sslEnabled === '1';
}

/**
 * Gets database configuration from DATABASE_URL or individual environment variables
 * Prioritizes DATABASE_URL if available, falls back to individual variables
 * Automatically enables SSL for remote databases
 *
 * @param databaseUrl - Optional DATABASE_URL, defaults to process.env.DATABASE_URL
 * @returns DatabaseConfig object
 */
export function getDatabaseConfig(databaseUrl?: string): DatabaseConfig {
  const url = databaseUrl || process.env.DATABASE_URL;

  if (url) {
    try {
      const config = parseDatabaseUrl(url);
      // Enable SSL based on environment variable
      if (shouldUseSSL()) {
        config.ssl = { rejectUnauthorized: false }; // Allow self-signed certificates
      }
      return config;
    } catch (error) {
      console.warn('Failed to parse DATABASE_URL, falling back to individual variables:', error instanceof Error ? error.message : String(error));
    }
  }

  // Fallback to individual environment variables
  const config: DatabaseConfig = {
    host: process.env.AUTH_DB_HOST || 'localhost',
    port: parseInt(process.env.AUTH_DB_PORT || '5432', 10),
    database: process.env.AUTH_DB_NAME || 'billiards',
    username: process.env.AUTH_DB_USER || 'postgres',
    password: process.env.AUTH_DB_PASSWORD || 'auth_password_123',
  };

  // Enable SSL based on environment variable in fallback mode too
  if (shouldUseSSL()) {
    config.ssl = { rejectUnauthorized: false };
  }

  return config;
}
