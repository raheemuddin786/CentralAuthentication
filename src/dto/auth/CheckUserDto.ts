export interface CheckUserDto {
  identifier: string;
  identifierType: 'email' | 'org_id';
}
