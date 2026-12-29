import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { catchError, forkJoin, of } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { ConfirmDeleteModal } from '../../../components/confirm-delete-modal/confirm-delete-modal';
import { PaginationBarComponent } from '../../../components/pagination-bar/pagination-bar';
import { SkeletonLoaderComponent } from '../../../components/skeleton-loader/skeleton-loader';
import { BackendCategory, DealService } from '../../../services/deal.service';
import { ToastService } from '../../../services/toast.service';
import { capitalizeFirstLetter, formatCapitalizedInputEvent } from '../../../utils/text-format.util';

export interface CategoryRow {
  categoryId: number;
  name: string;
  icon: string;
  parentCategoryId: number | null;
  parentName: string;
  status: string;
  order: number;
}

@Component({
  selector: 'app-admin-categories',
  standalone: true,
  imports: [CommonModule, FormsModule, ConfirmDeleteModal, PaginationBarComponent, SkeletonLoaderComponent],
  templateUrl: './admin-categories.html',
  styleUrl: './admin-categories.css'
})
export class AdminCategories implements OnInit, OnDestroy {
  searchQuery: string = '';
  statusFilter: string = 'All Status';
  isLoading: boolean = true;
  isTableLoading: boolean = false;
  isSaving: boolean = false;
  isDeleting: boolean = false;
  pendingDeleteCategory: CategoryRow | null = null;

  // Pagination state
  currentPage: number = 0;
  pageSize: number = 10;
  totalElements: number = 0;
  totalPages: number = 0;

  // Modal State (Add / Edit)
  showAddModal: boolean = false;
  editingCategoryId: number | null = null;
  newCategoryName: string = '';
  newParentCategoryId: number | null = null;
  newIcon: string = '🛍️';
  newDisplayOrder: number = 1;
  newStatus: string = 'ACTIVE';

