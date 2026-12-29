import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-pagination-bar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="pagination-bar" *ngIf="totalElements > 0 || page > 0">
      <div class="pagination-info">
        Showing <strong>{{ startIndex }}</strong> – <strong>{{ endIndex }}</strong> of
        <strong>{{ totalElements | number }}</strong> {{ itemLabel }}
      </div>

      <div class="pagination-actions">
        <div class="page-buttons" *ngIf="totalPages >= 1">
          <button
            type="button"
            class="page-btn"
            [disabled]="page <= 0"
            (click)="goToPage(page - 1)"
            title="Previous page"
          >
            ‹
          </button>

          <ng-container *ngFor="let item of visiblePages">
            <span *ngIf="item === -1" class="page-ellipsis">…</span>
            <button
              *ngIf="item !== -1"
              type="button"
              class="page-btn"
              [class.active]="item === page"
              (click)="goToPage(item)"
            >
              {{ item + 1 }}
            </button>
          </ng-container>

          <button
            type="button"
            class="page-btn"
            [disabled]="page >= totalPages - 1"
            (click)="goToPage(page + 1)"
            title="Next page"
          >
            ›
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .pagination-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      padding: 14px 4px 4px;
      margin-top: 8px;
      border-top: 1px solid #f1f5f9;
      font-size: 13px;
      color: #64748b;
    }

    .pagination-info strong {
      color: #1e293b;
      font-weight: 700;
    }

    .pagination-actions {
      display: flex;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
    }

    .page-buttons {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .page-btn {
      min-width: 32px;
      height: 32px;
      padding: 0 9px;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
      color: #334155;
      font-size: 13px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: all 0.15s ease;
    }

    .page-btn:hover:not(:disabled):not(.active) {
      border-color: #ff3f6c;
      color: #ff3f6c;
      background: #fff1f2;
    }

    .page-btn.active {
      background: #ff3f6c;
      border-color: #ff3f6c;
      color: #ffffff;
      box-shadow: 0 2px 8px rgba(255, 63, 108, 0.25);
    }

    .page-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    .page-ellipsis {
      padding: 0 4px;
      color: #94a3b8;
      font-weight: 600;
    }
  `]
})
export class PaginationBarComponent {
  @Input() page: number = 0;
  @Input() size: number = 10;
  @Input() totalElements: number = 0;
  @Input() totalPages: number = 0;
  @Input() itemLabel: string = 'items';

  @Output() pageChange = new EventEmitter<number>();

  get startIndex(): number {
    if (this.totalElements === 0) return 0;
    return this.page * this.size + 1;
  }

  get endIndex(): number {
    return Math.min(this.totalElements, (this.page + 1) * this.size);
  }

  get visiblePages(): number[] {
    const total = Math.max(1, this.totalPages);
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i);
    }
    const pages: number[] = [0];
    const start = Math.max(1, this.page - 1);
    const end = Math.min(total - 2, this.page + 1);
    if (start > 1) pages.push(-1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < total - 2) pages.push(-1);
    pages.push(total - 1);
    return pages;
  }

  goToPage(target: number): void {
    if (target < 0 || target >= this.totalPages || target === this.page) return;
    this.pageChange.emit(target);
  }
}
