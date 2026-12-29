import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { AuthService, SellerProfileResponse } from '../../../services/auth.service';
import { PaginationBarComponent } from '../../../components/pagination-bar/pagination-bar';
import { SkeletonLoaderComponent } from '../../../components/skeleton-loader/skeleton-loader';
import { BackendDeal, BackendStore, DealService } from '../../../services/deal.service';
import { ToastService } from '../../../services/toast.service';
import { BackendUser, UserService } from '../../../services/user.service';

export interface SellerRow extends SellerProfileResponse {
  ownerName: string;
  ownerEmail: string;
  ownerMobile: string;
  accountStatus: string;
  accountStatusReason: string | null;
  accountDeleted: boolean;
  dealCount: number;
}

@Component({
  selector: 'app-admin-sellers',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PaginationBarComponent, SkeletonLoaderComponent],
  templateUrl: './admin-sellers.html',
  styleUrl: './admin-sellers.css'
})
export class AdminSellers implements OnInit, OnDestroy {
  activeStatus: 'PENDING' | 'APPROVED' | 'REJECTED' = 'PENDING';
  searchQuery: string = '';
  sellers: SellerRow[] = [];
  isLoading: boolean = true;
  isTableLoading: boolean = false;
  isProcessing: boolean = false;

  // Pagination state
  currentPage: number = 0;
  pageSize: number = 10;
  totalElements: number = 0;
  totalPages: number = 0;

  // Reference caches for owner info & listed deal count
  private userMap = new Map<number, BackendUser>();
  private dealsCache: BackendDeal[] = [];
  private storesByUser = new Map<number, Set<number>>();
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  // Detail, Reject & Suspend Modals
  selectedSeller: SellerRow | null = null;
  rejectTargetSeller: SellerRow | null = null;
  rejectionReason: string = '';
  rejectError: string = '';

  suspendTargetSeller: SellerRow | null = null;
  suspendReason: string = '';

  constructor(
    private authService: AuthService,
    private userService: UserService,
    private dealService: DealService,
    private toast: ToastService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadSellers();
  }

