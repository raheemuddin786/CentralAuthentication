import { Pool } from 'pg';

// Central Auth Service Database Configuration
const pool = new Pool({
  host: process.env.AUTH_DB_HOST || process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.AUTH_DB_PORT || process.env.DB_PORT || '5432'),
  database: process.env.AUTH_DB_NAME || 'billiards',
  user: process.env.AUTH_DB_USER || process.env.DB_USER || 'postgres',
  password: process.env.AUTH_DB_PASSWORD || process.env.DB_PASSWORD || 'auth_password_123',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

export default pool;
