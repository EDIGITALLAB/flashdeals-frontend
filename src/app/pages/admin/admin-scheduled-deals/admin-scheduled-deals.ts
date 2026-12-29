import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { ConfirmDeleteModal } from '../../../components/confirm-delete-modal/confirm-delete-modal';
import { PaginationBarComponent } from '../../../components/pagination-bar/pagination-bar';
import { SkeletonLoaderComponent } from '../../../components/skeleton-loader/skeleton-loader';
import { BackendBrand, BackendDeal, BackendProduct, DealService } from '../../../services/deal.service';
import { ToastService } from '../../../services/toast.service';

export interface ScheduledDealRow {
  dealId: number;
  title: string;
  brand: string;
  imageUrl: string | null;
  startDate: string;
  endDate: string | null;
  status: BackendDeal['dealStatus'];
}

@Component({
  selector: 'app-admin-scheduled-deals',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ConfirmDeleteModal, PaginationBarComponent, SkeletonLoaderComponent],
  templateUrl: './admin-scheduled-deals.html',
  styleUrl: './admin-scheduled-deals.css'
})
export class AdminScheduledDeals implements OnInit {
  scheduledDeals: ScheduledDealRow[] = [];
  brandOptions: { brandId: number; brandName: string }[] = [];
  private productMap = new Map<number, BackendProduct>();
  private brandMap = new Map<number, string>();

  isLoading: boolean = true;
  isTableLoading: boolean = false;
  isDeleting: boolean = false;
  pendingDeleteDeal: ScheduledDealRow | null = null;

  // Filters & Pagination
  statusFilter: string = 'SCHEDULED';
  brandFilter: string = 'ALL';
  dateFilter: string = '';
  currentPage: number = 0;
  pageSize: number = 10;
  totalElements: number = 0;
  totalPages: number = 0;

  constructor(
    private dealService: DealService,
    public authService: AuthService,
    private toast: ToastService,
    private cdr: ChangeDetectorRef
  ) {}

  get isAdmin(): boolean {
    return this.authService.isAdmin();
  }

  ngOnInit(): void {
    this.loadMetadataAndDeals();
  }

  onFilterChange(): void {
    this.currentPage = 0;
    this.loadDealsPage();
  }

  resetFilters(): void {
    this.statusFilter = 'SCHEDULED';
    this.brandFilter = 'ALL';
    this.dateFilter = '';
    this.currentPage = 0;
    this.loadDealsPage();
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

  private getQueryParams() {
    const parsedBrand =
      this.brandFilter !== 'ALL' && !Number.isNaN(Number(this.brandFilter))
        ? Number(this.brandFilter)
        : undefined;
    return {
      page: this.currentPage,
      size: this.pageSize,
      sort: 'startDate,asc',
      dealStatus: this.statusFilter !== 'ALL' ? this.statusFilter : undefined,
      brandId: parsedBrand,
      date: this.dateFilter || undefined,
    };
  }

  loadMetadataAndDeals(): void {
    this.isLoading = true;

    forkJoin({
      pagedDeals: this.dealService.getMyDealsPaged(this.getQueryParams()),
      products: this.dealService.getMyProducts().pipe(catchError(() => of([] as BackendProduct[]))),
      brands: this.dealService.getBrands().pipe(catchError(() => of([] as BackendBrand[]))),
    }).subscribe({
      next: ({ pagedDeals, products, brands }) => {
        this.productMap = new Map(products.map((p) => [p.productId, p]));
        this.brandMap = new Map(brands.map((b) => [b.brandId, b.brandName]));

        this.brandOptions = this.isAdmin
          ? brands.map((b) => ({ brandId: b.brandId, brandName: b.brandName }))
          : Array.from(new Set(products.map((p) => p.brandId)))
              .map((brandId) => ({ brandId, brandName: this.brandMap.get(brandId) || `Brand #${brandId}` }))
              .sort((a, b) => a.brandName.localeCompare(b.brandName));

        this.applyPagedDeals(pagedDeals);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        this.toast.error(err?.error?.message || 'Failed to load scheduled deals from backend.');
        this.cdr.detectChanges();
      },
    });
  }

  loadDealsPage(): void {
    this.isTableLoading = true;
    this.dealService.getMyDealsPaged(this.getQueryParams()).subscribe({
      next: (res) => {
        this.applyPagedDeals(res);
        this.isTableLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isTableLoading = false;
        this.toast.error(err?.error?.message || 'Failed to load scheduled deals page.');
        this.cdr.detectChanges();
      },
    });
  }

  private applyPagedDeals(res: { content: BackendDeal[]; page: number; size: number; totalElements: number; totalPages: number }): void {
    this.currentPage = res.page;
    this.pageSize = res.size;
    this.totalElements = res.totalElements;
    this.totalPages = res.totalPages;
    this.scheduledDeals = (res.content || []).map((d) => {
      const prod = this.productMap.get(d.productId);
      const brandName = prod ? this.brandMap.get(prod.brandId) || '—' : '—';
      return {
        dealId: d.dealId,
        title: d.dealTitle,
        brand: brandName,
        imageUrl: d.dealImageUrl || prod?.productImage || null,
        startDate: d.startDate,
        endDate: d.endDate,
        status: d.dealStatus,
      };
    });
  }

  get filteredDeals(): ScheduledDealRow[] {
    return this.scheduledDeals;
  }

  deleteDeal(sd: ScheduledDealRow): void {
    this.pendingDeleteDeal = sd;
  }

  cancelDelete(): void {
    this.pendingDeleteDeal = null;
  }

  confirmDelete(): void {
    const sd = this.pendingDeleteDeal;
    if (!sd) return;

    this.isDeleting = true;
    const userId = this.authService.currentUser()?.userId ?? undefined;
    this.dealService.deleteDeal(sd.dealId, userId).subscribe({
      next: () => {
        this.isDeleting = false;
        this.pendingDeleteDeal = null;
        if (this.scheduledDeals.length === 1 && this.currentPage > 0) {
          this.currentPage--;
        }
        this.toast.success(`Scheduled deal "${sd.title}" deleted successfully.`);
        this.loadDealsPage();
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
