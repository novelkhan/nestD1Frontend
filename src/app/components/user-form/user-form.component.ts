import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { UserService } from '../../services/user.service';
import { User } from '../../models/user';
import { HotToastService } from '@ngneat/hot-toast';
import * as pdfMake from 'pdfmake/build/pdfmake';
import * as pdfFonts from 'pdfmake/build/vfs_fonts';

// pdfMake vfs
(pdfMake as any).vfs = (pdfFonts as any).vfs;

interface FilePreviewItem {
  file: File | null;              // new selected file হলে File object, পুরনো হলে null
  preview: string;                // dataURL বা public path বা 'Preview Not Available'
  info: string;                   // human-readable info text
  existingFileId?: number;        // পুরনো ফাইল হলে তার DB id
  displayName: string;            // ডাউনলোডের সময় যে নামে সেভ হবে
  mimeType?: string;              // mime type (optional)
}

@Component({
  selector: 'app-user-form',
  templateUrl: './user-form.component.html',
  styleUrls: ['./user-form.component.scss'],
})
export class UserFormComponent implements OnInit {
  userForm: FormGroup;
  userId?: number;

  // Profile Picture (single)
  profilePictureFile?: File | null = null;
  profilePicturePreview: string | null = null;

  // Newly selected files (only new ones to upload)
  selectedFiles: File[] = [];

  // Mixed previews: (1) existing files (file=null, existingFileId set)
  //                 (2) new files (file=<File>, existingFileId undefined)
  filesPreview: FilePreviewItem[] = [];

  // Marked existing file IDs to remove on Update click
  filesToRemove: number[] = [];

  isLoading = false;

  constructor(
    private fb: FormBuilder,
    private userService: UserService,
    private route: ActivatedRoute,
    private router: Router,
    private toast: HotToastService,
  ) {
    this.userForm = this.fb.group({
      fullName: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      storageType: ['database', Validators.required],
    });
  }

  ngOnInit(): void {
    this.userId = Number(this.route.snapshot.params['id']);
    if (this.userId) {
      this.isLoading = true;
      this.userService.getUser(this.userId).subscribe({
        next: (user: User) => {
          this.userForm.patchValue({
            fullName: user.fullName,
            email: user.email,
            storageType: user.storageType || 'database',
          });

          // profile picture preview
          if (user.profilePictureData) {
            this.profilePicturePreview = `data:${user.profilePictureType};base64,${user.profilePictureData}`;
          } else if (user.profilePicturePath) {
            this.profilePicturePreview = user.profilePicturePath;
          }

          // existing files -> to previews (do NOT add to selectedFiles)
          this.filesPreview = (user.files || []).map((f) => ({
            file: null,
            preview: f.data
              ? `data:${f.mimeType};base64,${f.data}`
              : f.path || 'Preview Not Available',
            info: `Name: ${f.originalName}, Size: ${f.size} bytes, Type: ${f.mimeType}, Extension: ${f.extension}`,
            existingFileId: f.id,
            displayName: f.originalName,
            mimeType: f.mimeType,
          }));

          // reset marks
          this.filesToRemove = [];
          this.isLoading = false;
        },
        error: (err) => {
          this.toast.error('Failed to load user: ' + err.message);
          this.isLoading = false;
        },
      });
    }
  }

