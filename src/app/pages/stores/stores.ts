import { Component, OnInit, ChangeDetectorRef, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { Navbar } from '../../components/navbar/navbar';
import { MainSidebar } from '../../components/main-sidebar/main-sidebar';
import { SkeletonLoaderComponent } from '../../components/skeleton-loader/skeleton-loader';
import { LocationService } from '../../services/location.service';
import { BackendDeal, BackendStore, DealService } from '../../services/deal.service';

export interface StoreItem {
  id: number;
  name: string;
  category: string;
  rating: number;
  reviewsCount: number;
  distance: string;
  locality: string;
  address: string;
  phone: string;
  openTimings: string;
  activeDealsCount: number;
  featuredOffer: string;
  image: string;
  verified: boolean;
}

@Component({
  selector: 'app-stores',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, Navbar, MainSidebar, SkeletonLoaderComponent],
  templateUrl: './stores.html',
  styleUrl: './stores.css'
})
export class Stores implements OnInit {
  readonly locationService = inject(LocationService);
  private dealService = inject(DealService);
  private cdr = inject(ChangeDetectorRef);

  searchQuery: string = '';
  selectedCategory: string = 'All';
  selectedSort: string = 'popular';
  isLoading: boolean = true;

  categories: string[] = ['All'];
  allStores: StoreItem[] = [];
  cityFilterEnabled = true;
  private lastAppliedCity: string | null | undefined = undefined;
  private lastSelectionVersion = 0;
  private initialized = false;

  constructor() {
    effect(() => {
      const nextCity = this.locationService.activeCityFilter();
      const version = this.locationService.citySelectionVersion();
      if (this.initialized && (nextCity !== this.lastAppliedCity || version !== this.lastSelectionVersion)) {
        this.lastAppliedCity = nextCity;
        this.lastSelectionVersion = version;
        this.cityFilterEnabled = true;
        this.loadStores(nextCity);
      }
    });
  }

  get activeCityName(): string | null {
    return this.cityFilterEnabled ? this.locationService.activeCityFilter() : null;
  }

  ngOnInit() {
    this.initialized = true;
    this.lastAppliedCity = this.locationService.activeCityFilter();
    this.lastSelectionVersion = this.locationService.citySelectionVersion();
    this.loadStores(this.activeCityName);
  }

  loadStores(cityFilter: string | null = this.activeCityName) {
    this.isLoading = true;
    this.cdr.detectChanges();

    forkJoin({
      storesRes: this.dealService
        .getStoresPaged({
          status: 'ACTIVE',
          city: cityFilter || undefined,
          page: 0,
          size: 100,
        })
        .pipe(catchError(() => of({ content: [] as BackendStore[], page: 0, size: 100, totalElements: 0, totalPages: 0, first: true, last: true }))),
      dealsRes: this.dealService
        .getDealsPaged({
          dealStatus: 'ACTIVE',
          city: cityFilter || undefined,
          page: 0,
          size: 100,
        })
        .pipe(catchError(() => of({ content: [] as BackendDeal[], page: 0, size: 100, totalElements: 0, totalPages: 0, first: true, last: true }))),
    }).subscribe({
      next: ({ storesRes, dealsRes }) => {
        const dealsPerStore = new Map<number, number>();
        for (const d of dealsRes.content || []) {
          dealsPerStore.set(d.storeId, (dealsPerStore.get(d.storeId) || 0) + 1);
        }

        const catSet = new Set<string>(['All']);
        this.allStores = (storesRes.content || []).map((s) => {
          const category = s.description?.trim() || (s.storeType ? `${s.storeType} Partner` : 'Partner Store');
          catSet.add(category);
          const locality = [s.city, s.state].filter(Boolean).join(', ') || 'Across India';
          return {
            id: s.storeId,
            name: s.storeName,
            category,
            rating: 4.8,
            reviewsCount: Math.max(1, dealsPerStore.get(s.storeId) || 1),
            distance: s.state || 'India',
            locality,
            address: s.websiteUrl ? `${locality} · ${s.websiteUrl}` : locality,
            phone: s.supportPhone || '',
            openTimings: '10:00 AM - 09:30 PM',
            activeDealsCount: dealsPerStore.get(s.storeId) || 0,
            featuredOffer: s.verified ? 'Verified Partner Offers' : 'Active Store Offers',
            image: s.logoUrl || '',
            verified: Boolean(s.verified),
          };
        });

        this.categories = Array.from(catSet);
        if (!this.categories.includes(this.selectedCategory)) {
          this.selectedCategory = 'All';
        }
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.allStores = [];
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  get filteredStores(): StoreItem[] {
    return this.allStores.filter(store => {
      const matchesCategory = this.selectedCategory === 'All' || store.category.toLowerCase() === this.selectedCategory.toLowerCase();
      const q = this.searchQuery.trim().toLowerCase();
      const matchesSearch = !q ||
        store.name.toLowerCase().includes(q) ||
        store.locality.toLowerCase().includes(q) ||
        store.category.toLowerCase().includes(q);

      return matchesCategory && matchesSearch;
    }).sort((a, b) => {
      if (this.selectedSort === 'rating') return b.rating - a.rating;
      if (this.selectedSort === 'deals') return b.activeDealsCount - a.activeDealsCount;
      return b.activeDealsCount - a.activeDealsCount;
    });
  }

  selectCategory(cat: string) {
    this.selectedCategory = cat;
  }

  showAllCities() {
    this.cityFilterEnabled = false;
    this.loadStores(null);
  }

  openDirections(store: StoreItem, event: MouseEvent) {
    event.stopPropagation();
    const query = encodeURIComponent(`${store.name}, ${store.locality}`);
    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank');
  }

  callStore(phone: string, event: MouseEvent) {
    event.stopPropagation();
    if (!phone) return;
    window.open(`tel:${phone}`, '_self');
  }
}
