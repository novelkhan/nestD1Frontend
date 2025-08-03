import { UserFile } from './file';

export interface User {
  id?: number;
  fullName: string;
  email: string;
  profilePictureName?: string;
  profilePictureType?: string;
  profilePictureSize?: number;
  profilePictureExtension?: string;
  profilePicturePath?: string;
  profilePictureData?: string;
  storageType: 'database' | 'local';
  files?: UserFile[];
}