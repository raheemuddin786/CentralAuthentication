import 'reflect-metadata';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/v1/auth.routes';
import organizerRoutes from './routes/v1/organizers.routes';
import publicRoutes from './routes/v1/public.routes';
import { secrets, logSecretStatus } from './config/secrets';
import { initializeDatabase } from './config/orm';

// Load environment variables
dotenv.config();

// Log secret status on startup
try {
  logSecretStatus();
  console.log('✅ Secrets loaded successfully');
} catch (error) {
  console.error('❌ Secret loading failed:', error);
  process.exit(1);
}

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Serve static files (uploads)
app.use('/uploads', express.static('uploads'));

// Routes
app.get('/', (req, res) => {
  res.json({
    message: 'Hello World from nBilliardsNodeJS!',
    timestamp: new Date().toISOString(),
    status: 'success'
  });
});

app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// Test endpoint that doesn't require database
app.get('/api/test', (req, res) => {
  console.log('🔍 API test endpoint hit');
  res.json({
    success: true,
    message: 'API is working!',
    timestamp: new Date().toISOString(),
    endpoints: {
      auth: '/api/v1/auth/*',
      health: '/health',
      main: '/'
    }
  });
});

// Simple test route
app.get('/test', (req, res) => {
  console.log('🔍 Simple test endpoint hit');
  res.json({ message: 'Simple test works!' });
});

// API Routes
console.log('🔗 Registering auth routes...');
app.use('/api/v1/auth', authRoutes);
console.log('✅ Auth routes registered successfully');

console.log('🔗 Registering organizer routes...');
app.use('/api/v1/organizers', organizerRoutes);
console.log('✅ Organizer routes registered successfully');

console.log('🔗 Registering public routes...');
app.use('/api/v1/public', publicRoutes);
console.log('✅ Public routes registered successfully');

// Initialize database connection (non-blocking)
const startServer = async () => {
  try {
    await initializeDatabase();
    console.log('✅ Database initialized successfully');
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
    console.log('⚠️  Server will continue without database connection');
    console.log('💡 To fix: Start Docker Desktop and run: docker-compose up -d postgres');
  }
};

// Start database connection (don't block server startup)
startServer().catch(() => {
  // Ignore database errors, server should continue
});

export default app;
