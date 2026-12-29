import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { formatNameInitials } from '../utils/format-initials';
import { PagedResponse } from '../models/paged-response.model';

export type OtpPurpose = 'LOGIN' | 'SELLER_REGISTRATION' | 'ADMIN_2FA';

export interface AuthResponse {
  token: string | null;
  tokenType: string | null;
  authenticated?: boolean | null;
  userId: number | null;
  mobile: string | null;
  firstName: string | null;
  email: string | null;
  role: 'CUSTOMER' | 'SELLER' | 'ADMIN' | null;
  isNewUser: boolean | null;
  message: string | null;
  sellerApprovalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
  rejectionReason?: string | null;
  sellerProfile?: SellerProfileResponse | null;
}

export interface SendOtpResponse {
  message: string;
  mobile: string;
  expiresInMinutes?: string;
}

export interface RegisterCustomerPayload {
  registrationToken: string;
  firstName: string;
  lastName?: string;
  email: string;
  mobile?: string;
  password?: string;
  profileImage?: string;
}

export interface DirectSellerRegisterPayload {
  registrationToken: string;
  firstName: string;
  lastName?: string;
  email: string;
  password?: string;
  businessName: string;
  storeType?: 'ONLINE' | 'OFFLINE' | 'BOTH';
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  gstNumber?: string;
  panNumber?: string;
  websiteUrl?: string;
  storeCategory?: string;
  timings?: string;
  googleMapsUrl?: string;
  customerContact?: string;
  gstDocUrl?: string;
  panDocUrl?: string;
  storePhotoUrl?: string;
}

export interface UpdateSellerProfilePayload {
  firstName?: string;
  lastName?: string;
  businessName?: string;
  storeType?: 'ONLINE' | 'OFFLINE' | 'HYBRID';
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  gstNumber?: string;
  panNumber?: string;
  websiteUrl?: string;
  storeCategory?: string;
  timings?: string;
  googleMapsUrl?: string;
  customerContact?: string;
  gstDocUrl?: string;
  panDocUrl?: string;
  storePhotoUrl?: string;
}

export interface SellerProfileResponse {
  sellerId: number;
  userId: number;
  businessName: string;
  storeType: 'ONLINE' | 'OFFLINE' | 'BOTH' | string;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  gstNumber: string | null;
  panNumber: string | null;
  websiteUrl: string | null;
  storeCategory: string | null;
  timings: string | null;
  googleMapsUrl: string | null;
  customerContact: string | null;
  gstDocUrl: string | null;
  panDocUrl: string | null;
  storePhotoUrl: string | null;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason: string | null;
  approvedDate?: string | null;
  createdDate: string | null;
  updatedDate?: string | null;
}

export interface SellerStorefrontResponse {
  sellerId: number;
  userId: number;
  storeId: number | null;
  businessName: string;
  storeType: 'ONLINE' | 'OFFLINE' | 'BOTH' | string;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  websiteUrl: string | null;
  storeCategory: string | null;
  timings: string | null;
  googleMapsUrl: string | null;
  customerContact: string | null;
  storePhotoUrl: string | null;
  verified: boolean;
}

interface SessionCheckResponse {
  authenticated: boolean;
  user?: AuthResponse | null;
  blockedMessage?: string | null;
}

