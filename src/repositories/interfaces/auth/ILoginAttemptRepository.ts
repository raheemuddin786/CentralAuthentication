import { LoginAttempt } from '../../../entities/auth/LoginAttempt.entity';

export interface ILoginAttemptRepository {
  logLoginAttempt(attemptData: Partial<LoginAttempt>): Promise<LoginAttempt>;
  getRecentFailedAttempts(identifier: string, minutes: number, identifierType?: 'email' | 'phone' | 'org_id'): Promise<number>;
  getRecentAttemptsByIP(ip: string, minutes: number): Promise<number>;
  cleanOldAttempts(daysOld: number): Promise<number>;
}
