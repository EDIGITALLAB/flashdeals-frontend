import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable, forkJoin } from 'rxjs';
import { ConfirmDeleteModal } from '../../../components/confirm-delete-modal/confirm-delete-modal';
import { PaginationBarComponent } from '../../../components/pagination-bar/pagination-bar';
import { SkeletonLoaderComponent } from '../../../components/skeleton-loader/skeleton-loader';
import { AuthService } from '../../../services/auth.service';
import { BackendUser, UserService } from '../../../services/user.service';
import { ToastService } from '../../../services/toast.service';

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    ConfirmDeleteModal,
    PaginationBarComponent,
    SkeletonLoaderComponent,
  ],
  templateUrl: './admin-users.html',
  styleUrl: './admin-users.css'
})
export class AdminUsers implements OnInit, OnDestroy {
  users: BackendUser[] = [];
  isLoading: boolean = true;
  isTableLoading: boolean = false;
  isUpdating: boolean = false;
  isDeleting: boolean = false;

  // Pagination & Filter states
  currentPage: number = 0;
  pageSize: number = 10;
  totalElements: number = 0;
  totalPages: number = 0;
  searchQuery: string = '';
  roleFilter: string = 'ALL';
  statusFilter: string = 'ALL';

  // Manage Account Modal (Suspend / Block / Lock / Deactivate / Activate / Change Role)
  manageTargetUser: BackendUser | null = null;
  editStatus: 'ACTIVE' | 'INACTIVE' | 'LOCKED' | 'SUSPENDED' = 'SUSPENDED';
  editRole: 'CUSTOMER' | 'SELLER' | 'ADMIN' = 'SELLER';
  statusReason: string = '';

