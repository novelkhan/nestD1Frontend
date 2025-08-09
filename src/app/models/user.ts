import { UserFile } from './file';

export interface User {
  id?: number;
  fullName: string;
  email: string;

  // Profile Picture
  profilePictureName?: string;
  profilePictureType?: string;
  profilePictureSize?: number;
  profilePictureExtension?: string;
  profilePicturePath?: string;
  profilePictureData?: string; // base64 if stored in DB

  storageType: 'database' | 'local';

  // Uploaded files (except profile picture)
  files?: UserFile[];
}
