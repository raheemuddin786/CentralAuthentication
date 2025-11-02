import { DataSource } from 'typeorm';
import { User } from '../entities/auth/User.entity';
import { UserSession } from '../entities/auth/UserSession.entity';
import { LoginAttempt } from '../entities/auth/LoginAttempt.entity';
import { Tournament } from '../entities/Tournament.entity';
import { Round } from '../entities/Round.entity';
import { secrets } from './secrets';
import { getDatabaseConfig } from '../utils/database';

// Central Auth Service Database Configuration
const dbConfig = getDatabaseConfig();

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: dbConfig.host,
  port: dbConfig.port,
  database: dbConfig.database,
  username: dbConfig.username,
  password: dbConfig.password,
  ssl: dbConfig.ssl,
  entities: [
    User,
    UserSession,
    LoginAttempt,
    Tournament,
    Round
  ],
  synchronize: false, // Set to false in production
  logging: process.env.NODE_ENV === 'development',
  migrations: ['src/migrations/*.ts'],
  subscribers: ['src/subscribers/*.ts'],
});

// Initialize the data source
export const initializeDatabase = async () => {
  try {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
      console.log('✅ Database connection established');
    } else {
      console.log('✅ Database already initialized');
    }
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    // Don't throw error, let server continue without database
    console.log('⚠️  Continuing without database connection...');
    return false;
  }
  return true;
};