const AUTH_CHANNEL_NAME = 'flashdeals_auth_sync';
const INSECURE_BROWSER_AUTH_KEYS = [
  'authToken',
  'currentUser',
  'isLoggedIn',
  'userRole',
  'backendRole',
  'customerAuthToken',
  'customerCurrentUser',
  'portalAuthToken',
  'portalCurrentUser',
];

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient);
  private readonly apiBase = '/api/v1/auth';
  private authChannel: BroadcastChannel | null = null;

  // Kept strictly in memory (never written to localStorage/sessionStorage); HTTP auth relies on HttpOnly cookie
  private sessionUserSignal = signal<AuthResponse | null>(null);

  readonly activeUser = this.sessionUserSignal.asReadonly();
  readonly currentUser = this.sessionUserSignal.asReadonly();
  readonly customerUser = this.sessionUserSignal.asReadonly();
  readonly portalUser = this.sessionUserSignal.asReadonly();

  readonly isLoggedIn = computed<boolean>(() => Boolean(this.sessionUserSignal()));
  readonly isCustomerLoggedIn = computed<boolean>(
    () => this.isLoggedIn() && this.sessionUserSignal()?.role === 'CUSTOMER'
  );
  readonly isPortalLoggedIn = computed<boolean>(
    () =>
      this.isLoggedIn() &&
      (this.sessionUserSignal()?.role === 'ADMIN' || this.sessionUserSignal()?.role === 'SELLER')
  );

  readonly backendRole = computed<'CUSTOMER' | 'SELLER' | 'ADMIN' | null>(
    () => this.sessionUserSignal()?.role ?? null
  );

  readonly isAdmin = computed<boolean>(
    () => this.isLoggedIn() && this.sessionUserSignal()?.role === 'ADMIN'
  );
  readonly isSeller = computed<boolean>(
    () => this.isLoggedIn() && this.sessionUserSignal()?.role === 'SELLER'
  );

  readonly userRole = computed<'admin' | 'user' | null>(() => {
    if (!this.isLoggedIn()) return null;
    return this.isAdmin() || this.isSeller() ? 'admin' : 'user';
  });

  readonly activeDisplayName = computed<string>(() => {
    const user = this.sessionUserSignal();
    if (!user) return 'Guest';
    if (user.role === 'SELLER') {
      return user.sellerProfile?.businessName || user.firstName || user.email || 'Seller';
    }
    if (user.role === 'ADMIN') {
      return user.firstName || user.email || 'Admin';
    }
    return (user.firstName || user.email || user.mobile || 'User').trim();
  });

  readonly activeInitial = computed<string>(() => {
    if (!this.isLoggedIn()) return '';
    const source = this.activeDisplayName().trim();
    return source ? source.charAt(0).toUpperCase() : 'U';
  });

  readonly customerDisplayName = this.activeDisplayName;
  readonly customerInitial = computed<string>(() => this.activeInitial() || 'U');

  readonly portalDisplayName = computed<string>(() => {
    const user = this.sessionUserSignal();
    if (!user) return 'Account';
    if (user.role === 'SELLER') {
      return user.sellerProfile?.businessName || user.firstName || 'Seller';
    }
    if (user.role === 'ADMIN') {
      return user.firstName || 'Admin';
    }
    return user.firstName || 'User';
  });

  readonly portalInitials = computed<string>(() => {
    return formatNameInitials(this.portalDisplayName(), 'A');
  });

  readonly portalRoleLabel = computed<string>(() => {
    const role = this.backendRole();
    if (role === 'ADMIN') return 'Super Admin';
    if (role === 'SELLER') return 'Verified Seller';
    return 'Customer';
  });

  readonly portalBasePath = computed<'/admin' | '/seller'>(() =>
    this.isSeller() ? '/seller' : '/admin'
  );

  portalRoute(subpath: string): string {
    const clean = subpath.replace(/^\/+/, '');
    return clean ? `${this.portalBasePath()}/${clean}` : this.portalBasePath();
  }

  postLoginRoute(role?: string | null): string {
    if (role === 'SELLER') return '/seller/dashboard';
    if (role === 'ADMIN') return '/admin/dashboard';
    return '/';
  }

  // Temporary in-memory onboarding/resubmit tokens (never persisted to storage)
  pendingRegistrationToken = signal<string | null>(null);
  pendingMobile = signal<string | null>(null);
  pendingResubmitToken = signal<string | null>(null);
  pendingResubmitSeller = signal<SellerProfileResponse | null>(null);
  pendingResubmitUser = signal<AuthResponse | null>(null);

  constructor() {
    this.clearBrowserStorageKeys();
    if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
      this.authChannel = new BroadcastChannel(AUTH_CHANNEL_NAME);
      this.authChannel.onmessage = () => {
        this.restoreSession().subscribe();
      };
    }
  }

  private clearBrowserStorageKeys(): void {
    for (const key of INSECURE_BROWSER_AUTH_KEYS) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem(key);
        }
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.removeItem(key);
        }
      } catch {
        // ignore storage errors
      }
    }
  }

  private broadcastAuthChange(): void {
    try {
      this.authChannel?.postMessage('auth-changed');
    } catch {
      // ignore broadcast errors
    }
  }

  restoreSession(): Observable<void> {
    return this.http
      .get<SessionCheckResponse>(`${this.apiBase}/session`, { withCredentials: true })
      .pipe(
        tap((res) => {
          if (res?.authenticated && res.user) {
            this.sessionUserSignal.set({ ...res.user, token: null, tokenType: null });
          } else {
            this.sessionUserSignal.set(null);
          }
        }),
        map(() => void 0),
        catchError(() => {
          this.sessionUserSignal.set(null);
          return of(void 0);
        })
      );
  }

  sendOtp(mobile: string, purpose: OtpPurpose = 'LOGIN'): Observable<SendOtpResponse> {
    return this.http.post<SendOtpResponse>(`${this.apiBase}/send-otp`, { mobile, purpose });
  }

  verifyOtp(mobile: string, otp: string, purpose: OtpPurpose = 'LOGIN'): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiBase}/verify-otp`, { mobile, otp, purpose }, { withCredentials: true })
      .pipe(
        tap((res) => {
          if (res.isNewUser) {
            this.pendingRegistrationToken.set(res.token);
            this.pendingMobile.set(res.mobile);
          } else {
            this.handleAuthenticatedResponse(res);
          }
        })
      );
  }

  registerCustomer(payload: RegisterCustomerPayload): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiBase}/customer/register`, payload, { withCredentials: true })
      .pipe(
        tap((res) => {
          if (res.authenticated || res.userId) {
            this.clearPendingRegistration();
            this.setAuthenticatedSession(res);
          }
        })
      );
  }

  registerSellerDirect(payload: DirectSellerRegisterPayload): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiBase}/seller/register-direct`, payload, { withCredentials: true })
      .pipe(
        tap(() => {
          this.clearPendingRegistration();
        })
      );
  }

  adminLogin(email: string, password: string): Observable<SendOtpResponse> {
    return this.http.post<SendOtpResponse>(`${this.apiBase}/admin/login`, { email, password });
  }

  loginWithPassword(identifier: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiBase}/login`, { identifier, password }, { withCredentials: true })
      .pipe(
        tap((res) => {
          this.handleAuthenticatedResponse(res);
        })
      );
  }

  verifyLoginOtp(challengeToken: string, otp: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(
        `${this.apiBase}/verify-login-otp`,
        { challengeToken, otp },
        { withCredentials: true }
      )
      .pipe(
        tap((res) => {
          this.handleAuthenticatedResponse(res);
        })
      );
  }

  resendLoginOtp(challengeToken: string): Observable<{ message: string; mobile?: string }> {
    return this.http.post<{ message: string; mobile?: string }>(
      `${this.apiBase}/resend-login-otp`,
      { challengeToken },
      { withCredentials: true }
    );
  }

  sendForgotPasswordOtp(identifier: string): Observable<{ message: string; mobile: string }> {
    return this.http.post<{ message: string; mobile: string }>(
      `${this.apiBase}/forgot-password/send-otp`,
      { identifier }
    );
  }

  resetPassword(identifier: string, otp: string, newPassword: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.apiBase}/forgot-password/reset`,
      { identifier, otp, newPassword }
    );
  }

  private handleAuthenticatedResponse(res: AuthResponse) {
    if (res.role === 'SELLER' && res.sellerApprovalStatus === 'REJECTED') {
      this.pendingResubmitToken.set(res.token);
      this.pendingResubmitSeller.set(res.sellerProfile || null);
      this.pendingResubmitUser.set({ ...res, token: null, tokenType: null });
      return;
    }
    if (res.role === 'SELLER' && res.sellerApprovalStatus === 'PENDING') {
      return;
    }
    if (res.authenticated) {
      this.setAuthenticatedSession(res);
    }
  }

  getMySellerProfile(): Observable<SellerProfileResponse> {
    return this.http
      .get<SellerProfileResponse>(`${this.apiBase}/seller/me`, { withCredentials: true })
      .pipe(
        tap((profile) => {
          const current = this.sessionUserSignal();
          if (current) {
            this.sessionUserSignal.set({ ...current, sellerProfile: profile });
          }
        })
      );
  }

  getSellerStorefront(sellerUserId: number): Observable<SellerStorefrontResponse> {
    return this.http.get<SellerStorefrontResponse>(`${this.apiBase}/storefront/${sellerUserId}`);
  }

  updateMySellerProfile(payload: UpdateSellerProfilePayload): Observable<SellerProfileResponse> {
    return this.http
      .put<SellerProfileResponse>(`${this.apiBase}/seller/me`, payload, { withCredentials: true })
      .pipe(
        tap((profile) => {
          const current = this.sessionUserSignal();
          if (current) {
            this.sessionUserSignal.set({
              ...current,
              firstName: payload.firstName?.trim() || current.firstName,
              sellerProfile: profile,
            });
          }
        })
      );
  }

  updateSessionUser(firstName?: string | null, email?: string | null) {
    const current = this.sessionUserSignal();
    if (!current) return;
    this.sessionUserSignal.set({
      ...current,
      firstName: firstName ?? current.firstName,
      email: email ?? current.email,
    });
  }

  resubmitSellerApplication(payload: {
    resubmitToken: string;
    firstName?: string;
    lastName?: string;
    businessName?: string;
    storeType?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
    gstNumber?: string;
    panNumber?: string;
    websiteUrl?: string;
    storeCategory?: string;
    timings?: string;
    googleMapsUrl?: string;
    customerContact?: string;
    gstDocUrl?: string;
    panDocUrl?: string;
    storePhotoUrl?: string;
  }): Observable<SellerProfileResponse> {
    return this.http.post<SellerProfileResponse>(`${this.apiBase}/seller/resubmit`, payload).pipe(
      tap(() => {
        this.pendingResubmitToken.set(null);
        this.pendingResubmitSeller.set(null);
        this.pendingResubmitUser.set(null);
      })
    );
  }

  verifyAdmin2fa(mobile: string, otp: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(
        `${this.apiBase}/admin/verify-2fa`,
        { mobile, otp, purpose: 'ADMIN_2FA' },
        { withCredentials: true }
      )
      .pipe(
        tap((res) => {
          if (res.authenticated || res.userId) {
            this.setAuthenticatedSession(res);
          }
        })
      );
  }

  setAuthenticatedSession(res: AuthResponse) {
    this.clearBrowserStorageKeys();
    this.sessionUserSignal.set({
      ...res,
      token: null,
      tokenType: null,
      authenticated: true,
    });
    this.broadcastAuthChange();
  }

  clearPendingRegistration() {
    this.pendingRegistrationToken.set(null);
    this.pendingMobile.set(null);
  }

  // Raw JWT stays inside HttpOnly cookie only (never exposed to browser JS)
  getPortalToken(): string | null {
    return null;
  }

  getCustomerToken(): string | null {
    return null;
  }

  getToken(): string | null {
    return null;
  }

  checkAvailability(email?: string, mobile?: string): Observable<{ emailExists: boolean; mobileExists: boolean }> {
    let params = new HttpParams();
    if (email && email.trim()) {
      params = params.set('email', email.trim());
    }
    if (mobile && mobile.trim()) {
      params = params.set('mobile', mobile.trim());
    }
    return this.http.get<{ emailExists: boolean; mobileExists: boolean }>(
      `${this.apiBase}/check-availability`,
      { params }
    );
  }

  getSellersByStatus(status: 'PENDING' | 'APPROVED' | 'REJECTED' = 'PENDING'): Observable<SellerProfileResponse[]> {
    return this.http.get<SellerProfileResponse[]>(
      `${this.apiBase}/admin/sellers?status=${status}`,
      { withCredentials: true }
    );
  }

  getSellersPaged(params?: {
    status?: 'PENDING' | 'APPROVED' | 'REJECTED';
    search?: string;
    page?: number;
    size?: number;
    sort?: string;
  }): Observable<PagedResponse<SellerProfileResponse>> {
    let httpParams = new HttpParams()
      .set('status', params?.status ?? 'PENDING')
      .set('page', `${params?.page ?? 0}`)
      .set('size', `${params?.size ?? 10}`);
    if (params?.search && params.search.trim()) {
      httpParams = httpParams.set('search', params.search.trim());
    }
    if (params?.sort) {
      httpParams = httpParams.set('sort', params.sort);
    }
    return this.http.get<PagedResponse<SellerProfileResponse>>(
      `${this.apiBase}/admin/sellers/paged`,
      { params: httpParams, withCredentials: true }
    );
  }

  reviewSeller(
    sellerId: number,
    status: 'APPROVED' | 'REJECTED',
    rejectionReason?: string
  ): Observable<SellerProfileResponse> {
    let params = new HttpParams().set('status', status);
    if (rejectionReason && rejectionReason.trim()) {
      params = params.set('rejectionReason', rejectionReason.trim());
    }
    return this.http.patch<SellerProfileResponse>(
      `${this.apiBase}/admin/sellers/${sellerId}/review`,
      {},
      { params, withCredentials: true }
    );
  }

  logoutCustomer() {
    this.logout('all');
  }

  logoutPortal() {
    this.logout('all');
  }

  logout(_scope?: 'customer' | 'portal' | 'all') {
    this.sessionUserSignal.set(null);
    this.clearPendingRegistration();
    this.pendingResubmitToken.set(null);
    this.pendingResubmitSeller.set(null);
    this.pendingResubmitUser.set(null);
    this.clearBrowserStorageKeys();
    this.broadcastAuthChange();
    this.http
      .post(`${this.apiBase}/logout`, {}, { withCredentials: true })
      .pipe(catchError(() => of(null)))
      .subscribe();
  }
}
