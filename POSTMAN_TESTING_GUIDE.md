# Billiards Central Auth Service - Postman Testing Guide

## 🚀 Quick Start

### 1. Import Collection and Environment
1. Open Postman
2. Import `Billiards_Central_Auth_API_Collection.postman_collection.json`
3. Import `Billiards_Central_Auth_Environment.postman_environment.json`
4. Select the "Billiards Central Auth Environment" in the environment dropdown

### 2. Start the Service
```bash
# Development
docker-compose -f docker-compose.auth.dev.yml up -d

# Production
docker-compose -f docker-compose.auth.yml up -d
```

### 3. Test the Service
- **Health Check**: `GET http://localhost:3005/health`
- **Service Status**: Should return `{"status":"healthy"}`

## 📋 API Endpoints Overview

### 🔐 Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/register` | Register new user (customer/organizer) |
| POST | `/api/v1/auth/login` | Login with email or org_id |
| POST | `/api/v1/auth/check-user` | Check if user exists |
| POST | `/api/v1/auth/verify` | Verify JWT token |

### 🔄 Token Management
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/refresh` | Refresh access token |
| POST | `/api/v1/auth/logout` | Logout current session |
| POST | `/api/v1/auth/logout-all` | Logout all sessions |

### 🔑 Password Management
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/change-password` | Change password |
| POST | `/api/v1/auth/forgot-password` | Request password reset |
| POST | `/api/v1/auth/reset-password` | Reset password with token |

### 👤 User Management
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/auth/profile` | Get user profile |
| PUT | `/api/v1/auth/profile` | Update user profile |
| POST | `/api/v1/auth/verify-email` | Verify email address |

### 📱 Session Management
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/auth/sessions` | Get active sessions |
| DELETE | `/api/v1/auth/sessions/:sessionId` | Logout specific session |

## 🧪 Testing Scenarios

### 1. Complete Registration Flow
1. **Check User Exists (Before)** - Verify user doesn't exist
2. **Register New User** - Create new customer account
3. **Login with New User** - Authenticate and get tokens
4. **Get Profile** - Verify user data

### 2. Organizer Registration
1. **Register Organizer** - Create organization account with org_id
2. **Login as Organizer** - Authenticate with org_id
3. **Verify Account Type** - Check user type is 'organizer'

### 3. Token Management
1. **Login** - Get access and refresh tokens
2. **Verify Token** - Validate access token
3. **Refresh Token** - Get new access token
4. **Logout** - Invalidate current session

### 4. Error Handling
1. **Invalid Credentials** - Test wrong password
2. **Invalid Token** - Test expired/invalid token
3. **Unauthorized Access** - Test without token
4. **Duplicate Registration** - Test existing user registration

## 📊 Sample Request/Response

### Register Customer
```json
POST /api/v1/auth/register
{
  "identifier": "john.doe@example.com",
  "password": "SecurePass123!",
  "userType": "customer"
}

Response:
{
  "success": true,
  "message": "Customer registered successfully",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "uuid-here",
      "email": "john.doe@example.com",
      "accountType": "player",
      "isActive": true,
      "isVerified": false,
      "createdAt": "2025-09-25T09:08:54.362Z"
    }
  }
}
```

### Login User
```json
POST /api/v1/auth/login
{
  "identifier": "john.doe@example.com",
  "password": "SecurePass123!",
  "identifierType": "email"
}

Response:
{
  "success": true,
  "message": "Login successful",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "refresh-token-here",
    "expiresAt": "2025-09-25T09:23:54.362Z",
    "user": {
      "id": "uuid-here",
      "email": "john.doe@example.com",
      "accountType": "player",
      "isActive": true,
      "isVerified": false,
      "lastLogin": "2025-09-25T09:08:54.362Z"
    }
  }
}
```

## 🔧 Environment Variables

The Postman collection uses these variables:

- `{{baseUrl}}` - API base URL (http://localhost:3005)
- `{{accessToken}}` - JWT access token (auto-populated)
- `{{refreshToken}}` - Refresh token (auto-populated)
- `{{userId}}` - User ID (auto-populated)
- `{{sessionId}}` - Session ID for logout operations

## 🚨 Common Issues

### 1. Connection Refused
- Ensure Docker containers are running
- Check if port 3005 is available
- Verify database is connected

### 2. Authentication Errors
- Check if access token is valid
- Ensure token is in Authorization header
- Verify token format: `Bearer {{accessToken}}`

### 3. Database Errors
- Check database connection logs
- Verify database tables exist
- Ensure migration completed successfully

## 📈 Performance Testing

### Load Testing with Postman
1. Create a collection runner
2. Set iterations to 100-1000
3. Test registration and login endpoints
4. Monitor response times and error rates

### Expected Performance
- **Registration**: < 500ms
- **Login**: < 300ms
- **Token Verification**: < 100ms
- **Profile Access**: < 200ms

## 🔍 Monitoring

### Health Check
```bash
curl http://localhost:3005/health
```

### Database Status
```bash
docker-compose -f docker-compose.auth.dev.yml logs auth-postgres-dev
```

### Service Logs
```bash
docker-compose -f docker-compose.auth.dev.yml logs billiards-auth-dev
```

## 📝 Notes

- All timestamps are in UTC
- JWT tokens expire in 15 minutes
- Refresh tokens expire in 7 days
- Password must be at least 8 characters
- Email format is validated for customers
- Org ID format is validated for organizers

## 🆘 Support

If you encounter issues:
1. Check the service logs
2. Verify environment variables
3. Test with curl commands
4. Check database connectivity
5. Review the API documentation

---

**Happy Testing! 🎯**
