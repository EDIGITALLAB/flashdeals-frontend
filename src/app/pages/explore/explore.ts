import { Component, OnInit, OnDestroy, ChangeDetectorRef, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import {
  FilterSidebar,
  SidebarBrandOption,
  SidebarCategoryOption,
} from '../../components/filter-sidebar/filter-sidebar';
import { SearchHeader } from '../../components/search-header/search-header';
import { ExploreQuickTab, ProductToolbar } from '../../components/product-toolbar/product-toolbar';
import { PaginationBarComponent } from '../../components/pagination-bar/pagination-bar';
import { SkeletonLoaderComponent } from '../../components/skeleton-loader/skeleton-loader';
import { Product } from '../../models/product.model';
import { AuthService } from '../../services/auth.service';
import { LocationService } from '../../services/location.service';
import { NotificationService } from '../../services/notification.service';
import { ToastService } from '../../services/toast.service';
import { WishlistService } from '../../services/wishlist.service';
import { buildDealLinkSegments } from '../../utils/deal-url.util';
import {
  BackendBrand,
  BackendCategory,
  BackendDeal,
  BackendProduct,
  BackendStore,
  DealService,
} from '../../services/deal.service';

@Component({
  selector: 'app-explore',
  imports: [
    CommonModule,
    FilterSidebar,
    SearchHeader,
    ProductToolbar,
    PaginationBarComponent,
    SkeletonLoaderComponent,
    RouterLink,
  ],
  templateUrl: './explore.html',
  styleUrl: './explore.css',
})
export class Explore implements OnInit, OnDestroy {
  products: Product[] = [];
  viewMode: 'list' | 'grid' = 'grid';
  mobileFiltersOpen = false;

  // Loading & Pagination state
  isLoading: boolean = true;
  isDealsLoading: boolean = false;
  currentPage: number = 0;
  pageSize: number = 10;
  totalElements: number = 0;
  totalPages: number = 0;

  // Sidebar dynamic backend options
  sidebarCategories: SidebarCategoryOption[] = [];
  sidebarBrands: SidebarBrandOption[] = [];
  maxPriceBound: number = 10000;

  // Active Filter state
  searchQuery: string = '';
  activeTab: ExploreQuickTab = 'all';
  selectedCategoryIds: number[] = [];
  selectedBrandIds: number[] = [];
  selectedStoreId: number | null = null;
  minDiscountFilter: number = 0;
  sliderMaxPrice: number | null = null;
  verifiedBrandOnly: boolean = false;
  wishlistOnly: boolean = false;

  // Price Dropdown & Sort state
  selectedMinPrice: number | null = null;
  selectedMaxPrice: number | null = null;
  selectedPriceLabel = 'All';
  selectedSort = 'relevance';
  selectedSortLabel = 'Sort By';

  // Reference caches for enrichment & name lookups
  private backendBrands: BackendBrand[] = [];
  private backendCategories: BackendCategory[] = [];
  private brandMap = new Map<number, BackendBrand>();
  private categoryMap = new Map<number, BackendCategory>();
  private storeMap = new Map<number, BackendStore>();
  private productMap = new Map<number, BackendProduct>();
  private pendingQueryParams: { brand?: string; category?: string; storeId?: number; q?: string; wishlist?: boolean } | null = null;
  private metadataLoaded = false;
  private lastAppliedCity: string | null | undefined = undefined;
  private lastSelectionVersion = 0;
  cityFilterEnabled = true;

  readonly locationService = inject(LocationService);
  readonly wishlistService = inject(WishlistService);
  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private toast = inject(ToastService);
  private lastWishlistSignature = '';

  private intervalId: ReturnType<typeof setInterval> | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private dealService: DealService,
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
    private router: Router
  ) {
    effect(() => {
      const nextCity = this.locationService.activeCityFilter();
      const version = this.locationService.citySelectionVersion();
      if (this.metadataLoaded && (nextCity !== this.lastAppliedCity || version !== this.lastSelectionVersion)) {
        this.lastAppliedCity = nextCity;
        this.lastSelectionVersion = version;
        this.cityFilterEnabled = true;
        this.currentPage = 0;
        this.refreshCityScopedFacets(nextCity);
        this.loadDealsPage();
      }
    });

    effect(() => {
      const userKey = this.authService.activeUser()?.userId ?? 'guest';
      const idsSig = `${userKey}:${Array.from(this.wishlistService.wishlistedIds()).sort((a, b) => a - b).join(',')}`;
      if (this.metadataLoaded && this.wishlistOnly && idsSig !== this.lastWishlistSignature) {
        this.lastWishlistSignature = idsSig;
        this.loadDealsPage();
      } else {
        this.lastWishlistSignature = idsSig;
      }
    });
  }

  toggleMobileFilters(isOpen: boolean) {
    this.mobileFiltersOpen = isOpen;
  }

  ngOnInit() {
    this.route.queryParams.subscribe((params) => {
      const parsedStoreId = params['storeId'] ? Number(params['storeId']) : undefined;
      const wishlistParam = params['wishlist'];
      this.pendingQueryParams = {
        brand: params['brand'] || undefined,
        category: params['category'] || undefined,
        storeId: parsedStoreId && !Number.isNaN(parsedStoreId) ? parsedStoreId : undefined,
        q: params['q'] || params['search'] || undefined,
        wishlist: wishlistParam === 'true' || wishlistParam === '1' ? true : wishlistParam === 'false' ? false : undefined,
      };
      if (this.metadataLoaded) {
        this.applyRouteQueryParams();
        this.currentPage = 0;
        this.loadDealsPage();
      }
    });

    this.loadMetadataAndInitialDeals();

    this.intervalId = setInterval(() => {
      let changed = false;
      for (const p of this.products) {
        if (p.secondsLeft > 0) {
          p.secondsLeft--;
          p.timerString = this.formatTime(p.secondsLeft);
          changed = true;
        }
      }
      if (changed) {
        this.cdr.detectChanges();
      }
    }, 1000);
  }

  ngOnDestroy() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
  }

  private loadMetadataAndInitialDeals(): void {
    this.isLoading = true;
    const initialCity = this.selectedCityName;
    this.lastAppliedCity = this.locationService.activeCityFilter();
    this.lastSelectionVersion = this.locationService.citySelectionVersion();

    forkJoin({
      brands: this.dealService.getBrands().pipe(catchError(() => of([] as BackendBrand[]))),
      categories: this.dealService.getCategories().pipe(catchError(() => of([] as BackendCategory[]))),
      stores: this.dealService.getStores().pipe(catchError(() => of([] as BackendStore[]))),
      products: this.dealService.getProducts().pipe(catchError(() => of([] as BackendProduct[]))),
      activeSample: this.dealService
        .getDealsPaged({ dealStatus: 'ACTIVE', city: initialCity || undefined, page: 0, size: 100 })
        .pipe(
          catchError(() =>
            of({ content: [] as BackendDeal[], page: 0, size: 100, totalElements: 0, totalPages: 0, first: true, last: true })
          )
        ),
    }).subscribe({
      next: ({ brands, categories, stores, products, activeSample }) => {
        this.backendBrands = (brands || []).filter((b) => b.status === 'ACTIVE' && !b.deleted);
        this.backendCategories = (categories || []).filter((c) => c.status === 'ACTIVE' && !c.deleted);
        this.brandMap = new Map((brands || []).map((b) => [b.brandId, b]));
        this.categoryMap = new Map((categories || []).map((c) => [c.categoryId, c]));
        this.storeMap = new Map((stores || []).map((s) => [s.storeId, s]));
        this.productMap = new Map((products || []).map((p) => [p.productId, p]));

        this.updateSidebarFacetsFromDeals(activeSample.content || []);

        this.metadataLoaded = true;
        this.applyRouteQueryParams();
        this.loadDealsPage(true);
      },
      error: () => {
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  private refreshCityScopedFacets(cityFilter: string | null): void {
    this.dealService
      .getDealsPaged({ dealStatus: 'ACTIVE', city: cityFilter || undefined, page: 0, size: 100 })
      .pipe(
        catchError(() =>
          of({ content: [] as BackendDeal[], page: 0, size: 100, totalElements: 0, totalPages: 0, first: true, last: true })
        )
      )
      .subscribe((sample) => {
        this.updateSidebarFacetsFromDeals(sample.content || []);
        this.cdr.detectChanges();
      });
  }

  private updateSidebarFacetsFromDeals(activeDeals: BackendDeal[]): void {
    const brandCounts = new Map<number, number>();
    const categoryCounts = new Map<number, number>();
    let highestPrice = 0;

    for (const deal of activeDeals) {
      const st = this.storeMap.get(deal.storeId);
      if (st && st.status !== 'ACTIVE') {
        continue;
      }
      if ((deal.discountedPrice ?? 0) > highestPrice) {
        highestPrice = deal.discountedPrice;
      }
      const prod = this.productMap.get(deal.productId);
      if (prod) {
        brandCounts.set(prod.brandId, (brandCounts.get(prod.brandId) || 0) + 1);
        categoryCounts.set(prod.categoryId, (categoryCounts.get(prod.categoryId) || 0) + 1);
      }
    }

    this.maxPriceBound = Math.max(10000, Math.ceil(highestPrice / 5000) * 5000);

    this.sidebarCategories = this.backendCategories
      .map((c) => ({
        categoryId: c.categoryId,
        name: c.categoryName,
        count: categoryCounts.get(c.categoryId) || 0,
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    this.sidebarBrands = this.backendBrands
      .map((b) => ({
        brandId: b.brandId,
        name: b.brandName,
        count: brandCounts.get(b.brandId) || 0,
        verified: Boolean(b.verified),
      }))
      .sort((a, b) => b.count - a.count || Number(Boolean(b.verified)) - Number(Boolean(a.verified)) || a.name.localeCompare(b.name));
  }

  private applyRouteQueryParams(): void {
    if (!this.pendingQueryParams) return;
    const { brand, category, storeId, q, wishlist } = this.pendingQueryParams;
    if (wishlist !== undefined) {
      this.wishlistOnly = wishlist;
    }
    if (storeId !== undefined) {
      this.selectedStoreId = storeId;
    }
    if (brand) {
      this.notificationService.recordSearchInterest(brand);
      const matched = this.backendBrands.find(
        (b) => b.brandName.toLowerCase() === brand.trim().toLowerCase()
      );
      if (matched) {
        this.selectedBrandIds = [matched.brandId];
      } else {
        this.searchQuery = brand.trim();
      }
    }
    if (category) {
      this.notificationService.recordSearchInterest(category);
      const matchedCat = this.backendCategories.find(
        (c) => c.categoryName.toLowerCase() === category.trim().toLowerCase()
      );
      if (matchedCat) {
        this.selectedCategoryIds = [matchedCat.categoryId];
      } else if (!this.searchQuery) {
        this.searchQuery = category.trim();
      }
    }
    if (q) {
      this.searchQuery = q.trim();
      this.notificationService.recordSearchInterest(this.searchQuery);
    }
    this.pendingQueryParams = null;
  }

  private scheduleReload(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => {
      this.currentPage = 0;
      this.loadDealsPage();
    }, 220);
  }

  loadDealsPage(isInitial: boolean = false): void {
    if (!isInitial) {
      this.isDealsLoading = true;
    }

    const effectiveMaxPrice = this.getEffectiveMaxPrice();
    const effectiveMinDiscount = this.getEffectiveMinDiscount();
    const effectiveVerifiedBrand = this.verifiedBrandOnly || this.activeTab === 'verified';
    const effectiveSort = this.getBackendSortParam();

    const activeCity = this.selectedCityName;

    this.dealService
      .getDealsPaged({
        page: this.wishlistOnly ? 0 : this.currentPage,
        size: this.wishlistOnly ? 100 : this.pageSize,
        sort: effectiveSort,
        dealStatus: 'ACTIVE',
        city: this.wishlistOnly ? undefined : activeCity || undefined,
        storeId: this.selectedStoreId ?? undefined,
        search: this.searchQuery.trim() || undefined,
        categoryIds: this.selectedCategoryIds,
        brandIds: this.selectedBrandIds,
        minPrice: this.selectedMinPrice,
        maxPrice: effectiveMaxPrice,
        minDiscount: effectiveMinDiscount > 0 ? effectiveMinDiscount : null,
        verifiedBrandOnly: effectiveVerifiedBrand,
      })
      .subscribe({
        next: (res) => {
          let mapped = (res.content || []).map((d) => this.mapDealToProduct(d));

          if (this.wishlistOnly) {
            mapped = mapped.filter((p) => this.wishlistService.isWishlisted(p.id));
            this.totalElements = mapped.length;
            this.totalPages = mapped.length > 0 ? 1 : 0;
            this.currentPage = 0;
          } else {
            this.currentPage = res.page;
            this.pageSize = res.size;
            this.totalElements = res.totalElements;
            this.totalPages = res.totalPages;
          }

          this.products = mapped;
          this.isLoading = false;
          this.isDealsLoading = false;
          this.cdr.detectChanges();
        },
        error: () => {
          this.products = [];
          this.totalElements = 0;
          this.totalPages = 0;
          this.isLoading = false;
          this.isDealsLoading = false;
          this.cdr.detectChanges();
        },
      });
  }

  private getEffectiveMaxPrice(): number | null {
    if (this.selectedMaxPrice !== null && this.sliderMaxPrice !== null) {
      return Math.min(this.selectedMaxPrice, this.sliderMaxPrice);
    }
    return this.selectedMaxPrice ?? this.sliderMaxPrice;
  }

  private getEffectiveMinDiscount(): number {
    const tabMin = this.activeTab === 'high_discount' ? 25 : 0;
    return Math.max(this.minDiscountFilter, tabMin);
  }

  private getBackendSortParam(): string {
    switch (this.selectedSort) {
      case 'price_asc':
        return 'discountedPrice,asc';
      case 'price_desc':
        return 'discountedPrice,desc';
      case 'discount_desc':
        return 'discountPercentage,desc';
      case 'popular_desc':
        return 'clicksCount,desc';
      default:
        if (this.activeTab === 'high_discount') return 'discountPercentage,desc';
        if (this.activeTab === 'popular') return 'clicksCount,desc';
        return 'dealId,desc';
    }
  }

  private mapDealToProduct(d: BackendDeal): Product {
    const prod = this.productMap.get(d.productId);
    const store = this.storeMap.get(d.storeId);
    const brandObj = prod ? this.brandMap.get(prod.brandId) : undefined;
    const catObj = prod ? this.categoryMap.get(prod.categoryId) : undefined;

    const orig = Number(d.originalPrice) || 0;
    const disc = Number(d.discountedPrice) || 0;
    const discountPercent =
      d.discountPercentage != null
        ? Math.round(Number(d.discountPercentage))
        : orig > 0
          ? Math.max(0, Math.round(((orig - disc) / orig) * 100))
          : 0;

    const secondsLeft = d.endDate
      ? Math.max(0, Math.floor((new Date(d.endDate).getTime() - Date.now()) / 1000))
      : 0;

    const storeType = (store?.storeType || '').toUpperCase();
    const storeTypeLabel =
      storeType === 'ONLINE'
        ? 'Online Deal'
        : storeType === 'OFFLINE'
          ? 'In-Store Deal'
          : storeType === 'HYBRID'
            ? 'In-Store & Online'
            : 'Partner Deal';

    return {
      id: d.dealId,
      name: d.dealTitle,
      description: d.couponDescription || d.dealDescription,
      category: catObj?.categoryName || 'Deals',
      brand: brandObj?.brandName,
      store: store?.storeName || brandObj?.brandName || 'FlashDeals Partner',
      price: disc,
      originalPrice: orig,
      discount: discountPercent,
      rating: 0,
      image: d.dealImageUrl || prod?.productImage || '',
      secondsLeft,
      timerString: this.formatTime(secondsLeft),
      hasExpiry: Boolean(d.endDate),
      couponCode: d.couponCode,
      dealUrl: d.dealUrl,
      verifiedStore: Boolean(store?.verified),
      verifiedBrand: Boolean(brandObj?.verified),
      featured: Boolean(d.featured),
      storeTypeLabel,
      storeCity: store?.city || null,
      storeState: store?.state || null,
      clicksCount: d.clicksCount ?? 0,
    };
  }

  // Event handlers from SearchHeader, ProductToolbar & FilterSidebar
  onSearchChange(query: string) {
    this.searchQuery = query;
    this.scheduleReload();
  }

  onTabChange(tab: ExploreQuickTab) {
    this.activeTab = tab;
    this.currentPage = 0;
    this.loadDealsPage();
  }

  onCategoryIdsChange(ids: number[]) {
    this.selectedCategoryIds = ids;
    for (const id of ids) {
      const cat = this.categoryMap.get(id);
      if (cat?.categoryName) {
        this.notificationService.recordSearchInterest(cat.categoryName);
      }
    }
    this.currentPage = 0;
    this.loadDealsPage();
  }

  onBrandIdsChange(ids: number[]) {
    this.selectedBrandIds = ids;
    for (const id of ids) {
      const br = this.brandMap.get(id);
      if (br?.brandName) {
        this.notificationService.recordSearchInterest(br.brandName);
      }
    }
    this.currentPage = 0;
    this.loadDealsPage();
  }

  onSidebarDiscountChange(minDiscount: number) {
    this.minDiscountFilter = minDiscount;
    this.scheduleReload();
  }

  onSidebarMaxPriceChange(maxPrice: number | null) {
    this.sliderMaxPrice = maxPrice;
    this.scheduleReload();
  }

  onVerifiedBrandOnlyChange(val: boolean) {
    this.verifiedBrandOnly = val;
    this.currentPage = 0;
    this.loadDealsPage();
  }

  onPriceFilterChange(filter: { min: number | null; max: number | null; label: string }) {
    this.selectedMinPrice = filter.min;
    this.selectedMaxPrice = filter.max;
    this.selectedPriceLabel = filter.label;
    this.currentPage = 0;
    this.loadDealsPage();
  }

  onSortChange(sortValue: string) {
    this.selectedSort = sortValue;
    const matched = [
      { label: 'Relevance (Newest)', value: 'relevance' },
      { label: 'Price: Low to High', value: 'price_asc' },
      { label: 'Price: High to Low', value: 'price_desc' },
      { label: 'Discount: High to Low', value: 'discount_desc' },
      { label: 'Most Popular', value: 'popular_desc' },
    ].find((opt) => opt.value === sortValue);
    this.selectedSortLabel = matched ? matched.label : 'Sort By';
    this.currentPage = 0;
    this.loadDealsPage();
  }

  toggleWishlistOnly() {
    this.wishlistOnly = !this.wishlistOnly;
    this.currentPage = 0;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { wishlist: this.wishlistOnly ? 'true' : null },
      queryParamsHandling: 'merge',
    });
    this.loadDealsPage();
  }

  onPageChange(page: number) {
    this.currentPage = page;
    this.loadDealsPage();
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  toggleWishlist(productId: number, event: Event) {
    event.preventDefault();
    event.stopPropagation();
    const added = this.wishlistService.toggle(productId);
    this.toast.success(added ? 'Saved to your wishlist!' : 'Removed from wishlist.');
    if (this.wishlistOnly) {
      this.products = this.products.filter((p) => this.wishlistService.isWishlisted(p.id));
      this.totalElements = this.products.length;
      this.totalPages = this.products.length > 0 ? 1 : 0;
    }
    this.cdr.detectChanges();
  }

  isWishlisted(productId: number): boolean {
    return this.wishlistService.isWishlisted(productId);
  }

  getBrandName(brandId: number): string {
    return this.brandMap.get(brandId)?.brandName || `Brand #${brandId}`;
  }

  getCategoryName(categoryId: number): string {
    return this.categoryMap.get(categoryId)?.categoryName || `Category #${categoryId}`;
  }

  getStoreName(storeId: number): string {
    return this.storeMap.get(storeId)?.storeName || `Store #${storeId}`;
  }

  get selectedCityName(): string | null {
    return this.cityFilterEnabled ? this.locationService.activeCityFilter() : null;
  }

  clearCityFilter(): void {
    this.cityFilterEnabled = false;
    this.currentPage = 0;
    this.refreshCityScopedFacets(null);
    this.loadDealsPage();
  }

  clearStoreFilter(): void {
    this.selectedStoreId = null;
    this.currentPage = 0;
    this.loadDealsPage();
  }

  removeBrandFilter(brandId: number): void {
    this.selectedBrandIds = this.selectedBrandIds.filter((id) => id !== brandId);
    this.currentPage = 0;
    this.loadDealsPage();
  }

  removeCategoryFilter(categoryId: number): void {
    this.selectedCategoryIds = this.selectedCategoryIds.filter((id) => id !== categoryId);
    this.currentPage = 0;
    this.loadDealsPage();
  }

  get hasAnyActiveFilter(): boolean {
    return (
      this.selectedCityName !== null ||
      this.selectedStoreId !== null ||
      this.searchQuery.trim() !== '' ||
      this.wishlistOnly ||
      this.activeTab !== 'all' ||
      this.selectedCategoryIds.length > 0 ||
      this.selectedBrandIds.length > 0 ||
      this.minDiscountFilter > 0 ||
      this.sliderMaxPrice !== null ||
      this.selectedPriceLabel !== 'All' ||
      this.verifiedBrandOnly
    );
  }

  resetAllFilters() {
    this.selectedStoreId = null;
    this.searchQuery = '';
    this.wishlistOnly = false;
    this.activeTab = 'all';
    this.selectedCategoryIds = [];
    this.selectedBrandIds = [];
    this.minDiscountFilter = 0;
    this.sliderMaxPrice = null;
    this.verifiedBrandOnly = false;
    this.selectedMinPrice = null;
    this.selectedMaxPrice = null;
    this.selectedPriceLabel = 'All';
    this.selectedSort = 'relevance';
    this.selectedSortLabel = 'Sort By';
    this.currentPage = 0;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { wishlist: null },
      queryParamsHandling: 'merge',
    });
    this.loadDealsPage();
  }

  private formatTime(totalSeconds: number): string {
    if (totalSeconds <= 0) return '00 : 00 : 00';
    const days = Math.floor(totalSeconds / 86400);
    const hrs = Math.floor((totalSeconds % 86400) / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    const totalHrs = days * 24 + hrs;
    return `${this.pad(totalHrs)} : ${this.pad(mins)} : ${this.pad(secs)}`;
  }

  private pad(num: number): string {
    return num < 10 ? '0' + num : num.toString();
  }

  dealRoute(id: number, title?: string | null): string[] {
    return buildDealLinkSegments(id, title);
  }

  getTimeSegments(timerString: string | undefined): string[] {
    if (!timerString) return ['00', '00', '00'];
    return timerString.split(' : ');
  }
}
