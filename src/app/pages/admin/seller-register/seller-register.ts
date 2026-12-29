import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { AuthService } from '../../../services/auth.service';
import { DealService } from '../../../services/deal.service';
import { ToastService } from '../../../services/toast.service';

@Component({
  selector: 'app-seller-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './seller-register.html',
  styleUrl: './seller-register.css'
})
export class SellerRegister implements OnInit {
  currentStep: number = 1;

  // Step 1: Owner & Account Info
  ownerName: string = '';
  storeName: string = '';
  email: string = '';
  phone: string = '';
  whatsappNumber: string = '';
  password: string = '';
  confirmPassword: string = '';

  // Step 2: Physical Store Location & Timing
  storeCategory: string = 'Fashion & Apparel';
  storeAddress: string = '';
  areaLocality: string = '';
  city: string = '';
  pincode: string = '';
  googleMapsUrl: string = '';

  // Timing Dropdown selections
  selectedOpenTime: string = '10:00 AM';
  selectedCloseTime: string = '09:30 PM';
  selectedWorkingDays: string = 'Mon - Sun (All Days)';

  openingTimes: string[] = [
    '08:00 AM', '08:30 AM', '09:00 AM', '09:30 AM',
    '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '12:00 PM'
  ];

  closingTimes: string[] = [
    '07:00 PM', '07:30 PM', '08:00 PM', '08:30 PM',
    '09:00 PM', '09:30 PM', '10:00 PM', '10:30 PM',
    '11:00 PM', '11:30 PM', '12:00 AM'
  ];

  workingDaysOptions: string[] = [
    'Mon - Sun (All Days)',
    'Mon - Sat',
    'Mon - Fri',
    'Everyday (Except Tuesday)',
    'Everyday (Except Monday)'
  ];

  // Map & GPS Geolocation State
  lat: number = 21.5013;
  lng: number = 86.9239;
  mapEmbedUrl: SafeResourceUrl | null = null;
  isDetectingLocation: boolean = false;
  locationDetected: boolean = false;
  detectedCoords: string = '';

  // Step 3: Deals & Discount Setup + Verification
  gstinOrTradeLicense: string = '';
  storeContactForCustomers: string = '';
  agreePartnerTerms: boolean = false;
  showPassword: boolean = false;
  isLoading: boolean = false;
  isRegistrationSubmitted: boolean = false;

  // WhatsApp OTP verification for Seller direct registration
  sellerOtp: string = '';
  sellerOtpSent: boolean = false;
  isSellerPhoneVerified: boolean = false;
  sellerRegistrationToken: string = '';

  // Availability check flags
  emailAlreadyExists: boolean = false;
  mobileAlreadyExists: boolean = false;

  // Resubmit mode (when rejected seller updates details / docs)
  isResubmitMode: boolean = false;
  resubmitToken: string = '';
  resubmitRejectionReason: string = '';

  // Legal Document Upload State
  gstDocFileName: string = '';
  panDocFileName: string = '';
  storePhotoFileName: string = '';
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
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
    private dealService: DealService,
    private toast: ToastService,
    private sanitizer: DomSanitizer,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    const resubmitParam = this.route.snapshot.queryParamMap.get('resubmit');
    const token = this.authService.pendingResubmitToken();
    const profile = this.authService.pendingResubmitSeller();
    const user = this.authService.pendingResubmitUser();

    if (resubmitParam === 'true' && token && profile) {
      this.isResubmitMode = true;
      this.resubmitToken = token;
      this.resubmitRejectionReason = profile.rejectionReason || 'Please review and update your store details & documents.';
      this.ownerName = user?.firstName || '';
      this.storeName = profile.businessName || '';
      this.email = user?.email || '';
      this.phone = (user?.mobile || '').replace(/^\+91/, '');
      this.isSellerPhoneVerified = true;
      this.storeCategory = profile.storeCategory || this.storeCategory;
      this.storeAddress = profile.address || '';
      this.areaLocality = profile.city || '';
      this.city = profile.city || '';
      this.pincode = profile.pincode || '';
      this.googleMapsUrl = profile.googleMapsUrl || '';
      this.storeContactForCustomers = profile.customerContact || '';
      this.gstinOrTradeLicense = profile.gstNumber || '';
      this.gstDocUrl = profile.gstDocUrl || '';
      this.panDocUrl = profile.panDocUrl || '';
      this.storePhotoUrl = profile.storePhotoUrl || '';
      if (this.gstDocUrl) this.gstDocFileName = 'Existing document (click to replace)';
      if (this.panDocUrl) this.panDocFileName = 'Existing document (click to replace)';
      if (this.storePhotoUrl) this.storePhotoFileName = 'Existing photo (click to replace)';
    }

