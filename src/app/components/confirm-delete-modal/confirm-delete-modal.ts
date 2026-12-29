import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-confirm-delete-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="delete-modal-backdrop" *ngIf="isOpen" (click)="onCancel()">
      <div class="delete-modal-card" (click)="$event.stopPropagation()">
        <div class="delete-icon-circle">🗑️</div>
        <h3 class="delete-modal-title">{{ title }}</h3>
        <p class="delete-modal-text">
          Are you sure you want to delete
          <strong *ngIf="itemName">"{{ itemName }}"</strong>
          <span *ngIf="!itemName">this item</span>?
          This action cannot be undone.
        </p>
        <div class="delete-modal-actions">
          <button type="button" class="btn-cancel" (click)="onCancel()" [disabled]="isDeleting">
            Cancel
          </button>
          <button type="button" class="btn-confirm-delete" (click)="onConfirm()" [disabled]="isDeleting">
            {{ isDeleting ? 'Deleting...' : 'Delete' }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .delete-modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.45);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      padding: 16px;
    }
    .delete-modal-card {
      background: #ffffff;
      border-radius: 18px;
      padding: 28px 24px 24px;
      width: 100%;
      max-width: 400px;
      text-align: center;
      box-shadow: 0 20px 50px rgba(15, 23, 42, 0.18);
      animation: popIn 0.18s ease-out;
    }
    @keyframes popIn {
      from { opacity: 0; transform: scale(0.94); }
      to { opacity: 1; transform: scale(1); }
    }
    .delete-icon-circle {
      width: 54px;
      height: 54px;
      margin: 0 auto 14px;
      border-radius: 50%;
      background: #fee2e2;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
    }
    .delete-modal-title {
      margin: 0 0 8px;
      font-size: 19px;
      font-weight: 700;
      color: #1e1e2e;
    }
    .delete-modal-text {
      margin: 0 0 22px;
      font-size: 14px;
      color: #64748b;
      line-height: 1.5;
    }
    .delete-modal-actions {
      display: flex;
      gap: 10px;
      justify-content: center;
    }
    .btn-cancel {
      flex: 1;
      height: 42px;
      border-radius: 10px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
      color: #334155;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-cancel:hover { background: #f8fafc; }
    .btn-confirm-delete {
      flex: 1;
      height: 42px;
      border-radius: 10px;
      border: none;
      background: #ef4444;
      color: #ffffff;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-confirm-delete:hover { background: #dc2626; }
    .btn-confirm-delete:disabled, .btn-cancel:disabled {
      opacity: 0.65;
      cursor: not-allowed;
    }
  `]
})
export class ConfirmDeleteModal {
  @Input() isOpen: boolean = false;
  @Input() title: string = 'Delete Confirmation';
  @Input() itemName: string = '';
  @Input() isDeleting: boolean = false;

  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  onConfirm() {
    this.confirmed.emit();
  }

  onCancel() {
    if (!this.isDeleting) {
      this.cancelled.emit();
    }
  }
}
