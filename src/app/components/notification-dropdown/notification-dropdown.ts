import { Component, ElementRef, HostListener, OnDestroy, OnInit, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { BackendDeal, DealService } from '../../services/deal.service';
import { BackendNotification, NotificationService } from '../../services/notification.service';
import { buildDealLinkSegments } from '../../utils/deal-url.util';

export interface DropdownNotificationItem {
  id: number;
  title: string;
  message: string;
  timeString: string;
  icon: string;
  isRead: boolean;
  dealId: number | null;
  routeLink: string | string[];
  queryParams?: Record<string, any>;
}

@Component({
  selector: 'app-notification-dropdown',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './notification-dropdown.html',
  styleUrl: './notification-dropdown.css',
})
export class NotificationDropdownComponent implements OnInit, OnDestroy {
  private authService = inject(AuthService);
  private notificationService = inject(NotificationService);
  private dealService = inject(DealService);
  private router = inject(Router);
  private elementRef = inject(ElementRef);
  private pollIntervalId: ReturnType<typeof setInterval> | null = null;

  showDropdown = signal(false);
  isLoading = signal(false);
  items = signal<DropdownNotificationItem[]>([]);
  readonly unreadCount = this.notificationService.unreadCount;
  isAuthenticated = signal(false);

  constructor() {
    effect(() => {
      const loggedIn = this.authService.isLoggedIn();
      this.isAuthenticated.set(loggedIn);
      if (loggedIn) {
        this.refreshUnreadCount();
        this.startPolling();
      } else {
        this.stopPolling();
        this.loadGuestHighlights(true);
      }
    });
  }

  ngOnInit(): void {
    this.isAuthenticated.set(this.authService.isLoggedIn());
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }

  private startPolling(): void {
    if (this.pollIntervalId !== null) return;
    this.pollIntervalId = setInterval(() => {
      if (this.authService.isLoggedIn() && document.visibilityState === 'visible') {
        this.refreshUnreadCount();
      }
    }, 30000);
  }

  private stopPolling(): void {
    if (this.pollIntervalId !== null) {
      clearInterval(this.pollIntervalId);
      this.pollIntervalId = null;
    }
  }

  @HostListener('window:focus')
  onWindowFocus(): void {
    if (this.authService.isLoggedIn()) {
      this.refreshUnreadCount();
    }
  }

  toggleDropdown(event: Event): void {
    event.stopPropagation();
    const nextOpen = !this.showDropdown();
    this.showDropdown.set(nextOpen);
    if (nextOpen) {
      this.isAuthenticated.set(this.authService.isLoggedIn());
      this.loadNotifications();
    }
  }

  closeDropdown(): void {
    this.showDropdown.set(false);
  }

  private refreshUnreadCount(): void {
    if (!this.authService.isLoggedIn()) {
      return;
    }
    this.notificationService.refreshUnreadCount();
  }

  loadNotifications(): void {
    if (!this.authService.isLoggedIn()) {
      this.loadGuestHighlights(false);
      return;
    }

    this.isLoading.set(true);
    forkJoin({
      paged: this.notificationService
        .getMyNotificationsPaged(0, 8)
        .pipe(catchError(() => of({ content: [] as BackendNotification[], page: 0, size: 8, totalElements: 0, totalPages: 0, first: true, last: true }))),
      unread: this.notificationService
        .getUnreadCount()
        .pipe(catchError(() => of({ unreadCount: 0 }))),
    }).subscribe({
      next: ({ paged, unread }) => {
        const mapped = (paged.content || []).map((n) => this.mapBackendNotification(n));
        this.items.set(mapped);
        if (!this.notificationService.hasPendingReads()) {
          this.notificationService.unreadCount.set(
            unread?.unreadCount ?? mapped.filter((m) => !m.isRead).length
          );
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
  }

  private loadGuestHighlights(countOnly: boolean): void {
    if (!countOnly) {
      this.isLoading.set(true);
    }
    this.dealService
      .getDealsPaged({ dealStatus: 'ACTIVE', page: 0, size: 5, sort: 'dealId,desc' })
      .pipe(catchError(() => of({ content: [] as BackendDeal[], page: 0, size: 5, totalElements: 0, totalPages: 0, first: true, last: true })))
      .subscribe({
        next: (res) => {
          const mapped: DropdownNotificationItem[] = (res.content || []).map((d) => ({
            id: d.dealId,
            title: d.dealTitle,
            message: `Now at ₹${Number(d.discountedPrice || 0).toLocaleString('en-IN')}${d.discountPercentage ? ` (${Math.round(Number(d.discountPercentage))}% OFF)` : ''}`,
            timeString: this.formatRelativeTime(d.createdDate || d.startDate),
            icon: 'local_offer',
            isRead: this.notificationService.isGuestHighlightRead(d.dealId),
            dealId: d.dealId,
            routeLink: buildDealLinkSegments(d.dealId, d.dealTitle),
            queryParams: undefined,
          }));
          this.items.set(mapped);
          this.notificationService.unreadCount.set(mapped.filter((m) => !m.isRead).length);
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
        },
      });
  }

  onNotificationClick(item: DropdownNotificationItem, event: Event): void {
    event.stopPropagation();
    if (!item.isRead) {
      this.items.update((list) =>
        list.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      if (this.isAuthenticated()) {
        this.notificationService.markAsRead(item.id, false).subscribe({ error: () => {} });
      } else {
        this.notificationService.markGuestHighlightRead(item.id);
      }
    }
    this.showDropdown.set(false);
    const segments = Array.isArray(item.routeLink) ? item.routeLink : [item.routeLink];
    this.router.navigate(segments, {
      queryParams: item.queryParams || undefined,
    });
  }

  markAllRead(event: Event): void {
    event.stopPropagation();
    if (this.unreadCount() === 0) {
      return;
    }
    const currentItems = this.items();
    this.items.update((list) => list.map((n) => ({ ...n, isRead: true })));
    if (this.isAuthenticated()) {
      this.notificationService.markAllAsRead().subscribe({ error: () => {} });
    } else {
      this.notificationService.markAllGuestHighlightsRead(currentItems.map((n) => n.id));
    }
  }

  viewAllNotifications(event: Event): void {
    event.stopPropagation();
    this.showDropdown.set(false);
    this.router.navigate([this.isAuthenticated() ? '/notifications' : '/explore']);
  }

  private mapBackendNotification(n: BackendNotification): DropdownNotificationItem {
    const isMatch = n.notificationType === 'SEARCH_MATCH';
    return {
      id: n.notificationId,
      title: n.title,
      message: n.message,
      timeString: this.formatRelativeTime(n.createdDate),
      icon: isMatch ? 'bolt' : 'notifications_active',
      isRead: Boolean(n.isRead) || this.notificationService.isPendingRead(n.notificationId),
      dealId: n.dealId,
      routeLink: n.dealId ? buildDealLinkSegments(n.dealId) : '/explore',
      queryParams: undefined,
    };
  }

  private formatRelativeTime(isoDate?: string | null): string {
    if (!isoDate) return 'Just now';
    const diffMs = Date.now() - new Date(isoDate).getTime();
    if (Number.isNaN(diffMs) || diffMs < 60000) return 'Just now';
    const mins = Math.floor(diffMs / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.showDropdown() && !this.elementRef.nativeElement.contains(event.target as Node)) {
      this.showDropdown.set(false);
    }
  }
}
