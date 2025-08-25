// user-list.component.ts
import { Component, OnInit } from '@angular/core';
import { UserService } from '../../services/user.service';
import { User } from '../../models/user';
import { ToastrService } from 'ngx-toastr';
import { DomSanitizer, SafeResourceUrl, SafeUrl } from '@angular/platform-browser';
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
  showPreviewModal: boolean = false;
  currentPreviewUrl: SafeResourceUrl | null = null;
  clickedElementPosition: DOMRect | null = null;
  isAnimating: boolean = false;
  constructor(
    private userService: UserService,
    private toastr: ToastrService,
    private sanitizer: DomSanitizer
  ) {}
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
        this.toastr.error('Failed to load users');
        this.isLoading = false;
      },
    });
  }
  deleteUser(id: number): void {
    if (confirm('Are you sure you want to delete this user?')) {
      this.isLoading = true;
      this.userService.deleteUser(id).subscribe({
        next: () => {
          this.toastr.success('User deleted successfully');
          this.loadUsers();
        },
        error: () => {
          this.toastr.error('Failed to delete user');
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
          this.toastr.success('File deleted successfully');
          this.loadUsers();
        },
        error: () => {
          this.toastr.error('Failed to delete file');
          this.isLoading = false;
        },
      });
    }
  }
  // ====== NEW: Download a single file ======
  downloadFile(userId: number, fileId?: number, fileName?: string): void {
    if (!fileId) {
      this.toastr.error('File ID is not available');
      return;
    }
    const safeName = fileName && fileName.trim().length ? fileName : 'download';
    this.userService.saveUserFile(userId, fileId, safeName);
  }
  // =========================================
  openPreview(event: MouseEvent, user: User): void {
    if (user.id !== undefined) {
      const clickedElement = event.currentTarget as HTMLElement;
      this.clickedElementPosition = clickedElement.getBoundingClientRect();
      this.userService.downloadReport(user.id).subscribe({
        next: (blob) => {
          const url = window.URL.createObjectURL(blob);
          this.currentPreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url + '#zoom=100');
          this.isAnimating = true;
          this.showPreviewModal = true;
          setTimeout(() => {
            this.isAnimating = false;
          }, 800);
        },
        error: () => {
          this.toastr.error('Failed to load report preview');
        },
      });
    } else {
      this.toastr.error('User ID is not available');
    }
  }
  closePreview(): void {
    this.isAnimating = true;
    setTimeout(() => {
      this.showPreviewModal = false;
      this.currentPreviewUrl = null;
      this.clickedElementPosition = null;
      this.isAnimating = false;
    }, 800); // অ্যানিমেশন শেষ হওয়া পর্যন্ত অপেক্ষা
  }
  downloadReport(user: User): void {
    if (user.id !== undefined) {
      this.userService.saveReport(user.id, `report-${user.fullName}.pdf`);
      this.toastr.success('Report downloaded');
    } else {
      this.toastr.error('User ID is not available');
    }
  }
  // ---------- ✅ NEW: Safe URL helpers (fix NG0904) ----------
  // Images/data URLs -> SafeUrl
  toSafeImgSrc(file: any): SafeUrl {
    const url = `data:${file?.mimeType};base64,${file?.data}`;
    return this.sanitizer.bypassSecurityTrustUrl(url);
  }
  // Iframe/PDF -> SafeResourceUrl
  toSafeIframeSrc(file: any): SafeResourceUrl {
    const url = `data:${file?.mimeType};base64,${file?.data}`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }
  // External/local path links -> SafeUrl
  toSafeUrl(path: string): SafeUrl {
    return this.sanitizer.bypassSecurityTrustUrl(path);
  }
  // -----------------------------------------------------------
}