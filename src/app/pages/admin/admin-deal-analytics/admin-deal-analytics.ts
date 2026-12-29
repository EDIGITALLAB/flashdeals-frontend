import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError, forkJoin, of } from 'rxjs';
import { PaginationBarComponent } from '../../../components/pagination-bar/pagination-bar';
import { SkeletonLoaderComponent } from '../../../components/skeleton-loader/skeleton-loader';
import { BackendBrand, BackendDeal, BackendProduct, DealService } from '../../../services/deal.service';
import { ToastService } from '../../../services/toast.service';

export interface AnalyticsStatCard {
  title: string;
  value: string;
  change: string;
  isPositive: boolean;
}

export interface TopDealAnalyticsRow {
  dealId: number;
  title: string;
  brand: string;
  impressions: number;
  clicks: number;
  conversions: number;
  revenue: number;
}

@Component({
  selector: 'app-admin-deal-analytics',
  standalone: true,
  imports: [CommonModule, PaginationBarComponent, SkeletonLoaderComponent],
  templateUrl: './admin-deal-analytics.html',
  styleUrl: './admin-deal-analytics.css'
})
export class AdminDealAnalytics implements OnInit {
  isLoading: boolean = true;
  isTableLoading: boolean = false;

  analyticsStats: AnalyticsStatCard[] = [];
  topDeals: TopDealAnalyticsRow[] = [];

  currentPage: number = 0;
  pageSize: number = 10;
  totalElements: number = 0;
  totalPages: number = 0;

  private productMap = new Map<number, BackendProduct>();
  private brandMap = new Map<number, string>();

  constructor(
    private dealService: DealService,
    private toast: ToastService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadAnalytics();
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadTopDealsPage();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.currentPage = 0;
    this.loadTopDealsPage();
  }

  loadAnalytics(): void {
    this.isLoading = true;

    forkJoin({
      pagedTopDeals: this.dealService.getMyDealsPaged({
        page: this.currentPage,
        size: this.pageSize,
        sort: 'clicksCount,desc',
      }),
      allDealsSummary: this.dealService.getMyDeals(100).pipe(catchError(() => of([] as BackendDeal[]))),
      products: this.dealService.getMyProducts().pipe(catchError(() => of([] as BackendProduct[]))),
      brands: this.dealService.getBrands().pipe(catchError(() => of([] as BackendBrand[]))),
    }).subscribe({
      next: ({ pagedTopDeals, allDealsSummary, products, brands }) => {
        this.productMap = new Map(products.map((p) => [p.productId, p]));
        this.brandMap = new Map(brands.map((b) => [b.brandId, b.brandName]));

        let totalImpressions = 0;
        let totalClicks = 0;
        let totalConversions = 0;
        let totalRevenue = 0;

        for (const d of allDealsSummary || []) {
          const impressions = d.impressionsCount ?? 0;
          const clicks = d.clicksCount ?? 0;
          const conversions = d.conversionsCount ?? 0;
          totalImpressions += impressions;
          totalClicks += clicks;
          totalConversions += conversions;
          totalRevenue += conversions * (d.discountedPrice ?? 0);
        }

        const conversionRate =
          totalClicks > 0 ? ((totalConversions / totalClicks) * 100).toFixed(1) : '0.0';
        const activeCount = (allDealsSummary || []).filter((d) => d.dealStatus === 'ACTIVE').length;

        this.analyticsStats = [
          {
            title: 'Total Impressions',
            value: totalImpressions.toLocaleString('en-IN'),
            change: `${pagedTopDeals.totalElements} deals`,
            isPositive: true,
          },
          {
            title: 'Total Clicks',
            value: totalClicks.toLocaleString('en-IN'),
            change: `${activeCount} live`,
            isPositive: true,
          },
          {
            title: 'Conversion Rate',
            value: `${conversionRate}%`,
            change: `${totalConversions} conv.`,
            isPositive: true,
          },
          {
            title: 'Total Revenue Generated',
            value: `₹${Math.round(totalRevenue).toLocaleString('en-IN')}`,
            change: 'Live',
            isPositive: true,
          },
        ];

        this.applyPagedTopDeals(pagedTopDeals);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        this.toast.error(err?.error?.message || 'Failed to load deal analytics from backend.');
        this.cdr.detectChanges();
      },
    });
  }

  loadTopDealsPage(): void {
    this.isTableLoading = true;
    this.dealService
      .getMyDealsPaged({
        page: this.currentPage,
        size: this.pageSize,
        sort: 'clicksCount,desc',
      })
      .subscribe({
        next: (res) => {
          this.applyPagedTopDeals(res);
          this.isTableLoading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isTableLoading = false;
          this.toast.error(err?.error?.message || 'Failed to load analytics page.');
          this.cdr.detectChanges();
        },
      });
  }

  private applyPagedTopDeals(res: { content: BackendDeal[]; page: number; size: number; totalElements: number; totalPages: number }): void {
    this.currentPage = res.page;
    this.pageSize = res.size;
    this.totalElements = res.totalElements;
    this.totalPages = res.totalPages;
    this.topDeals = (res.content || []).map((d) => {
      const prod = this.productMap.get(d.productId);
      const brandName = prod ? this.brandMap.get(prod.brandId) || '—' : '—';
      const conversions = d.conversionsCount ?? 0;
      return {
        dealId: d.dealId,
        title: d.dealTitle,
        brand: brandName,
        impressions: d.impressionsCount ?? 0,
        clicks: d.clicksCount ?? 0,
        conversions,
        revenue: conversions * (d.discountedPrice ?? 0),
      };
    });
  }
}
