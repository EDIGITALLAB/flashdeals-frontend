import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-profile-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './profile-sidebar.html',
  styleUrl: './profile-sidebar.css',
})
export class ProfileSidebar {
  @Input() activeMenu: string = 'personal';
  @Output() menuChanged = new EventEmitter<string>();

  private router = inject(Router);
  constructor(public authService: AuthService) {}

  selectMenu(menu: string) {
    this.menuChanged.emit(menu);
  }

  logout() {
    this.authService.logout('all');
    this.router.navigate(['/']);
  }
}
