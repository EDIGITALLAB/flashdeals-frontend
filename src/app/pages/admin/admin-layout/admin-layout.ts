import { Component, ElementRef, HostListener, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterOutlet, RouterLink } from '@angular/router';
import { AdminSidebar } from '../../../components/admin-sidebar/admin-sidebar';
import { AuthService } from '../../../services/auth.service';
import { formatNameInitials } from '../../../utils/format-initials';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, AdminSidebar],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css'
})
export class AdminLayout {
  @ViewChild('profileMenuContainer') profileMenuContainer?: ElementRef<HTMLElement>;
  profileMenuOpen: boolean = false;

  constructor(
    public authService: AuthService,
    private router: Router
  ) {}

  get avatarInitials(): string {
    return formatNameInitials(this.authService.portalDisplayName(), 'A');
  }

  get storefrontRoute(): string {
    const userId = this.authService.portalUser()?.userId;
    return this.authService.isSeller() && userId ? '/store-details' : '/';
  }

  get storefrontQueryParams(): Record<string, any> | null {
    const userId = this.authService.portalUser()?.userId;
    return this.authService.isSeller() && userId ? { sellerId: userId } : null;
  }

  toggleProfileMenu(event: Event) {
    event.stopPropagation();
    this.profileMenuOpen = !this.profileMenuOpen;
  }

  closeProfileMenu() {
    this.profileMenuOpen = false;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event) {
    if (!this.profileMenuOpen) return;
    const container = this.profileMenuContainer?.nativeElement;
    if (container && !container.contains(event.target as Node)) {
      this.profileMenuOpen = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey() {
    this.profileMenuOpen = false;
  }

  logout() {
    this.profileMenuOpen = false;
    this.authService.logoutPortal();
    this.router.navigate(['/admin/login']);
  }
}