  categories: CategoryRow[] = [];
  allParentOptions: CategoryRow[] = [];
  private categoryNameMap = new Map<number, string>();
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private dealService: DealService,
    private authService: AuthService,
    private toast: ToastService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadCategories();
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
      this.loadCategoriesPage();
    }, 300);
  }

  onFilterChange(): void {
    this.currentPage = 0;
    this.loadCategoriesPage();
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadCategoriesPage();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.currentPage = 0;
    this.loadCategoriesPage();
  }

  loadCategories(): void {
    this.isLoading = true;

    forkJoin({
      paged: this.dealService.getCategoriesPaged({
        page: this.currentPage,
        size: this.pageSize,
        sort: 'displayOrder,asc',
        search: this.searchQuery.trim() || undefined,
        status: this.statusFilter !== 'All Status' ? this.statusFilter : undefined,
      }),
      all: this.dealService.getCategories().pipe(catchError(() => of([] as BackendCategory[]))),
    }).subscribe({
      next: ({ paged, all }) => {
        const activeAll = (all || []).filter((c) => !c.deleted);
        this.categoryNameMap = new Map(activeAll.map((c) => [c.categoryId, c.categoryName]));
        this.allParentOptions = activeAll
          .map((c) => this.mapCategory(c))
          .sort((a, b) => a.order - b.order || a.categoryId - b.categoryId);

        this.applyPagedResult(paged);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        this.toast.error(err?.error?.message || 'Failed to load categories from backend.');
        this.cdr.detectChanges();
      },
    });
  }

  loadCategoriesPage(): void {
    this.isTableLoading = true;

    this.dealService
      .getCategoriesPaged({
        page: this.currentPage,
        size: this.pageSize,
        sort: 'displayOrder,asc',
        search: this.searchQuery.trim() || undefined,
        status: this.statusFilter !== 'All Status' ? this.statusFilter : undefined,
      })
      .subscribe({
        next: (paged) => {
          this.applyPagedResult(paged);
          this.isTableLoading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isTableLoading = false;
          this.toast.error(err?.error?.message || 'Failed to load categories page.');
          this.cdr.detectChanges();
        },
      });
  }

  private applyPagedResult(paged: {
    content: BackendCategory[];
    page: number;
    size: number;
    totalElements: number;
    totalPages: number;
  }): void {
    this.currentPage = paged.page;
    this.pageSize = paged.size;
    this.totalElements = paged.totalElements;
    this.totalPages = paged.totalPages;
    this.categories = (paged.content || []).map((c) => this.mapCategory(c));
  }

  private mapCategory(c: BackendCategory): CategoryRow {
    return {
      categoryId: c.categoryId,
      name: c.categoryName,
      icon: c.icon || '🛍️',
      parentCategoryId: c.parentCategoryId ?? null,
      parentName: c.parentCategoryId ? this.categoryNameMap.get(c.parentCategoryId) || '-' : '-',
      status: c.status || 'ACTIVE',
      order: c.displayOrder ?? 0,
    };
  }

  get filteredCategories(): CategoryRow[] {
    return this.categories;
  }

  get availableParentCategories(): CategoryRow[] {
    return this.allParentOptions.filter((c) => c.categoryId !== this.editingCategoryId);
  }

  isMaterialIcon(icon: string): boolean {
    return /^[a-z0-9_]+$/i.test((icon || '').trim());
  }

  openAddModal(): void {
    this.editingCategoryId = null;
    this.newCategoryName = '';
    this.newParentCategoryId = null;
    this.newIcon = '🛍️';
    this.newDisplayOrder = this.totalElements + 1;
    this.newStatus = 'ACTIVE';
    this.showAddModal = true;
  }

  openEditModal(cat: CategoryRow): void {
    this.editingCategoryId = cat.categoryId;
    this.newCategoryName = capitalizeFirstLetter(cat.name);
    this.newParentCategoryId = cat.parentCategoryId;
    this.newIcon = cat.icon;
    this.newDisplayOrder = cat.order;
    this.newStatus = cat.status;
    this.showAddModal = true;
  }

  closeModal(): void {
    this.showAddModal = false;
    this.editingCategoryId = null;
  }

  onCategoryNameInput(event: Event): void {
    this.newCategoryName = formatCapitalizedInputEvent(event);
  }

  saveCategory(): void {
    const name = capitalizeFirstLetter(this.newCategoryName);
    if (!name) return;

    const userId = this.authService.currentUser()?.userId ?? undefined;
    const parentId = this.newParentCategoryId ? Number(this.newParentCategoryId) : null;
    this.isSaving = true;

    if (this.editingCategoryId !== null) {
      this.dealService
        .updateCategory(this.editingCategoryId, {
          categoryName: name,
          parentCategoryId: parentId,
          icon: this.newIcon.trim() || '🛍️',
          displayOrder: Number(this.newDisplayOrder) || 0,
          status: this.newStatus,
          updatedBy: userId,
        })
        .subscribe({
          next: () => {
            this.isSaving = false;
            this.closeModal();
            this.toast.success(`Category "${name}" updated successfully!`);
            this.loadCategories();
          },
          error: (err) => {
            this.isSaving = false;
            this.toast.error(err?.error?.message || 'Failed to update category (Admin login required).');
            this.closeModal();
            this.cdr.detectChanges();
          },
        });
    } else {
      this.dealService
        .createCategory(name, userId, {
          parentCategoryId: parentId,
          icon: this.newIcon.trim() || '🛍️',
          displayOrder: Number(this.newDisplayOrder) || 0,
        })
        .subscribe({
          next: () => {
            this.isSaving = false;
            this.closeModal();
            this.toast.success(`Category "${name}" created successfully!`);
            this.loadCategories();
          },
          error: (err) => {
            this.isSaving = false;
            this.toast.error(err?.error?.message || 'Failed to create category (Admin login required).');
            this.closeModal();
            this.cdr.detectChanges();
          },
        });
    }
  }

  deleteCategory(cat: CategoryRow): void {
    this.pendingDeleteCategory = cat;
  }

  cancelDelete(): void {
    this.pendingDeleteCategory = null;
  }

  confirmDelete(): void {
    const cat = this.pendingDeleteCategory;
    if (!cat) return;

    this.isDeleting = true;
    const userId = this.authService.currentUser()?.userId ?? undefined;
    this.dealService.deleteCategory(cat.categoryId, userId).subscribe({
      next: () => {
        this.isDeleting = false;
        this.pendingDeleteCategory = null;
        if (this.categories.length === 1 && this.currentPage > 0) {
          this.currentPage--;
        }
        this.toast.success(`Category "${cat.name}" deleted.`);
        this.loadCategories();
      },
      error: (err) => {
        this.isDeleting = false;
        this.pendingDeleteCategory = null;
        this.toast.error(err?.error?.message || 'Failed to delete category (Admin login required).');
        this.cdr.detectChanges();
      },
    });
  }
}
