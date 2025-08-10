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

@Component({
  selector: 'app-user-form',
  templateUrl: './user-form.component.html',
  styleUrls: ['./user-form.component.scss'],
})
export class UserFormComponent implements OnInit {
  userForm: FormGroup;
  userId?: number;
  profilePictureFile?: File | null = null;
  profilePicturePreview: string | null = null;

  // selected files to upload (only new ones)
  selectedFiles: File[] = [];
  filesPreview: { file: File | null; preview: string; info: string }[] = [];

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
        next: (user) => {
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

          // files preview from existing user (keep old previews)
          this.filesPreview = (user.files || []).map((f) => ({
            file: null, // old files, no file object for upload
            preview: f.data ? `data:${f.mimeType};base64,${f.data}` : f.path || 'Preview Not Available',
            info: `Name: ${f.originalName}, Size: ${f.size} bytes, Type: ${f.mimeType}, Extension: ${f.extension}`,
          }));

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

  // files selected (multiple, keep old ones)
  onFilesChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files) return;

    const newlySelected = Array.from(input.files);

    // check size
    for (const file of newlySelected) {
      if (file.size > 10 * 1024 * 1024) {
        this.toast.error(`File ${file.name} exceeds 10MB limit`);
        return;
      }
    }

    // merge old + new selected files
    this.selectedFiles = [...this.selectedFiles, ...newlySelected];

    // remove duplicates
    this.selectedFiles = this.selectedFiles.filter(
      (file, i, self) =>
        i === self.findIndex(
          (f) => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified
        )
    );

    // add new previews to the beginning of existing previews (keep old previews)
    newlySelected.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const preview =
          file.type.includes('image') ? result :
          file.type.includes('pdf') ? result :
          'Preview Not Available';

        // নতুন ফাইলের প্রিভিউ অ্যারের শুরুতে যোগ করা
        this.filesPreview.unshift({
          file,
          preview,
          info: `Name: ${file.name}, Size: ${file.size} bytes, Type: ${file.type}, Extension: ${file.name.split('.').pop()}`,
        });
      };
      reader.readAsDataURL(file);
    });

    // reset file input so same file can be selected again if needed
    input.value = '';
  }

  // remove a selected file before upload
  removeSelectedFile(index: number): void {
    if (index >= 0 && index < this.filesPreview.length) {
      const item = this.filesPreview[index];
      if (item.file) {
        this.selectedFiles = this.selectedFiles.filter((f) => f !== item.file);
      }
      this.filesPreview.splice(index, 1);
    }
  }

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

    // append profile picture (single)
    if (this.profilePictureFile) {
      formData.append('profilePicture', this.profilePictureFile);
    }

    // append multiple files (only new selected files)
    for (const f of this.selectedFiles) {
      formData.append('files', f);
    }

    const request$ = this.userId
      ? this.userService.updateUser(this.userId, formData)
      : this.userService.createUser(formData);

    request$.subscribe({
      next: () => {
        this.toast.success(this.userId ? 'User updated' : 'User created');
        this.router.navigate(['/']);
        this.isLoading = false;
      },
      error: (err) => {
        this.toast.error('Operation failed: ' + err.message);
        this.isLoading = false;
      },
    });
  }
}