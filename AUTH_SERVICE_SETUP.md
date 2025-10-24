# Billiards Central Auth Service Setup

## Overview
This is a dedicated authentication service for the Billiards platform with its own separate database.

## Database Architecture
- **Auth Service Database**: `billiards_auth` (Port 5433)
- **Customer Portal Database**: `billiards_customer` (Port 5432)
- **Organization Portal Database**: `billiards_organization` (Port 5434)

## Quick Start

### 1. Development Setup
```bash
# Start auth service with database
docker-compose -f docker-compose.auth.dev.yml up -d

# Check logs
docker-compose -f docker-compose.auth.dev.yml logs -f billiards-auth-dev
```

### 2. Production Setup
```bash
# Start auth service with database
docker-compose -f docker-compose.auth.yml up -d

# Check logs
docker-compose -f docker-compose.auth.yml logs -f billiards-auth
```

## Environment Variables

### Required Environment Variables
```bash
# Database Configuration
AUTH_DB_HOST=localhost
AUTH_DB_PORT=5432
AUTH_DB_NAME=billiards_auth
AUTH_DB_USER=postgres
AUTH_DB_PASSWORD=your_password

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_IN=7d

# Service Configuration
NODE_ENV=production
PORT=3005
```

## API Endpoints

### Phase 1 - Critical APIs
- `POST /api/v1/auth/register` - Register customer or organizer
- `POST /api/v1/auth/login` - Login with identifier and password
- `POST /api/v1/auth/verify` - Verify JWT tokens
- `POST /api/v1/auth/refresh` - Refresh access tokens
- `GET /api/v1/auth/health` - Health check

### Phase 2 - Important APIs
- `POST /api/v1/auth/logout` - Logout user
- `POST /api/v1/auth/change-password` - Change password
- `POST /api/v1/auth/forgot-password` - Send password reset
- `POST /api/v1/auth/reset-password` - Reset password
- `GET /api/v1/auth/profile` - Get user profile

## Database Schema

### Users Table
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    user_type VARCHAR(20) NOT NULL CHECK (user_type IN ('customer', 'organizer')),
    identifier_type VARCHAR(20) NOT NULL CHECK (identifier_type IN ('email', 'org_id')),
    is_active BOOLEAN DEFAULT TRUE,
    is_verified BOOLEAN DEFAULT FALSE,
    last_login_at TIMESTAMP,
    last_login_ip INET,
    login_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMP,
    password_reset_token VARCHAR(255),
    password_reset_expires TIMESTAMP,
    verification_token VARCHAR(255),
    verification_expires TIMESTAMP,
    password_changed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(identifier, identifier_type)
);
```

## Testing the Service

### 1. Register a Customer
```bash
curl -X POST http://localhost:3005/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "identifier": "john@customer.com",
    "password": "password123",
    "userType": "customer"
  }'
```

### 2. Register an Organizer
```bash
curl -X POST http://localhost:3005/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "identifier": "ORG001",
    "password": "password123",
    "userType": "organizer"
  }'
```

### 3. Login
```bash
curl -X POST http://localhost:3005/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "identifier": "john@customer.com",
    "password": "password123",
    "identifierType": "email"
  }'
```

### 4. Verify Token
```bash
curl -X POST http://localhost:3005/api/v1/auth/verify \
  -H "Content-Type: application/json" \
  -d '{
    "token": "your-jwt-token-here"
  }'
```

### 5. Health Check
```bash
curl http://localhost:3005/api/v1/auth/health
```

## Monitoring

### Health Check
- **Endpoint**: `GET /api/v1/auth/health`
- **Response**: Service status and database connectivity

### Database Connection
- **Host**: localhost
- **Port**: 5433 (development) / 5432 (production)
- **Database**: billiards_auth
- **Username**: postgres

## Security Considerations

1. **JWT Secret**: Use a strong, unique secret key
2. **Database Password**: Use strong passwords
3. **Rate Limiting**: Implement rate limiting for login attempts
4. **HTTPS**: Use HTTPS in production
5. **Environment Variables**: Never commit secrets to version control

## Troubleshooting

### Database Connection Issues
```bash
# Check if database is running
docker-compose -f docker-compose.auth.dev.yml ps

# Check database logs
docker-compose -f docker-compose.auth.dev.yml logs auth-postgres-dev

# Restart database
docker-compose -f docker-compose.auth.dev.yml restart auth-postgres-dev
```

### Service Issues
```bash
# Check service logs
docker-compose -f docker-compose.auth.dev.yml logs billiards-auth-dev

# Restart service
docker-compose -f docker-compose.auth.dev.yml restart billiards-auth-dev
```

## Next Steps

1. **Deploy to Production**: Use the production Docker Compose file
2. **Set up Monitoring**: Add monitoring and alerting
3. **Implement Rate Limiting**: Add rate limiting middleware
4. **Add Logging**: Implement structured logging
5. **Security Audit**: Perform security audit before production
