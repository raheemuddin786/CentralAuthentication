# 🎯 Billiards Platform API - Postman Collection Setup Guide

## 📥 **Files Created:**
1. **`Billiards_Platform_API_Collection.postman_collection.json`** - Complete API collection
2. **`Billiards_Platform_Environment.postman_environment.json`** - Environment variables
3. **`POSTMAN_SETUP_GUIDE.md`** - This setup guide

---

## 🚀 **Quick Setup (5 minutes)**

### **Step 1: Import Collection**
1. Open Postman
2. Click **"Import"** button
3. Select **`Billiards_Platform_API_Collection.postman_collection.json`**
4. Click **"Import"**

### **Step 2: Import Environment**
1. Click **"Import"** button again
2. Select **`Billiards_Platform_Environment.postman_environment.json`**
3. Click **"Import"**

### **Step 3: Select Environment**
1. Click the **environment dropdown** (top-right)
2. Select **"Billiards Platform Environment"**

### **Step 4: Update Base URL (if needed)**
1. Click the **eye icon** next to environment dropdown
2. Update `base_url` if your server runs on different port:
   - **Local Development:** `http://localhost:3001`
   - **Railway:** `https://your-app.railway.app`
   - **Render:** `https://your-app.onrender.com`

---

## 🧪 **Testing Workflow**

### **1. Test System Health**
```
GET /health
GET /
GET /api/test
```

### **2. Register & Login**
```
POST /api/v1/auth/register
POST /api/v1/auth/login
```
**💡 Tip:** After login, copy the `accessToken` and `refreshToken` to environment variables

### **3. Test Protected Endpoints**
```
GET /api/v1/auth/profile
PUT /api/v1/auth/profile
POST /api/v1/auth/profile/picture
```

---

## 🔑 **Authentication Flow**

### **Automatic Token Management:**
1. **Login** → Copy tokens to environment
2. **All protected requests** use `{{access_token}}`
3. **Token expires** → Use `{{refresh_token}}` to get new one

### **Manual Token Setup:**
1. Run **"Login User"** request
2. Copy `accessToken` from response
3. Paste into environment variable `access_token`
4. Copy `refreshToken` from response  
5. Paste into environment variable `refresh_token`

---

## 📋 **API Endpoints Overview**

### **🔓 Public Endpoints (7)**
- `GET /health` - Health check
- `GET /` - Hello World
- `GET /api/test` - API test
- `POST /api/v1/auth/register` - Register user
- `POST /api/v1/auth/login` - Login user
- `POST /api/v1/auth/refresh` - Refresh token
- `POST /api/v1/auth/forgot-password` - Forgot password
- `POST /api/v1/auth/reset-password` - Reset password
- `POST /api/v1/auth/verify-email` - Verify email
- `POST /api/v1/auth/verify-phone` - Verify phone

### **🔒 Protected Endpoints (7)**
- `POST /api/v1/auth/logout` - Logout
- `POST /api/v1/auth/logout-all` - Logout all sessions
- `POST /api/v1/auth/change-password` - Change password
- `GET /api/v1/auth/profile` - Get profile
- `PUT /api/v1/auth/profile` - Update profile
- `POST /api/v1/auth/profile/picture` - Upload profile picture
- `GET /api/v1/auth/sessions` - Get sessions

### **👑 Admin Endpoints (1)**
- `GET /api/v1/auth/admin/users` - Get all users

---

## 📝 **Sample Request Bodies**

### **Register User:**
```json
{
  "email": "test@example.com",
  "password": "SecurePass123!",
  "firstName": "John",
  "lastName": "Doe",
  "phone": "+1234567890",
  "dateOfBirth": "1990-01-01"
}
```

### **Update Profile:**
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "phone": "+1234567890",
  "dateOfBirth": "1990-01-01",
  "bio": "Passionate billiards player with 10+ years experience!",
  "location": "New York, NY",
  "website": "https://johndoe.com"
}
```

### **Change Password:**
```json
{
  "currentPassword": "SecurePass123!",
  "newPassword": "NewSecurePass456!"
}
```

---

## 🛠️ **Environment Variables**

| Variable | Description | Example Value |
|----------|-------------|---------------|
| `base_url` | API base URL | `http://localhost:3001` |
| `access_token` | JWT access token | `eyJhbGciOiJIUzI1NiIs...` |
| `refresh_token` | Refresh token | `eyJhbGciOiJIUzI1NiIs...` |
| `admin_access_token` | Admin JWT token | `eyJhbGciOiJIUzI1NiIs...` |
| `user_id` | Current user ID | `uuid-string` |
| `user_email` | Test user email | `test@example.com` |
| `user_password` | Test user password | `SecurePass123!` |

---

## 🎯 **Testing Tips**

### **1. File Upload Testing:**
- Use **"Upload Profile Picture"** request
- Select **"Body"** tab → **"form-data"**
- Key: `profilePicture`, Type: `File`
- Choose any image file (jpg, png, gif)

### **2. Error Testing:**
- Try invalid credentials for login
- Test expired tokens
- Upload non-image files
- Test validation errors

### **3. Token Management:**
- Tokens expire in **15 minutes**
- Use refresh token to get new access token
- Copy new tokens to environment variables

---

## 🔧 **Troubleshooting**

### **❌ 401 Unauthorized:**
- Check if `access_token` is set in environment
- Token might be expired → Use refresh token

### **❌ 404 Not Found:**
- Check `base_url` in environment
- Ensure server is running on correct port

### **❌ 500 Internal Server Error:**
- Check server logs
- Ensure database is running
- Verify all environment variables are set

### **❌ File Upload Issues:**
- Ensure file is under 5MB
- Only image files are allowed
- Check if uploads directory exists

---

## 📊 **Response Examples**

### **Successful Login:**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "uuid",
      "email": "test@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "emailVerified": false,
      "phoneVerified": false,
      "isActive": true,
      "isPremium": false,
      "accountType": "player",
      "createdAt": "2025-09-24T08:40:26.219Z"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
    "expiresIn": 900
  }
}
```

### **Profile with New Fields:**
```json
{
  "success": true,
  "message": "Profile retrieved successfully",
  "data": {
    "user": {
      "id": "uuid",
      "email": "test@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "phone": "+1234567890",
      "dateOfBirth": "1990-01-01",
      "bio": "Passionate billiards player!",
      "location": "New York, NY",
      "website": "https://johndoe.com",
      "profilePictureUrl": "/uploads/profiles/user_1234567890.jpg",
      "emailVerified": false,
      "phoneVerified": false,
      "isActive": true,
      "isPremium": false,
      "accountType": "player",
      "createdAt": "2025-09-24T08:40:26.219Z"
    }
  }
}
```

---

## 🎉 **You're Ready!**

Your Postman collection is now set up with:
- ✅ **17 API endpoints** organized by category
- ✅ **Environment variables** for easy configuration
- ✅ **Sample request bodies** with realistic data
- ✅ **Authentication flow** with token management
- ✅ **File upload support** for profile pictures
- ✅ **Error handling examples**

**Happy Testing!** 🚀

---

## 📞 **Support**

If you encounter any issues:
1. Check server logs in terminal
2. Verify environment variables
3. Ensure all services are running (Node.js, PostgreSQL, Redis)
4. Check network connectivity

**Total Endpoints:** 17
- **Public:** 10 endpoints
- **Protected:** 7 endpoints  
- **Admin:** 1 endpoint
