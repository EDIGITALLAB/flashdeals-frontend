import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthResponse, AuthService } from '../../../services/auth.service';
import { ToastService } from '../../../services/toast.service';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './admin-login.html',
  styleUrl: './admin-login.css'
})
export class AdminLogin implements OnInit, OnDestroy {
  email: string = '';
  password: string = '';
  showPassword: boolean = false;
  rememberMe: boolean = true;
  isLoading: boolean = false;

  // Unified Password -> WhatsApp OTP Verification state (Customer, Seller & Admin)
  showOtpChallenge: boolean = false;
  loginChallengeToken: string = '';
  challengeRole: 'CUSTOMER' | 'SELLER' | 'ADMIN' | null = null;
  challengeMobileHint: string = '';
  challengeOtp: string = '';
  resendCooldownSeconds: number = 0;
  private resendTimerId: ReturnType<typeof setInterval> | null = null;

  // Extra WhatsApp OTP Login state
  showWhatsappLogin: boolean = false;
  whatsappMobile: string = '';
  whatsappOtp: string = '';
  whatsappOtpSent: boolean = false;
  whatsappMobileHint: string = '';
  isNewWhatsappUser: boolean = false;

  // Seller Approval Status states on login
  sellerPendingStatus: boolean = false;
  sellerRejectedReason: string = '';
  sellerRejectedStoreName: string = '';

  // Account Suspended / Locked / Deactivated Status Notice
  accountBlockedStatus: string = '';
  accountBlockedReason: string = '';

