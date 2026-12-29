import { Component, Input, Output, EventEmitter, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface SidebarCategoryOption {
  categoryId: number;
  name: string;
  count: number;
}

export interface SidebarBrandOption {
  brandId: number;
  name: string;
  count: number;
  verified?: boolean;
}

@Component({
  selector: 'app-filter-sidebar',
  imports: [CommonModule],
  templateUrl: './filter-sidebar.html',
  styleUrl: './filter-sidebar.css',
})
export class FilterSidebar implements OnDestroy {
  private _isOpen = false;

  @Input()
  set isOpen(value: boolean) {
    this._isOpen = value;
    if (typeof document !== 'undefined') {
      if (value) {
        document.documentElement.classList.add('modal-open');
        document.body.classList.add('modal-open');
      } else {
        document.documentElement.classList.remove('modal-open');
        document.body.classList.remove('modal-open');
      }
    }
  }

  get isOpen(): boolean {
    return this._isOpen;
  }

  @Input() categories: SidebarCategoryOption[] = [];
  @Input() brands: SidebarBrandOption[] = [];
  @Input() selectedCategoryIds: number[] = [];
  @Input() selectedBrandIds: number[] = [];
  @Input() minDiscount: number = 0;
  @Input() maxPriceBound: number = 10000;
  @Input() selectedMaxPrice: number | null = null;
  @Input() verifiedBrandOnly: boolean = false;

  @Output() close = new EventEmitter<void>();
  @Output() categoryIdsChange = new EventEmitter<number[]>();
  @Output() brandIdsChange = new EventEmitter<number[]>();
  @Output() minDiscountChange = new EventEmitter<number>();
  @Output() maxPriceChange = new EventEmitter<number | null>();
  @Output() verifiedBrandOnlyChange = new EventEmitter<boolean>();
  @Output() clearAllFilters = new EventEmitter<void>();

  brandSearchQuery = '';
  showMoreBrands = false;

  get filteredBrands(): SidebarBrandOption[] {
    const query = this.brandSearchQuery.toLowerCase().trim();
    if (!query) {
      return this.showMoreBrands ? this.brands : this.brands.slice(0, 6);
    }
    return this.brands.filter((b) => b.name.toLowerCase().includes(query));
  }

  get effectiveSliderPrice(): number {
    if (this.selectedMaxPrice === null || this.selectedMaxPrice >= this.maxPriceBound) {
      return this.maxPriceBound;
    }
    return Math.max(0, this.selectedMaxPrice);
  }

  get discountPercent(): number {
    return Math.min(100, Math.max(0, (this.minDiscount / 80) * 100));
  }

  get pricePercent(): number {
    if (this.maxPriceBound <= 0) return 100;
    return Math.min(100, Math.max(0, (this.effectiveSliderPrice / this.maxPriceBound) * 100));
  }

  isCategorySelected(categoryId: number): boolean {
    return this.selectedCategoryIds.includes(categoryId);
  }

  isBrandSelected(brandId: number): boolean {
    return this.selectedBrandIds.includes(brandId);
  }

  onAllCategoriesClick() {
    this.categoryIdsChange.emit([]);
  }

  onCategoryChange(categoryId: number, event: Event) {
    const checked = (event.target as HTMLInputElement).checked;
    const next = checked
      ? Array.from(new Set([...this.selectedCategoryIds, categoryId]))
      : this.selectedCategoryIds.filter((id) => id !== categoryId);
    this.categoryIdsChange.emit(next);
  }

  onBrandSearch(event: Event) {
    this.brandSearchQuery = (event.target as HTMLInputElement).value;
  }

  onBrandChange(brandId: number, event: Event) {
    const checked = (event.target as HTMLInputElement).checked;
    const next = checked
      ? Array.from(new Set([...this.selectedBrandIds, brandId]))
      : this.selectedBrandIds.filter((id) => id !== brandId);
    this.brandIdsChange.emit(next);
  }

  onDiscountInput(event: Event) {
    const val = Number((event.target as HTMLInputElement).value);
    this.minDiscountChange.emit(val);
  }

  onPriceInput(event: Event) {
    const val = Number((event.target as HTMLInputElement).value);
    this.maxPriceChange.emit(val >= this.maxPriceBound ? null : val);
  }

  onVerifiedBrandChange(event: Event) {
    const checked = (event.target as HTMLInputElement).checked;
    this.verifiedBrandOnlyChange.emit(checked);
  }

  clearAll() {
    this.brandSearchQuery = '';
    this.clearAllFilters.emit();
  }

  onClose() {
    this.close.emit();
  }

  toggleMoreBrands() {
    this.showMoreBrands = !this.showMoreBrands;
  }

  ngOnDestroy() {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('modal-open');
      document.body.classList.remove('modal-open');
    }
  }
}
