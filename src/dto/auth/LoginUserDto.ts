export interface LoginUserDto {
  identifier: string;
  password: string;
  identifierType: 'email' | 'org_id';
}
