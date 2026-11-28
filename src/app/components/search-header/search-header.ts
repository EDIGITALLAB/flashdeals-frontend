import { Component, Output, EventEmitter } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-search-header',
  imports: [RouterLink, CommonModule],
  templateUrl: './search-header.html',
  styleUrl: './search-header.css',
})
export class SearchHeader {
  @Output() filterToggle = new EventEmitter<void>();
  @Output() searchChange = new EventEmitter<string>();
  showMobileSearch = false;
  searchQuery = '';

  onFilterClick() {
    this.filterToggle.emit();
  }

  onSearchInput(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery = value;
    this.searchChange.emit(value);
  }

  clearSearch() {
    this.searchQuery = '';
    this.searchChange.emit('');
  }

  toggleMobileSearch() {
    this.showMobileSearch = !this.showMobileSearch;
  }
}
