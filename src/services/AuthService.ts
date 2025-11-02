import { IAuthRepository } from '../repositories/interfaces/auth/IAuthRepository';
import { ISessionRepository } from '../repositories/interfaces/auth/ISessionRepository';
import { ILoginAttemptRepository } from '../repositories/interfaces/auth/ILoginAttemptRepository';
import { AuthRepository } from '../repositories/implementations/auth/AuthRepository';
import { SessionRepository } from '../repositories/implementations/auth/SessionRepository';
import { LoginAttemptRepository } from '../repositories/implementations/auth/LoginAttemptRepository';
import { User } from '../entities/auth/User.entity';
import { UserSession } from '../entities/auth/UserSession.entity';
import { LoginDto, RegisterDto, UserResponseDto, UpdateProfileDto, CheckUserDto, RegisterUserDto, CheckUserResponseDto, RegisterUserResponseDto } from '../dto/auth';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { secrets } from '../config/secrets';
import { AppDataSource } from '../config/orm';

interface ClientInfo {
  ip: string;
  userAgent: string;
  deviceInfo: {
    browser: string;
    platform: string | string[];
    mobile: boolean;
  };
}

export class AuthService {
  private authRepository: IAuthRepository | null = null;
  private sessionRepository: ISessionRepository | null = null;
  private loginAttemptRepository: ILoginAttemptRepository | null = null;

  constructor(
    authRepository?: IAuthRepository,
    sessionRepository?: ISessionRepository,
    loginAttemptRepository?: ILoginAttemptRepository
  ) {
    try {
      this.authRepository = authRepository || new AuthRepository();
      this.sessionRepository = sessionRepository || new SessionRepository();
      this.loginAttemptRepository = loginAttemptRepository || new LoginAttemptRepository();
    } catch (error) {
      // Database not initialized, repositories will be null
      console.warn('⚠️  Database not available, some features will be limited');
    }
  }

  private checkDatabaseAvailability(): void {
    if (!this.authRepository || !this.sessionRepository || !this.loginAttemptRepository) {
      // Try to reinitialize repositories if database is now available
      this.initializeRepositories();
      if (!this.authRepository || !this.sessionRepository || !this.loginAttemptRepository) {
        throw new Error('Database connection not available. Please start the database.');
      }
    }
  }

  private initializeRepositories(): void {
    try {
      if (!this.authRepository) {
        this.authRepository = new AuthRepository();
      }
      if (!this.sessionRepository) {
        this.sessionRepository = new SessionRepository();
      }
      if (!this.loginAttemptRepository) {
        this.loginAttemptRepository = new LoginAttemptRepository();
      }
    } catch (error) {
      // Database still not available
      console.warn('⚠️  Database still not available for repository initialization');
    }
  }

  async login(loginData: LoginDto, clientInfo: ClientInfo) {
    const { email, password } = loginData;

    try {
      // Check if database is available
      this.checkDatabaseAvailability();

      // Check brute force protection
      const recentFailedAttempts = await this.loginAttemptRepository!.getRecentFailedAttempts(email, 15);
      if (recentFailedAttempts >= 5) {
        await this.logFailedAttempt(email, 'email', clientInfo, 'rate_limited');
        throw new Error('Too many failed attempts. Please try again in 15 minutes.');
      }

      // Find user by email (assuming email is the identifier)
      const user = await this.authRepository!.findUserByIdentifier(email, 'email');
      if (!user) {
        await this.logFailedAttempt(email, 'email', clientInfo, 'user_not_found');
        throw new Error('Invalid email or password');
      }

      // Check if account is locked
      const isLocked = await this.authRepository!.isAccountLocked(user.id);
      if (isLocked) {
        await this.logFailedAttempt(email, 'email', clientInfo, 'account_locked');
        throw new Error('Account is temporarily locked');
      }

      // Verify password
      const isValidPassword = await bcrypt.compare(password, user.passwordHash);
      if (!isValidPassword) {
        await this.authRepository!.incrementLoginAttempts(user.id);
        await this.logFailedAttempt(email, 'email', clientInfo, 'invalid_password');
        throw new Error('Invalid email or password');
      }

      // Create session
      const session = await this.createUserSession(user.id, clientInfo);
      
      // Update user login info
      await this.authRepository!.updateLastLogin(user.id, clientInfo.ip);
      
      // Log successful login
      await this.logSuccessfulAttempt(email, 'email', clientInfo);

      // Generate access token
      const accessToken = this.generateAccessToken(user, session.id);

      return {
        accessToken,
        refreshToken: session.refreshToken,
        expiresAt: session.expiresAt,
        user: this.sanitizeUser(user)
      };
    } catch (error) {
      throw error;
    }
  }

