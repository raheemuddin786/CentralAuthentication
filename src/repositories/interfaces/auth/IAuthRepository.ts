import { User } from '../../../entities/auth/User.entity';

export interface IAuthRepository {
  findUserByIdentifier(identifier: string, identifierType: 'email' | 'phone' | 'org_id'): Promise<User | null>;
  findUserById(id: string): Promise<User | null>;
  createUser(userData: Partial<User>): Promise<User>;
  updateUser(userId: string, userData: Partial<User>): Promise<User | null>;
  updateUserPassword(userId: string, hashedPassword: string): Promise<void>;
  updateLastLogin(userId: string, ip: string): Promise<void>;
  incrementLoginAttempts(userId: string): Promise<void>;
  resetLoginAttempts(userId: string): Promise<void>;
  lockAccount(userId: string, until: Date): Promise<void>;
  isAccountLocked(userId: string): Promise<boolean>;
  updateVerificationToken(userId: string, token: string, expiresAt: Date): Promise<void>;
  verifyUser(token: string): Promise<User | null>;
  updatePasswordResetToken(userId: string, token: string, expiresAt: Date): Promise<void>;
  findUserByResetToken(token: string): Promise<User | null>;
  clearPasswordResetToken(userId: string): Promise<void>;
  checkUserExists(identifier: string, identifierType: 'email' | 'phone' | 'org_id'): Promise<boolean>;
  
  // Legacy methods for backward compatibility
  findUserByEmail(email: string): Promise<User | null>;
  checkEmailExists(email: string): Promise<boolean>;
  checkPhoneExists(phone: string): Promise<boolean>;
  
  // Utility methods
  getUserCount(): Promise<number>;
}
