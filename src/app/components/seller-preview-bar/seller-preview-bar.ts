import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-seller-preview-bar',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="portal-preview-bar" role="region" aria-label="Portal Storefront Preview Controls">
      <div class="preview-left">
        <span class="preview-role-pill">
          <span class="material-symbols-outlined">storefront</span>
          {{ authService.isAdmin() ? 'Admin Preview Mode' : 'Seller Storefront Preview' }}
        </span>
        <span class="preview-subtext">
          Signed in as <strong>{{ authService.portalDisplayName() }}</strong> · Viewing public customer site
        </span>
      </div>

      <div class="preview-actions">
        @if (authService.isSeller() && authService.portalUser()?.userId) {
          <a
            [routerLink]="['/store-details']"
            [queryParams]="{ sellerId: authService.portalUser()!.userId }"
            class="preview-link"
          >
            <span class="material-symbols-outlined">store</span>
            <span>My Storefront</span>
          </a>
        }
        <a routerLink="/" class="preview-link">
          <span class="material-symbols-outlined">home</span>
          <span>All Deals Home</span>
        </a>
        <a [routerLink]="authService.portalRoute('add-deal')" class="preview-link">
          <span class="material-symbols-outlined">add_circle</span>
          <span>Add Deal</span>
        </a>
        <a [routerLink]="authService.portalRoute('dashboard')" class="preview-back-btn">
          <span class="material-symbols-outlined">arrow_back</span>
          <span>Back to {{ authService.isAdmin() ? 'Admin' : 'Seller' }} Dashboard</span>
        </a>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      position: sticky;
      top: 0;
      z-index: 1050;
    }

    .portal-preview-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-height: 40px;
      box-sizing: border-box;
      padding: 6px 28px;
      background: linear-gradient(90deg, #0f172a 0%, #1e293b 100%);
      color: #e2e8f0;
      font-family: 'Outfit', sans-serif;
      font-size: 12.5px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.12);
      flex-wrap: wrap;
    }

    .preview-left {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .preview-role-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 10px;
      border-radius: 999px;
      background: rgba(255, 63, 108, 0.2);
      border: 1px solid rgba(255, 107, 139, 0.45);
      color: #ffd0db;
      font-weight: 700;
      font-size: 11.5px;
    }

    .preview-role-pill .material-symbols-outlined {
      font-size: 15px;
    }

    .preview-subtext {
      color: #cbd5e1;
    }

    .preview-subtext strong {
      color: #ffffff;
      font-weight: 700;
    }

    .preview-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .preview-link {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 11px;
      border-radius: 8px;
      color: #e2e8f0;
      background: rgba(255, 255, 255, 0.08);
      text-decoration: none;
      font-weight: 600;
      transition: background 0.18s ease, color 0.18s ease;
    }

    .preview-link:hover {
      background: rgba(255, 255, 255, 0.16);
      color: #ffffff;
    }

    .preview-link .material-symbols-outlined,
    .preview-back-btn .material-symbols-outlined {
      font-size: 15px;
    }

    .preview-back-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 13px;
      border-radius: 8px;
      background: linear-gradient(135deg, #ff3f6c 0%, #ff6b8b 100%);
      color: #ffffff;
      text-decoration: none;
      font-weight: 700;
      box-shadow: 0 2px 8px rgba(255, 63, 108, 0.35);
      transition: transform 0.16s ease, box-shadow 0.16s ease;
    }

    .preview-back-btn:hover {
      transform: translateY(-1px);
      box-shadow: 0 4px 12px rgba(255, 63, 108, 0.45);
    }

    @media (max-width: 768px) {
      .portal-preview-bar {
        padding: 8px 14px;
        gap: 8px;
      }

      .preview-subtext {
        display: none;
      }
    }
  `]
})
export class SellerPreviewBarComponent {
  readonly authService = inject(AuthService);
}
