import { ChangeDetectorRef, Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { catchError, combineLatest, forkJoin, map, of, switchMap } from 'rxjs';
import { Breadcrumb } from '../../components/breadcrumb/breadcrumb';
import { Navbar } from '../../components/navbar/navbar';
import { SkeletonLoaderComponent } from '../../components/skeleton-loader/skeleton-loader';
import { AuthService, SellerStorefrontResponse } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { WishlistService } from '../../services/wishlist.service';
import { CategoryVariantProfile, getCategoryVariantProfile } from '../../utils/category-variants.util';
import {
  buildDealLinkSegments,
  buildDealVariantUrl,
  decodeDealToken,
} from '../../utils/deal-url.util';
import {
  buildGoogleMapsEmbedUrl,
  extractPinFriendlyAddress,
  openGoogleMapsDirections,
  resolveMapEmbedQuery,
} from '../../utils/map-url.util';
import {
  BackendBrand,
  BackendCategory,
  BackendDeal,
  BackendProduct,
  BackendStore,
  DealService,
  ProductColorOption,
  ProductVariantOption,
} from '../../services/deal.service';

export interface VariantCardDisplay {
  option: string;
  price: number;
  originalPrice: number;
  discount: number;
  stock: number | null;
  status: 'available' | 'other_colors' | 'out_of_stock';
  alternateColorName?: string;
}

export interface DealProduct {
  id: number;
  name: string;
  description?: string | null;
  shortDescription?: string | null;
  productCode?: string | null;
  highlights?: string[];
  specifications?: Array<{ key: string; value: string }>;
  category: string;
  brand: string;
  sellerUserId?: number | null;
  storeName: string;
  storeAddress: string;
  storeCity: string;
  storePhone: string | null;
  storeTimings: string | null;
  storeDistance: string;
  storeRating: string;
  storeVerified?: boolean;
  price: number;
  originalPrice: number;
  discount: number;
  rating: number;
  reviewsCount: number;
  storeReviewsCount: number;
  couponCode: string;
  hasExplicitCouponCode?: boolean;
  images: string[];
  availableSizes: string[];
  availableColors?: ProductColorOption[];
  variants?: ProductVariantOption[];
  sizeStockMap: { [key: string]: number };
  totalStockLeft: number;
  totalInitialStock: number;
  hasTrackedStock?: boolean;
  hasExpiry?: boolean;
  stockStatusText: string;
  stockBadgeColor: string;
  storeLat: number;
  storeLng: number;
  googleMapsQuery?: string;
  directionsUrl?: string | null;
}

@Component({
  selector: 'app-deal-details',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, Breadcrumb, Navbar, SkeletonLoaderComponent],
  templateUrl: './deal-details.html',
  styleUrl: './deal-details.css',
})
export class DealDetails implements OnInit, OnDestroy {
  productsCatalog: { [key: number]: DealProduct } = {
    1: {
      id: 1,
      name: "Nike Revolution 6 Men's Running Shoes",
      category: "Men's Running Shoes",
      brand: "Nike Store",
      storeName: "Nike Exclusive Store - Indiranagar",
      storeAddress: "Shop No. 42, 100 Feet Road, Near Metro Station, Indiranagar, Bengaluru - 560038",
      storeCity: "Bengaluru",
      storePhone: "+91 98765 43210",
      storeTimings: "10:00 AM - 09:30 PM (Mon - Sun)",
      storeDistance: "1.2 km away",
      storeRating: "4.8 ★",
      price: 2099,
      originalPrice: 4695,
      discount: 55,
      rating: 4.4,
      reviewsCount: 2347,
      storeReviewsCount: 420,
      couponCode: "NIKE55OFF",
      images: ['/nike_shoe.png', '/nike_shoes.png', '/adidas_shoe.png', '/puma_shoe.png', '/skechers_shoe.png'],
      availableSizes: ['6', '7', '8', '9', '10', '11'],
      sizeStockMap: { '6': 1, '7': 0, '8': 2, '9': 1, '10': 0, '11': 0 },
      totalStockLeft: 4,
      totalInitialStock: 20,
      stockStatusText: "🔥 High Demand: Only 4 Units Left in Store!",
      stockBadgeColor: "urgent",
      storeLat: 12.9784,
      storeLng: 77.6408
    },
    2: {
      id: 2,
      name: "Adidas Ultraboost 22 Running Shoes",
      category: "Performance Running Shoes",
      brand: "Adidas Store",
      storeName: "Adidas Performance Hub - Koramangala",
      storeAddress: "Plot 15, 80 Feet Road, 4th Block, Koramangala, Bengaluru - 560034",
      storeCity: "Bengaluru",
      storePhone: "+91 98765 12345",
      storeTimings: "10:00 AM - 09:00 PM (Mon - Sun)",
      storeDistance: "2.5 km away",
      storeRating: "4.9 ★",
      price: 8999,
      originalPrice: 17999,
      discount: 50,
      rating: 4.6,
      reviewsCount: 1840,
      storeReviewsCount: 610,
      couponCode: "ADI50OFF",
      images: ['/adidas_shoe.png', '/adidas_shoes.png', '/nike_shoe.png', '/puma_shoe.png'],
      availableSizes: ['7', '8', '9', '10'],
      sizeStockMap: { '7': 2, '8': 3, '9': 1, '10': 1 },
      totalStockLeft: 7,
      totalInitialStock: 25,
      stockStatusText: "⚡ Hot Deal: 7 Units Left in Store!",
      stockBadgeColor: "medium",
      storeLat: 12.9352,
      storeLng: 77.6245
    },
    3: {
      id: 3,
      name: "Puma Smashic v2 Sneakers",
      category: "Casual Lifestyle Sneakers",
      brand: "Puma Store",
      storeName: "Puma Flagship Store - MG Road",
      storeAddress: "Shop 101, MG Road Promenade, Near Trinity Metro, Bengaluru - 560001",
      storeCity: "Bengaluru",
      storePhone: "+91 98765 67890",
      storeTimings: "10:30 AM - 09:30 PM (Mon - Sun)",
      storeDistance: "3.1 km away",
      storeRating: "4.7 ★",
      price: 1599,
      originalPrice: 3999,
      discount: 60,
      rating: 4.3,
      reviewsCount: 950,
      storeReviewsCount: 310,
      couponCode: "PUMA60OFF",
      images: ['/puma_shoe.png', '/nike_shoe.png', '/adidas_shoe.png', '/skechers_shoe.png'],
      availableSizes: ['6', '7', '8', '9', '10'],
      sizeStockMap: { '6': 0, '7': 1, '8': 1, '9': 0, '10': 0 },
      totalStockLeft: 2,
      totalInitialStock: 15,
      stockStatusText: "⚠️ Extremely Low Stock: Only 2 Units Left!",
      stockBadgeColor: "urgent",
      storeLat: 12.9756,
      storeLng: 77.6066
    },
    4: {
      id: 4,
      name: "Skechers Go Run Consistent Sneakers",
      category: "Cushioned Walking & Running Shoes",
      brand: "Skechers Store",
      storeName: "Skechers Outlet - Commercial Street",
      storeAddress: "Building 88, Commercial Street, Tasker Town, Bengaluru - 560001",
      storeCity: "Bengaluru",
      storePhone: "+91 98765 99999",
      storeTimings: "10:00 AM - 09:00 PM (Mon - Sun)",
      storeDistance: "4.0 km away",
      storeRating: "4.6 ★",
      price: 2699,
      originalPrice: 5999,
      discount: 55,
      rating: 4.3,
      reviewsCount: 780,
      storeReviewsCount: 250,
      couponCode: "SKECH55OFF",
      images: ['/skechers_shoe.png', '/nike_shoes.png', '/puma_shoe.png', '/adidas_shoe.png'],
      availableSizes: ['6', '7', '8', '9', '10', '11'],
      sizeStockMap: { '6': 2, '7': 2, '8': 3, '9': 1, '10': 1, '11': 0 },
      totalStockLeft: 9,
      totalInitialStock: 30,
      stockStatusText: "✅ In Stock: 9 Units Available in Store",
      stockBadgeColor: "normal",
      storeLat: 12.9822,
      storeLng: 77.6083
    }
  };

