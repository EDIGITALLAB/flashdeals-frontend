import { Component, ElementRef, HostListener, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';
import { SidebarService } from '../../services/sidebar.service';
import { ThemeService } from '../../services/theme.service';
import { WishlistService } from '../../services/wishlist.service';
import { StatePickerComponent } from '../state-picker/state-picker';
import { NotificationDropdownComponent } from '../notification-dropdown/notification-dropdown';

@Component({
  selector: 'app-navbar',
  imports: [CommonModule, FormsModule, RouterLink, StatePickerComponent, NotificationDropdownComponent],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class Navbar {
  readonly authService = inject(AuthService);
  readonly wishlistService = inject(WishlistService);
  private readonly notificationService = inject(NotificationService);
  @ViewChild('profileMenuContainer') profileMenuContainer?: ElementRef<HTMLElement>;

  navSearchQuery = '';
  showMobileSearch = false;
  showProfileMenu = false;

  constructor(
    private router: Router,
    public sidebarService: SidebarService,
    public themeService: ThemeService
  ) {}

  get activeDisplayName(): string {
    return this.authService.activeDisplayName();
  }

  get activeInitial(): string {
    return this.authService.activeInitial() || 'U';
  }

  get activeSubtext(): string {
    const user = this.authService.activeUser();
    return user?.email || user?.mobile || 'Signed in account';
  }

  get activeProfileRoute(): string {
    return this.authService.isAdmin() || this.authService.isSeller()
      ? this.authService.portalRoute('profile')
      : '/profile';
  }

  toggleProfileMenu(event: Event) {
    event.stopPropagation();
    this.showProfileMenu = !this.showProfileMenu;
  }

  closeProfileMenu() {
    this.showProfileMenu = false;
  }

  logoutActiveUser() {
    this.showProfileMenu = false;
    this.authService.logout('all');
    if (this.router.url.startsWith('/profile')) {
      this.router.navigate(['/']);
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event) {
    if (!this.showProfileMenu) return;
    const container = this.profileMenuContainer?.nativeElement;
    if (container && !container.contains(event.target as Node)) {
      this.showProfileMenu = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey() {
    this.showProfileMenu = false;
  }

  toggleSidebar() {
    this.sidebarService.toggle();
  }

  onSearchSubmit() {
    const q = this.navSearchQuery.trim();
    if (q.length >= 2) {
      this.notificationService.recordSearchInterest(q);
    }
    this.showMobileSearch = false;
    this.router.navigate(['/explore'], {
      queryParams: q ? { q } : {},
    });
  }

  goToMyDeals() {
    this.router.navigate(['/explore']);
  }

  goToWishlist() {
    this.router.navigate(['/explore'], { queryParams: { wishlist: 'true' } });
  }

  toggleMobileSearch() {
    this.showMobileSearch = !this.showMobileSearch;
  }
}
