import { Injectable, computed, inject, signal } from '@angular/core';
import { catchError, forkJoin, of } from 'rxjs';
import { DealService } from './deal.service';

export const DEFAULT_CITY = 'Bengaluru';

export const SUPPORTED_CITIES: string[] = [DEFAULT_CITY];

const CITY_ALIASES: Record<string, string> = {
  bangalore: DEFAULT_CITY,
  bengaluru: DEFAULT_CITY,
  'bengaluru urban': DEFAULT_CITY,
  'bangalore urban': DEFAULT_CITY,
};

const STORAGE_CITY_KEY = 'flashdeals_selected_city';

export interface CityAvailabilityOption {
  name: string;
  storeCount: number;
  activeDealCount: number;
}

@Injectable({
  providedIn: 'root',
})
export class LocationService {
  private dealService = inject(DealService);

  readonly defaultCity = DEFAULT_CITY;
  readonly selectedCity = signal<string>(DEFAULT_CITY);
  readonly detectedCity = signal<string | null>(null);
  readonly isDetecting = signal<boolean>(false);
  readonly detectionStatus = signal<string>('');
  readonly citySelectionVersion = signal<number>(0);
  readonly cityAvailability = signal<CityAvailabilityOption[]>([
    { name: DEFAULT_CITY, storeCount: 0, activeDealCount: 0 },
  ]);

  /** Active city passed to store/deal paged queries. */
  readonly activeCityFilter = computed<string | null>(() => this.selectedCity());

  private initialized = false;

  constructor() {
    this.initializeLocation();
  }

  private initializeLocation(): void {
    if (this.initialized) return;
    this.initialized = true;

    this.refreshCityAvailability();

    if (typeof window === 'undefined') {
      return;
    }

    // Clear legacy state-wide storage keys and lock selection to supported cities
    this.safeRemoveStorage('flashdeals_selected_state');
    this.safeRemoveStorage('flashdeals_location_mode');

    const saved = this.normalizeCityName(this.safeGetStorage(STORAGE_CITY_KEY));
    const resolved = saved && SUPPORTED_CITIES.includes(saved) ? saved : DEFAULT_CITY;
    this.selectedCity.set(resolved);
    this.safeSetStorage(STORAGE_CITY_KEY, resolved);
  }

  refreshCityAvailability(): void {
    forkJoin({
      storesRes: this.dealService
        .getStoresPaged({ status: 'ACTIVE', city: DEFAULT_CITY, page: 0, size: 1 })
        .pipe(catchError(() => of(null))),
      dealsRes: this.dealService
        .getDealsPaged({ dealStatus: 'ACTIVE', city: DEFAULT_CITY, page: 0, size: 1 })
        .pipe(catchError(() => of(null))),
    }).subscribe(({ storesRes, dealsRes }) => {
      this.cityAvailability.set([
        {
          name: DEFAULT_CITY,
          storeCount: storesRes?.totalElements ?? 0,
          activeDealCount: dealsRes?.totalElements ?? 0,
        },
      ]);
    });
  }

  setSelectedCity(cityName: string): void {
    const normalized = this.normalizeCityName(cityName) || DEFAULT_CITY;
    const supported = SUPPORTED_CITIES.includes(normalized) ? normalized : DEFAULT_CITY;
    this.selectedCity.set(supported);
    this.citySelectionVersion.update((v) => v + 1);
    this.safeSetStorage(STORAGE_CITY_KEY, supported);
  }

  getCityOptions(): CityAvailabilityOption[] {
    return this.cityAvailability();
  }

  async detectExactLocation(): Promise<boolean> {
    if (typeof window === 'undefined') return false;

    this.isDetecting.set(true);
    this.detectionStatus.set('Detecting your current location...');

    const gpsCity = await this.tryBrowserGeolocation();
    const foundCity = gpsCity ?? (await this.tryIpGeolocation());

    if (!foundCity) {
      this.detectionStatus.set(`Unable to detect location. Showing ${DEFAULT_CITY} offers.`);
      this.isDetecting.set(false);
      return false;
    }

    this.detectedCity.set(foundCity);
    const normalized = this.normalizeCityName(foundCity);
    if (normalized && SUPPORTED_CITIES.includes(normalized)) {
      this.setSelectedCity(normalized);
      this.detectionStatus.set(`Detected: ${normalized}`);
      this.isDetecting.set(false);
      return true;
    }

    this.setSelectedCity(DEFAULT_CITY);
    this.detectionStatus.set(
      `Detected ${foundCity}. Currently serving ${DEFAULT_CITY} only.`
    );
    this.isDetecting.set(false);
    return true;
  }

  private async tryBrowserGeolocation(): Promise<string | null> {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return null;
    }
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 7000,
          maximumAge: 300000,
        });
      });

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}&zoom=10&addressdetails=1`,
          {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          }
        );
        if (!res.ok) return null;
        const data = await res.json();
        const addr = data?.address || {};
        return addr.city || addr.town || addr.state_district || addr.county || null;
      } finally {
        clearTimeout(timeoutId);
      }
    } catch {
      return null;
    }
  }

  private async tryIpGeolocation(): Promise<string | null> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch('https://ipwho.is/', {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data?.success === false) return null;
      return data?.city || null;
    } catch {
      return null;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  normalizeCityName(raw?: string | null): string | null {
    if (!raw || typeof raw !== 'string') return null;
    const cleaned = raw.trim().replace(/\s+/g, ' ');
    if (!cleaned) return null;
    const lower = cleaned.toLowerCase();
    return CITY_ALIASES[lower] || cleaned;
  }

  private safeGetStorage(key: string): string | null {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  private safeSetStorage(key: string, value: string): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
      }
    } catch {
      // ignore storage errors
    }
  }

  private safeRemoveStorage(key: string): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(key);
      }
    } catch {
      // ignore storage errors
    }
  }
}
