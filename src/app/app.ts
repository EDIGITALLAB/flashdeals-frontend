import { Component, effect, inject, signal } from '@angular/core';
import { Router, RouterOutlet, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MobileNav } from './components/mobile-nav/mobile-nav';
import { Footer } from './components/footer/footer';
import { ThemeSwitcher } from './components/theme-switcher/theme-switcher';
import { ToastContainer } from './components/toast-container/toast-container';
import { SellerPreviewBarComponent } from './components/seller-preview-bar/seller-preview-bar';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, MobileNav, Footer, ThemeSwitcher, ToastContainer, SellerPreviewBarComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  readonly authService = inject(AuthService);
  protected readonly title = signal('flashdeals');
  private readonly isAdminRouteSignal = signal(false);
  isAdminRoute: boolean = false;

  constructor(private router: Router) {
    effect(() => {
      const showPreview = !this.isAdminRouteSignal() && this.authService.isPortalLoggedIn();
      if (typeof document !== 'undefined') {
        document.documentElement.style.setProperty('--preview-bar-h', showPreview ? '40px' : '0px');
      }
    });

    this.router.events.subscribe(event => {
      if (event instanceof NavigationEnd) {
        const url = event.urlAfterRedirects;
        const hideChrome =
          url.startsWith('/admin') ||
          url.startsWith('/seller') ||
          url.startsWith('/login') ||
          url.startsWith('/register');
        this.isAdminRoute = hideChrome;
        this.isAdminRouteSignal.set(hideChrome);
      }
    });
  }
}
