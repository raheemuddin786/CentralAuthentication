import { Pool } from 'pg';
import { getDatabaseConfig } from '../utils/database';

// Central Auth Service Database Configuration
const dbConfig = getDatabaseConfig();

const pool = new Pool({
  host: dbConfig.host,
  port: dbConfig.port,
  database: dbConfig.database,
  user: dbConfig.username,
  password: dbConfig.password,
  ssl: dbConfig.ssl,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

export default pool;
