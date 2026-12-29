import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { catchError, forkJoin, of } from 'rxjs';
import { Navbar } from '../../components/navbar/navbar';
import { MainSidebar } from '../../components/main-sidebar/main-sidebar';
import { SkeletonLoaderComponent } from '../../components/skeleton-loader/skeleton-loader';
import { AuthService, SellerStorefrontResponse } from '../../services/auth.service';
import {
  buildGoogleMapsEmbedUrl,
  extractPinFriendlyAddress,
  openGoogleMapsDirections,
  resolveMapEmbedQuery,
} from '../../utils/map-url.util';
import { buildDealLinkSegments } from '../../utils/deal-url.util';
import {
  BackendCategory,
  BackendDeal,
  BackendProduct,
  BackendStore,
  DealService,
} from '../../services/deal.service';

export interface StoreDeal {
  id: number;
  title: string;
  category: string;
  originalPrice: number;
  discountPrice: number;
  discountPercent: string;
  couponCode: string;
  expiresIn: string;
  image: string;
  unitsLeft: number;
}

export interface StoreDetailData {
  id: number;
  name: string;
  category: string;
  rating: number;
  reviewsCount: number;
  distance: string;
  address: string;
  locality: string;
  city: string;
  pincode: string;
  phone: string;
  openTimings: string;
  workingDays: string;
  verified: boolean;
  coverImage: string;
  logoImage: string;
  description: string;
  amenities: string[];
  lat: number;
  lng: number;
  deals: StoreDeal[];
  googleMapsQuery?: string;
  directionsUrl?: string;
}

@Component({
  selector: 'app-store-details',
  standalone: true,
  imports: [CommonModule, RouterLink, Navbar, MainSidebar, SkeletonLoaderComponent],
  templateUrl: './store-details.html',
  styleUrl: './store-details.css'
})
export class StoreDetails implements OnInit {
  readonly authService = inject(AuthService);
  private dealService = inject(DealService);
  private cdr = inject(ChangeDetectorRef);

  storeId: number = 1;
  sellerUserId: number | null = null;
  isLoading: boolean = true;
  notFoundMessage: string = '';
  currentStore!: StoreDetailData;
  mapEmbedUrl: SafeResourceUrl | null = null;
  activeTab: string = 'deals'; // 'deals', 'about', 'reviews'

  // Modal State for Coupon Claiming
  showCouponModal: boolean = false;
  selectedDeal: StoreDeal | null = null;
  codeCopied: boolean = false;

