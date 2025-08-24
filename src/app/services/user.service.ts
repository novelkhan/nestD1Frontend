import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { User } from '../models/user';

@Injectable({
  providedIn: 'root',
})
export class UserService {
  // আপনার NestJS API base URL
  private apiUrl = 'http://localhost:3000/users';

  constructor(private http: HttpClient) {}

  createUser(formData: FormData): Observable<User> {
    return this.http.post<User>(this.apiUrl, formData).pipe(
      catchError((error: HttpErrorResponse) => {
        console.error('Create user error:', error);
        return throwError(() => new Error(error.error?.message || 'Failed to create user'));
      }),
    );
  }

  updateUser(id: number, formData: FormData): Observable<User> {
    return this.http.put<User>(`${this.apiUrl}/${id}`, formData).pipe(
      catchError((error: HttpErrorResponse) => {
        console.error('Update user error:', error);
        return throwError(() => new Error(error.error?.message || 'Failed to update user'));
      }),
    );
  }

  getUser(id: number): Observable<User> {
    return this.http.get<User>(`${this.apiUrl}/${id}`).pipe(
      catchError((error: HttpErrorResponse) => {
        console.error('Get user error:', error);
        return throwError(() => new Error(error.error?.message || 'Failed to get user'));
      }),
    );
  }

  getUsers(): Observable<User[]> {
    return this.http.get<User[]>(this.apiUrl).pipe(
      catchError((error: HttpErrorResponse) => {
        console.error('Get users error:', error);
        return throwError(() => new Error(error.error?.message || 'Failed to get users'));
      }),
    );
  }

  deleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`).pipe(
      catchError((error: HttpErrorResponse) => {
        console.error('Delete user error:', error);
        return throwError(() => new Error(error.error?.message || 'Failed to delete user'));
      }),
    );
  }

  deleteFile(userId: number, fileId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${userId}/files/${fileId}`).pipe(
      catchError((error: HttpErrorResponse) => {
        console.error('Delete file error:', error);
        return throwError(() => new Error(error.error?.message || 'Failed to delete file'));
      }),
    );
  }

  // ====== NEW: download a single file ======
  downloadUserFile(userId: number, fileId: number): Observable<Blob> {
    return this.http
      .get(`${this.apiUrl}/${userId}/files/${fileId}/download`, { responseType: 'blob' })
      .pipe(
        catchError((error: HttpErrorResponse) => {
          console.error('Download user file error:', error);
          return throwError(() => new Error(error.error?.message || 'Failed to download file'));
        }),
      );
  }

  saveUserFile(userId: number, fileId: number, fileName: string): void {
    this.downloadUserFile(userId, fileId).subscribe({
      next: (blob) => {
        const link = document.createElement('a');
        link.href = window.URL.createObjectURL(blob);
        link.download = fileName;
        link.click();
      },
      error: (error) => {
        console.error('Save user file error:', error);
      },
    });
  }
  // =========================================

  downloadReport(userId: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${userId}/report`, { responseType: 'blob' }).pipe(
      catchError((error: HttpErrorResponse) => {
        console.error('Download report error:', error);
        return throwError(() => new Error(error.error?.message || 'Failed to download report'));
      }),
    );
  }

  saveReport(userId: number, fileName: string): void {
    this.downloadReport(userId).subscribe({
      next: (blob) => {
        const link = document.createElement('a');
        link.href = window.URL.createObjectURL(blob);
        link.download = fileName;
        link.click();
      },
      error: (error) => {
        console.error('Save report error:', error);
      },
    });
  }
}