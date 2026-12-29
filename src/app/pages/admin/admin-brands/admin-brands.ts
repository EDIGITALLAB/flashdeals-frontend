import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../services/auth.service';
import { ConfirmDeleteModal } from '../../../components/confirm-delete-modal/confirm-delete-modal';
import { PaginationBarComponent } from '../../../components/pagination-bar/pagination-bar';
import { SkeletonLoaderComponent } from '../../../components/skeleton-loader/skeleton-loader';
import { BackendBrand, DealService } from '../../../services/deal.service';
import { ToastService } from '../../../services/toast.service';
import { capitalizeFirstLetter, formatCapitalizedInputEvent } from '../../../utils/text-format.util';

@Component({
  selector: 'app-admin-brands',
  standalone: true,
  imports: [CommonModule, FormsModule, ConfirmDeleteModal, PaginationBarComponent, SkeletonLoaderComponent],
  templateUrl: './admin-brands.html',
  styleUrl: './admin-brands.css'
})
export class AdminBrands implements OnInit, OnDestroy {
  searchQuery: string = '';
  statusFilter: string = 'All Status';
  isLoading: boolean = true;
  isTableLoading: boolean = false;
  isSaving: boolean = false;
  isDeleting: boolean = false;

  // Pagination state
  currentPage: number = 0;
  pageSize: number = 10;
  totalElements: number = 0;
  totalPages: number = 0;

  brands: BackendBrand[] = [];

  // Modal state (Add / Edit)
  showAddBrandModal: boolean = false;
  editingBrandId: number | null = null;
  newBrandName: string = '';
  newWebsite: string = '';
  newLogoUrl: string = '';
  newDescription: string = '';
  newPriority: number = 0;
  newVerified: boolean = false;
  newStatus: string = 'ACTIVE';

  pendingDeleteBrand: BackendBrand | null = null;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private dealService: DealService,
    private authService: AuthService,
    private toast: ToastService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadBrands();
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
      this.loadBrands();
    }, 300);
  }

  onFilterChange(): void {
    this.currentPage = 0;
    this.loadBrands();
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadBrands();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.currentPage = 0;
    this.loadBrands();
  }

  loadBrands(): void {
    const firstLoad = this.isLoading && this.brands.length === 0;
    if (!firstLoad) {
      this.isTableLoading = true;
    }
    this.dealService
      .getBrandsPaged({
        page: this.currentPage,
        size: this.pageSize,
        sort: 'brandId,desc',
        search: this.searchQuery.trim() || undefined,
        status: this.statusFilter !== 'All Status' ? this.statusFilter : undefined,
      })
      .subscribe({
        next: (res) => {
          this.brands = res.content || [];
          this.currentPage = res.page;
          this.pageSize = res.size;
          this.totalElements = res.totalElements;
          this.totalPages = res.totalPages;
          this.isLoading = false;
          this.isTableLoading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isLoading = false;
          this.isTableLoading = false;
          this.toast.error(err?.error?.message || 'Failed to load brands from backend.');
          this.cdr.detectChanges();
        },
      });
  }

  openAddModal(): void {
    this.editingBrandId = null;
    this.newBrandName = '';
    this.newWebsite = '';
    this.newLogoUrl = '';
    this.newDescription = '';
    this.newPriority = 0;
    this.newVerified = false;
    this.newStatus = 'ACTIVE';
    this.showAddBrandModal = true;
  }

  openEditModal(brand: BackendBrand): void {
    this.editingBrandId = brand.brandId;
    this.newBrandName = capitalizeFirstLetter(brand.brandName);
    this.newWebsite = brand.website || '';
    this.newLogoUrl = brand.logoUrl || '';
    this.newDescription = brand.description || '';
    this.newPriority = brand.priority ?? 0;
    this.newVerified = Boolean(brand.verified);
    this.newStatus = brand.status || 'ACTIVE';
    this.showAddBrandModal = true;
  }

  closeModal(): void {
    this.showAddBrandModal = false;
    this.editingBrandId = null;
  }

  toggleVerified(brand: BackendBrand): void {
    const userId = this.authService.currentUser()?.userId ?? undefined;
    const nextVerified = !brand.verified;
    this.dealService
      .updateBrand(brand.brandId, {
        verified: nextVerified,
        updatedBy: userId,
      })
      .subscribe({
        next: (updated) => {
          brand.verified = updated.verified;
          this.toast.success(`Brand "${brand.brandName}" ${nextVerified ? 'verified' : 'unverified'}.`);
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.toast.error(err?.error?.message || 'Failed to update brand verification.');
          this.cdr.detectChanges();
        },
      });
  }

  onBrandNameInput(event: Event): void {
    this.newBrandName = formatCapitalizedInputEvent(event);
  }

  saveBrand(): void {
    const name = capitalizeFirstLetter(this.newBrandName);
    if (!name) return;

    const userId = this.authService.currentUser()?.userId ?? undefined;
    this.isSaving = true;

    if (this.editingBrandId !== null) {
      this.dealService
        .updateBrand(this.editingBrandId, {
          brandName: name,
          website: this.newWebsite.trim() || null,
          logoUrl: this.newLogoUrl.trim() || null,
          description: this.newDescription.trim() || null,
          priority: Number(this.newPriority) || 0,
          verified: this.newVerified,
          status: this.newStatus,
          updatedBy: userId,
        })
        .subscribe({
          next: () => {
            this.isSaving = false;
            this.closeModal();
            this.toast.success(`Brand "${name}" updated successfully!`);
            this.loadBrands();
          },
          error: (err) => {
            this.isSaving = false;
            this.toast.error(err?.error?.message || 'Failed to update brand.');
            this.cdr.detectChanges();
          },
        });
    } else {
      this.dealService
        .createBrand(name, userId, {
          website: this.newWebsite.trim() || null,
          logoUrl: this.newLogoUrl.trim() || null,
          description: this.newDescription.trim() || null,
          priority: Number(this.newPriority) || 0,
          verified: this.newVerified,
          status: this.newStatus,
        })
        .subscribe({
          next: () => {
            this.isSaving = false;
            this.closeModal();
            this.toast.success(`Brand "${name}" created successfully!`);
            this.currentPage = 0;
            this.loadBrands();
          },
          error: (err) => {
            this.isSaving = false;
            this.toast.error(err?.error?.message || 'Failed to create brand.');
            this.cdr.detectChanges();
          },
        });
    }
  }

  deleteBrand(brand: BackendBrand): void {
    this.pendingDeleteBrand = brand;
  }

  cancelDeleteBrand(): void {
    this.pendingDeleteBrand = null;
  }

  confirmDeleteBrand(): void {
    const brand = this.pendingDeleteBrand;
    if (!brand) return;

    this.isDeleting = true;
    const userId = this.authService.currentUser()?.userId ?? undefined;
    this.dealService.deleteBrand(brand.brandId, userId).subscribe({
      next: () => {
        this.isDeleting = false;
        this.pendingDeleteBrand = null;
        if (this.brands.length === 1 && this.currentPage > 0) {
          this.currentPage--;
        }
        this.toast.success(`Brand "${brand.brandName}" deleted.`);
        this.loadBrands();
      },
      error: (err) => {
        this.isDeleting = false;
        this.pendingDeleteBrand = null;
        this.toast.error(err?.error?.message || 'Failed to delete brand.');
        this.cdr.detectChanges();
      },
    });
  }
}