  // Delete Confirmation Modal
  pendingDeleteUser: BackendUser | null = null;

  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private userService: UserService,
    private authService: AuthService,
    private toast: ToastService,
    private cdr: ChangeDetectorRef
  ) {}

  get currentAdminUserId(): number | null {
    return this.authService.currentUser()?.userId ?? null;
  }

  isSelfUser(u: BackendUser): boolean {
    return this.currentAdminUserId !== null && u.userId === this.currentAdminUserId;
  }

  ngOnInit(): void {
    this.loadUsers();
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
      this.loadUsers();
    }, 300);
  }

  onFilterChange(): void {
    this.currentPage = 0;
    this.loadUsers();
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadUsers();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.currentPage = 0;
    this.loadUsers();
  }

  loadUsers(): void {
    const firstLoad = this.isLoading && this.users.length === 0;
    if (!firstLoad) {
      this.isTableLoading = true;
    }

    this.userService
      .getUsersPaged({
        page: this.currentPage,
        size: this.pageSize,
        sort: 'userId,desc',
        search: this.searchQuery.trim() || undefined,
        role: this.roleFilter,
        status: this.statusFilter,
        includeDeleted: true,
      })
      .subscribe({
        next: (res) => {
          this.users = res.content || [];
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
          if (err?.status === 401 || err?.status === 403) {
            this.toast.error('Admin login required to view users. Please sign in with an Admin account.');
          } else {
            this.toast.error(err?.error?.message || 'Failed to load users from backend.');
          }
          this.cdr.detectChanges();
        },
      });
  }

  get filteredUsers(): BackendUser[] {
    return this.users;
  }

  get hasActiveFilters(): boolean {
    return this.searchQuery.trim() !== '' || this.roleFilter !== 'ALL' || this.statusFilter !== 'ALL';
  }

  resetFilters(): void {
    this.searchQuery = '';
    this.roleFilter = 'ALL';
    this.statusFilter = 'ALL';
    this.currentPage = 0;
    this.loadUsers();
  }

  getFullName(u: BackendUser): string {
    return [u.firstName, u.lastName].filter(Boolean).join(' ') || u.mobile || 'Unknown';
  }

  openManageModal(
    u: BackendUser,
    presetStatus?: 'ACTIVE' | 'INACTIVE' | 'LOCKED' | 'SUSPENDED'
  ): void {
    if (this.isSelfUser(u)) {
      this.toast.error('You cannot suspend or modify your own active Admin account.');
      return;
    }
    this.manageTargetUser = u;
    const currentStatus = (u.status || 'ACTIVE').toUpperCase() as
      | 'ACTIVE'
      | 'INACTIVE'
      | 'LOCKED'
      | 'SUSPENDED';
    this.editStatus = presetStatus ?? currentStatus;
    this.editRole = ((u.role || 'CUSTOMER').toUpperCase() as 'CUSTOMER' | 'SELLER' | 'ADMIN');
    this.statusReason = u.statusReason || '';
  }

  applyQuickReason(text: string): void {
    this.statusReason = text;
  }

  closeManageModal(): void {
    this.manageTargetUser = null;
    this.statusReason = '';
  }

  quickActivateUser(u: BackendUser): void {
    if (this.isUpdating || u.deleted) return;
    this.isUpdating = true;
    const adminId = this.currentAdminUserId ?? undefined;

    this.userService.updateUserStatus(u.userId, 'ACTIVE', adminId, 'Reactivated by Admin').subscribe({
      next: () => {
        this.isUpdating = false;
        this.toast.success(`Account for "${this.getFullName(u)}" has been reactivated.`);
        this.loadUsers();
      },
      error: (err) => {
        this.isUpdating = false;
        this.toast.error(err?.error?.message || 'Failed to reactivate account.');
        this.cdr.detectChanges();
      },
    });
  }

  saveAccountChanges(): void {
    const u = this.manageTargetUser;
    if (!u || this.isUpdating) return;

    const adminId = this.currentAdminUserId ?? undefined;
    const roleChanged = this.editRole !== (u.role || '').toUpperCase();
    const statusChanged = this.editStatus !== (u.status || '').toUpperCase();
    const reasonChanged =
      this.editStatus !== 'ACTIVE' &&
      this.statusReason.trim() !== (u.statusReason || '').trim();

    if (!roleChanged && !statusChanged && !reasonChanged) {
      this.closeManageModal();
      return;
    }

    this.isUpdating = true;

    const calls: Observable<unknown>[] = [];
    if (roleChanged) {
      calls.push(this.userService.updateUser(u.userId, { role: this.editRole, updatedBy: adminId }));
    }
    if (statusChanged || reasonChanged) {
      calls.push(this.userService.updateUserStatus(u.userId, this.editStatus, adminId, this.statusReason));
    }

    forkJoin(calls).subscribe({
      next: () => {
        this.isUpdating = false;
        const name = this.getFullName(u);
        const targetStatus = this.editStatus;
        this.closeManageModal();
        if (statusChanged && targetStatus !== 'ACTIVE' && (u.role === 'SELLER' || this.editRole === 'SELLER')) {
          this.toast.success(
            `Seller "${name}" is now ${targetStatus}. Portal access revoked and live deals paused.`
          );
        } else {
          this.toast.success(`Account updated successfully for "${name}".`);
        }
        this.loadUsers();
      },
      error: (err) => {
        this.isUpdating = false;
        this.toast.error(err?.error?.message || 'Failed to update user account.');
        this.cdr.detectChanges();
      },
    });
  }

  requestDeleteUser(u: BackendUser): void {
    if (this.isSelfUser(u)) {
      this.toast.error('You cannot delete your own currently signed-in Admin account.');
      return;
    }
    this.pendingDeleteUser = u;
  }

  cancelDeleteUser(): void {
    this.pendingDeleteUser = null;
  }

  confirmDeleteUser(): void {
    const u = this.pendingDeleteUser;
    if (!u || this.isDeleting) return;

    this.isDeleting = true;
    const adminId = this.currentAdminUserId ?? undefined;

    this.userService.deleteUser(u.userId, adminId).subscribe({
      next: () => {
        this.isDeleting = false;
        this.pendingDeleteUser = null;
        this.toast.success(`User "${this.getFullName(u)}" archived and deactivated.`);
        this.loadUsers();
      },
      error: (err) => {
        this.isDeleting = false;
        this.pendingDeleteUser = null;
        this.toast.error(err?.error?.message || 'Failed to delete user.');
        this.cdr.detectChanges();
      },
    });
  }
}
