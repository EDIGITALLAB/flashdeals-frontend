import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { EMPTY, Observable, catchError, finalize, of } from 'rxjs';
import { AuthService } from './auth.service';
import { PagedResponse } from '../models/paged-response.model';

export interface BackendNotification {
  notificationId: number;
  userId: number;
  dealId: number | null;
  title: string;
  message: string;
  notificationType: string;
  channels: string;
  isRead: boolean;
  createdDate: string;
}

export interface SendNotificationPayload {
  notificationType: string;
  subject: string;
  message: string;
  targetAudience: string;
  targetUserIds?: number[];
  targetValue?: string;
  channels: string[];
}

const GUEST_READ_STORAGE_KEY = 'fd_guest_read_notif_ids';

@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private readonly apiBase = '/api/v1/notifications';
  private recordedKeywords = new Set<string>();
  private readonly pendingReadIds = new Set<number>();
  private readonly readGuestDealIds = new Set<number>(this.loadGuestReadIds());

  readonly unreadCount = signal<number>(0);

  private getPersistentStorage(): Storage | null {
    try {
      if (typeof localStorage !== 'undefined') return localStorage;
    } catch {
      // fallback below
    }
    try {
      if (typeof sessionStorage !== 'undefined') return sessionStorage;
    } catch {
      // storage unavailable
    }
    return null;
  }

  private parseIdList(raw: string | null): number[] {
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.map(Number).filter((n) => !Number.isNaN(n) && n > 0)
        : [];
    } catch {
      return [];
    }
  }

  private loadGuestReadIds(): number[] {
    try {
      const merged = new Set<number>();
      if (typeof localStorage !== 'undefined') {
        for (const id of this.parseIdList(localStorage.getItem(GUEST_READ_STORAGE_KEY))) {
          merged.add(id);
        }
      }
      if (typeof sessionStorage !== 'undefined') {
        for (const id of this.parseIdList(sessionStorage.getItem(GUEST_READ_STORAGE_KEY))) {
          merged.add(id);
        }
      }
      return Array.from(merged);
    } catch {
      return [];
    }
  }

  private persistGuestReadIds(): void {
    try {
      const storage = this.getPersistentStorage();
      if (!storage) return;
      const latestIds = Array.from(this.readGuestDealIds).slice(-200);
      storage.setItem(GUEST_READ_STORAGE_KEY, JSON.stringify(latestIds));
    } catch {
      // ignore storage quota/privacy restrictions
    }
  }

  isGuestHighlightRead(dealId: number): boolean {
    return this.readGuestDealIds.has(Number(dealId));
  }

  markGuestHighlightRead(dealId: number, currentUnread?: number): boolean {
    const id = Number(dealId);
    if (!id || this.readGuestDealIds.has(id)) {
      return false;
    }
    this.readGuestDealIds.add(id);
    this.persistGuestReadIds();
    this.unreadCount.update((c) => {
      const base = currentUnread !== undefined ? currentUnread : c;
      return Math.max(0, base - 1);
    });
    return true;
  }

  markAllGuestHighlightsRead(dealIds: number[]): void {
    for (const id of dealIds) {
      const cleanId = Number(id);
      if (cleanId > 0) this.readGuestDealIds.add(cleanId);
    }
    this.persistGuestReadIds();
    this.unreadCount.set(0);
  }

  isPendingRead(notificationId: number): boolean {
    return this.pendingReadIds.has(notificationId);
  }

  hasPendingReads(): boolean {
    return this.pendingReadIds.size > 0;
  }

  refreshUnreadCount(): void {
    if (!this.authService.isLoggedIn()) {
      return;
    }
    this.getUnreadCount()
      .pipe(catchError(() => of(null)))
      .subscribe((res) => {
        if (res && !this.hasPendingReads()) {
          this.unreadCount.set(res.unreadCount ?? 0);
        }
      });
  }

  private authHeaders(): HttpHeaders {
    return new HttpHeaders();
  }

  sendAdminNotification(payload: SendNotificationPayload): Observable<{
    sentCount: number;
    channels: string;
    message: string;
  }> {
    return this.http.post<{ sentCount: number; channels: string; message: string }>(
      `${this.apiBase}/send`,
      payload,
      { withCredentials: true }
    );
  }

  getMyNotifications(): Observable<BackendNotification[]> {
    return this.http.get<BackendNotification[]>(this.apiBase, {
      headers: this.authHeaders(),
    });
  }

  getMyNotificationsPaged(page: number = 0, size: number = 10): Observable<PagedResponse<BackendNotification>> {
    const params = new HttpParams()
      .set('page', `${page}`)
      .set('size', `${size}`);
    return this.http.get<PagedResponse<BackendNotification>>(`${this.apiBase}/paged`, {
      headers: this.authHeaders(),
      params,
    });
  }

  getUnreadCount(): Observable<{ unreadCount: number }> {
    return this.http.get<{ unreadCount: number }>(`${this.apiBase}/unread-count`, {
      headers: this.authHeaders(),
    });
  }

  markAsRead(notificationId: number, alreadyRead: boolean = false): Observable<void> {
    const wasPending = this.pendingReadIds.has(notificationId);
    if (!alreadyRead && !wasPending) {
      this.pendingReadIds.add(notificationId);
      this.unreadCount.update((c) => Math.max(0, c - 1));
    }
    return this.http.patch<void>(`${this.apiBase}/${notificationId}/read`, {}, {
      headers: this.authHeaders(),
    }).pipe(
      finalize(() => {
        this.pendingReadIds.delete(notificationId);
        this.refreshUnreadCount();
      })
    );
  }

  markAllAsRead(): Observable<void> {
    this.unreadCount.set(0);
    return this.http.patch<void>(`${this.apiBase}/mark-all-read`, {}, {
      headers: this.authHeaders(),
    }).pipe(
      finalize(() => {
        this.pendingReadIds.clear();
        this.refreshUnreadCount();
      })
    );
  }

  saveSearchInterest(keyword: string): Observable<void> {
    if (!this.authService.isLoggedIn()) {
      return EMPTY;
    }
    const clean = (keyword || '').trim().replace(/\s+/g, ' ');
    if (clean.length < 2) {
      return EMPTY;
    }
    const userId = this.authService.activeUser()?.userId ?? 'auth';
    const sessionKey = `${userId}:${clean.toLowerCase()}`;
    if (this.recordedKeywords.has(sessionKey)) {
      return EMPTY;
    }
    this.recordedKeywords.add(sessionKey);

    return this.http.post<void>(
      `${this.apiBase}/interests`,
      { keyword: clean },
      { headers: this.authHeaders() }
    );
  }

  recordSearchInterest(keyword: string): void {
    this.saveSearchInterest(keyword).subscribe({ error: () => {} });
  }
}
