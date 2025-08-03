export interface UserFile {
  id?: number;
  originalName: string;
  mimeType: string;
  size: number;
  extension: string;
  path?: string;
  data?: string;
  storageType: 'database' | 'local';
}