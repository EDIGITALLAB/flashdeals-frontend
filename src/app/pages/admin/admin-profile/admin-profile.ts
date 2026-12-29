import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService, SellerProfileResponse } from '../../../services/auth.service';
import { SkeletonLoaderComponent } from '../../../components/skeleton-loader/skeleton-loader';
import { DealService } from '../../../services/deal.service';
import { ToastService } from '../../../services/toast.service';
import { UserService } from '../../../services/user.service';

@Component({
  selector: 'app-admin-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, SkeletonLoaderComponent],
  templateUrl: './admin-profile.html',
  styleUrl: './admin-profile.css'
})
export class AdminProfile implements OnInit {
  isLoading: boolean = true;
  isSaving: boolean = false;
  isDetectingLocation: boolean = false;
  uploadingField: 'gst' | 'pan' | 'photo' | null = null;

  // Shared user fields
  userId: number | null = null;
  firstName: string = '';
  lastName: string = '';
  email: string = '';
  mobile: string = '';

  // Seller store fields
  approvalStatus: string = '';
  businessName: string = '';
  storeType: 'ONLINE' | 'OFFLINE' | 'HYBRID' = 'OFFLINE';
  storeCategory: string = 'Fashion & Apparel';
  timings: string = '';
  customerContact: string = '';
  websiteUrl: string = '';
  address: string = '';
  city: string = '';
  state: string = '';
  pincode: string = '';
  googleMapsUrl: string = '';
  gstNumber: string = '';
  panNumber: string = '';
  gstDocUrl: string = '';
  panDocUrl: string = '';
  storePhotoUrl: string = '';

  categories: string[] = [
    'Fashion & Apparel',
    'Electronics & Mobiles',
    'Restaurants & Cafes',
    'Salon, Spa & Beauty',
    'Groceries & Supermarket',
    'Footwear & Accessories',
    'Fitness & Gym',
    'Jewellery & Watches',
    'Home Decor & Furniture',
    'General Retail Store'
  ];

  constructor(
    public authService: AuthService,
    private userService: UserService,
    private dealService: DealService,
    private toast: ToastService,
    private cdr: ChangeDetectorRef
  ) {}

  get isAdmin(): boolean {
    return this.authService.isAdmin();
  }

  get isSeller(): boolean {
    return this.authService.isSeller();
  }

  get isKycLocked(): boolean {
    return this.approvalStatus === 'APPROVED';
  }

  ngOnInit(): void {
    this.loadProfile();
  }

  loadProfile(): void {
    const current = this.authService.currentUser();
    this.userId = current?.userId ?? null;

    if (!this.userId) {
      this.isLoading = false;
      return;
    }

    this.isLoading = true;
    if (this.isSeller) {
      forkJoin({
        user: this.userService.getUserById(this.userId),
        seller: this.authService.getMySellerProfile(),
      }).subscribe({
        next: ({ user, seller }) => {
          this.firstName = user.firstName || '';
          this.lastName = user.lastName || '';
          this.email = user.email || '';
          this.mobile = user.mobile || '';
          this.applySellerProfile(seller);
          this.isLoading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isLoading = false;
          this.toast.error(err?.error?.message || 'Failed to load seller profile.');
          this.cdr.detectChanges();
        },
      });
    } else {
      this.userService.getUserById(this.userId).subscribe({
        next: (user) => {
          this.firstName = user.firstName || '';
          this.lastName = user.lastName || '';
          this.email = user.email || '';
          this.mobile = user.mobile || '';
          this.isLoading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isLoading = false;
          this.toast.error(err?.error?.message || 'Failed to load profile.');
          this.cdr.detectChanges();
        },
      });
    }
  }

  private applySellerProfile(seller: SellerProfileResponse): void {
    this.approvalStatus = seller.approvalStatus || 'APPROVED';
    this.businessName = seller.businessName || '';
    if (seller.storeType === 'ONLINE' || seller.storeType === 'OFFLINE' || seller.storeType === 'HYBRID') {
      this.storeType = seller.storeType;
    }
    this.storeCategory = seller.storeCategory || this.storeCategory;
    this.timings = seller.timings || '';
    this.customerContact = seller.customerContact || '';
    this.websiteUrl = seller.websiteUrl || '';
    this.address = seller.address || '';
    this.city = seller.city || '';
    this.state = seller.state || '';
    this.pincode = seller.pincode || '';
    this.googleMapsUrl = seller.googleMapsUrl || '';
    this.gstNumber = seller.gstNumber || '';
    this.panNumber = seller.panNumber || '';
    this.gstDocUrl = seller.gstDocUrl || '';
    this.panDocUrl = seller.panDocUrl || '';
    this.storePhotoUrl = seller.storePhotoUrl || '';
  }

