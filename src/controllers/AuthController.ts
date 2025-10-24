import { Request, Response } from 'express';
import { AuthService } from '../services/AuthService';
import { LoginDto, RegisterDto, RefreshTokenDto, ForgotPasswordDto, ResetPasswordDto, ChangePasswordDto, UpdateProfileDto, CheckUserDto, RegisterUserDto, LoginUserDto } from '../dto/auth';
import jwt from 'jsonwebtoken';
import { secrets } from '../config/secrets';
import path from 'path';

interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
    accountType: string;
    sessionId: string;
  };
}

export class AuthController {
  private authService: AuthService;

  constructor() {
    this.authService = new AuthService();
  }

  private getClientInfo(req: Request) {
    const forwarded = req.headers['x-forwarded-for'];
    const ip = forwarded ? (forwarded as string).split(',')[0] : req.connection.remoteAddress;
    return {
      ip: ip || '127.0.0.1',
      userAgent: req.headers['user-agent'] || 'Unknown',
      deviceInfo: {
        browser: req.headers['user-agent']?.split('/')[0] || 'Unknown',
        platform: req.headers['sec-ch-ua-platform'] || 'Unknown',
        mobile: req.headers['sec-ch-ua-mobile'] === '?1'
      }
    };
  }

  async login(req: Request, res: Response): Promise<void> {
    try {
      const loginData: LoginDto = req.body;
      const clientInfo = this.getClientInfo(req);

      if (!loginData.email || !loginData.password) {
        res.status(400).json({
          success: false,
          message: 'Email and password are required'
        });
        return;
      }

      const result = await this.authService.login(loginData, clientInfo);

      res.json({
        success: true,
        message: 'Login successful',
        data: result
      });
    } catch (error) {
      console.error('Login error:', error);
      if (error instanceof Error && error.message.includes('No metadata')) {
        res.status(503).json({
          success: false,
          message: 'Database connection not available. Please start the database.',
          error: 'DATABASE_CONNECTION_FAILED'
        });
      } else {
        res.status(401).json({
          success: false,
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
  }


  async refreshToken(req: Request, res: Response): Promise<void> {
    try {
      const { refreshToken }: RefreshTokenDto = req.body;
      const clientInfo = this.getClientInfo(req);

      if (!refreshToken) {
        res.status(400).json({
          success: false,
          message: 'Refresh token is required'
        });
        return;
      }

      const result = await this.authService.refreshToken(refreshToken, clientInfo);

      res.json({
        success: true,
        message: 'Token refreshed successfully',
        data: result
      });
    } catch (error) {
      res.status(401).json({
        success: false,
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async logout(req: Request, res: Response): Promise<void> {
    try {
      const { refreshToken }: RefreshTokenDto = req.body;

      if (!refreshToken) {
        res.status(400).json({
          success: false,
          message: 'Refresh token is required'
        });
        return;
      }

      await this.authService.logout(refreshToken);

      res.json({
        success: true,
        message: 'Logged out successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  async logoutAll(req: Request, res: Response): Promise<void> {
    try {
      const { refreshToken }: RefreshTokenDto = req.body;

      if (!refreshToken) {
        res.status(400).json({
          success: false,
          message: 'Refresh token is required'
        });
        return;
      }

      await this.authService.logoutAllDevices(refreshToken);

      res.json({
        success: true,
        message: 'Logged out from all devices successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  async forgotPassword(req: Request, res: Response): Promise<void> {
    try {
      const { identifier, identifierType = 'email' }: { identifier: string; identifierType?: 'email' | 'org_id' } = req.body;

      if (!identifier) {
        res.status(400).json({
          success: false,
          message: 'Identifier is required'
        });
        return;
      }

      const result = await this.authService.forgotPassword(identifier, identifierType);

      res.json({
        success: true,
        message: 'If an account with that identifier exists, a password reset link has been sent',
        // Remove in production
        debug: { resetToken: result.resetToken }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  async resetPassword(req: Request, res: Response): Promise<void> {
    try {
      const { token, newPassword }: ResetPasswordDto = req.body;

      if (!token || !newPassword) {
        res.status(400).json({
          success: false,
          message: 'Token and new password are required'
        });
        return;
      }

      if (newPassword.length < 8) {
        res.status(400).json({
          success: false,
          message: 'Password must be at least 8 characters long'
        });
        return;
      }

      await this.authService.resetPassword(token, newPassword);

      res.json({
        success: true,
        message: 'Password has been reset successfully'
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async changePassword(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { currentPassword, newPassword }: ChangePasswordDto = req.body;
      const clientInfo = this.getClientInfo(req);

      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
        return;
      }

      if (!currentPassword || !newPassword) {
        res.status(400).json({
          success: false,
          message: 'Current password and new password are required'
        });
        return;
      }

      if (newPassword.length < 8) {
        res.status(400).json({
          success: false,
          message: 'New password must be at least 8 characters long'
        });
        return;
      }

      const result = await this.authService.changePassword(
        req.user.userId,
        currentPassword,
        newPassword,
        clientInfo
      );

      res.json({
        success: true,
        message: 'Password changed successfully. All other sessions have been terminated.',
        data: result
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async verifyEmail(req: Request, res: Response): Promise<void> {
    try {
      const { token } = req.body;

      if (!token) {
        res.status(400).json({
          success: false,
          message: 'Verification token is required'
        });
        return;
      }

      await this.authService.verifyUser(token);

      res.json({
        success: true,
        message: 'Account verified successfully'
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async verifyPhone(req: Request, res: Response): Promise<void> {
    try {
      const { code, phone } = req.body;

      if (!code || !phone) {
        res.status(400).json({
          success: false,
          message: 'Verification code and phone number are required'
        });
        return;
      }

      await this.authService.verifyPhone(phone, code);

      res.json({
        success: true,
        message: 'Phone number verified successfully'
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async getProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
        return;
      }

      const user = await this.authService.getUserProfile(req.user.userId);

      res.json({
        success: true,
        data: { user }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  async getSessions(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
        return;
      }

      const sessions = await this.authService.getUserSessions(req.user.userId);

      res.json({
        success: true,
        data: {
          sessions: sessions.map(session => ({
            id: session.id,
            deviceInfo: session.deviceInfo,
            ipAddress: session.ipAddress,
            userAgent: session.userAgent,
            createdAt: session.createdAt,
            lastUsedAt: session.lastUsedAt,
            expiresAt: session.expiresAt,
            isCurrent: session.id === req.user?.sessionId
          }))
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  async updateProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
        return;
      }

      const updateData: UpdateProfileDto = req.body;

      // Validate that at least one field is provided
      if (!updateData.firstName && !updateData.lastName && !updateData.phone && !updateData.dateOfBirth && 
          !updateData.bio && !updateData.location && !updateData.website) {
        res.status(400).json({
          success: false,
          message: 'At least one field must be provided for update'
        });
        return;
      }

      const updatedUser = await this.authService.updateUser(req.user.userId, updateData);

      res.json({
        success: true,
        message: 'Profile updated successfully',
        data: { user: updatedUser }
      });
    } catch (error) {
      console.error('Profile update error:', error);
      if (error instanceof Error && error.message.includes('already in use')) {
        res.status(409).json({
          success: false,
          message: error.message
        });
      } else if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({
          success: false,
          message: 'User not found'
        });
      } else {
        res.status(400).json({
          success: false,
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
  }

  async uploadProfilePicture(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
        return;
      }

      if (!req.file) {
        res.status(400).json({
          success: false,
          message: 'No file uploaded'
        });
        return;
      }

      // Generate URL for the uploaded file
      const fileUrl = `/uploads/profiles/${req.file.filename}`;
      
      // Update user profile with the new picture URL
      const updateData = { profilePictureUrl: fileUrl };
      const updatedUser = await this.authService.updateUser(req.user.userId, updateData);

      res.json({
        success: true,
        message: 'Profile picture uploaded successfully',
        data: {
          user: updatedUser,
          fileUrl: fileUrl
        }
      });
    } catch (error) {
      console.error('Profile picture upload error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to upload profile picture'
      });
    }
  }

  // New methods for central auth service
  async register(req: Request, res: Response): Promise<void> {
    try {
      const { identifier, password, userType }: { identifier: string; password: string; userType: 'customer' | 'organizer' } = req.body;

      // Validation
      if (!identifier || !password || !userType) {
        res.status(400).json({
          success: false,
          message: 'Identifier, password, and userType are required'
        });
        return;
      }

      // Validate userType
      if (!['customer', 'organizer'].includes(userType)) {
        res.status(400).json({
          success: false,
          message: 'userType must be either "customer" or "organizer"'
        });
        return;
      }

      let identifierType: 'email' | 'org_id';
      let validationMessage: string;

      // Determine identifier type and validate based on userType
      if (userType === 'customer') {
        identifierType = 'email';
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(identifier)) {
          res.status(400).json({
            success: false,
            message: 'Please provide a valid email address for customer registration'
          });
          return;
        }
        validationMessage = 'Customer registered successfully';
      } else {
        identifierType = 'org_id';
        const orgIdRegex = /^[A-Z0-9]{3,20}$/;
        if (!orgIdRegex.test(identifier)) {
          res.status(400).json({
            success: false,
            message: 'Organization ID must be 3-20 characters, alphanumeric uppercase only'
          });
          return;
        }
        validationMessage = 'Organizer registered successfully';
      }

      const registerData: RegisterUserDto = {
        identifier,
        password,
        userType,
        identifierType
      };

      const result = await this.authService.registerUser(registerData);

      if (result.success) {
        res.status(201).json({
          success: true,
          message: validationMessage,
          data: {
            accessToken: result.accessToken,
            user: result.user
          }
        });
      } else {
        res.status(409).json({
          success: false,
          message: result.error || 'Registration failed'
        });
      }
    } catch (error) {
      console.error('Register error:', error);
      if (error instanceof Error && error.message.includes('No metadata')) {
        res.status(503).json({
          success: false,
          message: 'Database connection not available. Please start the database.',
          error: 'DATABASE_CONNECTION_FAILED'
        });
      } else {
        res.status(400).json({
          success: false,
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
  }

  async verifyToken(req: Request, res: Response): Promise<void> {
    try {
      const { token }: { token: string } = req.body;

      if (!token) {
        res.status(400).json({
          success: false,
          message: 'Token is required',
          error: 'MISSING_TOKEN',
          data: null
        });
        return;
      }

      // Verify JWT token
      const decoded = jwt.verify(token, secrets.JWT_SECRET) as any;
      
      // Get raw user details from database (not sanitized)
      const rawUser = await this.authService.getRawUserProfile(decoded.userId);
      if (!rawUser) {
        res.status(404).json({
          success: false,
          message: 'User not found',
          error: 'USER_NOT_FOUND',
          data: null
        });
        return;
      }

      // Check if user is active
      if (!rawUser.isActive) {
        res.status(403).json({
          success: false,
          message: 'User account is inactive',
          error: 'USER_INACTIVE',
          data: {
            user: {
              id: rawUser.id,
              identifier: rawUser.identifier,
              identifier_type: rawUser.identifierType,
              user_type: rawUser.userType,
              isActive: rawUser.isActive,
              isVerified: rawUser.isVerified,
              lastLogin: rawUser.lastLoginAt,
              createdAt: rawUser.createdAt
            }
          }
        });
        return;
      }

      // Return success with profile data
      res.status(200).json({
        success: true,
        message: 'Profile retrieved successfully',
        data: {
          user: {
            id: rawUser.id,
            identifier: rawUser.identifier,
            identifier_type: rawUser.identifierType,
            user_type: rawUser.userType,
            isActive: rawUser.isActive,
            isVerified: rawUser.isVerified,
            lastLogin: rawUser.lastLoginAt,
            createdAt: rawUser.createdAt
          }
        }
      });
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) {
        res.status(400).json({
          success: false,
          message: 'Invalid token format',
          error: 'INVALID_TOKEN',
          data: null
        });
      } else if (error instanceof jwt.TokenExpiredError) {
        res.status(401).json({
          success: false,
          message: 'Token has expired',
          error: 'TOKEN_EXPIRED',
          data: null
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Token verification failed',
          error: 'SERVER_ERROR',
          data: null
        });
      }
    }
  }

  async healthCheck(req: Request, res: Response): Promise<void> {
    try {
      // Check database connection by trying to get a user count
      const userCount = await this.authService.getUserCount();
      
      res.json({
        success: true,
        message: 'Auth service is healthy',
        data: {
          status: 'healthy',
          timestamp: new Date().toISOString(),
          service: 'billiards-central-auth',
          version: '1.0.0',
          database: 'connected',
          userCount: userCount
        }
      });
    } catch (error) {
      res.status(503).json({
        success: false,
        message: 'Auth service is unhealthy',
        data: {
          status: 'unhealthy',
          timestamp: new Date().toISOString(),
          service: 'billiards-central-auth',
          version: '1.0.0',
          error: 'Database connection failed'
        }
      });
    }
  }

  async loginUser(req: Request, res: Response): Promise<void> {
    try {
      const loginData: LoginUserDto = req.body;
      const clientInfo = this.getClientInfo(req);

      // Validation
      if (!loginData.identifier || !loginData.password || !loginData.identifierType) {
        res.status(400).json({
          success: false,
          message: 'Identifier, password, and identifier type are required'
        });
        return;
      }

      const result = await this.authService.loginUser(loginData, clientInfo);

      res.json({
        success: true,
        message: 'Login successful',
        data: result
      });
    } catch (error) {
      console.error('Login user error:', error);
      if (error instanceof Error && error.message.includes('No metadata')) {
        res.status(503).json({
          success: false,
          message: 'Database connection not available. Please start the database.',
          error: 'DATABASE_CONNECTION_FAILED'
        });
      } else {
        res.status(401).json({
          success: false,
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
  }

  async checkUser(req: Request, res: Response): Promise<void> {
    try {
      const checkData: CheckUserDto = req.body;

      // Validation
      if (!checkData.identifier || !checkData.identifierType) {
        res.status(400).json({
          success: false,
          message: 'Identifier and identifier type are required'
        });
        return;
      }

      const result = await this.authService.checkUserExists(checkData);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      console.error('Check user error:', error);
      if (error instanceof Error && error.message.includes('No metadata')) {
        res.status(503).json({
          success: false,
          message: 'Database connection not available. Please start the database.',
          error: 'DATABASE_CONNECTION_FAILED'
        });
      } else {
        res.status(400).json({
          success: false,
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
  }

  async registerUser(req: Request, res: Response): Promise<void> {
    try {
      const registerData: RegisterUserDto = req.body;

      // Validation
      if (!registerData.identifier || !registerData.password || !registerData.userType || !registerData.identifierType) {
        res.status(400).json({
          success: false,
          message: 'All fields are required: identifier, password, userType, identifierType'
        });
        return;
      }

      const result = await this.authService.registerUser(registerData);

      if (result.success) {
        res.status(201).json({
          success: true,
          message: 'User registered successfully',
          data: {
            accessToken: result.accessToken,
            user: result.user
          }
        });
      } else {
        res.status(409).json({
          success: false,
          message: result.error || 'User registration failed'
        });
      }
    } catch (error) {
      console.error('Register user error:', error);
      if (error instanceof Error && error.message.includes('No metadata')) {
        res.status(503).json({
          success: false,
          message: 'Database connection not available. Please start the database.',
          error: 'DATABASE_CONNECTION_FAILED'
        });
      } else {
        res.status(400).json({
          success: false,
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
  }
}