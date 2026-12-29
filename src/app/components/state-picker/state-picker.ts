import { Component, ElementRef, HostListener, Input, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LocationService } from '../../services/location.service';

@Component({
  selector: 'app-state-picker',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './state-picker.html',
  styleUrl: './state-picker.css',
})
export class StatePickerComponent {
  @Input() compact = false;

  readonly locationService = inject(LocationService);
  private elementRef = inject(ElementRef);

  showDropdown = signal(false);

  readonly cityOptions = computed(() => this.locationService.getCityOptions());

  toggleDropdown(event: Event): void {
    event.stopPropagation();
    const nextOpen = !this.showDropdown();
    this.showDropdown.set(nextOpen);
    if (nextOpen) {
      this.locationService.refreshCityAvailability();
    }
  }

  selectCity(cityName: string, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.locationService.setSelectedCity(cityName);
    this.showDropdown.set(false);
  }

  async detectLocation(event: Event): Promise<void> {
    event.stopPropagation();
    const ok = await this.locationService.detectExactLocation();
    if (ok) {
      setTimeout(() => this.showDropdown.set(false), 350);
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.showDropdown() && !this.elementRef.nativeElement.contains(event.target as Node)) {
      this.showDropdown.set(false);
    }
  }
}
