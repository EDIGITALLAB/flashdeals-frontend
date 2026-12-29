import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { AuthService, SellerProfileResponse } from '../../../services/auth.service';
import { ConfirmDeleteModal } from '../../../components/confirm-delete-modal/confirm-delete-modal';
import { PaginationBarComponent } from '../../../components/pagination-bar/pagination-bar';
import { SkeletonLoaderComponent } from '../../../components/skeleton-loader/skeleton-loader';
import {
  BackendBrand,
  BackendCategory,
  BackendDeal,
  BackendProduct,
  BackendStore,
  DealBulkUploadResponse,
  DealService,
} from '../../../services/deal.service';
import { ToastService } from '../../../services/toast.service';
import { BackendUser, UserService } from '../../../services/user.service';
import { formatNameInitials } from '../../../utils/format-initials';

export interface ManageDealRow {
  dealId: number;
  productId: number;
  storeId: number;
  title: string;
  shortDescription: string | null;
  fullDescription: string | null;
  imageUrl: string | null;
  brand: string;
  category: string;
  storeName: string;
  discountedPrice: number;
  originalPrice: number;
  discountPercent: number;
  couponCode: string | null;
  additionalOffer: string | null;
  dealUrl: string;
  status: BackendDeal['dealStatus'];
  featured: boolean;
  startDate: string;
  endDate: string | null;
  createdDate: string | null;
  impressionsCount: number;
  clicksCount: number;
  conversionsCount: number;
  sellerKey: string;
  sellerDisplayName: string;
  sellerOwnerName: string;
  sellerEmail: string;
  sellerMobile: string;
  isPlatformAdmin: boolean;
}

export interface SellerGroupSummary {
  sellerKey: string;
  userId: number | null;
  sellerId: number | null;
  businessName: string;
  initials: string;
  ownerName: string;
  email: string;
  mobile: string;
  city: string;
  storeCategory: string;
  approvalStatus: 'APPROVED' | 'PENDING' | 'REJECTED' | 'ADMIN';
  isPlatformAdmin: boolean;
  totalDeals: number;
  activeCount: number;
  scheduledCount: number;
  pausedOrDraftCount: number;
  expiredOrCancelledCount: number;
  totalViews: number;
  totalClicks: number;
  totalConversions: number;
  deals: ManageDealRow[];
}

export interface FilteredSellerGroup extends SellerGroupSummary {
  matchingDeals: ManageDealRow[];
}

@Component({
  selector: 'app-admin-manage-deals',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ConfirmDeleteModal, PaginationBarComponent, SkeletonLoaderComponent],
  templateUrl: './admin-manage-deals.html',
  styleUrl: './admin-manage-deals.css'
})
export class AdminManageDeals implements OnInit, OnDestroy {
  searchQuery: string = '';
  statusFilter: string = 'All Status';
  sellerFilter: string = 'ALL';
  viewMode: 'deals' | 'sellers' = 'deals';

  isLoading: boolean = true;
  isTableLoading: boolean = false;
  isDeleting: boolean = false;
  isExportingExcel: boolean = false;
  showBulkUploadModal: boolean = false;
  bulkSelectedFile: File | null = null;
  isBulkDragOver: boolean = false;
  isUploadingBulk: boolean = false;
  bulkUploadResult: DealBulkUploadResponse | null = null;
  pendingDeleteDeal: ManageDealRow | null = null;
  selectedDeal: ManageDealRow | null = null;

  // Deals pagination (server-side)
  deals: ManageDealRow[] = [];
  currentPage: number = 0;
  pageSize: number = 10;
  totalElements: number = 0;
  totalPages: number = 0;

  // Seller groups pagination (server-side for Approved Sellers)
  sellerGroups: SellerGroupSummary[] = [];
  sellerDropdownOptions: { sellerKey: string; businessName: string; totalDeals: number }[] = [];
  platformSellerGroup: SellerGroupSummary | null = null;
  sellerPage: number = 0;
  sellerPageSize: number = 5;
  sellerTotalElements: number = 0;
  sellerTotalPages: number = 0;
  expandedSellerKeys = new Set<string>();

