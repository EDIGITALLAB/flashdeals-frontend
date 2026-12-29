import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { DealService } from '../../../services/deal.service';
import { SkeletonLoaderComponent } from '../../../components/skeleton-loader/skeleton-loader';
import { NotificationService } from '../../../services/notification.service';
import { ToastService } from '../../../services/toast.service';
import { BackendUser, UserService } from '../../../services/user.service';

@Component({
  selector: 'app-admin-notifications',
  standalone: true,
  imports: [CommonModule, FormsModule, SkeletonLoaderComponent],
  templateUrl: './admin-notifications.html',
  styleUrl: './admin-notifications.css'
})
export class AdminNotifications implements OnInit {
  isLoading: boolean = true;
  notificationType: string = 'Flash Sale Alert';
  template: string = 'Select Template';
  subject: string = '';
  message: string = '';
  targetAudience: string = 'All Users';
  showSuccessModal: boolean = false;
  isSending: boolean = false;
  sentSummary: string = '';

  // Targeting options from backend
  users: BackendUser[] = [];
  selectedUserIds: number[] = [];
  brands: string[] = [];
  categories: string[] = [];
  targetValue: string = '';

  channels = {
    email: true,
    sms: false,
    whatsapp: true,
    push: true,
    inApp: true
  };

  constructor(
    private notificationService: NotificationService,
    private userService: UserService,
    private dealService: DealService,
    private toast: ToastService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.isLoading = true;
    forkJoin({
      users: this.userService.getAllUsers(100, false),
      brands: this.dealService.getBrands(),
      categories: this.dealService.getCategories(),
    }).subscribe({
      next: ({ users, brands, categories }) => {
        this.users = users || [];
        this.brands = (brands || []).map((b) => b.brandName);
        this.categories = (categories || []).map((c) => c.categoryName);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  onTemplateChange(): void {
    if (this.template === 'Default Flash Sale') {
      this.subject = '🔥 Flash Sale Live Now — Limited Time Deals!';
      this.message = 'Hurry! Top flash deals are live now with huge discounts. Grab yours before stock runs out!';
    } else if (this.template === 'Discount Coupon Alert') {
      this.subject = '🎟️ Exclusive Coupon Alert Just for You!';
      this.message = 'Use our latest coupon codes on FlashDeals to unlock extra savings on your favorite brands.';
    }
  }

  toggleUserSelection(userId: number): void {
    if (this.selectedUserIds.includes(userId)) {
      this.selectedUserIds = this.selectedUserIds.filter((id) => id !== userId);
    } else {
      this.selectedUserIds = [...this.selectedUserIds, userId];
    }
  }

  sendNotification(): void {
    if (!this.subject.trim() || !this.message.trim()) {
      this.toast.error('Please enter both Subject and Message.');
      return;
    }

    const activeChannels: string[] = [];
    if (this.channels.email) activeChannels.push('EMAIL');
    if (this.channels.sms) activeChannels.push('SMS');
    if (this.channels.whatsapp) activeChannels.push('WHATSAPP');
    if (this.channels.push) activeChannels.push('PUSH');
    if (this.channels.inApp) activeChannels.push('IN_APP');

    if (activeChannels.length === 0) {
      this.toast.error('Please select at least one delivery channel.');
      return;
    }

    this.isSending = true;

    this.notificationService
      .sendAdminNotification({
        notificationType: this.notificationType,
        subject: this.subject.trim(),
        message: this.message.trim(),
        targetAudience: this.targetAudience,
        targetUserIds: this.targetAudience === 'Specific Users' ? this.selectedUserIds : undefined,
        targetValue:
          this.targetAudience === 'By Brand' || this.targetAudience === 'By Category'
            ? this.targetValue
            : undefined,
        channels: activeChannels,
      })
      .subscribe({
        next: (res) => {
          this.isSending = false;
          this.sentSummary = res.message || `Sent to ${res.sentCount} user(s).`;
          this.showSuccessModal = true;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isSending = false;
          if (err?.status === 401 || err?.status === 403) {
            this.toast.error('Admin login required to send notifications.');
          } else {
            this.toast.error(err?.error?.message || 'Failed to send notification.');
          }
          this.cdr.detectChanges();
        },
      });
  }
}
