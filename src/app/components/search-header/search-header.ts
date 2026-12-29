import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';
import { StatePickerComponent } from '../state-picker/state-picker';

@Component({
  selector: 'app-search-header',
  imports: [RouterLink, CommonModule, StatePickerComponent],
  templateUrl: './search-header.html',
  styleUrl: './search-header.css',
})
export class SearchHeader {
  private authService = inject(AuthService);
  private notificationService = inject(NotificationService);
  private searchTimer: any = null;

  @Input() searchQuery = '';
  @Input() wishlistActive = false;
  @Input() wishlistCount = 0;

  @Output() filterToggle = new EventEmitter<void>();
  @Output() searchChange = new EventEmitter<string>();
  @Output() wishlistToggle = new EventEmitter<void>();
  showMobileSearch = false;

  onFilterClick() {
    this.filterToggle.emit();
  }

  onWishlistClick() {
    this.wishlistToggle.emit();
  }

  onSearchInput(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery = value;
    this.searchChange.emit(value);

    // Track user search interest for automatic deal alerts (debounced)
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }
    const trimmed = value.trim();
    if (trimmed.length >= 2 && this.authService.isLoggedIn()) {
      this.searchTimer = setTimeout(() => {
        this.notificationService.recordSearchInterest(trimmed);
      }, 900);
    }
  }

  clearSearch() {
    this.searchQuery = '';
    this.searchChange.emit('');
  }

  toggleMobileSearch() {
    this.showMobileSearch = !this.showMobileSearch;
  }
}
