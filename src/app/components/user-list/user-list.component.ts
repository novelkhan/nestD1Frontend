import { Component, OnInit } from '@angular/core';
import { UserService } from '../../services/user.service';
import { User } from '../../models/user';
import { HotToastService } from '@ngneat/hot-toast';
import * as pdfMake from 'pdfmake/build/pdfmake';
import * as pdfFonts from 'pdfmake/build/vfs_fonts';

// pdfMake এর vfs সেট করা
(pdfMake as any).vfs = (pdfFonts as any).vfs;

@Component({
  selector: 'app-user-list',
  templateUrl: './user-list.component.html',
  styleUrls: ['./user-list.component.scss'],
})
export class UserListComponent implements OnInit {
  users: User[] = [];
  isLoading = false;
  reportPreview: string | null = null;

  constructor(private userService: UserService, private toast: HotToastService) {}

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.isLoading = true;
    this.userService.getUsers().subscribe({
      next: (users) => {
        this.users = users;
        this.isLoading = false;
      },
      error: () => {
        this.toast.error('Failed to load users');
        this.isLoading = false;
      },
    });
  }

  deleteUser(id: number): void {
    if (confirm('Are you sure you want to delete this user?')) {
      this.isLoading = true;
      this.userService.deleteUser(id).subscribe({
        next: () => {
          this.toast.success('User deleted successfully');
          this.loadUsers();
        },
        error: () => {
          this.toast.error('Failed to delete user');
          this.isLoading = false;
        },
      });
    }
  }

  deleteFile(userId: number, fileId: number): void {
    if (confirm('Are you sure you want to delete this file?')) {
      this.isLoading = true;
      this.userService.deleteFile(userId, fileId).subscribe({
        next: () => {
          this.toast.success('File deleted successfully');
          this.loadUsers();
        },
        error: () => {
          this.toast.error('Failed to delete file');
          this.isLoading = false;
        },
      });
    }
  }

  // ====== NEW: Download a single file ======
  downloadFile(userId: number, fileId?: number, fileName?: string): void {
    if (!fileId) {
      this.toast.error('File ID is not available');
      return;
    }
    const safeName = fileName && fileName.trim().length ? fileName : 'download';
    this.userService.saveUserFile(userId, fileId, safeName);
  }
  // =========================================

  previewReport(user: User): void {
    if (user.id !== undefined) {
      this.userService.downloadReport(user.id).subscribe((blob) => {
        const reader = new FileReader();
        reader.onload = () => {
          this.reportPreview = reader.result as string;
        };
        reader.readAsDataURL(blob);
      });
    } else {
      this.toast.error('User ID is not available');
    }
  }

  downloadReport(user: User): void {
    if (user.id !== undefined) {
      this.userService.saveReport(user.id, `report-${user.fullName}.pdf`);
      this.toast.success('Report downloaded');
    } else {
      this.toast.error('User ID is not available');
    }
  }
}