  async register(registerData: RegisterDto): Promise<{
    accessToken: string;
    user: UserResponseDto;
  }> {
    const { email, password } = registerData;

    try {
      // Check if database is available
      this.checkDatabaseAvailability();

      // Check if user already exists
      const existingUser = await this.authRepository!.checkUserExists(email, 'email');
      if (existingUser) {
        throw new Error('User with this email already exists');
      }

      // Hash password
      const passwordHash = await bcrypt.hash(password, 12);

      // Create user
      const newUser = await this.authRepository!.createUser({
        identifier: email,
        passwordHash,
        userType: 'customer',
        identifierType: 'email',
        isActive: true,
        isVerified: false
      });

      // Generate access token
      const accessToken = this.generateAccessToken(newUser, '');

      return {
        accessToken,
        user: this.sanitizeUser(newUser)
      };
    } catch (error) {
      throw error;
    }
  }

  async refreshToken(refreshToken: string, clientInfo: ClientInfo) {
    try {
      this.checkDatabaseAvailability();

      // Hash the refresh token
      const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

      // Find active session
      const session = await this.sessionRepository!.findSessionByRefreshToken(refreshTokenHash);
      if (!session || !session.user.isActive) {
        throw new Error('Invalid or expired refresh token');
      }

      // Update session last used
      await this.sessionRepository!.updateSessionLastUsed(session.id, clientInfo.ip, clientInfo.userAgent);

      // Generate new access token
      const accessToken = this.generateAccessToken(session.user, session.id);

      return {
        accessToken,
        expiresIn: '15m'
      };
    } catch (error) {
      throw error;
    }
  }

  async logout(refreshToken: string): Promise<void> {
    try {
      this.checkDatabaseAvailability();
      
      const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
      const session = await this.sessionRepository!.findSessionByRefreshToken(refreshTokenHash);
      
      if (session) {
        await this.sessionRepository!.deactivateSession(session.id);
      }
    } catch (error) {
      throw error;
    }
  }

  async logoutAllDevices(refreshToken: string): Promise<void> {
    try {
      this.checkDatabaseAvailability();
      
      const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
      const session = await this.sessionRepository!.findSessionByRefreshToken(refreshTokenHash);
      
      if (session) {
        await this.sessionRepository!.deactivateAllUserSessions(session.userId);
      }
    } catch (error) {
      throw error;
    }
  }

