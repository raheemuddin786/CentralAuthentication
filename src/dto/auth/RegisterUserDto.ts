export interface RegisterUserDto {
  identifier: string;
  identifierType: 'email' | 'phone' | 'org_id';
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
  email?: string; // optional - can be different from identifier if identifier is phone/org_id
  phone?: string; // optional - can be different from identifier if identifier is email/org_id
  dateOfBirth?: string; // optional - ISO date format
}
