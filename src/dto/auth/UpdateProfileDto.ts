export interface UpdateProfileDto {
  email?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  dateOfBirth?: Date;
  profilePictureUrl?: string;
  bio?: string;
  location?: string;
  website?: string;
}