  ngOnDestroy(): void {
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }
  }

  onSearchInput(): void {
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }
    this.searchTimer = setTimeout(() => {
      this.currentPage = 0;
      this.loadSellersPage();
    }, 300);
  }

  switchTab(status: 'PENDING' | 'APPROVED' | 'REJECTED'): void {
    if (this.activeStatus === status) return;
    this.activeStatus = status;
    this.currentPage = 0;
    this.loadSellersPage();
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadSellersPage();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.currentPage = 0;
    this.loadSellersPage();
  }

  loadSellers(): void {
    this.isLoading = true;

    forkJoin({
      pagedSellers: this.authService.getSellersPaged({
        status: this.activeStatus,
        search: this.searchQuery.trim() || undefined,
        page: this.currentPage,
        size: this.pageSize,
      }),
      users: this.userService.getAllUsers(100, true).pipe(catchError(() => of([] as BackendUser[]))),
      deals: this.dealService.getMyDeals(100).pipe(catchError(() => of([] as BackendDeal[]))),
      stores: this.dealService.getMyStores().pipe(catchError(() => of([] as BackendStore[]))),
    }).subscribe({
      next: ({ pagedSellers, users, deals, stores }) => {
        this.userMap = new Map(users.map((u) => [u.userId, u]));
        this.dealsCache = deals || [];
        this.storesByUser = new Map<number, Set<number>>();
        for (const st of stores || []) {
          if (st.createdBy != null) {
            if (!this.storesByUser.has(st.createdBy)) this.storesByUser.set(st.createdBy, new Set());
            this.storesByUser.get(st.createdBy)!.add(st.storeId);
          }
        }

        this.applyPagedSellers(pagedSellers);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        if (err?.status === 401 || err?.status === 403) {
          this.toast.error('Admin login required to review sellers.');
        } else {
          this.toast.error(err?.error?.message || 'Failed to load seller applications.');
        }
        this.cdr.detectChanges();
      },
    });
  }

  loadSellersPage(): void {
    this.isTableLoading = true;
    this.authService
      .getSellersPaged({
        status: this.activeStatus,
        search: this.searchQuery.trim() || undefined,
        page: this.currentPage,
        size: this.pageSize,
      })
      .subscribe({
        next: (pagedSellers) => {
          this.applyPagedSellers(pagedSellers);
          this.isTableLoading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isTableLoading = false;
          this.toast.error(err?.error?.message || 'Failed to load sellers page.');
          this.cdr.detectChanges();
        },
      });
  }

  private applyPagedSellers(res: {
    content: SellerProfileResponse[];
    page: number;
    size: number;
    totalElements: number;
    totalPages: number;
  }): void {
    this.currentPage = res.page;
    this.pageSize = res.size;
    this.totalElements = res.totalElements;
    this.totalPages = res.totalPages;
    this.sellers = (res.content || []).map((s) => {
      const owner = this.userMap.get(s.userId);
      const sellerStoreIds = this.storesByUser.get(s.userId) ?? new Set<number>();
      const dealCount = this.dealsCache.filter(
        (d) => d.createdBy === s.userId || sellerStoreIds.has(d.storeId)
      ).length;

      return {
        ...s,
        ownerName: owner ? [owner.firstName, owner.lastName].filter(Boolean).join(' ') : `User #${s.userId}`,
        ownerEmail: owner?.email || '—',
        ownerMobile: owner?.mobile || '—',
        accountStatus: (owner?.status || 'ACTIVE').toUpperCase(),
        accountStatusReason: owner?.statusReason || null,
        accountDeleted: Boolean(owner?.deleted),
        dealCount,
      };
    });
  }

  get filteredSellers(): SellerRow[] {
    return this.sellers;
  }

  openDetails(seller: SellerRow): void {
    this.selectedSeller = seller;
  }

  closeDetails(): void {
    this.selectedSeller = null;
  }

  approveSeller(seller: SellerRow): void {
    this.isProcessing = true;

    this.authService.reviewSeller(seller.sellerId, 'APPROVED').subscribe({
      next: () => {
        this.isProcessing = false;
        this.selectedSeller = null;
        if (this.sellers.length === 1 && this.currentPage > 0) {
          this.currentPage--;
        }
        this.toast.success(`Seller "${seller.businessName}" (ID #${seller.sellerId}) has been approved!`);
        this.loadSellersPage();
      },
      error: (err) => {
        this.isProcessing = false;
        this.toast.error(err?.error?.message || 'Failed to approve seller.');
        this.cdr.detectChanges();
      },
    });
  }

  isImageUrl(url: string | null | undefined): boolean {
    if (!url) return false;
    return !url.toLowerCase().endsWith('.pdf');
  }

  openRejectModal(seller: SellerRow): void {
    this.rejectTargetSeller = seller;
    this.rejectionReason = '';
    this.rejectError = '';
  }

  closeRejectModal(): void {
    this.rejectTargetSeller = null;
    this.rejectionReason = '';
    this.rejectError = '';
  }

  confirmReject(): void {
    const seller = this.rejectTargetSeller;
    if (!seller) return;
    if (!this.rejectionReason.trim()) {
      this.rejectError = 'Please enter a rejection reason before rejecting.';
      return;
    }

    this.isProcessing = true;

    this.authService.reviewSeller(seller.sellerId, 'REJECTED', this.rejectionReason).subscribe({
      next: () => {
        this.isProcessing = false;
        this.rejectTargetSeller = null;
        this.selectedSeller = null;
        this.rejectionReason = '';
        if (this.sellers.length === 1 && this.currentPage > 0) {
          this.currentPage--;
        }
        this.toast.success(`Seller "${seller.businessName}" (ID #${seller.sellerId}) has been rejected.`);
        this.loadSellersPage();
      },
      error: (err) => {
        this.isProcessing = false;
        this.toast.error(err?.error?.message || 'Failed to reject seller.');
        this.cdr.detectChanges();
      },
    });
  }

  openSuspendModal(seller: SellerRow): void {
    this.suspendTargetSeller = seller;
    this.suspendReason = seller.accountStatusReason || '';
  }

  closeSuspendModal(): void {
    this.suspendTargetSeller = null;
    this.suspendReason = '';
  }

  confirmSuspendSeller(): void {
    const seller = this.suspendTargetSeller;
    if (!seller) return;

    this.isProcessing = true;
    const adminId = this.authService.currentUser()?.userId ?? undefined;

    this.userService.updateUserStatus(seller.userId, 'SUSPENDED', adminId, this.suspendReason).subscribe({
      next: (updatedUser) => {
        this.isProcessing = false;
        this.suspendTargetSeller = null;
        this.suspendReason = '';
        this.userMap.set(seller.userId, updatedUser);
        this.toast.success(
          `Seller "${seller.businessName}" suspended. Store access revoked and active deals paused.`
        );
        this.loadSellersPage();
      },
      error: (err) => {
        this.isProcessing = false;
        this.toast.error(err?.error?.message || 'Failed to suspend seller account.');
        this.cdr.detectChanges();
      },
    });
  }

  reactivateSeller(seller: SellerRow): void {
    this.isProcessing = true;
    const adminId = this.authService.currentUser()?.userId ?? undefined;

    this.userService.updateUserStatus(seller.userId, 'ACTIVE', adminId, 'Reactivated by Admin').subscribe({
      next: (updatedUser) => {
        this.isProcessing = false;
        this.userMap.set(seller.userId, updatedUser);
        this.toast.success(`Seller "${seller.businessName}" reactivated and store restored.`);
        this.loadSellersPage();
      },
      error: (err) => {
        this.isProcessing = false;
        this.toast.error(err?.error?.message || 'Failed to reactivate seller account.');
        this.cdr.detectChanges();
      },
    });
  }
}