  // Forgot Password state
  showForgotPassword: boolean = false;
  forgotIdentifier: string = '';
  forgotOtp: string = '';
  forgotNewPassword: string = '';
  forgotConfirmPassword: string = '';
  forgotOtpSent: boolean = false;
  forgotMobileHint: string = '';
  showForgotPwd: boolean = false;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
    private toast: ToastService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const blockedMsg = this.route.snapshot.queryParamMap.get('blockedMsg');
    if (blockedMsg) {
      this.applyBlockedAccountNotice(blockedMsg);
    }
  }

  ngOnDestroy(): void {
    this.stopOtpResendTimer();
  }

  get formattedResendTimer(): string {
    const mins = Math.floor(this.resendCooldownSeconds / 60);
    const secs = this.resendCooldownSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  private startOtpResendTimer(seconds: number = 30): void {
    this.stopOtpResendTimer();
    this.resendCooldownSeconds = seconds;
    this.resendTimerId = setInterval(() => {
      if (this.resendCooldownSeconds > 0) {
        this.resendCooldownSeconds--;
        this.cdr.detectChanges();
      }
      if (this.resendCooldownSeconds <= 0) {
        this.stopOtpResendTimer();
      }
    }, 1000);
  }

  private stopOtpResendTimer(): void {
    if (this.resendTimerId !== null) {
      clearInterval(this.resendTimerId);
      this.resendTimerId = null;
    }
  }

  private clearStatusNotices() {
    this.sellerPendingStatus = false;
    this.sellerRejectedReason = '';
    this.accountBlockedStatus = '';
    this.accountBlockedReason = '';
  }

  private applyBlockedAccountNotice(rawMessage: string): boolean {
    const match = rawMessage.match(
      /\baccount is (SUSPENDED|LOCKED|INACTIVE|DELETED)\b(?:\.\s*Reason:\s*(.+?))?(?:\.\s*Please contact.*)?$/i
    );
    if (!match) return false;
    this.accountBlockedStatus = match[1].toUpperCase();
    const cleanedReason = (match[2] || '').trim().replace(/\.+$/, '');
    this.accountBlockedReason =
      cleanedReason || 'No specific reason provided by administrator. Please contact support.';
    return true;
  }

  private handleLoginError(err: any, fallbackMessage: string) {
    const msg = String(err?.error?.message || err?.error?.error || '').trim();
    if (msg) {
      this.applyBlockedAccountNotice(msg);
    }
    this.toast.error(msg || fallbackMessage);
    this.cdr.detectChanges();
  }

  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
  }

  openWhatsappLogin() {
    this.showWhatsappLogin = true;
    this.showOtpChallenge = false;
    this.showForgotPassword = false;
  }

  closeWhatsappLogin() {
    this.showWhatsappLogin = false;
    this.whatsappOtpSent = false;
    this.isNewWhatsappUser = false;
    this.whatsappOtp = '';
    this.stopOtpResendTimer();
    this.resendCooldownSeconds = 0;
  }

  openForgotPassword(event?: Event) {
    if (event) event.preventDefault();
    this.showForgotPassword = true;
    this.showWhatsappLogin = false;
    this.showOtpChallenge = false;
    this.forgotOtpSent = false;
    this.forgotOtp = '';
    this.forgotNewPassword = '';
    this.forgotConfirmPassword = '';
    this.forgotIdentifier = this.email ? this.email.trim() : '';
    this.sellerPendingStatus = false;
    this.sellerRejectedReason = '';
  }

  closeForgotPassword() {
    this.showForgotPassword = false;
    this.forgotOtpSent = false;
    this.forgotOtp = '';
    this.forgotNewPassword = '';
    this.forgotConfirmPassword = '';
    this.stopOtpResendTimer();
    this.resendCooldownSeconds = 0;
  }

  onSendForgotPasswordOtp() {
    if (!this.forgotIdentifier || !this.forgotIdentifier.trim()) {
      this.toast.error('Please enter your registered email or mobile number.');
      return;
    }

    this.isLoading = true;
    this.clearStatusNotices();

    this.authService.sendForgotPasswordOtp(this.forgotIdentifier.trim()).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.forgotOtpSent = true;
        this.forgotMobileHint = res.mobile;
        this.startOtpResendTimer(30);
        this.toast.success(res.message || 'Password reset OTP sent to your registered WhatsApp number.');
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        this.handleLoginError(err, 'No active account found with this email or mobile.');
      }
    });
  }

  onResetPassword() {
    if (!this.forgotOtp || this.forgotOtp.trim().length !== 6) {
      this.toast.error('Please enter the 6-digit OTP sent to your WhatsApp.');
      return;
    }
    if (!this.forgotNewPassword || this.forgotNewPassword.length < 6) {
      this.toast.error('New password must be at least 6 characters long.');
      return;
    }
    if (this.forgotNewPassword !== this.forgotConfirmPassword) {
      this.toast.error('Passwords do not match.');
      return;
    }

    this.isLoading = true;

    this.authService
      .resetPassword(this.forgotIdentifier.trim(), this.forgotOtp.trim(), this.forgotNewPassword)
      .subscribe({
        next: (res) => {
          this.isLoading = false;
          const savedIdentifier = this.forgotIdentifier.trim();
          this.closeForgotPassword();
          this.email = savedIdentifier;
          this.password = '';
          this.toast.success(res.message || 'Password reset successfully! Please sign in.');
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isLoading = false;
          this.toast.error(err?.error?.message || 'Invalid or expired OTP. Please try again.');
          this.cdr.detectChanges();
        }
      });
  }

  goToRegister() {
    this.router.navigate(['/register']);
  }

  onSubmit() {
    if (!this.email || !this.password) {
      this.toast.error('Please enter your email/mobile number and password.');
      return;
    }

    this.isLoading = true;
    this.clearStatusNotices();

    this.authService.loginWithPassword(this.email.trim(), this.password).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.handleLoginSuccess(res);
      },
      error: (err) => {
        this.isLoading = false;
        this.handleLoginError(err, 'Invalid email/mobile or password. Please try again.');
      }
    });
  }

  private handleLoginSuccess(res: AuthResponse) {
    if (res.role === 'SELLER' && res.sellerApprovalStatus === 'PENDING') {
      this.sellerPendingStatus = true;
      this.sellerRejectedReason = '';
      this.cdr.detectChanges();
      return;
    }

    if (res.role === 'SELLER' && res.sellerApprovalStatus === 'REJECTED') {
      this.sellerRejectedReason = res.rejectionReason || 'Your store application did not pass verification.';
      this.sellerRejectedStoreName = res.sellerProfile?.businessName || '';
      this.cdr.detectChanges();
      return;
    }

    if (!res.authenticated && res.token) {
      this.loginChallengeToken = res.token;
      this.challengeRole = res.role;
      this.challengeMobileHint = res.mobile || '';
      this.challengeOtp = '';
      this.showOtpChallenge = true;
      this.startOtpResendTimer(30);
      this.toast.success(res.message || '6-digit OTP sent to your registered WhatsApp number.');
      this.cdr.detectChanges();
      return;
    }

    this.completeAuthenticatedNavigation(res);
  }

  private completeAuthenticatedNavigation(res: AuthResponse) {
    this.toast.success(`Welcome back${res.firstName ? ', ' + res.firstName : ''}!`);
    this.cdr.detectChanges();
    this.router.navigate([this.authService.postLoginRoute(res.role)]);
  }

  backToPasswordLogin() {
    this.showOtpChallenge = false;
    this.loginChallengeToken = '';
    this.challengeOtp = '';
    this.challengeMobileHint = '';
    this.challengeRole = null;
    this.stopOtpResendTimer();
    this.resendCooldownSeconds = 0;
  }

  goToSellerResubmit() {
    this.router.navigate(['/seller/register'], { queryParams: { resubmit: 'true' } });
  }

  onVerifyLoginOtp() {
    const cleanOtp = (this.challengeOtp || '').trim();
    if (!this.loginChallengeToken || cleanOtp.length !== 6) {
      this.toast.error('Please enter the 6-digit OTP sent to your WhatsApp.');
      return;
    }

    this.isLoading = true;
    this.clearStatusNotices();

    this.authService.verifyLoginOtp(this.loginChallengeToken, cleanOtp).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.showOtpChallenge = false;
        this.loginChallengeToken = '';
        this.challengeOtp = '';
        this.stopOtpResendTimer();
        this.resendCooldownSeconds = 0;
        this.completeAuthenticatedNavigation(res);
      },
      error: (err) => {
        this.isLoading = false;
        this.handleLoginError(err, 'Invalid or expired OTP. Please try again.');
      }
    });
  }

  onResendLoginOtp() {
    if (!this.loginChallengeToken || this.resendCooldownSeconds > 0 || this.isLoading) return;
    this.isLoading = true;

    this.authService.resendLoginOtp(this.loginChallengeToken).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.challengeOtp = '';
        this.startOtpResendTimer(30);
        this.toast.success(res.message || 'A new 6-digit OTP has been sent to your WhatsApp.');
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        this.handleLoginError(err, 'Unable to resend OTP right now. Please sign in again.');
      }
    });
  }

  onResendDirectWhatsappOtp() {
    if (this.resendCooldownSeconds > 0 || this.isLoading) return;
    this.whatsappOtp = '';
    this.onSendWhatsappOtp();
  }

  onResendForgotOtp() {
    if (this.resendCooldownSeconds > 0 || this.isLoading) return;
    this.forgotOtp = '';
    this.onSendForgotPasswordOtp();
  }

  onSendWhatsappOtp() {
    if (!this.whatsappMobile || this.whatsappMobile.trim().length < 10) {
      this.toast.error('Please enter a valid 10-digit WhatsApp mobile number.');
      return;
    }

    this.isLoading = true;
    this.clearStatusNotices();

    this.authService.sendOtp(this.whatsappMobile.trim(), 'LOGIN').subscribe({
      next: (res) => {
        this.isLoading = false;
        this.whatsappOtpSent = true;
        this.whatsappMobileHint = res.mobile;
        this.startOtpResendTimer(30);
        this.toast.success(res.message || 'WhatsApp OTP sent successfully.');
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        this.handleLoginError(err, 'Failed to send WhatsApp OTP. Please try again.');
      }
    });
  }

  onVerifyWhatsappOtp() {
    if (!this.whatsappOtp || this.whatsappOtp.trim().length !== 6) {
      this.toast.error('Please enter the 6-digit OTP sent to your WhatsApp.');
      return;
    }

    this.isLoading = true;
    this.clearStatusNotices();

    this.authService.verifyOtp(this.whatsappMobile.trim(), this.whatsappOtp.trim(), 'LOGIN').subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.isNewUser) {
          this.isNewWhatsappUser = true;
          this.cdr.detectChanges();
        } else if (res.role === 'SELLER' && (res.sellerApprovalStatus === 'PENDING' || res.sellerApprovalStatus === 'REJECTED')) {
          this.handleLoginSuccess(res);
        } else {
          this.toast.success(`Welcome back${res.firstName ? ', ' + res.firstName : ''}! Login successful.`);
          this.cdr.detectChanges();
          setTimeout(() => {
            this.router.navigate([this.authService.postLoginRoute(res.role)]);
          }, 500);
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.handleLoginError(err, 'Invalid or expired OTP. Please try again.');
      }
    });
  }
}
