import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { User } from '../models/user';
import { saveAs } from 'file-saver';

@Injectable({
  providedIn: 'root',
})
export class UserService {
  private apiUrl = 'http://localhost:3000/users';

  constructor(private http: HttpClient) {}

  createUser(formData: FormData): Observable<User> {
    return this.http.post<User>(this.apiUrl, formData);
  }

  getUsers(): Observable<User[]> {
    return this.http.get<User[]>(this.apiUrl);
  }

  getUser(id: number): Observable<User> {
    return this.http.get<User>(`${this.apiUrl}/${id}`);
  }

  updateUser(id: number, formData: FormData): Observable<User> {
    return this.http.put<User>(`${this.apiUrl}/${id}`, formData);
  }

  deleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  deleteFile(userId: number, fileId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${userId}/files/${fileId}`);
  }

  downloadReport(userId: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${userId}/report`, { responseType: 'blob' });
  }

  saveReport(userId: number, filename: string): void {
    this.downloadReport(userId).subscribe((blob) => {
      saveAs(blob, filename);
    });
  }
}