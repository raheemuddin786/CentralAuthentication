export interface RegisterUserDto {
  identifier: string;
  password: string;
  userType: 'customer' | 'organizer';
  identifierType: 'email' | 'org_id';
}
