# Postman Token Extraction Guide

## 🔧 **Issue Fixed: `{{accessToken}}` Not Replacing**

The issue was that the token extraction script was in the wrong event. I've fixed it by:

1. **✅ Moved script from `prerequest` to `test` event** - Now runs after the response
2. **✅ Added individual test scripts** to login and registration requests
3. **✅ Added console logging** to show when tokens are saved

## 🚀 **How to Test Token Extraction:**

### **Step 1: Import Updated Collection**
1. Import the updated `Billiards_Central_Auth_API_Collection.postman_collection.json`
2. Import the `Billiards_Central_Auth_Environment.postman_environment.json`
3. Select the "Billiards Central Auth Environment"

### **Step 2: Test Token Extraction**
1. **Run "Register User"** or **"Login User (Email)"**
2. **Check the Console** (View → Show Postman Console)
3. **Look for these messages:**
   ```
   ✅ Access token saved: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   ✅ Refresh token saved
   ✅ User ID saved: 6afe2d83-6e48-4164-a6cc-4c8b74b44abf
   ✅ Session ID saved: ed3f70aa-2602-47a0-9335-5b3df24f70c1
   ```

### **Step 3: Verify Token Usage**
1. **Run any protected endpoint** (like "Get Profile")
2. **Check the Authorization header** - it should show:
   ```
   Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   ```
   Instead of:
   ```
   Authorization: Bearer {{accessToken}}
   ```

## 🔍 **Troubleshooting:**

### **If tokens still not replacing:**

1. **Check Environment Selection:**
   - Make sure "Billiards Central Auth Environment" is selected
   - Check that variables show in the environment panel

2. **Check Console Logs:**
   - Open Console (View → Show Postman Console)
   - Look for the ✅ success messages
   - Check for any JavaScript errors

3. **Manual Token Setting:**
   - Go to Environment variables
   - Manually set `accessToken` to a valid token
   - Test if `{{accessToken}}` works

4. **Test Script Debugging:**
   - Add this to any request's Test tab:
   ```javascript
   console.log('Current accessToken:', pm.collectionVariables.get('accessToken'));
   console.log('Current refreshToken:', pm.collectionVariables.get('refreshToken'));
   ```

## 📋 **What Gets Extracted:**

| Variable | Source | Used For |
|----------|--------|----------|
| `{{accessToken}}` | Login/Register response | Authorization header |
| `{{refreshToken}}` | Login response | Token refresh |
| `{{userId}}` | Login/Register response | User-specific operations |
| `{{sessionId}}` | Login response | Session management |

## 🎯 **Quick Test Sequence:**

1. **Register User** → Should save `accessToken` and `userId`
2. **Login User** → Should save `accessToken`, `refreshToken`, `userId`, `sessionId`
3. **Get Profile** → Should use `{{accessToken}}` in Authorization header
4. **Verify Token** → Should use `{{accessToken}}` in request body

## ✅ **Expected Behavior:**

- **Before Login:** `{{accessToken}}` shows as literal text
- **After Login:** `{{accessToken}}` shows as actual JWT token
- **Console Shows:** Success messages with token previews
- **Headers Work:** Authorization header contains real token

---

**The token extraction should now work perfectly!** 🎉