  allStoresData: Record<number, StoreDetailData> = {
    1: {
      id: 1,
      name: 'Adidas Performance Hub',
      category: 'Footwear & Accessories',
      rating: 4.9,
      reviewsCount: 184,
      distance: '1.2 km away',
      address: 'Plot 15, 80 Feet Road, 4th Block, Koramangala',
      locality: 'Koramangala',
      city: 'Bengaluru',
      pincode: '560034',
      phone: '+91 98765 43210',
      openTimings: '10:00 AM - 09:30 PM',
      workingDays: 'Mon - Sun (All Days)',
      verified: true,
      coverImage: 'https://images.unsplash.com/photo-1556906781-9a412961c28c?auto=format&fit=crop&w=1200&q=80',
      logoImage: 'adidas_shoe.png',
      description: 'Official Adidas Performance Store in Koramangala. Discover authentic running shoes, gym apparel, and sports accessories with exclusive in-store FlashDeals discount coupons.',
      amenities: ['100% Original Products', 'Trial Rooms Available', 'AC Showroom', 'Instant Coupon Billing', 'Card & UPI Accepted'],
      lat: 12.9352,
      lng: 77.6245,
      deals: [
        {
          id: 2,
          title: 'Adidas Ultraboost 22 Running Shoes',
          category: 'Footwear',
          originalPrice: 17999,
          discountPrice: 8999,
          discountPercent: '50% OFF',
          couponCode: 'ADI-ULTRA50',
          expiresIn: '02h : 14m : 23s',
          image: 'adidas_shoe.png',
          unitsLeft: 7
        },
        {
          id: 101,
          title: 'Adidas Essential Fleece Hoodie',
          category: 'Apparel',
          originalPrice: 4999,
          discountPrice: 2499,
          discountPercent: '50% OFF',
          couponCode: 'ADI-HOODIE50',
          expiresIn: '05h : 30m : 00s',
          image: 'cat_fashion.jpg',
          unitsLeft: 12
        },
        {
          id: 102,
          title: 'Adidas Unisex Training Gym Backpack',
          category: 'Accessories',
          originalPrice: 2199,
          discountPrice: 999,
          discountPercent: '55% OFF',
          couponCode: 'ADI-BAG55',
          expiresIn: '1 day left',
          image: 'fitness_gear.png',
          unitsLeft: 15
        }
      ]
    },
    2: {
      id: 2,
      name: 'boAt Experience Centre',
      category: 'Electronics & Audio',
      rating: 4.8,
      reviewsCount: 312,
      distance: '2.5 km away',
      address: '100 Feet Road, Opposite Metro Station, Indiranagar',
      locality: 'Indiranagar',
      city: 'Bengaluru',
      pincode: '560038',
      phone: '+91 98765 11223',
      openTimings: '10:30 AM - 09:00 PM',
      workingDays: 'Mon - Sun (All Days)',
      verified: true,
      coverImage: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=1200&q=80',
      logoImage: 'boat_headphones.png',
      description: 'Experience boat audio products live at our Indiranagar Flagship Experience Store. Try headphones, Airdopes, and smartwatches in person with instant store coupons.',
      amenities: ['Live Product Demo', 'Warranty Assistance', 'Card & UPI Accepted', 'Instant Coupon Billing'],
      lat: 12.9784,
      lng: 77.6408,
      deals: [
        {
          id: 31,
          title: 'boAt Airdopes 141 True Wireless Earbuds',
          category: 'Audio',
          originalPrice: 4999,
          discountPrice: 1499,
          discountPercent: '70% OFF',
          couponCode: 'BOAT-AIR70',
          expiresIn: '04h : 20m : 10s',
          image: 'boat_headphones.png',
          unitsLeft: 20
        },
        {
          id: 32,
          title: 'boAt Rockerz 550 Over-Ear Headphones',
          category: 'Audio',
          originalPrice: 3999,
          discountPrice: 1699,
          discountPercent: '57% OFF',
          couponCode: 'BOAT-ROCK57',
          expiresIn: '12h left',
          image: 'boat_headphones.png',
          unitsLeft: 9
        }
      ]
    },
    3: {
      id: 3,
      name: 'Royal Fashion Superstore',
      category: 'Fashion & Apparel',
      rating: 4.7,
      reviewsCount: 96,
      distance: '0.8 km away',
      address: 'Shop No 42, Commercial Plaza, MG Road',
      locality: 'MG Road',
      city: 'Bengaluru',
      pincode: '560001',
      phone: '+91 98765 99887',
      openTimings: '11:00 AM - 10:00 PM',
      workingDays: 'Mon - Sun (All Days)',
      verified: true,
      coverImage: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80',
      logoImage: 'myntra_fashion.jpg',
      description: 'Premium Multi-Brand Fashion Outlet on MG Road. Top clothing brands, western wear, ethnic wear, and footwear under one roof with Buy 1 Get 1 & Flat discount coupons.',
      amenities: ['Multi-Brand Fashion', 'Trial Rooms', 'AC Store', 'Valet Parking'],
      lat: 12.9756,
      lng: 77.6066,
      deals: [
        {
          id: 33,
          title: "Women's Designer Denim Jacket & Top",
          category: 'Fashion',
          originalPrice: 2999,
          discountPrice: 1799,
          discountPercent: '40% OFF',
          couponCode: 'ROYAL-DENIM40',
          expiresIn: '08h left',
          image: 'myntra_denim.jpg',
          unitsLeft: 8
        },
        {
          id: 331,
          title: "Men's Slim Fit Casual Cotton Shirt",
          category: 'Fashion',
          originalPrice: 1999,
          discountPrice: 999,
          discountPercent: '50% OFF',
          couponCode: 'ROYAL-SHIRT50',
          expiresIn: '1 day left',
          image: 'cat_fashion.jpg',
          unitsLeft: 14
        },
        {
          id: 332,
          title: 'Buy 1 Get 1 Free on All Western Wearables',
          category: 'BOGO Coupon',
          originalPrice: 3999,
          discountPrice: 1999,
          discountPercent: 'BOGO FREE',
          couponCode: 'ROYAL-BOGO',
          expiresIn: 'Limited Period',
          image: 'myntra_fashion.jpg',
          unitsLeft: 25
        }
      ]
    },
    4: {
      id: 4,
      name: 'City Supermarket Hub',
      category: 'Groceries & Household',
      rating: 4.9,
      reviewsCount: 420,
      distance: '1.5 km away',
      address: 'Sector 3, 27th Main Road, HSR Layout',
      locality: 'HSR Layout',
      city: 'Bengaluru',
      pincode: '560102',
      phone: '+91 98765 77665',
      openTimings: '08:00 AM - 10:30 PM',
      workingDays: 'Everyday (All Days)',
      verified: true,
      coverImage: 'https://images.unsplash.com/photo-1578916171728-46686eac8d58?auto=format&fit=crop&w=1200&q=80',
      logoImage: 'swiggy_meal.jpg',
      description: 'Your neighborhood mega grocery and daily essentials market in HSR Layout. Save extra on monthly ration, fresh fruits, vegetables, and household items.',
      amenities: ['Fresh Groceries', 'Free Home Delivery', 'Parking Available', 'UPI Accepted'],
      lat: 12.9116,
      lng: 77.6389,
      deals: [
        {
          id: 34,
          title: 'Flat ₹300 OFF on Household & Grocery Bill ₹1500+',
          category: 'Grocery',
          originalPrice: 1500,
          discountPrice: 1200,
          discountPercent: '₹300 OFF',
          couponCode: 'CITY-GROC300',
          expiresIn: 'Continuous Offer',
          image: 'swiggy_meal.jpg',
          unitsLeft: 50
        },
        {
          id: 341,
          title: 'Extra 25% OFF Premium Dry Fruits & Nuts Combo Pack',
          category: 'Essentials',
          originalPrice: 1200,
          discountPrice: 899,
          discountPercent: '25% OFF',
          couponCode: 'CITY-NUTS25',
          expiresIn: '3 days left',
          image: 'cat_health.jpg',
          unitsLeft: 30
        }
      ]
    },
    5: {
      id: 5,
      name: 'Nike Flagship Store',
      category: 'Footwear & Accessories',
      rating: 4.9,
      reviewsCount: 250,
      distance: '3.1 km away',
      address: 'No. 88, Brigade Road, Ashok Nagar',
      locality: 'Brigade Road',
      city: 'Bengaluru',
      pincode: '560025',
      phone: '+91 98765 33445',
      openTimings: '10:00 AM - 09:30 PM',
      workingDays: 'Mon - Sun',
      verified: true,
      coverImage: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=80',
      logoImage: 'nike_shoes.png',
      description: 'Nike Official Store on Brigade Road. Latest Air Max, Revolution 7, and Pegasus running shoes with exclusive in-store coupon redemption.',
      amenities: ['Official Nike Store', 'Gait Analysis', 'Trial Track', 'UPI & Cards'],
      lat: 12.9716,
      lng: 77.6070,
      deals: [
        {
          id: 35,
          title: 'Nike Revolution 7 Men Running Shoes',
          category: 'Footwear',
          originalPrice: 5999,
          discountPrice: 2399,
          discountPercent: '60% OFF',
          couponCode: 'NIKE-REV60',
          expiresIn: '03h : 10m : 00s',
          image: 'nike_shoes.png',
          unitsLeft: 5
        },
        {
          id: 351,
          title: 'Nike Air Max Excee Performance Sneakers',
          category: 'Footwear',
          originalPrice: 8999,
          discountPrice: 4999,
          discountPercent: '45% OFF',
          couponCode: 'NIKE-AIR45',
          expiresIn: '1 day left',
          image: 'nike_shoes.png',
          unitsLeft: 9
        },
        {
          id: 352,
          title: 'Nike Dri-FIT Sportswear Fitness Tee',
          category: 'Apparel',
          originalPrice: 1995,
          discountPrice: 1299,
          discountPercent: '35% OFF',
          couponCode: 'NIKE-TEE35',
          expiresIn: '2 days left',
          image: 'fitness_gear.png',
          unitsLeft: 18
        }
      ]
    },
    6: {
      id: 6,
      name: 'Puma Exclusive Outlet',
      category: 'Footwear & Accessories',
      rating: 4.6,
      reviewsCount: 110,
      distance: '2.0 km away',
      address: '11th Main Rd, 4th Block, Jayanagar',
      locality: 'Jayanagar',
      city: 'Bengaluru',
      pincode: '560011',
      phone: '+91 98765 55667',
      openTimings: '10:30 AM - 09:00 PM',
      workingDays: 'Mon - Sun',
      verified: true,
      coverImage: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=1200&q=80',
      logoImage: 'puma_shoe.png',
      description: 'Exclusive Puma Store Jayanagar. Sneakerheads favorite spot for Smashic, Nitro, and RS-X sneakers with instant coupon discounts.',
      amenities: ['Authentic Puma', 'Sneaker Care', 'AC Store', 'UPI & Cards'],
      lat: 12.9299,
      lng: 77.5826,
      deals: [
        {
          id: 36,
          title: 'Puma Smashic v2 Casual Sneakers',
          category: 'Footwear',
          originalPrice: 3999,
          discountPrice: 1599,
          discountPercent: '60% OFF',
          couponCode: 'PUMA-SMASH60',
          expiresIn: '06h left',
          image: 'puma_shoe.png',
          unitsLeft: 2
        },
        {
          id: 361,
          title: 'Puma Challenger Sports Duffle Bag',
          category: 'Accessories',
          originalPrice: 2399,
          discountPrice: 1199,
          discountPercent: '50% OFF',
          couponCode: 'PUMA-BAG50',
          expiresIn: '1 day left',
          image: 'fitness_gear.png',
          unitsLeft: 10
        }
      ]
    }
  };

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private sanitizer: DomSanitizer
  ) {}

  get isOwnSellerStorefront(): boolean {
    return (
      this.authService.isSeller() &&
      this.sellerUserId !== null &&
      this.authService.portalUser()?.userId === this.sellerUserId
    );
  }

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      const sellerIdRaw = params['sellerId'];
      const storeIdRaw = params['id'];
      const parsedSellerId = sellerIdRaw ? Number(sellerIdRaw) : NaN;
      const parsedStoreId = storeIdRaw ? Number(storeIdRaw) : NaN;

      if (!Number.isNaN(parsedSellerId) && parsedSellerId > 0) {
        this.sellerUserId = parsedSellerId;
        this.loadSellerStorefront(parsedSellerId);
      } else {
        this.sellerUserId = null;
        this.storeId = !Number.isNaN(parsedStoreId) && parsedStoreId > 0 ? parsedStoreId : 1;
        this.loadBackendStore(this.storeId);
      }
    });
  }

  private loadSellerStorefront(sellerUserId: number) {
    this.isLoading = true;
    this.notFoundMessage = '';
    this.cdr.detectChanges();

    forkJoin({
      storefront: this.authService.getSellerStorefront(sellerUserId).pipe(catchError(() => of(null))),
      dealsPage: this.dealService
        .getDealsPaged({ sellerUserId, dealStatus: 'ACTIVE', size: 24 })
        .pipe(catchError(() => of({ content: [] as BackendDeal[] }))),
      products: this.dealService.getProducts().pipe(catchError(() => of([] as BackendProduct[]))),
      categories: this.dealService.getCategories().pipe(catchError(() => of([] as BackendCategory[]))),
    }).subscribe(({ storefront, dealsPage, products, categories }) => {
      const deals = dealsPage?.content || [];
      if (!storefront) {
        this.isLoading = false;
        this.notFoundMessage = 'Seller storefront could not be loaded or is not approved yet.';
        this.cdr.detectChanges();
        return;
      }

      const mappedDeals = this.mapDeals(deals, products, categories);
      this.currentStore = this.mapSellerStorefront(storefront, mappedDeals);
      this.updateMapFromQuery(
        this.currentStore.googleMapsQuery ||
          `${this.currentStore.name}, ${this.currentStore.address}, ${this.currentStore.city}`
      );
      this.isLoading = false;
      this.cdr.detectChanges();
    });
  }

  private loadBackendStore(id: number) {
    this.isLoading = true;
    this.notFoundMessage = '';
    this.cdr.detectChanges();

    forkJoin({
      store: this.dealService.getStoreById(id).pipe(catchError(() => of(null))),
      dealsPage: this.dealService
        .getDealsPaged({ storeId: id, dealStatus: 'ACTIVE', size: 24 })
        .pipe(catchError(() => of({ content: [] as BackendDeal[] }))),
      products: this.dealService.getProducts().pipe(catchError(() => of([] as BackendProduct[]))),
      categories: this.dealService.getCategories().pipe(catchError(() => of([] as BackendCategory[]))),
    }).subscribe(({ store, dealsPage, products, categories }) => {
      const mappedDeals = this.mapDeals(dealsPage?.content || [], products, categories);
      if (store) {
        this.currentStore = this.mapBackendStore(store, mappedDeals);
        this.updateMapFromQuery(`${this.currentStore.name}, ${this.currentStore.city}`);
      } else {
        this.loadStoreData(id);
      }
      this.isLoading = false;
      this.cdr.detectChanges();
    });
  }

  private mapDeals(
    deals: BackendDeal[],
    products: BackendProduct[],
    categories: BackendCategory[]
  ): StoreDeal[] {
    const prodMap = new Map(products.map((p) => [p.productId, p]));
    const catMap = new Map(categories.map((c) => [c.categoryId, c.categoryName]));

    return deals.map((deal) => {
      const product = prodMap.get(deal.productId);
      const categoryName =
        (product?.categoryId ? catMap.get(product.categoryId) : null) || 'Partner Deal';
      const orig = Number(deal.originalPrice || 0);
      const disc = Number(deal.discountedPrice || 0);
      const pct =
        deal.discountPercentage != null
          ? Math.round(Number(deal.discountPercentage))
          : orig > 0 && disc < orig
            ? Math.round(((orig - disc) / orig) * 100)
            : 0;

      return {
        id: deal.dealId,
        title: deal.dealTitle,
        category: categoryName,
        originalPrice: orig,
        discountPrice: disc,
        discountPercent: pct > 0 ? `${pct}% OFF` : 'SPECIAL DEAL',
        couponCode: deal.couponCode || `FLASH-${deal.dealId}`,
        expiresIn: this.formatRemainingTime(deal.endDate),
        image: deal.dealImageUrl || product?.productImage || 'smartwatch_deal.jpg',
        unitsLeft: 10,
      };
    });
  }

  private mapSellerStorefront(
    sf: SellerStorefrontResponse,
    deals: StoreDeal[]
  ): StoreDetailData {
    const cityLabel = sf.city || sf.state || 'Online & India';
    const addressLabel =
      sf.address ||
      [sf.city, sf.state, sf.pincode].filter(Boolean).join(', ') ||
      'Verified FlashDeals Partner Store';

    const mapQuery = resolveMapEmbedQuery(sf.googleMapsUrl, [
      extractPinFriendlyAddress(sf.address),
      sf.city,
      sf.state,
      sf.pincode,
      'India',
    ]);

    return {
      id: sf.storeId || sf.sellerId,
      name: sf.businessName || 'Partner Store',
      category: sf.storeCategory || `${sf.storeType || 'Online & Offline'} Partner`,
      rating: 4.8,
      reviewsCount: Math.max(deals.length * 12, 18),
      distance: sf.storeType === 'ONLINE' ? 'Online Storefront' : cityLabel,
      address: addressLabel,
      locality: sf.city || 'India',
      city: sf.state || cityLabel,
      pincode: sf.pincode || '',
      phone: sf.customerContact || '+91 98765 00000',
      openTimings: sf.timings || '10:00 AM - 09:30 PM',
      workingDays: 'Mon - Sun',
      verified: sf.verified,
      coverImage: '',
      logoImage: sf.storePhotoUrl || deals[0]?.image || '/default-avatar.svg',
      description: `${sf.businessName} is a verified seller storefront on FlashDeals offering genuine products and active discounts in ${cityLabel}.`,
      amenities: [
        'Verified Seller Storefront',
        sf.storeType === 'ONLINE' ? 'Online Deal Orders' : 'In-Store & Coupon Redemption',
        '100% Genuine Products',
        'Instant Deal Access',
      ],
      lat: 12.9716,
      lng: 77.5946,
      deals,
      googleMapsQuery: mapQuery,
      directionsUrl: sf.googleMapsUrl || undefined,
    };
  }

  private mapBackendStore(store: BackendStore, deals: StoreDeal[]): StoreDetailData {
    const cityLabel = store.city || store.state || 'Bengaluru';
    const mapQuery = resolveMapEmbedQuery(null, [store.city, store.state, 'India']);
    return {
      id: store.storeId,
      name: store.storeName,
      category: store.description || store.storeType || 'Partner Store',
      rating: 4.7,
      reviewsCount: Math.max(deals.length * 14, 24),
      distance: cityLabel,
      address: [store.city, store.state].filter(Boolean).join(', ') || 'Official Partner Store',
      locality: store.city || 'Partner Store',
      city: store.state || cityLabel,
      pincode: '',
      phone: store.supportPhone || '+91 98765 00000',
      openTimings: '10:00 AM - 09:30 PM',
      workingDays: 'Mon - Sun',
      verified: Boolean(store.verified ?? true),
      coverImage: '',
      logoImage: store.logoUrl || deals[0]?.image || 'adidas_shoe.png',
      description:
        store.description ||
        `Official ${store.storeName} partner storefront on FlashDeals featuring verified active deals.`,
      amenities: [
        'Verified Partner Store',
        store.storeType === 'ONLINE' ? 'Online Partner' : 'Offline Store Partner',
        '100% Genuine Deals',
      ],
      lat: 12.9716,
      lng: 77.5946,
      deals,
      googleMapsQuery: mapQuery,
    };
  }

  private formatRemainingTime(endDateStr: string | null | undefined): string {
    if (!endDateStr) return 'No Expiry (Ongoing)';
    const diffMs = new Date(endDateStr).getTime() - Date.now();
    if (Number.isNaN(diffMs) || diffMs <= 0) return 'Ending Soon';
    const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (totalHours >= 24) {
      const days = Math.floor(totalHours / 24);
      const remHrs = totalHours % 24;
      return `${days}d ${remHrs}h left`;
    }
    const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${totalHours}h : ${mins}m left`;
  }

  private updateMapFromQuery(query: string) {
    this.mapEmbedUrl = buildGoogleMapsEmbedUrl(this.sanitizer, query);
  }

  loadStoreData(id: number) {
    if (this.allStoresData[id]) {
      this.currentStore = this.allStoresData[id];
    } else {
      this.currentStore = this.allStoresData[1]; // fallback
    }

    const embedUrl = `https://maps.google.com/maps?q=${this.currentStore.lat},${this.currentStore.lng}&z=15&output=embed`;
    this.mapEmbedUrl = this.sanitizer.bypassSecurityTrustResourceUrl(embedUrl);
  }

  dealRoute(id: number, title?: string | null): string[] {
    return buildDealLinkSegments(id, title);
  }

  openDirections() {
    openGoogleMapsDirections(
      this.currentStore.directionsUrl,
      this.currentStore.googleMapsQuery || `${this.currentStore.name}, ${this.currentStore.address}`
    );
  }

  callStore() {
    window.open(`tel:${this.currentStore.phone}`, '_self');
  }

  whatsappStore() {
    const msg = encodeURIComponent(`Hi ${this.currentStore.name}, I am interested in your FlashDeals store offers!`);
    window.open(`https://wa.me/${this.currentStore.phone.replace(/[^0-9]/g, '')}?text=${msg}`, '_blank');
  }

  claimCoupon(deal: StoreDeal) {
    this.selectedDeal = deal;
    this.showCouponModal = true;
    this.codeCopied = false;
  }

  closeCouponModal() {
    this.showCouponModal = false;
    this.selectedDeal = null;
  }

  copyCouponCode() {
    if (this.selectedDeal) {
      navigator.clipboard.writeText(this.selectedDeal.couponCode);
      this.codeCopied = true;
      setTimeout(() => {
        this.codeCopied = false;
      }, 2000);
    }
  }
}
