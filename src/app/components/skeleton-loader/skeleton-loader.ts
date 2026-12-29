import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';

export type SkeletonVariant =
  | 'table'
  | 'kpi'
  | 'dashboard'
  | 'seller-cards'
  | 'form'
  | 'notifications'
  | 'explore-list'
  | 'explore-grid';

@Component({
  selector: 'app-skeleton-loader',
  standalone: true,
  imports: [CommonModule],
  template: `
    <!-- 1. Table Skeleton -->
    <div *ngIf="variant === 'table'" class="sk-table-wrap">
      <div class="sk-table-header" *ngIf="showTableHeader">
        <div
          *ngFor="let col of colArray; let cIdx = index"
          class="sk-shimmer sk-th"
          [style.width]="getColWidth(cIdx, true)"
        ></div>
      </div>

      <div class="sk-table-row" *ngFor="let r of rowArray">
        <div class="sk-cell-main" *ngIf="hasAvatar" [style.flex]="columns > 5 ? '2' : '1.6'">
          <div class="sk-shimmer sk-thumb"></div>
          <div class="sk-cell-lines">
            <div class="sk-shimmer sk-line sk-w-75"></div>
            <div class="sk-shimmer sk-line sm sk-w-45"></div>
          </div>
        </div>

        <div
          *ngFor="let col of remainingCols; let cIdx = index"
          class="sk-cell"
        >
          <div
            class="sk-shimmer sk-line"
            [style.width]="getColWidth(cIdx, false)"
          ></div>
        </div>
      </div>
    </div>

    <!-- 2. KPI / Stat Cards Skeleton -->
    <div
      *ngIf="variant === 'kpi'"
      class="sk-kpi-grid"
      [style.gridTemplateColumns]="'repeat(' + columns + ', minmax(0, 1fr))'"
    >
      <div class="sk-kpi-card" *ngFor="let card of cardArray">
        <div class="sk-shimmer sk-line sm sk-w-50"></div>
        <div class="sk-shimmer sk-kpi-num"></div>
      </div>
    </div>

    <!-- 3. Dashboard Overview Skeleton -->
    <div *ngIf="variant === 'dashboard'" class="sk-dashboard">
      <div class="sk-kpi-grid">
        <div class="sk-kpi-card" *ngFor="let c of [1, 2, 3, 4]">
          <div class="sk-dash-stat-top">
            <div class="sk-shimmer sk-icon-sq"></div>
            <div class="sk-shimmer sk-line sm sk-w-50"></div>
          </div>
          <div class="sk-dash-stat-btm">
            <div class="sk-shimmer sk-kpi-num"></div>
            <div class="sk-shimmer sk-pill-sm"></div>
          </div>
        </div>
      </div>

      <div class="sk-dash-charts">
        <div class="sk-card">
          <div class="sk-card-head">
            <div class="sk-shimmer sk-line md sk-w-35"></div>
            <div class="sk-shimmer sk-line sm sk-w-40"></div>
          </div>
          <div class="sk-shimmer sk-chart-box"></div>
        </div>

        <div class="sk-card">
          <div class="sk-card-head">
            <div class="sk-shimmer sk-line md sk-w-50"></div>
          </div>
          <div class="sk-donut-wrap">
            <div class="sk-shimmer sk-donut-circle"></div>
            <div class="sk-donut-legend">
              <div class="sk-shimmer sk-line sm sk-w-80" *ngFor="let l of [1, 2, 3]"></div>
            </div>
          </div>
        </div>
      </div>

      <div class="sk-dash-bottom">
        <div class="sk-card">
          <div class="sk-card-head">
            <div class="sk-shimmer sk-line md sk-w-30"></div>
            <div class="sk-shimmer sk-line sm" style="width: 64px;"></div>
          </div>
          <div class="sk-table-row" *ngFor="let r of [1, 2, 3, 4]">
            <div class="sk-cell" style="flex: 1.8;"><div class="sk-shimmer sk-line sk-w-80"></div></div>
            <div class="sk-cell"><div class="sk-shimmer sk-line sk-w-60"></div></div>
            <div class="sk-cell"><div class="sk-shimmer sk-line sk-w-70"></div></div>
            <div class="sk-cell"><div class="sk-shimmer sk-pill-sm"></div></div>
            <div class="sk-cell"><div class="sk-shimmer sk-pill-sm"></div></div>
          </div>
        </div>

        <div class="sk-card">
          <div class="sk-card-head">
            <div class="sk-shimmer sk-line md sk-w-55"></div>
          </div>
          <div class="sk-qa-list">
            <div class="sk-shimmer sk-qa-btn" *ngFor="let b of [1, 2, 3]"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- 4. Seller Cards Accordion Skeleton -->
    <div *ngIf="variant === 'seller-cards'" class="sk-seller-stack">
      <div class="sk-card sk-seller-card" *ngFor="let c of cardArray; let first = first">
        <div class="sk-seller-head">
          <div class="sk-seller-id">
            <div class="sk-shimmer sk-avatar-lg"></div>
            <div class="sk-cell-lines" style="width: 240px;">
              <div class="sk-shimmer sk-line md sk-w-70"></div>
              <div class="sk-shimmer sk-line sm sk-w-90"></div>
            </div>
          </div>
          <div class="sk-seller-pills">
            <div class="sk-shimmer sk-pill-md" *ngFor="let p of [1, 2, 3]"></div>
          </div>
        </div>
        <div *ngIf="first" class="sk-seller-body">
          <div class="sk-table-row" *ngFor="let r of [1, 2]">
            <div class="sk-cell-main" style="flex: 1.8;">
              <div class="sk-shimmer sk-thumb"></div>
              <div class="sk-cell-lines">
                <div class="sk-shimmer sk-line sk-w-75"></div>
                <div class="sk-shimmer sk-line sm sk-w-50"></div>
              </div>
            </div>
            <div class="sk-cell"><div class="sk-shimmer sk-line sk-w-65"></div></div>
            <div class="sk-cell"><div class="sk-shimmer sk-line sk-w-55"></div></div>
            <div class="sk-cell"><div class="sk-shimmer sk-pill-sm"></div></div>
          </div>
        </div>
      </div>
    </div>

    <!-- 5. Form Cards Skeleton -->
    <div *ngIf="variant === 'form'" class="sk-form-stack">
      <div class="sk-card" *ngFor="let c of cardArray">
        <div class="sk-shimmer sk-line lg sk-w-30" style="margin-bottom: 18px;"></div>
        <div class="sk-form-grid">
          <div class="sk-field" *ngFor="let f of fieldArray">
            <div class="sk-shimmer sk-line sm sk-w-35"></div>
            <div class="sk-shimmer sk-input-bar"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- 6. Notifications List Skeleton -->
    <div *ngIf="variant === 'notifications'" class="sk-notif-list">
      <div class="sk-notif-item" *ngFor="let r of rowArray">
        <div class="sk-shimmer sk-notif-icon"></div>
        <div class="sk-notif-body">
          <div class="sk-notif-top">
            <div class="sk-shimmer sk-line md sk-w-45"></div>
            <div class="sk-shimmer sk-line sm" style="width: 68px;"></div>
          </div>
          <div class="sk-shimmer sk-line sm sk-w-85"></div>
          <div class="sk-shimmer sk-line sm sk-w-60"></div>
        </div>
      </div>
    </div>

    <!-- 7. Explore List View Skeleton -->
    <div *ngIf="variant === 'explore-list'" class="sk-exp-list">
      <div class="sk-exp-card" *ngFor="let r of rowArray">
        <div class="sk-shimmer sk-exp-thumb"></div>
        <div class="sk-exp-body">
          <div class="sk-shimmer sk-line lg sk-w-65"></div>
          <div class="sk-shimmer sk-line sm sk-w-35"></div>
          <div class="sk-exp-pills">
            <div class="sk-shimmer sk-pill-sm"></div>
            <div class="sk-shimmer sk-pill-sm"></div>
          </div>
          <div class="sk-exp-bottom">
            <div class="sk-shimmer sk-line md" style="width: 140px;"></div>
            <div class="sk-shimmer sk-pill-md" style="width: 110px; height: 34px;"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- 8. Explore Grid View Skeleton -->
    <div *ngIf="variant === 'explore-grid'" class="sk-exp-grid">
      <div class="sk-exp-gcard" *ngFor="let r of rowArray">
        <div class="sk-shimmer sk-exp-gimg"></div>
        <div class="sk-exp-gbody">
          <div class="sk-shimmer sk-line sm sk-w-45"></div>
          <div class="sk-shimmer sk-line md sk-w-85"></div>
          <div class="sk-shimmer sk-line md sk-w-60"></div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
    }

    /* Table */
    .sk-table-wrap {
      display: flex;
      flex-direction: column;
      width: 100%;
    }
    .sk-table-header {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 12px 14px;
      border-bottom: 1px solid #f1f5f9;
    }
    .sk-th {
      flex: 1;
      height: 12px;
      border-radius: 6px;
    }
    .sk-table-row {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 12px 14px;
      border-bottom: 1px solid #f1f5f9;
    }
    .sk-table-row:last-child {
      border-bottom: none;
    }
    .sk-cell-main {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }
    .sk-cell {
      flex: 1;
      min-width: 0;
    }
    .sk-cell-lines {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 7px;
      min-width: 0;
    }
    .sk-thumb {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      flex-shrink: 0;
    }
    .sk-line {
      height: 13px;
      border-radius: 6px;
    }
    .sk-line.sm {
      height: 10px;
    }
    .sk-line.md {
      height: 15px;
    }
    .sk-line.lg {
      height: 18px;
    }

    .sk-w-30 { width: 30%; }
    .sk-w-35 { width: 35%; }
    .sk-w-40 { width: 40%; }
    .sk-w-45 { width: 45%; }
    .sk-w-50 { width: 50%; }
    .sk-w-55 { width: 55%; }
    .sk-w-60 { width: 60%; }
    .sk-w-65 { width: 65%; }
    .sk-w-70 { width: 70%; }
    .sk-w-75 { width: 75%; }
    .sk-w-80 { width: 80%; }
    .sk-w-85 { width: 85%; }
    .sk-w-90 { width: 90%; }

    /* KPI / Stats Grid */
    .sk-kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 16px;
    }
    .sk-kpi-card {
      background: rgba(255, 255, 255, 0.88);
      border: 1px solid #eef0f5;
      border-radius: 16px;
      padding: 14px 18px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .sk-kpi-num {
      width: 68px;
      height: 24px;
      border-radius: 8px;
    }

    /* Dashboard Layout */
    .sk-dashboard {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .sk-dash-stat-top {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .sk-icon-sq {
      width: 28px;
      height: 28px;
      border-radius: 8px;
    }
    .sk-dash-stat-btm {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .sk-pill-sm {
      width: 58px;
      height: 22px;
      border-radius: 999px;
    }
    .sk-pill-md {
      width: 76px;
      height: 26px;
      border-radius: 999px;
    }
    .sk-dash-charts {
      display: grid;
      grid-template-columns: 2fr 1fr;
      gap: 18px;
    }
    .sk-dash-bottom {
      display: grid;
      grid-template-columns: 2fr 1fr;
      gap: 18px;
    }
    .sk-card {
      background: rgba(255, 255, 255, 0.9);
      border: 1px solid #eef0f5;
      border-radius: 16px;
      padding: 20px;
    }
    .sk-card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
    }
    .sk-chart-box {
      width: 100%;
      height: 170px;
      border-radius: 12px;
    }
    .sk-donut-wrap {
      display: flex;
      align-items: center;
      gap: 20px;
      padding-top: 8px;
    }
    .sk-donut-circle {
      width: 132px;
      height: 132px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .sk-donut-legend {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .sk-qa-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .sk-qa-btn {
      width: 100%;
      height: 44px;
      border-radius: 10px;
    }

    /* Seller Cards */
    .sk-seller-stack {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .sk-seller-card {
      padding: 0;
      overflow: hidden;
    }
    .sk-seller-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 18px 22px;
      border-bottom: 1px solid #f1f5f9;
    }
    .sk-seller-id {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .sk-avatar-lg {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .sk-seller-pills {
      display: flex;
      gap: 8px;
    }
    .sk-seller-body {
      padding: 10px 18px;
    }

    /* Forms */
    .sk-form-stack {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .sk-form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
    .sk-field {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .sk-input-bar {
      height: 42px;
      width: 100%;
      border-radius: 10px;
    }

    /* Notifications */
    .sk-notif-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .sk-notif-item {
      display: flex;
      align-items: flex-start;
      gap: 14px;
      padding: 16px;
      background: #ffffff;
      border: 1px solid #eef0f5;
      border-radius: 14px;
    }
    .sk-notif-icon {
      width: 42px;
      height: 42px;
      border-radius: 12px;
      flex-shrink: 0;
    }
    .sk-notif-body {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .sk-notif-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }

    @media (max-width: 960px) {
      .sk-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .sk-dash-charts, .sk-dash-bottom, .sk-form-grid { grid-template-columns: 1fr; }
      .sk-exp-card { flex-direction: column; }
      .sk-exp-thumb { width: 100%; height: 150px; }
    }

    /* Explore Skeletons */
    .sk-exp-list {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .sk-exp-card {
      display: flex;
      gap: 18px;
      padding: 16px;
      background: rgba(255, 255, 255, 0.85);
      border: 1px solid #eef0f5;
      border-radius: 16px;
    }
    .sk-exp-thumb {
      width: 160px;
      height: 120px;
      border-radius: 12px;
      flex-shrink: 0;
    }
    .sk-exp-body {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 10px;
      justify-content: center;
    }
    .sk-exp-pills {
      display: flex;
      gap: 8px;
    }
    .sk-exp-bottom {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 4px;
    }
    .sk-exp-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
      gap: 18px;
    }
    .sk-exp-gcard {
      background: rgba(255, 255, 255, 0.85);
      border: 1px solid #eef0f5;
      border-radius: 16px;
      overflow: hidden;
    }
    .sk-exp-gimg {
      width: 100%;
      height: 170px;
    }
    .sk-exp-gbody {
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
  `],
})
export class SkeletonLoaderComponent {
  @Input() variant: SkeletonVariant = 'table';
  @Input() rows: number = 5;
  @Input() columns: number = 5;
  @Input() cards: number = 4;
  @Input() fieldsPerCard: number = 4;
  @Input() hasAvatar: boolean = true;
  @Input() showTableHeader: boolean = true;

  get rowArray(): number[] {
    return Array.from({ length: Math.max(1, this.rows) }, (_, i) => i);
  }

  get colArray(): number[] {
    return Array.from({ length: Math.max(2, this.columns) }, (_, i) => i);
  }

  get remainingCols(): number[] {
    const count = this.hasAvatar ? Math.max(1, this.columns - 1) : Math.max(1, this.columns);
    return Array.from({ length: count }, (_, i) => i);
  }

  get cardArray(): number[] {
    return Array.from({ length: Math.max(1, this.cards) }, (_, i) => i);
  }

  get fieldArray(): number[] {
    return Array.from({ length: Math.max(1, this.fieldsPerCard) }, (_, i) => i);
  }

  getColWidth(idx: number, isHeader: boolean): string {
    const headerWidths = ['55%', '65%', '60%', '50%', '55%', '60%', '45%'];
    const cellWidths = ['72%', '58%', '80%', '52%', '66%', '48%', '70%'];
    const pool = isHeader ? headerWidths : cellWidths;
    return pool[idx % pool.length];
  }
}
