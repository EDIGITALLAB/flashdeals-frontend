import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="toast-stack" *ngIf="toastService.toasts().length > 0">
      <div
        *ngFor="let t of toastService.toasts()"
        class="toast-box"
        [class.toast-success]="t.type === 'success'"
        [class.toast-error]="t.type === 'error'"
        [class.toast-info]="t.type === 'info'"
      >
        <span class="toast-icon">
          {{ t.type === 'success' ? '✅' : t.type === 'error' ? '⚠️' : 'ℹ️' }}
        </span>
        <span class="toast-msg">{{ t.message }}</span>
        <button type="button" class="toast-close" (click)="toastService.dismiss(t.id)" aria-label="Close">
          ×
        </button>
      </div>
    </div>
  `,
  styles: [`
    .toast-stack {
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 9999;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-width: 390px;
      width: calc(100vw - 32px);
      pointer-events: none;
    }
    .toast-box {
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 13px 16px;
      border-radius: 12px;
      background: #ffffff;
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.16);
      border-left: 4px solid #3b82f6;
      font-size: 13.5px;
      font-weight: 500;
      color: #1e1e2e;
      animation: toastSlideIn 0.22s ease-out;
    }
    .toast-success {
      border-left-color: #16a34a;
      background: #f0fdf4;
      color: #166534;
    }
    .toast-error {
      border-left-color: #dc2626;
      background: #fef2f2;
      color: #991b1b;
    }
    .toast-info {
      border-left-color: #ff3f6c;
      background: #fff1f2;
      color: #9f1239;
    }
    .toast-icon {
      font-size: 16px;
      flex-shrink: 0;
    }
    .toast-msg {
      flex: 1;
      line-height: 1.4;
    }
    .toast-close {
      background: none;
      border: none;
      font-size: 18px;
      line-height: 1;
      cursor: pointer;
      color: inherit;
      opacity: 0.65;
      padding: 2px 4px;
    }
    .toast-close:hover {
      opacity: 1;
    }
    @keyframes toastSlideIn {
      from {
        opacity: 0;
        transform: translateX(24px);
      }
      to {
        opacity: 1;
        transform: translateX(0);
      }
    }
  `]
})
export class ToastContainer {
  toastService = inject(ToastService);
}