  // Reference lookups & KPI summary
  private productMap = new Map<number, BackendProduct>();
  private brandMap = new Map<number, string>();
  private categoryMap = new Map<number, string>();
  private storeMap = new Map<number, BackendStore>();
  private userMap = new Map<number, BackendUser>();
  private sellerByUserMap = new Map<number, SellerProfileResponse>();
  private allDealsCacheForGroups: ManageDealRow[] = [];

  kpiTotalSellers: number = 0;
  kpiTotalDeals: number = 0;
  kpiActiveDeals: number = 0;
  kpiTotalViews: number = 0;
  kpiTotalClicks: number = 0;

  private searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private dealService: DealService,
    public authService: AuthService,
    private userService: UserService,
    private route: ActivatedRoute,
    private toast: ToastService,
    private cdr: ChangeDetectorRef
  ) {}

  get isAdmin(): boolean {
    return this.authService.isAdmin();
  }

  ngOnInit(): void {
    const routeDefaultView = this.route.snapshot.data['defaultView'] as 'deals' | 'sellers' | undefined;
    const queryView = this.route.snapshot.queryParamMap.get('view') as 'deals' | 'sellers' | null;
    const targetSellerUserId = this.route.snapshot.queryParamMap.get('sellerUserId');

    if (this.isAdmin) {
      this.viewMode = queryView || routeDefaultView || 'deals';
      if (targetSellerUserId) {
        this.sellerFilter = `USER_${targetSellerUserId}`;
        this.viewMode = 'sellers';
        this.expandedSellerKeys.add(this.sellerFilter);
      }
    } else {
      this.viewMode = 'deals';
    }

    this.loadAllData();
  }

  ngOnDestroy(): void {
    if (this.searchDebounceTimer) {
      clearTimeout(this.searchDebounceTimer);
    }
  }

  switchViewMode(mode: 'deals' | 'sellers'): void {
    if (!this.isAdmin || this.viewMode === mode) return;
    this.viewMode = mode;
    if (mode === 'deals') {
      this.loadDealsPage();
    } else {
      this.loadSellerGroupsPage();
    }
  }

  onSearchInput(): void {
    if (this.searchDebounceTimer) {
      clearTimeout(this.searchDebounceTimer);
    }
    this.searchDebounceTimer = setTimeout(() => {
      this.currentPage = 0;
      this.sellerPage = 0;
      if (this.isAdmin && this.viewMode === 'sellers') {
        this.loadSellerGroupsPage();
      } else {
        this.loadDealsPage();
      }
    }, 300);
  }

  onFilterChange(): void {
    this.currentPage = 0;
    this.sellerPage = 0;
    if (this.isAdmin && this.viewMode === 'sellers') {
      this.loadSellerGroupsPage();
    } else {
      this.loadDealsPage();
    }
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadDealsPage();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.currentPage = 0;
    this.loadDealsPage();
  }

  onSellerPageChange(page: number): void {
    this.sellerPage = page;
    this.loadSellerGroupsPage();
  }

  onSellerPageSizeChange(size: number): void {
    this.sellerPageSize = size;
    this.sellerPage = 0;
    this.loadSellerGroupsPage();
  }

  private getDealsQueryFilters(): {
    search?: string;
    dealStatus?: string;
    sellerUserId?: number;
    platformOnly?: boolean;
  } {
    const dealStatus = this.statusFilter !== 'All Status' ? this.statusFilter.toUpperCase() : undefined;
    let sellerUserId: number | undefined;
    let platformOnly: boolean | undefined;

    if (this.isAdmin && this.sellerFilter !== 'ALL') {
      if (this.sellerFilter === 'PLATFORM') {
        platformOnly = true;
      } else if (this.sellerFilter.startsWith('USER_')) {
        const parsed = Number(this.sellerFilter.slice(5));
        if (!Number.isNaN(parsed)) {
          sellerUserId = parsed;
        }
      }
    }

    return {
      search: this.searchQuery.trim() || undefined,
      dealStatus,
      sellerUserId,
      platformOnly,
    };
  }

  loadAllData(): void {
    this.isLoading = true;
    const adminUser = this.isAdmin;
    const filters = this.getDealsQueryFilters();

    forkJoin({
      pagedDeals: this.dealService.getMyDealsPaged({
        page: this.currentPage,
        size: this.pageSize,
        sort: 'dealId,desc',
        ...filters,
      }),
      allDealsSummary: this.dealService.getMyDeals(250).pipe(catchError(() => of([] as BackendDeal[]))),
      products: this.dealService.getMyProducts().pipe(catchError(() => of([] as BackendProduct[]))),
      brands: this.dealService.getBrands().pipe(catchError(() => of([] as BackendBrand[]))),
      categories: this.dealService.getCategories().pipe(catchError(() => of([] as BackendCategory[]))),
      stores: this.dealService.getMyStores().pipe(catchError(() => of([] as BackendStore[]))),
      users: adminUser
        ? this.userService.getAllUsers(100, true).pipe(catchError(() => of([] as BackendUser[])))
        : of([] as BackendUser[]),
      approvedSellers: adminUser
        ? this.authService.getSellersByStatus('APPROVED').pipe(catchError(() => of([] as SellerProfileResponse[])))
        : of([] as SellerProfileResponse[]),
      pendingSellers: adminUser
        ? this.authService.getSellersByStatus('PENDING').pipe(catchError(() => of([] as SellerProfileResponse[])))
        : of([] as SellerProfileResponse[]),
      rejectedSellers: adminUser
        ? this.authService.getSellersByStatus('REJECTED').pipe(catchError(() => of([] as SellerProfileResponse[])))
        : of([] as SellerProfileResponse[]),
      pagedSellers: adminUser
        ? this.authService
            .getSellersPaged({
              status: 'APPROVED',
              search: this.searchQuery.trim() || undefined,
              page: this.sellerPage,
              size: this.sellerPageSize,
            })
            .pipe(catchError(() => of({ content: [], page: 0, size: this.sellerPageSize, totalElements: 0, totalPages: 0, first: true, last: true })))
        : of({ content: [], page: 0, size: this.sellerPageSize, totalElements: 0, totalPages: 0, first: true, last: true }),
    }).subscribe({
      next: ({
        pagedDeals,
        allDealsSummary,
        products,
        brands,
        categories,
        stores,
        users,
        approvedSellers,
        pendingSellers,
        rejectedSellers,
        pagedSellers,
      }) => {
        this.productMap = new Map(products.map((p) => [p.productId, p]));
        this.brandMap = new Map(brands.map((b) => [b.brandId, b.brandName]));
        this.categoryMap = new Map(categories.map((c) => [c.categoryId, c.categoryName]));
        this.storeMap = new Map(stores.map((s) => [s.storeId, s]));
        this.userMap = new Map(users.map((u) => [u.userId, u]));

        const allSellers = [...approvedSellers, ...pendingSellers, ...rejectedSellers];
        this.sellerByUserMap = new Map(allSellers.map((s) => [s.userId, s]));

        // Map current server page for All Deals table
        this.deals = (pagedDeals.content || []).map((d) => this.mapDealToRow(d));
        this.currentPage = pagedDeals.page;
        this.pageSize = pagedDeals.size;
        this.totalElements = pagedDeals.totalElements;
        this.totalPages = pagedDeals.totalPages;

        // Summary / KPI + seller grouping cache
        this.allDealsCacheForGroups = (allDealsSummary || []).map((d) => this.mapDealToRow(d));
        this.kpiTotalSellers = approvedSellers.length;
        this.kpiTotalDeals = Math.max(pagedDeals.totalElements, this.allDealsCacheForGroups.length);
        this.kpiActiveDeals = this.allDealsCacheForGroups.filter((d) => d.status === 'ACTIVE').length;
        this.kpiTotalViews = this.allDealsCacheForGroups.reduce((s, d) => s + d.impressionsCount, 0);
        this.kpiTotalClicks = this.allDealsCacheForGroups.reduce((s, d) => s + d.clicksCount, 0);

        if (adminUser) {
          this.buildSellerDropdown(approvedSellers);
          this.applyPagedSellerGroups(pagedSellers.content, pagedSellers.page, pagedSellers.size, pagedSellers.totalElements, pagedSellers.totalPages);
        } else {
          this.sellerGroups = [];
          this.platformSellerGroup = null;
        }

        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        this.toast.error(err?.error?.message || 'Failed to load deals from backend.');
        this.cdr.detectChanges();
      },
    });
  }

  loadDealsPage(): void {
    this.isTableLoading = true;
    const filters = this.getDealsQueryFilters();

    this.dealService
      .getMyDealsPaged({
        page: this.currentPage,
        size: this.pageSize,
        sort: 'dealId,desc',
        ...filters,
      })
      .subscribe({
        next: (res) => {
          this.deals = (res.content || []).map((d) => this.mapDealToRow(d));
          this.currentPage = res.page;
          this.pageSize = res.size;
          this.totalElements = res.totalElements;
          this.totalPages = res.totalPages;
          this.isTableLoading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isTableLoading = false;
          this.toast.error(err?.error?.message || 'Failed to load deals page.');
          this.cdr.detectChanges();
        },
      });
  }

  loadSellerGroupsPage(): void {
    if (!this.isAdmin) return;
    this.isTableLoading = true;

    this.authService
      .getSellersPaged({
        status: 'APPROVED',
        search: this.sellerFilter === 'ALL' ? this.searchQuery.trim() || undefined : undefined,
        page: this.sellerPage,
        size: this.sellerPageSize,
      })
      .subscribe({
        next: (res) => {
          this.applyPagedSellerGroups(res.content, res.page, res.size, res.totalElements, res.totalPages);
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

  private mapDealToRow(d: BackendDeal): ManageDealRow {
    const prod = this.productMap.get(d.productId);
    const store = this.storeMap.get(d.storeId);
    const brandName = prod ? this.brandMap.get(prod.brandId) || '—' : '—';
    const categoryName = prod ? this.categoryMap.get(prod.categoryId) || '—' : '—';
    const pct =
      d.discountPercentage != null
        ? Math.round(d.discountPercentage)
        : d.originalPrice > 0
          ? Math.round(((d.originalPrice - d.discountedPrice) / d.originalPrice) * 100)
          : 0;

    const ownerUserId = d.createdBy ?? prod?.createdBy ?? store?.createdBy ?? null;
    const ownerUser = ownerUserId !== null ? this.userMap.get(ownerUserId) : undefined;
    const sellerProfile = ownerUserId !== null ? this.sellerByUserMap.get(ownerUserId) : undefined;

    const isPlatformAdmin =
      !sellerProfile && (ownerUserId === null || ownerUser?.role === 'ADMIN');

    const sellerKey = isPlatformAdmin ? 'PLATFORM' : `USER_${ownerUserId}`;

    const ownerFullName = ownerUser
      ? [ownerUser.firstName, ownerUser.lastName].filter(Boolean).join(' ')
      : isPlatformAdmin
        ? 'Super Admin'
        : `Seller #${ownerUserId}`;

    const sellerDisplayName = sellerProfile
      ? sellerProfile.businessName
      : isPlatformAdmin
        ? 'FlashDeals Platform'
        : ownerFullName;

    return {
      dealId: d.dealId,
      productId: d.productId,
      storeId: d.storeId,
      title: d.dealTitle,
      shortDescription: d.couponDescription,
      fullDescription: d.dealDescription,
      imageUrl: d.dealImageUrl || prod?.productImage || null,
      brand: brandName,
      category: categoryName,
      storeName: store?.storeName || sellerDisplayName,
      discountedPrice: d.discountedPrice,
      originalPrice: d.originalPrice,
      discountPercent: Math.max(0, pct),
      couponCode: d.couponCode,
      additionalOffer: d.additionalOffer,
      dealUrl: d.dealUrl,
      status: d.dealStatus,
      featured: Boolean(d.featured),
      startDate: d.startDate,
      endDate: d.endDate,
      createdDate: d.createdDate,
      impressionsCount: d.impressionsCount ?? 0,
      clicksCount: d.clicksCount ?? 0,
      conversionsCount: d.conversionsCount ?? 0,
      sellerKey,
      sellerDisplayName,
      sellerOwnerName: ownerFullName,
      sellerEmail: ownerUser?.email || '—',
      sellerMobile: sellerProfile?.customerContact || ownerUser?.mobile || '—',
      isPlatformAdmin,
    };
  }

  private buildSellerDropdown(approvedSellers: SellerProfileResponse[]): void {
    const dealCountByKey = new Map<string, number>();
    for (const deal of this.allDealsCacheForGroups) {
      dealCountByKey.set(deal.sellerKey, (dealCountByKey.get(deal.sellerKey) || 0) + 1);
    }

    const opts = approvedSellers.map((s) => {
      const key = `USER_${s.userId}`;
      return {
        sellerKey: key,
        businessName: s.businessName,
        totalDeals: dealCountByKey.get(key) || 0,
      };
    });

    const platformCount = dealCountByKey.get('PLATFORM') || 0;
    if (platformCount > 0) {
      opts.push({
        sellerKey: 'PLATFORM',
        businessName: 'FlashDeals Platform (Admin)',
        totalDeals: platformCount,
      });
    }

    this.sellerDropdownOptions = opts.sort((a, b) => b.totalDeals - a.totalDeals || a.businessName.localeCompare(b.businessName));
  }

  private applyPagedSellerGroups(
    pagedSellers: SellerProfileResponse[],
    page: number,
    size: number,
    totalElements: number,
    totalPages: number
  ): void {
    this.sellerPage = page;
    this.sellerPageSize = size;
    this.sellerTotalElements = totalElements;
    this.sellerTotalPages = totalPages;

    const dealsByKey = new Map<string, ManageDealRow[]>();
    for (const deal of this.allDealsCacheForGroups) {
      const arr = dealsByKey.get(deal.sellerKey) || [];
      arr.push(deal);
      dealsByKey.set(deal.sellerKey, arr);
    }

    // Specific seller selected in dropdown
    const targets: SellerProfileResponse[] =
      this.sellerFilter.startsWith('USER_')
        ? Array.from(this.sellerByUserMap.values()).filter(
            (s) => `USER_${s.userId}` === this.sellerFilter
          )
        : this.sellerFilter === 'PLATFORM'
          ? []
          : pagedSellers;

    const groups: SellerGroupSummary[] = targets.map((s) => {
      const key = `USER_${s.userId}`;
      const owner = this.userMap.get(s.userId);
      const ownerName = owner ? [owner.firstName, owner.lastName].filter(Boolean).join(' ') : `User #${s.userId}`;
      const group = this.createEmptySellerGroup({
        sellerKey: key,
        userId: s.userId,
        sellerId: s.sellerId,
        businessName: s.businessName,
        ownerName,
        email: owner?.email || '—',
        mobile: owner?.mobile || s.customerContact || '—',
        city: [s.city, s.pincode].filter(Boolean).join(' - ') || '—',
        storeCategory: s.storeCategory || s.storeType || 'Store',
        approvalStatus: s.approvalStatus,
        isPlatformAdmin: false,
      });
      this.populateGroupDeals(group, dealsByKey.get(key) || []);
      return group;
    });

    // Platform Admin group (shown when PLATFORM selected or on first page of ALL)
    const platformDeals = dealsByKey.get('PLATFORM') || [];
    if (
      platformDeals.length > 0 &&
      (this.sellerFilter === 'PLATFORM' || (this.sellerFilter === 'ALL' && this.sellerPage === 0))
    ) {
      const adminGroup = this.createEmptySellerGroup({
        sellerKey: 'PLATFORM',
        userId: null,
        sellerId: null,
        businessName: 'FlashDeals Platform (Admin)',
        ownerName: platformDeals[0]?.sellerOwnerName || 'Super Admin',
        email: platformDeals[0]?.sellerEmail || '—',
        mobile: platformDeals[0]?.sellerMobile || '—',
        city: 'Platform',
        storeCategory: 'Admin Managed',
        approvalStatus: 'ADMIN',
        isPlatformAdmin: true,
      });
      this.populateGroupDeals(adminGroup, platformDeals);
      if (this.sellerFilter === 'PLATFORM') {
        groups.unshift(adminGroup);
      } else {
        groups.push(adminGroup);
      }
    }

    this.sellerGroups = groups;

    if (this.expandedSellerKeys.size === 0) {
      for (const g of this.sellerGroups) {
        if (g.totalDeals > 0) {
          this.expandedSellerKeys.add(g.sellerKey);
        }
      }
    }
  }

  private dealStatusRank(status: ManageDealRow['status']): number {
    switch (status) {
      case 'ACTIVE':
        return 0;
      case 'SCHEDULED':
        return 1;
      case 'PAUSED':
        return 2;
      case 'DRAFT':
        return 3;
      case 'EXPIRED':
        return 4;
      case 'CANCELLED':
        return 5;
      default:
        return 6;
    }
  }

  private populateGroupDeals(group: SellerGroupSummary, deals: ManageDealRow[]): void {
    const sorted = [...deals].sort(
      (a, b) => this.dealStatusRank(a.status) - this.dealStatusRank(b.status) || b.dealId - a.dealId
    );
    for (const deal of sorted) {
      group.deals.push(deal);
      group.totalDeals++;
      if (deal.status === 'ACTIVE') group.activeCount++;
      else if (deal.status === 'SCHEDULED') group.scheduledCount++;
      else if (deal.status === 'PAUSED' || deal.status === 'DRAFT') group.pausedOrDraftCount++;
      else group.expiredOrCancelledCount++;
      group.totalViews += deal.impressionsCount;
      group.totalClicks += deal.clicksCount;
      group.totalConversions += deal.conversionsCount;
    }
  }

  private createEmptySellerGroup(
    base: Omit<
      SellerGroupSummary,
      | 'initials'
      | 'totalDeals'
      | 'activeCount'
      | 'scheduledCount'
      | 'pausedOrDraftCount'
      | 'expiredOrCancelledCount'
      | 'totalViews'
      | 'totalClicks'
      | 'totalConversions'
      | 'deals'
    >
  ): SellerGroupSummary {
    return {
      ...base,
      initials: formatNameInitials(base.businessName, base.isPlatformAdmin ? 'FD' : 'S'),
      totalDeals: 0,
      activeCount: 0,
      scheduledCount: 0,
      pausedOrDraftCount: 0,
      expiredOrCancelledCount: 0,
      totalViews: 0,
      totalClicks: 0,
      totalConversions: 0,
      deals: [],
    };
  }

  private matchesDealFilters(d: ManageDealRow, q: string): boolean {
    const matchesSearch =
      !q ||
      d.title.toLowerCase().includes(q) ||
      d.brand.toLowerCase().includes(q) ||
      d.category.toLowerCase().includes(q) ||
      d.storeName.toLowerCase().includes(q) ||
      d.sellerDisplayName.toLowerCase().includes(q) ||
      d.sellerOwnerName.toLowerCase().includes(q) ||
      (d.couponCode || '').toLowerCase().includes(q);
    const matchesStatus =
      this.statusFilter === 'All Status' ||
      d.status === this.statusFilter.toUpperCase();
    const matchesSeller =
      !this.isAdmin ||
      this.sellerFilter === 'ALL' ||
      d.sellerKey === this.sellerFilter;
    return matchesSearch && matchesStatus && matchesSeller;
  }

  get filteredDeals(): ManageDealRow[] {
    return this.deals;
  }

  get filteredSellerGroups(): FilteredSellerGroup[] {
    const q = this.searchQuery.trim().toLowerCase();
    return this.sellerGroups
      .filter((g) => this.sellerFilter === 'ALL' || g.sellerKey === this.sellerFilter)
      .map((g) => {
        const groupTextMatches =
          !q ||
          g.businessName.toLowerCase().includes(q) ||
          g.ownerName.toLowerCase().includes(q) ||
          g.email.toLowerCase().includes(q) ||
          g.mobile.toLowerCase().includes(q) ||
          g.city.toLowerCase().includes(q);

        const matchingDeals = g.deals.filter((d) => {
          const matchesStatus =
            this.statusFilter === 'All Status' ||
            d.status === this.statusFilter.toUpperCase();
          if (!matchesStatus) return false;
          if (!q || groupTextMatches) return true;
          return this.matchesDealFilters(d, q);
        });

        return { ...g, matchingDeals };
      })
      .filter((g) => {
        if (this.statusFilter !== 'All Status' && g.matchingDeals.length === 0) return false;
        return true;
      });
  }

  get summaryTotalSellers(): number {
    return this.kpiTotalSellers;
  }

  get summaryActiveDeals(): number {
    return this.kpiActiveDeals;
  }

  get summaryTotalEngagement(): { views: number; clicks: number } {
    return { views: this.kpiTotalViews, clicks: this.kpiTotalClicks };
  }

  get areAllExpanded(): boolean {
    const groups = this.filteredSellerGroups;
    return groups.length > 0 && groups.every((g) => this.expandedSellerKeys.has(g.sellerKey));
  }

  toggleSellerExpand(sellerKey: string): void {
    if (this.expandedSellerKeys.has(sellerKey)) {
      this.expandedSellerKeys.delete(sellerKey);
    } else {
      this.expandedSellerKeys.add(sellerKey);
    }
  }

  toggleExpandAll(): void {
    if (this.areAllExpanded) {
      this.expandedSellerKeys.clear();
    } else {
      for (const g of this.filteredSellerGroups) {
        this.expandedSellerKeys.add(g.sellerKey);
      }
    }
  }

  resetSellerFilter(): void {
    this.sellerFilter = 'ALL';
    this.statusFilter = 'All Status';
    this.searchQuery = '';
    this.currentPage = 0;
    this.sellerPage = 0;
    if (this.isAdmin && this.viewMode === 'sellers') {
      this.loadSellerGroupsPage();
    } else {
      this.loadDealsPage();
    }
  }

  openBulkUploadModal(): void {
    this.showBulkUploadModal = true;
    this.bulkSelectedFile = null;
    this.bulkUploadResult = null;
    this.isBulkDragOver = false;
  }

  closeBulkUploadModal(): void {
    if (this.isUploadingBulk) return;
    this.showBulkUploadModal = false;
    this.bulkSelectedFile = null;
    this.bulkUploadResult = null;
    this.isBulkDragOver = false;
  }

  onBulkFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0] || null;
    this.selectBulkFile(file);
    if (input) input.value = '';
  }

  onBulkDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isBulkDragOver = true;
  }

  onBulkDragLeave(): void {
    this.isBulkDragOver = false;
  }

  onBulkDrop(event: DragEvent): void {
    event.preventDefault();
    this.isBulkDragOver = false;
    const file = event.dataTransfer?.files?.[0] || null;
    this.selectBulkFile(file);
  }

  clearBulkFile(): void {
    this.bulkSelectedFile = null;
    this.bulkUploadResult = null;
  }

  resetBulkUploadState(): void {
    if (this.isUploadingBulk) return;
    this.bulkSelectedFile = null;
    this.bulkUploadResult = null;
    this.isBulkDragOver = false;
  }

  private selectBulkFile(file: File | null): void {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.xlsx') && !lower.endsWith('.xls')) {
      this.toast.error('Please select a valid Excel file (.xlsx or .xls).');
      return;
    }
    this.bulkSelectedFile = file;
    this.bulkUploadResult = null;
  }

  submitBulkUpload(): void {
    if (!this.bulkSelectedFile || this.isUploadingBulk || this.bulkUploadResult) return;
    this.isUploadingBulk = true;

    this.dealService.bulkUploadDealsExcel(this.bulkSelectedFile).subscribe({
      next: (res) => {
        this.isUploadingBulk = false;
        this.bulkSelectedFile = null;
        this.bulkUploadResult = res;
        if (res.successCount > 0 && res.failedCount === 0) {
          this.toast.success(`${res.successCount} deals imported successfully.`);
        } else if (res.successCount > 0) {
          this.toast.info(`${res.successCount} imported, ${res.failedCount} rows had errors.`);
        } else {
          this.toast.error(`All ${res.failedCount} rows failed. Check the row details below.`);
        }
        if (res.successCount > 0) {
          this.loadAllData();
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isUploadingBulk = false;
        if (err?.status === 401 || err?.status === 403) {
          this.toast.error('Admin or Seller login required to bulk upload deals.');
        } else {
          this.toast.error(err?.error?.message || 'Failed to import Excel deals file.');
        }
        this.cdr.detectChanges();
      },
    });
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  openDealDetails(deal: ManageDealRow): void {
    this.selectedDeal = deal;
  }

  downloadDealsExcel(deal?: ManageDealRow, sample: boolean = false): void {
    if (this.isExportingExcel) return;
    this.isExportingExcel = true;

    this.dealService.exportDealsExcel({ dealId: deal?.dealId, sample }).subscribe({
      next: (blob) => {
        this.isExportingExcel = false;
        const filename = sample
          ? 'flashdeals-sample-deal.xlsx'
          : deal
            ? `flashdeal-${deal.dealId}.xlsx`
            : 'flashdeals-deals.xlsx';
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(objectUrl);
        this.toast.success(`Downloaded ${filename}`);
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isExportingExcel = false;
        if (err?.status === 401 || err?.status === 403) {
          this.toast.error('Admin or Seller login required to export deals Excel.');
        } else {
          this.toast.error('Failed to download deals Excel file.');
        }
        this.cdr.detectChanges();
      },
    });
  }

  closeDealDetails(): void {
    this.selectedDeal = null;
  }

  deleteDeal(deal: ManageDealRow): void {
    this.pendingDeleteDeal = deal;
  }

  cancelDelete(): void {
    this.pendingDeleteDeal = null;
  }

  confirmDelete(): void {
    const deal = this.pendingDeleteDeal;
    if (!deal) return;

    this.isDeleting = true;
    const userId = this.authService.currentUser()?.userId ?? undefined;
    this.dealService.deleteDeal(deal.dealId, userId).subscribe({
      next: () => {
        this.isDeleting = false;
        this.pendingDeleteDeal = null;
        if (this.selectedDeal?.dealId === deal.dealId) {
          this.selectedDeal = null;
        }
        if (this.deals.length === 1 && this.currentPage > 0) {
          this.currentPage--;
        }
        this.toast.success(`Deal "${deal.title}" deleted successfully.`);
        this.loadAllData();
      },
      error: (err) => {
        this.isDeleting = false;
        this.pendingDeleteDeal = null;
        if (err?.status === 401 || err?.status === 403) {
          this.toast.error('Admin or Seller login required to delete a deal.');
        } else {
          this.toast.error(err?.error?.message || 'Failed to delete deal.');
        }
        this.cdr.detectChanges();
      },
    });
  }
}
