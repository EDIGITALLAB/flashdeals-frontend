import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { formatNameInitials } from '../../utils/format-initials';

@Component({
  selector: 'app-admin-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './admin-sidebar.html',
  styleUrl: './admin-sidebar.css'
})
export class AdminSidebar {
  @Input() activeItem: string = 'dashboard';
  dealsExpanded: boolean = true;

  constructor(
    private router: Router,
    public authService: AuthService
  ) {}

  get isAdmin(): boolean {
    return this.authService.isAdmin();
  }

  get isSeller(): boolean {
    return this.authService.isSeller();
  }

  get avatarInitials(): string {
    return formatNameInitials(this.authService.portalDisplayName(), 'A');
  }

  toggleDeals() {
    this.dealsExpanded = !this.dealsExpanded;
  }

  logout() {
    this.authService.logoutPortal();
    this.router.navigate(['/admin/login']);
  }
}