  isLoading: boolean = true;
  loadedBackendDealId: number | null = null;
  currentProduct: DealProduct = this.productsCatalog[1];
  currentImgIndex = 0;
  secondsLeft = 8076;
  timerInterval: any;

  selectedSize = '';
  selectedColor = '';

  readonly defaultFallbackColors: ProductColorOption[] = [
    { name: 'Black/White', hex: '#1e293b' },
    { name: 'Light Grey', hex: '#cbd5e1' },
    { name: 'Royal Blue', hex: '#2563eb' },
    { name: 'Pure White', hex: '#ffffff' },
    { name: 'Olive Green', hex: '#15803d' },
  ];

  readonly wishlistService = inject(WishlistService);
  private authService = inject(AuthService);
  private toast = inject(ToastService);

  nearbyBackendDeals: Array<{
    id: number;
    title: string;
    image: string;
    price: number;
    originalPrice: number;
    discount: number;
    storeName: string;
  }> = [];

  mapEmbedUrl: SafeResourceUrl | null = null;
  showCouponModal = false;
  codeCopied = false;
  activeTab = 'overview';

  get isWishlisted(): boolean {
    return this.wishlistService.isWishlisted(this.currentProduct.id);
  }

  private activeRequestedDealId: number | null = null;
  private currentUrlCode: string = '';
  private sizeScrollContainerEl?: HTMLElement;
  hasSizeOverflow = false;
  atSizeScrollEnd = false;

  @ViewChild('sizeScrollContainer')
  set sizeScrollContainer(ref: ElementRef<HTMLElement> | undefined) {
    this.sizeScrollContainerEl = ref?.nativeElement;
    if (this.sizeScrollContainerEl) {
      setTimeout(() => this.updateSizeScrollArrows(), 0);
    } else {
      this.hasSizeOverflow = false;
      this.atSizeScrollEnd = false;
    }
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.updateSizeScrollArrows();
  }

  updateSizeScrollArrows(): void {
    const el = this.sizeScrollContainerEl;
    if (!el) {
      this.hasSizeOverflow = false;
      this.atSizeScrollEnd = false;
      return;
    }
    this.hasSizeOverflow = el.scrollWidth > el.clientWidth + 4;
    this.atSizeScrollEnd = this.hasSizeOverflow && el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    this.cdr.detectChanges();
  }

