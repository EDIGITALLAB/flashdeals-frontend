import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, of } from 'rxjs';
import { AuthService } from './auth.service';

const LEGACY_WISHLIST_KEY = 'flashdeals_wishlist';
const USER_WISHLIST_PREFIX = 'flashdeals_wishlist_user_';
const GUEST_WISHLIST_KEY = 'flashdeals_wishlist_guest';

@Injectable({
  providedIn: 'root',
})
export class WishlistService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private readonly apiBase = '/api/v1/wishlist';

  readonly wishlistedIds = signal<Set<number>>(new Set());
  readonly count = computed<number>(() => this.wishlistedIds().size);

  private activeScopeUserId: number | null = null;
  private initialized = false;

  constructor() {
    this.clearUserWishlistKeysFromStorage();

    effect(() => {
      const user = this.authService.activeUser();
      const loggedIn = this.authService.isLoggedIn();
      const nextUserId = loggedIn && user?.userId ? user.userId : null;

      if (!this.initialized || nextUserId !== this.activeScopeUserId) {
        this.initialized = true;
        this.activeScopeUserId = nextUserId;
        if (nextUserId !== null) {
          this.wishlistedIds.set(new Set());
          this.syncUserWishlistFromBackend(nextUserId);
        } else {
          this.loadGuestFromStorage();
        }
      }
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (event: StorageEvent) => {
        if (this.activeScopeUserId === null && event.key === GUEST_WISHLIST_KEY) {
          this.loadGuestFromStorage();
        }
      });
    }
  }

  private clearUserWishlistKeysFromStorage(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.removeItem(LEGACY_WISHLIST_KEY);
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && key.startsWith(USER_WISHLIST_PREFIX)) {
          localStorage.removeItem(key);
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  private loadGuestFromStorage(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const saved = localStorage.getItem(GUEST_WISHLIST_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const clean = parsed.map(Number).filter((n) => !Number.isNaN(n) && n > 0);
          this.wishlistedIds.set(new Set(clean));
          return;
        }
      }
      this.wishlistedIds.set(new Set());
    } catch {
      this.wishlistedIds.set(new Set());
    }
  }

  private persistState(next: Set<number>, userId: number | null): void {
    if (userId === this.activeScopeUserId) {
      this.wishlistedIds.set(next);
    }
    // Logged-in users rely exclusively on PostgreSQL + in-memory signal (nothing user-identifiable in LocalStorage)
    if (userId !== null || typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(Array.from(next)));
    } catch {
      // ignore storage quota errors
    }
  }

  private syncUserWishlistFromBackend(expectedUserId: number): void {
    this.http
      .get<number[]>(this.apiBase, { withCredentials: true })
      .pipe(catchError(() => of(null)))
      .subscribe((dealIds) => {
        if (dealIds === null || this.activeScopeUserId !== expectedUserId) {
          return;
        }
        const clean = (dealIds || []).map(Number).filter((n) => !Number.isNaN(n) && n > 0);
        this.persistState(new Set(clean), expectedUserId);
      });
  }

  isWishlisted(dealId: number | null | undefined): boolean {
    if (!dealId) return false;
    return this.wishlistedIds().has(Number(dealId));
  }

  /** Toggles saved state for the active user and returns the new saved boolean. */
  toggle(dealId: number): boolean {
    const id = Number(dealId);
    if (Number.isNaN(id) || id <= 0) return false;

    const scopedUserId = this.activeScopeUserId;
    const previous = new Set(this.wishlistedIds());
    const next = new Set(previous);
    let added = false;

    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
      added = true;
    }

    this.persistState(next, scopedUserId);

    if (scopedUserId !== null) {
      this.http
        .post<{ wishlisted: boolean; dealIds?: number[] }>(
          `${this.apiBase}/${id}/toggle`,
          {},
          { withCredentials: true }
        )
        .subscribe({
          next: (res) => {
            if (this.activeScopeUserId === scopedUserId && Array.isArray(res?.dealIds)) {
              const serverSet = new Set(
                res.dealIds.map(Number).filter((n) => !Number.isNaN(n) && n > 0)
              );
              this.persistState(serverSet, scopedUserId);
            }
          },
          error: () => {
            if (this.activeScopeUserId === scopedUserId) {
              this.persistState(previous, scopedUserId);
            }
          },
        });
    }

    return added;
  }

  clear(): void {
    const scopedUserId = this.activeScopeUserId;
    const ids = Array.from(this.wishlistedIds());
    this.persistState(new Set(), scopedUserId);

    if (scopedUserId !== null) {
      for (const id of ids) {
        this.http
          .delete<void>(`${this.apiBase}/${id}`, { withCredentials: true })
          .pipe(catchError(() => of(void 0)))
          .subscribe();
      }
    }
  }
}
