import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AlertNotification } from '../../models/alert-notification.model';
import { PaginationBarComponent } from '../../components/pagination-bar/pagination-bar';
import { SkeletonLoaderComponent } from '../../components/skeleton-loader/skeleton-loader';
import { AuthService } from '../../services/auth.service';
import { BackendNotification, NotificationService } from '../../services/notification.service';
import { buildDealLinkSegments } from '../../utils/deal-url.util';

@Component({
  selector: 'app-notifications',
  imports: [CommonModule, RouterLink, PaginationBarComponent, SkeletonLoaderComponent],
  templateUrl: './notifications.html',
  styleUrl: './notifications.css',
})
export class Notifications implements OnInit {
  notifications: AlertNotification[] = [];
  isLoading: boolean = false;

  currentPage: number = 0;
  pageSize: number = 10;
  totalElements: number = 0;
  totalPages: number = 0;

  constructor(
    private router: Router,
    private authService: AuthService,
    private notificationService: NotificationService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadNotifications();
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadNotifications();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.currentPage = 0;
    this.loadNotifications();
  }

  loadNotifications(): void {
    if (!this.authService.isLoggedIn()) return;
    this.isLoading = true;
    this.notificationService.getMyNotificationsPaged(this.currentPage, this.pageSize).subscribe({
      next: (res) => {
        this.notifications = (res.content || []).map((n) => this.mapNotification(n));
        this.currentPage = res.page;
        this.pageSize = res.size;
        this.totalElements = res.totalElements;
        this.totalPages = res.totalPages;
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.notifications = [];
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  private mapNotification(n: BackendNotification): AlertNotification {
    const isMatch = n.notificationType === 'SEARCH_MATCH';
    return {
      id: n.notificationId,
      title: n.title,
      message: n.message,
      timeString: this.formatRelativeTime(n.createdDate),
      icon: isMatch ? 'bolt' : 'notifications_active',
      colorClass: isMatch ? 'price-drop' : 'early-access',
      isRead: Boolean(n.isRead) || this.notificationService.isPendingRead(n.notificationId),
      routeLink: n.dealId ? buildDealLinkSegments(n.dealId) : '/explore',
      queryParams: undefined,
    };
  }

  private formatRelativeTime(isoDate: string): string {
    if (!isoDate) return 'Just now';
    const diffMs = Date.now() - new Date(isoDate).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins} mins ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} hours ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  }

  clickNotification(notif: AlertNotification) {
    if (this.authService.isLoggedIn() && !notif.isRead) {
      notif.isRead = true;
      this.notificationService.markAsRead(notif.id, false).subscribe({ error: () => {} });
    }
    const segments = Array.isArray(notif.routeLink) ? notif.routeLink : [notif.routeLink];
    if (notif.queryParams) {
      this.router.navigate(segments, { queryParams: notif.queryParams });
    } else {
      this.router.navigate(segments);
    }
  }

  markAllRead() {
    if (this.authService.isLoggedIn()) {
      this.notifications = this.notifications.map((n) => ({ ...n, isRead: true }));
      this.notificationService.markAllAsRead().subscribe({
        next: () => {
          this.cdr.detectChanges();
        },
      });
    }
  }
}
