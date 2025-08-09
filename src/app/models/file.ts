export interface UserFile {
  id?: number;
  originalName: string;
  mimeType: string;
  size: number;
  extension: string;
  path?: string;      // for local storage
  data?: string;      // base64 string, for database storage
  storageType: 'database' | 'local';
}