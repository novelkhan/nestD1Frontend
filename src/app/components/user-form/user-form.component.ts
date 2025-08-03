import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { UserService } from '../../services/user.service';
import { HotToastService } from '@ngneat/hot-toast';
import * as pdfMake from 'pdfmake/build/pdfmake';
import * as pdfFonts from 'pdfmake/build/vfs_fonts';

// pdfMake এর vfs সেট করা
(pdfMake as any).vfs = (pdfFonts as any).vfs;

@Component({
  selector: 'app-user-form',
  templateUrl: './user-form.component.html',
  styleUrls: ['./user-form.component.scss'],
})
export class UserFormComponent implements OnInit {
  userForm: FormGroup;
  userId?: number;
  profilePicturePreview: string | null = null;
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
      profilePicture: [null],
      files: [null],
    });
  }

  ngOnInit(): void {
    this.userId = this.route.snapshot.params['id'];
    if (this.userId) {
      this.isLoading = true;
      this.userService.getUser(this.userId).subscribe({
        next: (user) => {
          this.userForm.patchValue(user);
          if (user.profilePictureData) {
            this.profilePicturePreview = `data:${user.profilePictureType};base64,${user.profilePictureData}`;
          } else if (user.profilePicturePath) {
            this.profilePicturePreview = user.profilePicturePath;
          }
          this.filesPreview = user.files?.map((file) => ({
            file: null,
            preview: file.data ? `data:${file.mimeType};base64,${file.data}` : file.path || 'Preview Not Available',
            info: `Name: ${file.originalName}, Size: ${file.size} bytes, Type: ${file.mimeType}`,
          })) || [];
          this.isLoading = false;
        },
        error: () => {
          this.toast.error('Failed to load user');
          this.isLoading = false;
        },
      });
    }
  }

  onProfilePictureChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      this.userForm.patchValue({ profilePicture: file });
      const reader = new FileReader();
      reader.onload = () => (this.profilePicturePreview = reader.result as string);
      reader.readAsDataURL(file);
    }
  }

  onFilesChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files) {
      const files = Array.from(input.files);
      this.userForm.patchValue({ files });
      this.filesPreview = [];
      files.forEach((file) => {
        const reader = new FileReader();
        reader.onload = () => {
          const preview = file.type.includes('image')
            ? reader.result
            : file.type.includes('pdf')
            ? reader.result
            : 'Preview Not Available';
          this.filesPreview.push({
            file,
            preview: preview as string,
            info: `Name: ${file.name}, Size: ${file.size} bytes, Type: ${file.type}, Extension: ${file.name.split('.').pop()}`,
          });
        };
        reader.readAsDataURL(file);
      });
    }
  }

  removeFile(index: number): void {
    this.filesPreview.splice(index, 1);
    const files = this.userForm.get('files')?.value;
    if (files) {
      const updatedFiles = Array.from(files).filter((_, i) => i !== index);
      this.userForm.patchValue({ files: updatedFiles });
    }
  }

  submit(): void {
    if (this.userForm.invalid) {
      this.toast.error('Please fill all required fields');
      return;
    }

    this.isLoading = true;
    const formData = new FormData();
    Object.keys(this.userForm.value).forEach((key) => {
      if (key === 'files') {
        const files = this.userForm.value[key] as File[] | null;
        if (files) {
          files.forEach((file) => formData.append('files', file));
        }
      } else if (key === 'profilePicture' && this.userForm.value[key]) {
        formData.append(key, this.userForm.value[key]);
      } else {
        formData.append(key, this.userForm.value[key]);
      }
    });

    const request = this.userId
      ? this.userService.updateUser(this.userId, formData)
      : this.userService.createUser(formData);

    request.subscribe({
      next: () => {
        this.toast.success(this.userId ? 'User updated successfully' : 'User created successfully');
        this.router.navigate(['/']);
        this.isLoading = false;
      },
      error: () => {
        this.toast.error('Operation failed');
        this.isLoading = false;
      },
    });
  }
}