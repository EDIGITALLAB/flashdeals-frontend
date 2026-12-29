import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { ToastService } from '../../../services/toast.service';

@Component({
  selector: 'app-admin-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './admin-register.html',
  styleUrl: './admin-register.css'
})
export class AdminRegister implements OnInit {
  fullName: string = '';
  email: string = '';
  password: string = '';
  confirmPassword: string = '';
  role: 'admin' | 'user' = 'user';
  agreeTerms: boolean = false;
  showPassword: boolean = false;
  isLoading: boolean = false;

  // Extra WhatsApp OTP Verification state
  whatsappMobile: string = '';
  whatsappOtp: string = '';
  otpSent: boolean = false;
  isWhatsappVerified: boolean = false;
  registrationToken: string = '';

  constructor(
    private router: Router,
    private authService: AuthService,
    private toast: ToastService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    const pendingToken = this.authService.pendingRegistrationToken();
    const pendingMobile = this.authService.pendingMobile();
    if (pendingToken && pendingMobile) {
      this.registrationToken = pendingToken;
      this.whatsappMobile = pendingMobile;
      this.isWhatsappVerified = true;
      this.toast.info(`New user: WhatsApp (${pendingMobile}) verified! Complete your details below.`);
    }
  }

  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
  }

  onSendWhatsappOtp() {
    if (!this.whatsappMobile || this.whatsappMobile.trim().length < 10) {
      this.toast.error('Please enter a valid 10-digit WhatsApp mobile number.');
      return;
    }

    this.isLoading = true;

    this.authService.sendOtp(this.whatsappMobile.trim(), 'LOGIN').subscribe({
      next: (res) => {
        this.isLoading = false;
        this.otpSent = true;
        this.toast.success(res.message || 'WhatsApp OTP sent successfully.');
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        this.toast.error(err?.error?.message || 'Failed to send WhatsApp OTP.');
        this.cdr.detectChanges();
      }
    });
  }

  onVerifyWhatsappOtp() {
    if (!this.whatsappOtp || this.whatsappOtp.trim().length !== 6) {
      this.toast.error('Please enter the 6-digit OTP.');
      return;
    }

    this.isLoading = true;

    this.authService.verifyOtp(this.whatsappMobile.trim(), this.whatsappOtp.trim(), 'LOGIN').subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.isNewUser && res.token) {
          this.registrationToken = res.token;
          this.whatsappMobile = res.mobile || this.whatsappMobile;
          this.isWhatsappVerified = true;
          this.otpSent = false;
          this.toast.success('WhatsApp verified! Now complete your registration.');
          this.cdr.detectChanges();
        } else {
          this.toast.success('Account already exists! Logged in successfully.');
          this.cdr.detectChanges();
          setTimeout(() => {
            this.router.navigate([this.authService.postLoginRoute(res.role)]);
          }, 500);
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.toast.error(err?.error?.message || 'Invalid or expired OTP.');
        this.cdr.detectChanges();
      }
    });
  }

  onSellerRegister() {
    this.role = 'admin';
    if (!this.fullName || !this.email || !this.password || !this.confirmPassword) {
      this.toast.error('Please fill in all required fields to register as a Seller.');
      return;
    }
    this.onSubmit();
  }

  onSubmit() {
    if (!this.fullName || !this.email || !this.password || !this.confirmPassword) {
      this.toast.error('Please fill in all required fields.');
      return;
    }

    if (this.password !== this.confirmPassword) {
      this.toast.error('Passwords do not match.');
      return;
    }

    if (this.password.length < 6) {
      this.toast.error('Password must be at least 6 characters long.');
      return;
    }

    if (!this.agreeTerms) {
      this.toast.error('Please accept the Terms of Service to continue.');
      return;
    }

    if (!this.isWhatsappVerified || !this.registrationToken) {
      this.toast.error('Please verify your WhatsApp mobile number with OTP before creating your account.');
      return;
    }

    this.isLoading = true;

    const parts = this.fullName.trim().split(/\s+/);
    const firstName = parts[0];
    const lastName = parts.length > 1 ? parts.slice(1).join(' ') : undefined;

    this.authService
      .registerCustomer({
        registrationToken: this.registrationToken,
        firstName,
        lastName,
        email: this.email.trim(),
        mobile: this.whatsappMobile.trim(),
        password: this.password
      })
      .subscribe({
        next: (res) => {
          this.isLoading = false;
          this.toast.success(res.message || 'Account created successfully!');
          this.cdr.detectChanges();
          setTimeout(() => {
            this.router.navigate(['/']);
          }, 500);
        },
        error: (err) => {
          this.isLoading = false;
          this.toast.error(err?.error?.message || 'Registration failed. Please try again.');
          this.cdr.detectChanges();
        }
      });
  }
}