  detectLocation(): void {
    if (!('geolocation' in navigator)) {
      this.toast.error('Geolocation is not supported by your browser.');
      return;
    }
    this.isDetectingLocation = true;
    this.cdr.detectChanges();

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.isDetectingLocation = false;
        this.googleMapsUrl = `https://maps.google.com/?q=${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`;
        this.toast.success('GPS location updated! Remember to Save Changes.');
        this.cdr.detectChanges();
      },
      (error) => {
        this.isDetectingLocation = false;
        if (error.code === error.PERMISSION_DENIED) {
          this.toast.error('Location permission denied in browser.');
        } else {
          this.toast.error('Unable to detect GPS location. Enter link manually.');
        }
        this.cdr.detectChanges();
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  uploadDocument(event: Event, kind: 'gst' | 'pan' | 'photo'): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (this.isKycLocked && kind !== 'photo') {
      this.toast.error('Verified GST / PAN legal documents cannot be replaced after Admin approval.');
      input.value = '';
      return;
    }

    this.uploadingField = kind;
    this.dealService.uploadImage(file).subscribe({
      next: (res) => {
        this.uploadingField = null;
        if (kind === 'gst') this.gstDocUrl = res.url;
        if (kind === 'pan') this.panDocUrl = res.url;
        if (kind === 'photo') this.storePhotoUrl = res.url;
        this.toast.success('File uploaded! Click Save Changes to apply.');
        this.cdr.detectChanges();
      },
      error: () => {
        this.uploadingField = null;
        this.toast.error('Failed to upload file.');
        this.cdr.detectChanges();
      },
    });
    input.value = '';
  }

  saveProfile(): void {
    if (!this.firstName.trim()) {
      this.toast.error('First Name is required.');
      return;
    }

    if (this.isSeller) {
      if (!this.businessName.trim()) {
        this.toast.error('Store / Business Name is required.');
        return;
      }

      this.isSaving = true;
      this.authService
        .updateMySellerProfile({
          firstName: this.firstName.trim(),
          lastName: this.lastName.trim(),
          businessName: this.businessName.trim(),
          storeType: this.storeType,
          storeCategory: this.storeCategory,
          timings: this.timings.trim(),
          customerContact: this.customerContact.trim(),
          websiteUrl: this.websiteUrl.trim(),
          address: this.address.trim(),
          city: this.city.trim(),
          state: this.state.trim(),
          pincode: this.pincode.trim(),
          googleMapsUrl: this.googleMapsUrl.trim(),
          gstNumber: this.isKycLocked ? undefined : this.gstNumber.trim(),
          panNumber: this.isKycLocked ? undefined : this.panNumber.trim(),
          gstDocUrl: this.isKycLocked ? undefined : (this.gstDocUrl || undefined),
          panDocUrl: this.isKycLocked ? undefined : (this.panDocUrl || undefined),
          storePhotoUrl: this.storePhotoUrl || undefined,
        })
        .subscribe({
          next: (updated) => {
            this.isSaving = false;
            this.applySellerProfile(updated);
            this.toast.success('Store and profile details saved successfully!');
            this.cdr.detectChanges();
          },
          error: (err) => {
            this.isSaving = false;
            this.toast.error(err?.error?.message || 'Failed to update store profile.');
            this.cdr.detectChanges();
          },
        });
      return;
    }

    if (this.userId) {
      this.isSaving = true;
      this.userService
        .updateUser(this.userId, {
          firstName: this.firstName.trim(),
          lastName: this.lastName.trim(),
          email: this.email.trim(),
          updatedBy: this.userId,
        })
        .subscribe({
          next: (updated) => {
            this.isSaving = false;
            this.authService.updateSessionUser(updated.firstName, updated.email);
            this.toast.success('Profile updated successfully!');
            this.cdr.detectChanges();
          },
          error: (err) => {
            this.isSaving = false;
            this.toast.error(err?.error?.message || 'Failed to update profile.');
            this.cdr.detectChanges();
          },
        });
    }
  }
}