  async forgotPassword(identifier: string, identifierType: 'email' | 'phone' | 'org_id' = 'email'): Promise<{ resetToken: string }> {
    try {
      this.checkDatabaseAvailability();
      
      const user = await this.authRepository!.findUserByIdentifier(identifier, identifierType);
      if (!user) {
        // Always return success to prevent enumeration
        throw new Error('If an account with that identifier exists, a password reset link has been sent');
      }

      // Generate reset token
      const resetToken = crypto.randomBytes(32).toString('hex');
      const resetExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

      await this.authRepository!.updatePasswordResetToken(user.id, resetToken, resetExpires);

      return { resetToken };
    } catch (error) {
      throw error;
    }
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    try {
      this.checkDatabaseAvailability();
      
      const user = await this.authRepository!.findUserByResetToken(token);
      if (!user) {
        throw new Error('Invalid or expired reset token');
      }

      const passwordHash = await bcrypt.hash(newPassword, 12);
      await this.authRepository!.updateUserPassword(user.id, passwordHash);
      await this.authRepository!.clearPasswordResetToken(user.id);

      // Invalidate all sessions for security
      await this.sessionRepository!.deactivateAllUserSessions(user.id);
    } catch (error) {
      throw error;
    }
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string, clientInfo: ClientInfo) {
    try {
      this.checkDatabaseAvailability();
      
      const user = await this.authRepository!.findUserById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Verify current password
      const isValidPassword = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!isValidPassword) {
        throw new Error('Current password is incorrect');
      }

      // Hash new password
      const newPasswordHash = await bcrypt.hash(newPassword, 12);
      await this.authRepository!.updateUserPassword(user.id, newPasswordHash);

      // Invalidate all sessions except current one
      await this.sessionRepository!.deactivateAllUserSessions(user.id);
      
      // Create new session for current user
      const newSession = await this.createUserSession(user.id, clientInfo);
      const newAccessToken = this.generateAccessToken(user, newSession.id);

      return {
        accessToken: newAccessToken,
        refreshToken: newSession.refreshToken,
        expiresAt: newSession.expiresAt
      };
    } catch (error) {
      throw error;
    }
  }

  async verifyUser(token: string): Promise<void> {
    try {
      this.checkDatabaseAvailability();
      
      const user = await this.authRepository!.verifyUser(token);
      if (!user) {
        throw new Error('Invalid or expired verification token');
      }
    } catch (error) {
      throw error;
    }
  }

  // Legacy method for backward compatibility
  async verifyEmail(token: string): Promise<void> {
    return this.verifyUser(token);
  }

  async verifyPhone(phone: string, code: string): Promise<void> {
    try {
      this.checkDatabaseAvailability();
      
      // For org_id type users, phone might be the identifier
      const user = await this.authRepository!.findUserByIdentifier(phone, 'org_id');
      if (!user) {
        throw new Error('Invalid verification code or phone number');
      }
      
      // Verify the user (this would need to be implemented in the repository)
      // Phone verification functionality removed in simplified entity
      console.log('Phone verification requested but not implemented in simplified entity');
    } catch (error) {
      throw error;
    }
  }

  async getRawUserProfile(userId: string): Promise<User | null> {
    try {
      this.checkDatabaseAvailability();
      
      const user = await this.authRepository!.findUserById(userId);
      return user;
    } catch (error) {
      throw error;
    }
  }

  async getUserProfile(userId: string): Promise<UserResponseDto> {
    try {
      this.checkDatabaseAvailability();
      
      const user = await this.authRepository!.findUserById(userId);
      if (!user) {
        throw new Error('User not found');
      }
      return this.sanitizeUser(user);
    } catch (error) {
      throw error;
    }
  }

  async getUserSessions(userId: string): Promise<UserSession[]> {
    try {
      this.checkDatabaseAvailability();
      
      return await this.sessionRepository!.findActiveUserSessions(userId);
    } catch (error) {
      throw error;
    }
  }

  // Private helper methods
  private async createUserSession(userId: string, clientInfo: ClientInfo): Promise<{
    id: string;
    refreshToken: string;
    expiresAt: Date;
  }> {
    this.checkDatabaseAvailability();

    const refreshToken = crypto.randomBytes(32).toString('hex');
    const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const session = await this.sessionRepository!.createSession({
      userId,
      refreshTokenHash,
      deviceInfo: clientInfo.deviceInfo,
      ipAddress: clientInfo.ip,
      userAgent: clientInfo.userAgent,
      expiresAt
    });

    return {
      id: session.id,
      refreshToken,
      expiresAt: session.expiresAt
    };
  }

  private generateAccessToken(user: User, sessionId: string): string {
    return jwt.sign(
      { 
        userId: user.id, 
        email: user.identifier,
        accountType: user.userType === 'organizer' ? 'admin' : 'player',
        sessionId
      },
      secrets.JWT_SECRET,
      { expiresIn: '15m' }
    );
  }

  private sanitizeUser(user: User): UserResponseDto {
    return {
      id: user.id,
      email: user.identifier, // Map identifier to email for response
      phone: '', // Not used in identifier schema
      firstName: '', // Not used in identifier schema
      lastName: '', // Not used in identifier schema
      dateOfBirth: undefined, // Not used in identifier schema
      emailVerified: user.isVerified,
      phoneVerified: false, // Not used in identifier schema
      isActive: user.isActive,
      isPremium: false, // Not used in identifier schema
      accountType: user.userType === 'organizer' ? 'admin' : 'player', // Map userType to accountType
      lastLogin: user.lastLoginAt || undefined,
      profilePictureUrl: undefined, // Not stored in minimal auth service
      bio: undefined, // Not stored in minimal auth service
      location: undefined, // Not stored in minimal auth service
      website: undefined, // Not stored in minimal auth service
      createdAt: user.createdAt
    };
  }

  async updateUser(userId: string, updateData: UpdateProfileDto): Promise<UserResponseDto> {
    try {
      this.checkDatabaseAvailability();
      
      // For identifier schema, we only support updating the identifier (email)
      if (!updateData.email) {
        throw new Error('Email field must be provided for update');
      }

      // Check if email is already in use by another user
      const existingUser = await this.authRepository!.findUserByEmail(updateData.email);
      if (existingUser && existingUser.id !== userId) {
        throw new Error('Email is already in use by another user');
      }

      // Update user
      const updatedUser = await this.authRepository!.updateUser(userId, {
        identifier: updateData.email
      });

      if (!updatedUser) {
        throw new Error('User not found');
      }

      return this.sanitizeUser(updatedUser);
    } catch (error) {
      throw new Error(`Failed to update user: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async logFailedAttempt(identifier: string, identifierType: string, clientInfo: ClientInfo, reason: string): Promise<void> {
    if (this.loginAttemptRepository) {
      await this.loginAttemptRepository.logLoginAttempt({
        identifier: identifier,
        identifierType: identifierType as 'email' | 'phone' | 'org_id',
        ipAddress: clientInfo.ip,
        userAgent: clientInfo.userAgent,
        success: false,
        failureReason: reason
      });
    }
  }

  private async logSuccessfulAttempt(identifier: string, identifierType: string, clientInfo: ClientInfo): Promise<void> {
    if (this.loginAttemptRepository) {
      await this.loginAttemptRepository.logLoginAttempt({
        identifier: identifier,
        identifierType: identifierType as 'email' | 'phone' | 'org_id',
        ipAddress: clientInfo.ip,
        userAgent: clientInfo.userAgent,
        success: true
      });
    }
  }

  async getUserCount(): Promise<number> {
    try {
      this.checkDatabaseAvailability();
      return await this.authRepository!.getUserCount();
    } catch (error) {
      throw error;
    }
  }

  // New methods for central auth service
  async loginUser(loginData: { identifier: string; password: string; identifierType: 'email' | 'phone' | 'org_id' }, clientInfo: ClientInfo) {
    try {
      this.checkDatabaseAvailability();

      const { identifier, password, identifierType } = loginData;

      // Validate input
      if (!identifier || !password || !identifierType) {
        throw new Error('Identifier, password, and identifier type are required');
      }

      // Validate identifier type
      if (!['email', 'phone', 'org_id'].includes(identifierType)) {
        throw new Error('Invalid identifier type. Must be "email", "phone", or "org_id"');
      }

      // Validate identifier format
      if (identifierType === 'email') {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(identifier)) {
          throw new Error('Invalid email format');
        }
      } else if (identifierType === 'phone') {
        const phoneRegex = /^\+?[1-9]\d{1,14}$/;
        if (!phoneRegex.test(identifier)) {
          throw new Error('Invalid phone format. Use international format (e.g., +1234567890)');
        }
      }

      // Check brute force protection
      const recentFailedAttempts = await this.loginAttemptRepository!.getRecentFailedAttempts(identifier, 15, identifierType);
      if (recentFailedAttempts >= 5) {
        await this.logFailedAttempt(identifier, identifierType, clientInfo, 'rate_limited');
        throw new Error('Too many failed attempts. Please try again in 15 minutes.');
      }

      // Find user by identifier
      const user = await this.authRepository!.findUserByIdentifier(identifier, identifierType);
      if (!user) {
        await this.logFailedAttempt(identifier, identifierType, clientInfo, 'user_not_found');
        throw new Error('Invalid credentials');
      }

      // Check if account is locked
      const isLocked = await this.authRepository!.isAccountLocked(user.id);
      if (isLocked) {
        await this.logFailedAttempt(identifier, identifierType, clientInfo, 'account_locked');
        throw new Error('Account is temporarily locked');
      }

      // Verify password
      const isValidPassword = await bcrypt.compare(password, user.passwordHash);
      if (!isValidPassword) {
        await this.authRepository!.incrementLoginAttempts(user.id);
        await this.logFailedAttempt(identifier, identifierType, clientInfo, 'invalid_password');
        throw new Error('Invalid credentials');
      }

      // Create session
      const session = await this.createUserSession(user.id, clientInfo);
      
      // Update user login info
      await this.authRepository!.updateLastLogin(user.id, clientInfo.ip);
      
      // Log successful login
      await this.logSuccessfulAttempt(identifier, identifierType, clientInfo);

      // Generate access token
      const accessToken = this.generateAccessToken(user, session.id);

      return {
        accessToken,
        refreshToken: session.refreshToken,
        expiresAt: session.expiresAt,
        user: this.sanitizeUser(user)
      };
    } catch (error) {
      throw error;
    }
  }

  async checkUserExists(checkData: CheckUserDto): Promise<CheckUserResponseDto> {
    try {
      this.checkDatabaseAvailability();

      const { identifier, identifierType } = checkData;

      // Validate input
      if (!identifier || !identifierType) {
        throw new Error('Identifier and identifier type are required');
      }

      // Validate identifier type
      if (!['email', 'org_id'].includes(identifierType)) {
        throw new Error('Invalid identifier type. Must be "email" or "org_id"');
      }

      // Validate email format if identifier type is email
      if (identifierType === 'email') {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(identifier)) {
          throw new Error('Invalid email format');
        }
      }

      // Check if user exists
      const userExists = await this.authRepository!.checkUserExists(identifier, identifierType);
      
      if (userExists) {
        // Get user ID for existing user
        const user = await this.authRepository!.findUserByIdentifier(identifier, identifierType);
        return {
          exists: true,
          userId: user?.id || ''
        };
      }

      return {
        exists: false
      };
    } catch (error) {
      throw error;
    }
  }

  async registerUser(registerData: RegisterUserDto): Promise<{
    success: boolean;
    accessToken?: string;
    user?: UserResponseDto;
    error?: string;
  }> {
    try {
      this.checkDatabaseAvailability();

      const {
        identifier,
        identifierType,
        password,
        firstName,
        lastName,
        email,
        phone,
        dateOfBirth
      } = registerData;

      // Determine userType based on identifierType
      const userType: 'customer' | 'organizer' = identifierType === 'org_id' ? 'organizer' : 'customer';

      // Check if user already exists
      const userExists = await this.authRepository!.checkUserExists(identifier, identifierType);
      
      if (userExists) {
        return {
          success: false,
          error: 'User with this identifier already exists'
        };
      }

      // Hash password
      const passwordHash = await bcrypt.hash(password, 12);

      // Create new user
      const newUser = await this.authRepository!.createUser({
        identifier: identifier,
        passwordHash,
        userType: userType,
        identifierType: identifierType,
        isActive: true,
        isVerified: false
      });

      // Create profile based on user type
      try {
        if (userType === 'customer') {
          // Determine final email and phone values
          const finalEmail = email || (identifierType === 'email' ? identifier : null);
          const finalPhone = phone || (identifierType === 'phone' ? identifier : null);
          const dateOfBirthDate = dateOfBirth ? new Date(dateOfBirth) : null;

          // Create customer profile
          await AppDataSource.query(
            `INSERT INTO customer_profiles (user_id, first_name, last_name, email, phone, date_of_birth, skill_level, rating, city, state, country)
             VALUES ($1, $2, $3, $4, $5, $6, 'beginner', 1000, '', '', '')
             ON CONFLICT (user_id) DO UPDATE SET
               first_name = EXCLUDED.first_name,
               last_name = EXCLUDED.last_name,
               email = COALESCE(EXCLUDED.email, customer_profiles.email),
               phone = COALESCE(EXCLUDED.phone, customer_profiles.phone),
               date_of_birth = COALESCE(EXCLUDED.date_of_birth, customer_profiles.date_of_birth)`,
            [newUser.id, firstName, lastName, finalEmail, finalPhone, dateOfBirthDate]
          );
        } else {
          // Create organizer profile
          const finalEmail = email || (identifierType === 'email' ? identifier : null);
          const finalPhone = phone || (identifierType === 'phone' ? identifier : null);

          await AppDataSource.query(
            `INSERT INTO organizer_profiles (user_id, org_id, organization_name, contact_person_name, phone, email, city, state, country, is_premium)
             VALUES ($1, $2, $3, $4, $5, $6, '', '', '', false)
             ON CONFLICT (user_id) DO UPDATE SET
               contact_person_name = EXCLUDED.contact_person_name,
               phone = COALESCE(EXCLUDED.phone, organizer_profiles.phone),
               email = COALESCE(EXCLUDED.email, organizer_profiles.email)`,
            [newUser.id, identifier, `${firstName} ${lastName}`, `${firstName} ${lastName}`, finalPhone, finalEmail]
          );
        }
      } catch (profileError) {
        console.error('Profile creation error (non-critical):', profileError);
        // Continue even if profile creation fails - user is still created
      }

      // Generate access token
      const accessToken = this.generateAccessToken(newUser, '');

      // Return success response with token and user data
      return {
        success: true,
        accessToken,
        user: this.sanitizeUser(newUser)
      };
    } catch (error) {
      throw error;
    }
  }
}