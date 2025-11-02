import { DataSource } from 'typeorm';
import { User } from '../entities/auth/User.entity';
import { UserSession } from '../entities/auth/UserSession.entity';
import { LoginAttempt } from '../entities/auth/LoginAttempt.entity';
import { Tournament } from '../entities/Tournament.entity';
import { Round } from '../entities/Round.entity';
import { secrets } from './secrets';

// Central Auth Service Database Configuration
export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.AUTH_DB_HOST || process.env.AUTH_DB_HOST || 'localhost',
  port: parseInt(process.env.AUTH_DB_PORT || process.env.AUTH_DB_PORT || '5432'),
  database: process.env.AUTH_DB_NAME || 'billiards',
  username: process.env.AUTH_DB_USER || process.env.AUTH_DB_USER || 'postgres',
  password: process.env.AUTH_DB_PASSWORD || process.env.AUTH_DB_PASSWORD || 'auth_password_123',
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