    this.updateMapUrl();
  }

  get formattedTimings(): string {
    return `${this.selectedOpenTime} - ${this.selectedCloseTime} (${this.selectedWorkingDays})`;
  }

  updateMapUrl() {
    let urlString = `https://maps.google.com/maps?q=${this.lat},${this.lng}&z=15&output=embed`;
    if (this.areaLocality || this.city) {
      const locationText = encodeURIComponent(`${this.storeAddress ? this.storeAddress + ', ' : ''}${this.areaLocality ? this.areaLocality + ', ' : ''}${this.city}`);
      urlString = `https://maps.google.com/maps?q=${locationText}&z=15&output=embed`;
    }
    this.mapEmbedUrl = this.sanitizer.bypassSecurityTrustResourceUrl(urlString);
  }

  onAddressChange() {
    this.updateMapUrl();
  }

  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
  }

  onGstDocSelected(event: any) {
    const file: File | undefined = event.target.files?.[0];
    if (file) {
      this.gstDocFileName = `Uploading ${file.name}...`;
      this.dealService.uploadImage(file).subscribe({
        next: (res) => {
          this.gstDocFileName = file.name;
          this.gstDocUrl = res.url;
          this.toast.success('GST / Trade License uploaded.');
          this.cdr.detectChanges();
        },
        error: () => {
          this.gstDocFileName = '';
          this.toast.error('Failed to upload GST/Trade License document.');
          this.cdr.detectChanges();
        },
      });
    }
  }

  onPanDocSelected(event: any) {
    const file: File | undefined = event.target.files?.[0];
    if (file) {
      this.panDocFileName = `Uploading ${file.name}...`;
      this.dealService.uploadImage(file).subscribe({
        next: (res) => {
          this.panDocFileName = file.name;
          this.panDocUrl = res.url;
          this.toast.success('PAN Card copy uploaded.');
          this.cdr.detectChanges();
        },
        error: () => {
          this.panDocFileName = '';
          this.toast.error('Failed to upload PAN Card copy.');
          this.cdr.detectChanges();
        },
      });
    }
  }

  onStorePhotoSelected(event: any) {
    const file: File | undefined = event.target.files?.[0];
    if (file) {
      this.storePhotoFileName = `Uploading ${file.name}...`;
      this.dealService.uploadImage(file).subscribe({
        next: (res) => {
          this.storePhotoFileName = file.name;
          this.storePhotoUrl = res.url;
          this.toast.success('Store Front photo uploaded.');
          this.cdr.detectChanges();
        },
        error: () => {
          this.storePhotoFileName = '';
          this.toast.error('Failed to upload Store Front photo.');
          this.cdr.detectChanges();
        },
      });
    }
  }

  detectLocation() {
    this.isDetectingLocation = true;
    this.cdr.detectChanges();

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          this.isDetectingLocation = false;
          this.locationDetected = true;
          this.lat = position.coords.latitude;
          this.lng = position.coords.longitude;
          this.detectedCoords = `${this.lat.toFixed(5)}° N, ${this.lng.toFixed(5)}° E`;
          const embedUrl = `https://maps.google.com/maps?q=${this.lat},${this.lng}&z=16&output=embed`;
          this.mapEmbedUrl = this.sanitizer.bypassSecurityTrustResourceUrl(embedUrl);
          this.googleMapsUrl = `https://maps.google.com/?q=${this.lat.toFixed(6)},${this.lng.toFixed(6)}`;
          this.toast.success('Store GPS location detected!');
          this.cdr.detectChanges();
        },
        (error) => {
          this.isDetectingLocation = false;
          if (error.code === error.PERMISSION_DENIED) {
            this.toast.error('Location permission denied. Please allow location access in your browser.');
          } else if (error.code === error.TIMEOUT) {
            this.toast.error('Location detection timed out. Please try again.');
          } else {
            this.toast.error('Unable to detect GPS location. Please enter your address or Google Maps link manually.');
          }
          this.cdr.detectChanges();
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } else {
      this.isDetectingLocation = false;
      this.toast.error('Geolocation is not supported by your browser.');
      this.cdr.detectChanges();
    }
  }

  goToStep(step: number) {
    if (step > this.currentStep) {
      if (!this.validateStep(this.currentStep)) {
        return;
      }
    }
    this.currentStep = step;
  }

  validateStep(step: number): boolean {
    if (step === 1) {
      if (this.isResubmitMode) {
        if (!this.ownerName || !this.storeName) {
          this.toast.error('Please fill in Owner Name and Store Name.');
          return false;
        }
        return true;
      }
      if (!this.ownerName || !this.storeName || !this.email || !this.phone || !this.password || !this.confirmPassword) {
        this.toast.error('Please fill in all owner and account details in Step 1.');
        return false;
      }
      if (this.emailAlreadyExists) {
        this.toast.error('This email is already registered. Please use another email or Sign In.');
        return false;
      }
      if (this.mobileAlreadyExists) {
        this.toast.error('This mobile number is already registered. Please Sign In or use another number.');
        return false;
      }
      if (this.password !== this.confirmPassword) {
        this.toast.error('Passwords do not match.');
        return false;
      }
      if (this.password.length < 6) {
        this.toast.error('Password must be at least 6 characters long.');
        return false;
      }
    } else if (step === 2) {
      if (!this.storeAddress || !this.areaLocality || !this.city || !this.pincode) {
        this.toast.error('Please provide your physical store address, locality, city, and pincode.');
        return false;
      }
    }
    return true;
  }

  checkEmailAvailability(): void {
    const email = this.email.trim();
    if (!email || !email.includes('@')) {
      this.emailAlreadyExists = false;
      return;
    }
    this.authService.checkAvailability(email, undefined).subscribe({
      next: (res) => {
        this.emailAlreadyExists = res.emailExists;
        this.cdr.detectChanges();
      },
      error: () => {},
    });
  }

  checkMobileAvailability(): void {
    const mobile = this.phone.trim();
    if (!mobile || mobile.length < 10) {
      this.mobileAlreadyExists = false;
      return;
    }
    this.authService.checkAvailability(undefined, mobile).subscribe({
      next: (res) => {
        this.mobileAlreadyExists = res.mobileExists;
        this.cdr.detectChanges();
      },
      error: () => {},
    });
  }

  onSendSellerOtp() {
    if (!this.phone || this.phone.trim().length < 10) {
      this.toast.error('Please enter a valid 10-digit mobile number first.');
      return;
    }
    this.isLoading = true;

    this.authService.checkAvailability(undefined, this.phone.trim()).subscribe({
      next: (avail) => {
        this.mobileAlreadyExists = avail.mobileExists;
        if (avail.mobileExists) {
          this.isLoading = false;
          this.toast.error('This mobile number is already registered. Please Sign In or use another number.');
          this.cdr.detectChanges();
          return;
        }

        this.authService.sendOtp(this.phone.trim(), 'SELLER_REGISTRATION').subscribe({
          next: (res) => {
            this.isLoading = false;
            this.sellerOtpSent = true;
            this.toast.info(res.message || 'WhatsApp OTP sent to your mobile.');
            this.cdr.detectChanges();
          },
          error: (err) => {
            this.isLoading = false;
            this.toast.error(err?.error?.message || 'Failed to send WhatsApp OTP.');
            this.cdr.detectChanges();
          }
        });
      },
      error: () => {
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  onVerifySellerOtp() {
    if (!this.sellerOtp || this.sellerOtp.trim().length !== 6) {
      this.toast.error('Please enter the 6-digit OTP.');
      return;
    }
    this.isLoading = true;

    this.authService.verifyOtp(this.phone.trim(), this.sellerOtp.trim(), 'SELLER_REGISTRATION').subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.isNewUser && res.token) {
          this.sellerRegistrationToken = res.token;
          this.isSellerPhoneVerified = true;
          this.sellerOtpSent = false;
          this.toast.success('WhatsApp mobile verified! Complete the steps and submit.');
        } else {
          this.toast.error('This mobile number is already registered. Please login via WhatsApp.');
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        this.toast.error(err?.error?.message || 'Invalid or expired OTP.');
        this.cdr.detectChanges();
      }
    });
  }

  onSubmit() {
    if (!this.validateStep(1) || !this.validateStep(2)) {
      return;
    }

    if (!this.agreePartnerTerms) {
      this.toast.error('Please agree to the Store Partner Agreement to continue.');
      return;
    }

    if (!this.isResubmitMode && (!this.isSellerPhoneVerified || !this.sellerRegistrationToken)) {
      this.toast.error('Please verify your mobile number via WhatsApp OTP in Step 1 before submitting.');
      return;
    }

    this.isLoading = true;

    const parts = this.ownerName.trim().split(/\s+/);
    const firstName = parts[0];
    const lastName = parts.length > 1 ? parts.slice(1).join(' ') : undefined;
    const fullAddress = `${this.storeAddress}${this.areaLocality && !this.storeAddress.includes(this.areaLocality) ? ', ' + this.areaLocality : ''}`;

    if (this.isResubmitMode && this.resubmitToken) {
      this.authService
        .resubmitSellerApplication({
          resubmitToken: this.resubmitToken,
          firstName,
          lastName,
          businessName: this.storeName.trim(),
          storeType: 'OFFLINE',
          address: fullAddress,
          city: this.city.trim(),
          pincode: this.pincode.trim(),
          gstNumber: this.gstinOrTradeLicense ? this.gstinOrTradeLicense.trim() : undefined,
          storeCategory: this.storeCategory,
          timings: this.formattedTimings,
          googleMapsUrl: this.googleMapsUrl ? this.googleMapsUrl.trim() : undefined,
          customerContact: this.storeContactForCustomers ? this.storeContactForCustomers.trim() : undefined,
          gstDocUrl: this.gstDocUrl || undefined,
          panDocUrl: this.panDocUrl || undefined,
          storePhotoUrl: this.storePhotoUrl || undefined,
        })
        .subscribe({
          next: () => {
            this.isLoading = false;
            this.isRegistrationSubmitted = true;
            this.toast.success('Application resubmitted for verification!');
            this.cdr.detectChanges();
          },
          error: (err) => {
            this.isLoading = false;
            this.toast.error(err?.error?.message || 'Failed to resubmit application. Please try again.');
            this.cdr.detectChanges();
          },
        });
      return;
    }

    this.authService
      .registerSellerDirect({
        registrationToken: this.sellerRegistrationToken,
        firstName,
        lastName,
        email: this.email.trim(),
        password: this.password,
        businessName: this.storeName.trim(),
        storeType: 'OFFLINE',
        address: fullAddress,
        city: this.city.trim(),
        pincode: this.pincode.trim(),
        gstNumber: this.gstinOrTradeLicense ? this.gstinOrTradeLicense.trim() : undefined,
        storeCategory: this.storeCategory,
        timings: this.formattedTimings,
        googleMapsUrl: this.googleMapsUrl ? this.googleMapsUrl.trim() : undefined,
        customerContact: this.storeContactForCustomers ? this.storeContactForCustomers.trim() : undefined,
        gstDocUrl: this.gstDocUrl || undefined,
        panDocUrl: this.panDocUrl || undefined,
        storePhotoUrl: this.storePhotoUrl || undefined,
      })
      .subscribe({
        next: () => {
          this.isLoading = false;
          this.isRegistrationSubmitted = true;
          this.toast.success('Registration submitted for verification!');
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isLoading = false;
          this.toast.error(err?.error?.message || 'Seller registration failed. Please try again.');
          this.cdr.detectChanges();
        }
      });
  }
}