  scrollSizesNext(): void {
    const el = this.sizeScrollContainerEl;
    if (!el) return;
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 4) {
      el.scrollTo({ left: 0, behavior: 'smooth' });
    } else {
      el.scrollBy({ left: 180, behavior: 'smooth' });
    }
    setTimeout(() => this.updateSizeScrollArrows(), 240);
  }

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private sanitizer: DomSanitizer,
    private dealService: DealService,
    private cdr: ChangeDetectorRef
  ) {}

  dealRoute(id: number, title?: string | null): string[] {
    return buildDealLinkSegments(id, title);
  }

  ngOnInit() {
    combineLatest([this.route.paramMap, this.route.queryParamMap]).subscribe(([params, queryParams]) => {
      this.currentUrlCode = (params.get('code') || queryParams.get('id') || '').trim();
      const dealId = decodeDealToken(this.currentUrlCode) || 1;
      if (dealId !== this.activeRequestedDealId) {
        this.activeRequestedDealId = dealId;
        this.loadDealFromBackend(dealId);
      } else if (!this.isLoading) {
        const qColor = queryParams.get('color')?.trim();
        const qSize = queryParams.get('size')?.trim();
        if (qColor) {
          const matchedColor = this.availableColors.find(
            (c) => c.name.toLowerCase() === qColor.toLowerCase()
          )?.name;
          if (matchedColor && matchedColor !== this.selectedColor) {
            this.selectedColor = matchedColor;
            this.currentImgIndex = 0;
          }
        }
        this.ensureValidSizeForSelectedColor(qSize || undefined);
      }
    });

    this.timerInterval = setInterval(() => {
      if (this.secondsLeft > 0) {
        this.secondsLeft--;
        this.cdr.detectChanges();
      }
    }, 1000);
  }

  private loadDealFromBackend(dealId: number): void {
    this.isLoading = true;
    this.dealService.getDealById(dealId).subscribe({
      next: (deal) => {
        this.loadedBackendDealId = deal.dealId;
        this.dealService.recordDealView(deal.dealId).subscribe({ error: () => {} });

        forkJoin({
          product: this.dealService.getProductById(deal.productId).pipe(catchError(() => of(null as BackendProduct | null))),
          store: this.dealService.getStoreById(deal.storeId).pipe(catchError(() => of(null as BackendStore | null))),
          brands: this.dealService.getBrands().pipe(catchError(() => of([] as BackendBrand[]))),
          categories: this.dealService.getCategories().pipe(catchError(() => of([] as BackendCategory[]))),
          stores: this.dealService.getStores().pipe(catchError(() => of([] as BackendStore[]))),
          relatedRes: this.dealService
            .getDealsPaged({ dealStatus: 'ACTIVE', page: 0, size: 6 })
            .pipe(catchError(() => of({ content: [] as BackendDeal[] }))),
        })
          .pipe(
            switchMap((data) => {
              const sellerUserId = data.store?.createdBy ?? deal.createdBy ?? null;
              const sf$ = sellerUserId
                ? this.authService
                    .getSellerStorefront(sellerUserId)
                    .pipe(catchError(() => of(null as SellerStorefrontResponse | null)))
                : of(null as SellerStorefrontResponse | null);
              return sf$.pipe(map((storefront) => ({ ...data, sellerUserId, storefront })));
            })
          )
          .subscribe({
            next: ({ product, store, brands, categories, stores, relatedRes, sellerUserId, storefront }) => {
              const brandObj = product ? brands.find((b) => b.brandId === product.brandId) : undefined;
              const catObj = product ? categories.find((c) => c.categoryId === product.categoryId) : undefined;
              const storeMap = new Map(stores.map((s) => [s.storeId, s.storeName]));
              const orig = Number(deal.originalPrice) || 0;
              const disc = Number(deal.discountedPrice) || 0;
              const discountPct =
                deal.discountPercentage != null
                  ? Math.round(Number(deal.discountPercentage))
                  : orig > 0
                    ? Math.max(0, Math.round(((orig - disc) / orig) * 100))
                    : 0;

              const mergedImages = [
                deal.dealImageUrl,
                product?.productImage,
                ...(product?.galleryImages || []),
              ].filter((x): x is string => Boolean(x && x.trim()));
              const imgs = Array.from(new Set(mergedImages));

              const productVariants = (product?.variants || []).map((v) => ({ ...v }));
              const productSizes = this.buildAvailableSizes(product, productVariants);
              const productColors = this.buildAvailableColors(product, productVariants);
              const { sizeStockMap, totalStockLeft, hasTrackedStock } = this.computeStockBreakdown(
                productSizes,
                productColors,
                productVariants
              );

              const resolvedStoreName = storefront?.businessName || store?.storeName || 'Partner Store';
              const resolvedCity = [storefront?.city || store?.city, storefront?.state || store?.state]
                .filter(Boolean)
                .join(', ');
              const resolvedAddr =
                [
                  storefront?.address,
                  storefront?.city || store?.city,
                  storefront?.state || store?.state,
                  storefront?.pincode,
                ]
                  .filter(Boolean)
                  .join(', ') ||
                store?.description ||
                'Visit store counter to inspect product and redeem this offer.';
              const resolvedPhone = (storefront?.customerContact || store?.supportPhone || '').trim() || null;
              const resolvedTimings = (storefront?.timings || '').trim() || null;
              const resolvedMapsQuery = resolveMapEmbedQuery(storefront?.googleMapsUrl, [
                extractPinFriendlyAddress(storefront?.address),
                storefront?.city || store?.city,
                storefront?.state || store?.state,
                storefront?.pincode,
                'India',
              ]);

              const parsedHighlights = deal.additionalOffer
                ? deal.additionalOffer.split(' • ').map((s) => s.trim()).filter(Boolean)
                : [];
              const specRows = product?.specifications
                ? Object.entries(product.specifications)
                    .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
                    .map(([key, val]) => ({ key, value: String(val) }))
                : [];

              this.nearbyBackendDeals = (relatedRes?.content || [])
                .filter((d) => d.dealId !== deal.dealId)
                .slice(0, 4)
                .map((d) => {
                  const relOrig = Number(d.originalPrice) || 0;
                  const relDisc = Number(d.discountedPrice) || 0;
                  const relPct =
                    d.discountPercentage != null
                      ? Math.round(Number(d.discountPercentage))
                      : relOrig > 0
                        ? Math.max(0, Math.round(((relOrig - relDisc) / relOrig) * 100))
                        : 0;
                  return {
                    id: d.dealId,
                    title: d.dealTitle,
                    image: d.dealImageUrl || '/nike_shoe.png',
                    price: relDisc,
                    originalPrice: relOrig,
                    discount: relPct,
                    storeName: storeMap.get(d.storeId) || 'Partner Store',
                  };
                });

              const explicitCoupon = (deal.couponCode || '').trim();

              this.currentProduct = {
                id: deal.dealId,
                name: deal.dealTitle,
                description: deal.dealDescription || product?.description || null,
                shortDescription: deal.couponDescription || product?.shortDescription || null,
                productCode: product?.productCode || null,
                highlights: parsedHighlights,
                specifications: specRows,
                category: catObj?.categoryName || 'Flash Deals',
                brand: brandObj?.brandName || resolvedStoreName,
                sellerUserId,
                storeName: resolvedStoreName,
                storeAddress: resolvedAddr,
                storeCity: resolvedCity || store?.storeType || 'India',
                storePhone: resolvedPhone,
                storeTimings: resolvedTimings,
                storeDistance: storefront?.verified || store?.verified ? 'Verified Partner Store' : 'Partner Store',
                storeRating: storefront?.verified || store?.verified ? 'Verified' : '',
                storeVerified: Boolean(storefront?.verified ?? store?.verified),
                price: disc,
                originalPrice: orig,
                discount: discountPct,
                rating: 4.6,
                reviewsCount: Number(deal.impressionsCount ?? 0),
                storeReviewsCount: Number(deal.clicksCount ?? 0),
                couponCode: explicitCoupon || 'IN-STORE OFFER',
                hasExplicitCouponCode: Boolean(explicitCoupon),
                images: imgs,
                availableSizes: productSizes,
                availableColors: productColors,
                variants: productVariants,
                sizeStockMap,
                totalStockLeft: hasTrackedStock ? totalStockLeft : 0,
                totalInitialStock: hasTrackedStock ? Math.max(totalStockLeft, 20) : 0,
                hasTrackedStock,
                hasExpiry: Boolean(deal.endDate),
                stockStatusText: hasTrackedStock
                  ? totalStockLeft <= 5
                    ? `⚠️ Limited Stock: Only ${totalStockLeft} Units Left`
                    : `✅ In Stock: ${totalStockLeft} Units Available`
                  : '✅ Available In-Store',
                stockBadgeColor: hasTrackedStock && totalStockLeft <= 5 ? 'urgent' : 'normal',
                storeLat: 12.9784,
                storeLng: 77.6408,
                googleMapsQuery: resolvedMapsQuery,
                directionsUrl: storefront?.googleMapsUrl?.trim() || null,
              };

            this.secondsLeft = deal.endDate
              ? Math.max(0, Math.floor((new Date(deal.endDate).getTime() - Date.now()) / 1000))
              : 0;
            this.currentImgIndex = 0;
            const qColor = this.route.snapshot.queryParamMap.get('color')?.trim();
            const qSize = this.route.snapshot.queryParamMap.get('size')?.trim();
            const matchedColor = qColor
              ? productColors.find((c) => c.name.toLowerCase() === qColor.toLowerCase())?.name
              : undefined;
            const matchedSize = qSize
              ? productSizes.find((s) => s.toLowerCase() === qSize.toLowerCase())
              : undefined;
            this.selectedColor = matchedColor || productColors[0]?.name || '';
            this.selectedSize = matchedSize || productSizes.find((s) => (sizeStockMap[s] ?? 1) > 0) || productSizes[0] || '';
            this.ensureValidSizeForSelectedColor(matchedSize);
            this.updateMapUrl();
            this.syncVariantUrl();
            this.isLoading = false;
            this.cdr.detectChanges();
            setTimeout(() => this.updateSizeScrollArrows(), 50);
          },
          error: () => {
            this.isLoading = false;
            this.cdr.detectChanges();
          },
        });
      },
      error: () => {
        this.loadedBackendDealId = null;
        const fallback = this.productsCatalog[dealId] || this.productsCatalog[1];
        this.currentProduct = {
          ...fallback,
          availableColors: fallback.availableColors || this.defaultFallbackColors,
          variants: fallback.variants || [],
          hasTrackedStock: true,
        };
        this.currentImgIndex = 0;
        const qColor = this.route.snapshot.queryParamMap.get('color')?.trim();
        const qSize = this.route.snapshot.queryParamMap.get('size')?.trim();
        const matchedColor = qColor
          ? (this.currentProduct.availableColors || []).find((c) => c.name.toLowerCase() === qColor.toLowerCase())?.name
          : undefined;
        const matchedSize = qSize
          ? this.currentProduct.availableSizes.find((s) => s.toLowerCase() === qSize.toLowerCase())
          : undefined;
        this.selectedColor = matchedColor || this.currentProduct.availableColors?.[0]?.name || '';
        this.selectedSize = matchedSize || this.currentProduct.availableSizes[0] || '';
        this.ensureValidSizeForSelectedColor(matchedSize);
        this.updateMapUrl();
        this.syncVariantUrl();
        this.isLoading = false;
        this.cdr.detectChanges();
        setTimeout(() => this.updateSizeScrollArrows(), 50);
      },
    });
  }

  private buildAvailableSizes(product: BackendProduct | null, variants: ProductVariantOption[]): string[] {
    const merged: string[] = [];
    const seen = new Set<string>();
    const addSize = (raw?: string | null) => {
      const clean = raw?.trim();
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        merged.push(clean);
      }
    };
    for (const s of product?.availableSizes || []) addSize(s);
    for (const c of product?.availableColors || []) {
      for (const s of c.availableSizes || []) addSize(s);
    }
    for (const v of variants) addSize(v.size);
    return merged;
  }

  private buildAvailableColors(product: BackendProduct | null, variants: ProductVariantOption[]): ProductColorOption[] {
    const merged: ProductColorOption[] = [];
    const seen = new Set<string>();
    const addColor = (raw?: Partial<ProductColorOption> | null) => {
      const name = raw?.name?.trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        const gallery = Array.from(
          new Set(
            [raw?.imageUrl, ...(raw?.galleryImages || [])].filter(
              (u): u is string => Boolean(u && u.trim())
            )
          )
        );
        const colorSizes = Array.from(
          new Set((raw?.availableSizes || []).map((s) => s.trim()).filter(Boolean))
        );
        merged.push({
          name,
          hex: raw?.hex?.trim() || '#1e293b',
          imageUrl: gallery[0] || null,
          galleryImages: gallery,
          availableSizes: colorSizes,
        });
      }
    };
    for (const c of product?.availableColors || []) addColor(c);
    for (const v of variants) {
      if (v.color?.trim()) {
        addColor({ name: v.color, imageUrl: v.imageUrl });
      }
    }
    return merged;
  }

  private computeStockBreakdown(
    sizes: string[],
    colors: ProductColorOption[],
    variants: ProductVariantOption[]
  ): { sizeStockMap: { [key: string]: number }; totalStockLeft: number; hasTrackedStock: boolean } {
    const hasTrackedStock = variants.some((v) => v.stock !== null && v.stock !== undefined);
    const sizeStockMap: { [key: string]: number } = {};
    if (!hasTrackedStock) {
      for (const s of sizes) sizeStockMap[s] = 1;
      return { sizeStockMap, totalStockLeft: 0, hasTrackedStock: false };
    }

    for (const s of sizes) {
      const sumForSize = variants
        .filter((v) => (v.size || '').trim().toLowerCase() === s.toLowerCase())
        .reduce((acc, v) => acc + Math.max(0, Number(v.stock ?? 0)), 0);
      sizeStockMap[s] = sumForSize;
    }

    const totalStockLeft = variants.reduce((acc, v) => acc + Math.max(0, Number(v.stock ?? 0)), 0);
    return { sizeStockMap, totalStockLeft, hasTrackedStock: true };
  }

  ngOnDestroy() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }
  }

  updateMapUrl() {
    if (this.currentProduct.googleMapsQuery) {
      this.mapEmbedUrl = buildGoogleMapsEmbedUrl(this.sanitizer, this.currentProduct.googleMapsQuery);
      return;
    }
    const embedUrl = `https://maps.google.com/maps?q=${this.currentProduct.storeLat},${this.currentProduct.storeLng}&z=16&output=embed`;
    this.mapEmbedUrl = this.sanitizer.bypassSecurityTrustResourceUrl(embedUrl);
  }

  get displayImages(): string[] {
    const selColorLower = this.selectedColor.trim().toLowerCase();
    const colorObj = selColorLower
      ? this.availableColors.find((c) => c.name.toLowerCase() === selColorLower)
      : undefined;

    if (colorObj) {
      const colorImgs = Array.from(
        new Set(
          [
            colorObj.imageUrl,
            ...(colorObj.galleryImages || []),
            this.matchedVariant?.imageUrl,
          ].filter((u): u is string => Boolean(u && u.trim()))
        )
      );
      if (colorImgs.length > 0) {
        return colorImgs;
      }
    }

    const otherColorOnlyUrls = new Set<string>();
    for (const c of this.availableColors) {
      if (c.name.toLowerCase() === selColorLower) continue;
      if (c.imageUrl) otherColorOnlyUrls.add(c.imageUrl);
      for (const u of c.galleryImages || []) {
        if (u) otherColorOnlyUrls.add(u);
      }
    }

    const shared = this.currentProduct.images.filter((u) => !otherColorOnlyUrls.has(u));
    return shared.length > 0 ? shared : this.currentProduct.images;
  }

  get selectedImage(): string {
    const list = this.displayImages;
    return list[this.currentImgIndex] || list[0] || '';
  }

  get activeVariants(): ProductVariantOption[] {
    return this.currentProduct.variants || [];
  }

  get availableColors(): ProductColorOption[] {
    return this.currentProduct.availableColors || [];
  }

  get categoryVariantProfile(): CategoryVariantProfile {
    return getCategoryVariantProfile(this.currentProduct.category);
  }

  get matchedVariant(): ProductVariantOption | null {
    const variants = this.activeVariants;
    if (variants.length === 0) return null;

    const selSize = this.selectedSize.trim().toLowerCase();
    const selColor = this.selectedColor.trim().toLowerCase();

    return (
      variants.find(
        (v) =>
          (!selSize || (v.size || '').trim().toLowerCase() === selSize) &&
          (!selColor || (v.color || '').trim().toLowerCase() === selColor)
      ) ||
      variants.find((v) => selColor && (v.color || '').trim().toLowerCase() === selColor && !v.size) ||
      variants.find((v) => selSize && (v.size || '').trim().toLowerCase() === selSize && !v.color) ||
      null
    );
  }

  get effectivePrice(): number {
    const variantPrice = this.matchedVariant?.price;
    return variantPrice !== null && variantPrice !== undefined ? Number(variantPrice) : this.currentProduct.price;
  }

  get effectiveOriginalPrice(): number {
    const variantOrig = this.matchedVariant?.originalPrice;
    return variantOrig !== null && variantOrig !== undefined && Number(variantOrig) > 0
      ? Number(variantOrig)
      : this.currentProduct.originalPrice;
  }

  get effectiveDiscount(): number {
    const orig = this.effectiveOriginalPrice;
    const eff = this.effectivePrice;
    if (orig > 0 && eff < orig) {
      return Math.round(((orig - eff) / orig) * 100);
    }
    return this.currentProduct.discount;
  }

  get effectiveSavings(): number {
    return Math.max(0, this.effectiveOriginalPrice - this.effectivePrice);
  }

  get displayProductTitle(): string {
    const parts: string[] = [];
    if (this.selectedColor) parts.push(this.selectedColor);
    if (this.selectedSize) parts.push(this.selectedSize);
    return parts.length > 0 ? `${this.currentProduct.name} (${parts.join(', ')})` : this.currentProduct.name;
  }

  private getExplicitSizesForColor(colorName: string): string[] | null {
    const lower = colorName.trim().toLowerCase();
    if (!lower) return null;
    const colorObj = this.availableColors.find((c) => c.name.trim().toLowerCase() === lower);
    if (colorObj?.availableSizes && colorObj.availableSizes.length > 0) {
      return colorObj.availableSizes.map((s) => s.trim()).filter(Boolean);
    }
    const variantSizes = this.activeVariants
      .filter((v) => (v.color || '').trim().toLowerCase() === lower && (v.size || '').trim())
      .map((v) => (v.size || '').trim());
    if (variantSizes.length > 0) {
      return Array.from(new Set(variantSizes));
    }
    return null;
  }

  private findAlternateColorForSize(optLower: string, excludeColorLower: string): string | undefined {
    for (const c of this.availableColors) {
      const cLower = c.name.trim().toLowerCase();
      if (!cLower || cLower === excludeColorLower) continue;

      const cVariants = this.activeVariants.filter((v) => (v.color || '').trim().toLowerCase() === cLower);
      const exactV = cVariants.find((v) => (v.size || '').trim().toLowerCase() === optLower);
      if (exactV) {
        if (exactV.stock === null || exactV.stock === undefined || Number(exactV.stock) > 0) {
          return c.name;
        }
        continue;
      }

      if (c.availableSizes && c.availableSizes.length > 0) {
        if (c.availableSizes.some((s) => s.trim().toLowerCase() === optLower)) {
          return c.name;
        }
      } else if (cVariants.length === 0) {
        return c.name;
      }
    }
    return undefined;
  }

  private ensureValidSizeForSelectedColor(preferSize?: string): void {
    const cards = this.variantDisplayCards;
    if (cards.length === 0) return;
    const requested = (preferSize || this.selectedSize || '').trim().toLowerCase();
    const exactMatch = requested
      ? cards.find((c) => c.option.toLowerCase() === requested && c.status === 'available')
      : undefined;
    if (exactMatch) {
      this.selectedSize = exactMatch.option;
      return;
    }
    const firstAvailable = cards.find((c) => c.status === 'available');
    this.selectedSize = firstAvailable ? firstAvailable.option : cards[0].option;
  }

  get primaryVariantCards(): VariantCardDisplay[] {
    const all = this.variantDisplayCards;
    const forSelectedColor = all.filter((c) => c.status !== 'other_colors');
    return forSelectedColor.length > 0 ? forSelectedColor : all;
  }

  get otherColorVariantCards(): VariantCardDisplay[] {
    const primarySet = new Set(this.primaryVariantCards.map((c) => c.option.toLowerCase()));
    return this.variantDisplayCards.filter((c) => !primarySet.has(c.option.toLowerCase()));
  }

  getColorHex(colorName?: string | null): string {
    const lower = (colorName || '').trim().toLowerCase();
    if (!lower) return '#64748b';
    return this.availableColors.find((c) => c.name.trim().toLowerCase() === lower)?.hex || '#64748b';
  }

  get variantDisplayCards(): VariantCardDisplay[] {
    const options = this.currentProduct.availableSizes || [];
    if (options.length === 0) return [];

    const variants = this.activeVariants;
    const selColor = this.selectedColor.trim().toLowerCase();
    const selectedColorSizes = selColor ? this.getExplicitSizesForColor(this.selectedColor) : null;

    return options.map((opt) => {
      const optLower = opt.toLowerCase();
      const matchingByOption = variants.filter(
        (v) => (v.size || '').trim().toLowerCase() === optLower
      );
      const exact = selColor
        ? matchingByOption.find((v) => (v.color || '').trim().toLowerCase() === selColor)
        : matchingByOption[0];
      const anyColorMatch = matchingByOption[0];
      const altInStockColor = selColor ? this.findAlternateColorForSize(optLower, selColor) : undefined;

      const rowForPrice = exact || anyColorMatch;
      const price =
        rowForPrice?.price !== null && rowForPrice?.price !== undefined
          ? Number(rowForPrice.price)
          : this.currentProduct.price;
      const originalPrice =
        rowForPrice?.originalPrice !== null &&
        rowForPrice?.originalPrice !== undefined &&
        Number(rowForPrice.originalPrice) > 0
          ? Number(rowForPrice.originalPrice)
          : this.currentProduct.originalPrice;
      const discount =
        originalPrice > 0 && price < originalPrice
          ? Math.round(((originalPrice - price) / originalPrice) * 100)
          : this.currentProduct.discount;

      let status: VariantCardDisplay['status'] = 'available';
      let stock: number | null = exact?.stock ?? null;

      if (selColor && selectedColorSizes !== null) {
        const includedInSelectedColor = selectedColorSizes.some((s) => s.toLowerCase() === optLower);
        if (!includedInSelectedColor) {
          status = altInStockColor ? 'other_colors' : 'out_of_stock';
          stock = null;
        } else if (exact && exact.stock !== null && exact.stock !== undefined && Number(exact.stock) <= 0) {
          status = altInStockColor ? 'other_colors' : 'out_of_stock';
          stock = 0;
        }
      } else if (matchingByOption.length > 0) {
        if (selColor) {
          if (!exact) {
            status = altInStockColor ? 'other_colors' : 'out_of_stock';
          } else if (exact.stock !== null && exact.stock !== undefined && Number(exact.stock) <= 0) {
            status = altInStockColor ? 'other_colors' : 'out_of_stock';
            stock = 0;
          }
        } else {
          const allZero = matchingByOption.every(
            (v) => v.stock !== null && v.stock !== undefined && Number(v.stock) <= 0
          );
          if (allZero) {
            status = 'out_of_stock';
            stock = 0;
          }
        }
      }

      return {
        option: opt,
        price,
        originalPrice,
        discount,
        stock,
        status,
        alternateColorName: altInStockColor,
      };
    });
  }

  onVariantCardClick(card: VariantCardDisplay): void {
    if (card.status === 'other_colors' && card.alternateColorName) {
      this.selectedColor = card.alternateColorName;
    }
    this.selectSize(card.option);
  }

  get featureHighlightCards(): Array<{ icon: string; title: string; subtitle: string }> {
    if (!this.currentProduct.highlights || this.currentProduct.highlights.length === 0) {
      return [];
    }
    return this.currentProduct.highlights.slice(0, 4).map((h, i) => ({
      icon: i === 0 ? 'verified' : i === 1 ? 'bolt' : i === 2 ? 'shield' : 'local_offer',
      title: h,
      subtitle: this.currentProduct.brand,
    }));
  }

  scrollToSpecs(): void {
    this.activeTab = 'specifications';
    if (typeof document !== 'undefined') {
      document.getElementById('product-details-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  shareDeal(): void {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator
        .share({
          title: this.displayProductTitle,
          text: `Check out ${this.displayProductTitle} (${this.effectiveDiscount}% OFF) on FlashDeals!`,
          url: shareUrl,
        })
        .catch(() => {});
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard && shareUrl) {
      navigator.clipboard.writeText(shareUrl);
      this.toast.success('Deal link copied to clipboard!');
    }
  }

  getSizeStock(size: string): number | null {
    if (!this.currentProduct.hasTrackedStock) {
      return null;
    }
    const variants = this.activeVariants;
    if (variants.length > 0 && this.selectedColor) {
      const exact = variants.find(
        (v) =>
          (v.size || '').trim().toLowerCase() === size.toLowerCase() &&
          (v.color || '').trim().toLowerCase() === this.selectedColor.toLowerCase()
      );
      if (exact && exact.stock !== null && exact.stock !== undefined) {
        return Math.max(0, Number(exact.stock));
      }
    }
    return this.currentProduct.sizeStockMap[size] ?? null;
  }

  isColorInStock(colorName: string): boolean {
    if (!this.currentProduct.hasTrackedStock) return true;
    const matches = this.activeVariants.filter(
      (v) => (v.color || '').trim().toLowerCase() === colorName.toLowerCase()
    );
    if (matches.length === 0) return true;
    return matches.some((v) => (v.stock ?? 1) > 0);
  }

  get currentSizeStock(): number | null {
    if (!this.selectedSize) return null;
    return this.getSizeStock(this.selectedSize);
  }

  get currentVariantStock(): number | null {
    if (!this.currentProduct.hasTrackedStock) return null;
    if (this.matchedVariant && this.matchedVariant.stock !== null && this.matchedVariant.stock !== undefined) {
      return Math.max(0, Number(this.matchedVariant.stock));
    }
    return this.currentSizeStock;
  }

  get stockPercentage(): number {
    if (!this.currentProduct.totalInitialStock) return 100;
    return Math.min(100, Math.round((this.currentProduct.totalStockLeft / this.currentProduct.totalInitialStock) * 100));
  }

  prevImg() {
    const list = this.displayImages;
    if (list.length <= 1) return;
    if (this.currentImgIndex > 0) {
      this.currentImgIndex--;
    } else {
      this.currentImgIndex = list.length - 1;
    }
  }

  nextImg() {
    const list = this.displayImages;
    if (list.length <= 1) return;
    if (this.currentImgIndex < list.length - 1) {
      this.currentImgIndex++;
    } else {
      this.currentImgIndex = 0;
    }
  }

  selectImg(index: number) {
    this.currentImgIndex = index;
  }

  selectSize(size: string) {
    this.selectedSize = size;
    const variantImg = this.matchedVariant?.imageUrl;
    if (variantImg) {
      const idx = this.displayImages.indexOf(variantImg);
      if (idx >= 0) {
        this.currentImgIndex = idx;
      }
    }
    this.syncVariantUrl();
  }

  selectColor(colorName: string) {
    this.selectedColor = colorName;
    this.currentImgIndex = 0;
    this.ensureValidSizeForSelectedColor();
    this.syncVariantUrl();
    setTimeout(() => this.updateSizeScrollArrows(), 0);
  }

  private syncVariantUrl(): void {
    const dealId = this.currentProduct?.id;
    if (!dealId) return;
    const { segments, queryParams } = buildDealVariantUrl(dealId, {
      title: this.currentProduct.name,
      brand: this.currentProduct.brand,
      color: this.selectedColor,
      size: this.selectedSize,
    });
    this.router.navigate(segments, {
      queryParams,
      replaceUrl: true,
    });
  }

  toggleWishlist(event?: Event) {
    event?.preventDefault();
    event?.stopPropagation();
    const added = this.wishlistService.toggle(this.currentProduct.id);
    this.toast.success(added ? 'Saved to your wishlist!' : 'Removed from wishlist.');
    this.cdr.detectChanges();
  }

  toggleWishlistById(dealId: number, event: Event) {
    event.preventDefault();
    event.stopPropagation();
    const added = this.wishlistService.toggle(dealId);
    this.toast.success(added ? 'Saved to your wishlist!' : 'Removed from wishlist.');
    this.cdr.detectChanges();
  }

  isDealWishlisted(dealId: number): boolean {
    return this.wishlistService.isWishlisted(dealId);
  }

  claimCoupon() {
    this.showCouponModal = true;
    this.codeCopied = false;
    if (this.loadedBackendDealId !== null) {
      this.dealService.recordDealClick(this.loadedBackendDealId).subscribe({ error: () => {} });
    }
  }

  copyCouponCode() {
    navigator.clipboard.writeText(this.currentProduct.couponCode);
    this.codeCopied = true;
    setTimeout(() => {
      this.codeCopied = false;
    }, 3000);
  }

  closeCouponModal() {
    this.showCouponModal = false;
  }

  openDirections() {
    openGoogleMapsDirections(
      this.currentProduct.directionsUrl,
      this.currentProduct.googleMapsQuery || this.currentProduct.storeAddress
    );
  }

  callStore() {
    if (!this.currentProduct.storePhone) {
      this.toast.info('Store phone number is not available.');
      return;
    }
    window.location.href = `tel:${this.currentProduct.storePhone}`;
  }

  whatsappStore() {
    if (!this.currentProduct.storePhone) {
      this.toast.info('Store WhatsApp number is not available.');
      return;
    }
    const variantDetails: string[] = [];
    if (this.selectedColor) variantDetails.push(`Colour: ${this.selectedColor}`);
    if (this.selectedSize) variantDetails.push(`${this.categoryVariantProfile.matrixColumnLabel}: ${this.selectedSize}`);
    const variantSuffix = variantDetails.length > 0 ? ` (${variantDetails.join(', ')})` : '';
    const digits = this.currentProduct.storePhone.replace(/[^0-9]/g, '');
    if (digits.length < 10) {
      this.toast.info('Valid store WhatsApp number is not available.');
      return;
    }
    const waTarget = digits.length === 10 ? `91${digits}` : digits;
    const msg = encodeURIComponent(
      `Hi! I am interested in ${this.currentProduct.name}${variantSuffix} (${this.effectiveDiscount}% OFF) listed on FlashDeals. Is it currently available in store?`
    );
    window.open(`https://wa.me/${waTarget}?text=${msg}`, '_blank');
  }

  getDays(): string {
    const days = Math.floor(this.secondsLeft / 86400);
    return days.toString().padStart(2, '0');
  }

  getHrs(): string {
    const hrs = Math.floor((this.secondsLeft % 86400) / 3600);
    return hrs.toString().padStart(2, '0');
  }

  getMins(): string {
    const mins = Math.floor((this.secondsLeft % 3600) / 60);
    return mins.toString().padStart(2, '0');
  }

  getSecs(): string {
    const secs = this.secondsLeft % 60;
    return secs.toString().padStart(2, '0');
  }
}