  // profile picture selected
  onProfilePictureChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || !input.files[0]) return;
    const file = input.files[0];

    if (file.size > 5 * 1024 * 1024) {
      this.toast.error('Profile picture exceeds 5MB limit');
      return;
    }

    this.profilePictureFile = file;
    const reader = new FileReader();
    reader.onload = () => (this.profilePicturePreview = reader.result as string);
    reader.readAsDataURL(file);
  }

  // multiple files selected
  onFilesChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files) return;

    const newlySelected = Array.from(input.files);

    // size check
    for (const file of newlySelected) {
      if (file.size > 10 * 1024 * 1024) {
        this.toast.error(`File ${file.name} exceeds 10MB limit`);
        return;
      }
    }

    // merge + dedupe
    this.selectedFiles = [...this.selectedFiles, ...newlySelected];
    this.selectedFiles = this.selectedFiles.filter(
      (file, i, self) =>
        i ===
        self.findIndex(
          (f) =>
            f.name === file.name &&
            f.size === file.size &&
            f.lastModified === file.lastModified,
        ),
    );

    // previews for new files (unshift to show first)
    newlySelected.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const preview =
          file.type.includes('image')
            ? result
            : file.type.includes('pdf')
            ? result
            : 'Preview Not Available';

        this.filesPreview.unshift({
          file,
          preview,
          info: `Name: ${file.name}, Size: ${file.size} bytes, Type: ${file.type}, Extension: ${file.name.split('.').pop()}`,
          displayName: file.name,
          mimeType: file.type,
        });
      };
      reader.readAsDataURL(file);
      // clear the input so user can re-select same file later
      input.value = '';
    });
  }

  // remove a preview item before submit
  // - if existing file => just remove from preview and mark its id in filesToRemove
  // - if new file => remove from selectedFiles as well
  removeSelectedFile(index: number): void {
    if (index < 0 || index >= this.filesPreview.length) return;

    const item = this.filesPreview[index];

    // existing file
    if (!item.file && item.existingFileId) {
      if (!this.filesToRemove.includes(item.existingFileId)) {
        this.filesToRemove.push(item.existingFileId);
      }
      // only remove from preview
      this.filesPreview.splice(index, 1);
      return;
    }

    // newly selected file
    if (item.file) {
      this.selectedFiles = this.selectedFiles.filter((f) => f !== item.file);
      this.filesPreview.splice(index, 1);
      return;
    }
  }

  // ===== NEW: download (works for both existing & newly-selected files) =====
  downloadPreview(item: FilePreviewItem): void {
    // existing file -> hit backend
    if (item.existingFileId && this.userId) {
      const fileName = item.displayName?.trim().length ? item.displayName : 'download';
      this.userService.saveUserFile(this.userId, item.existingFileId, fileName);
      return;
    }

    // newly selected file -> download from the in-memory File object
    if (item.file) {
      const link = document.createElement('a');
      const url = window.URL.createObjectURL(item.file);
      link.href = url;
      link.download = item.displayName || item.file.name || 'download';
      link.click();
      window.URL.revokeObjectURL(url);
      return;
    }

    this.toast.error('File is not available to download');
  }
  // ========================================================================

  // submit create or update
  submit(): void {
    if (this.userForm.invalid) {
      const errors: string[] = [];
      if (this.userForm.get('fullName')?.errors?.['required']) {
        errors.push('Full name is required');
      }
      if (this.userForm.get('email')?.errors?.['required']) {
        errors.push('Email is required');
      }
      if (this.userForm.get('email')?.errors?.['email']) {
        errors.push('Invalid email format');
      }
      this.toast.error(errors.join(', ') || 'Please fill required fields');
      return;
    }

    this.isLoading = true;
    const formData = new FormData();
    formData.append('fullName', this.userForm.value.fullName);
    formData.append('email', this.userForm.value.email);
    formData.append('storageType', this.userForm.value.storageType);

    // শুধুমাত্র ইউজার আপডেটের সময় filesToRemove পাঠানো হবে
    if (this.userId) {
      formData.append('filesToRemove', JSON.stringify(this.filesToRemove || []));
    }

    // profile picture (single)
    if (this.profilePictureFile) {
      formData.append('profilePicture', this.profilePictureFile);
    }

    // new files
    for (const f of this.selectedFiles) {
      formData.append('files', f);
    }

    const request$ = this.userId
      ? this.userService.updateUser(this.userId, formData)
      : this.userService.createUser(formData);

    request$.subscribe({
      next: () => {
        this.toast.success(this.userId ? 'User updated' : 'User created');
        this.isLoading = false;
        this.router.navigate(['/']);
      },
      error: (err) => {
        this.toast.error('Operation failed: ' + err.message);
        this.isLoading = false;
      },
    });
  }
}