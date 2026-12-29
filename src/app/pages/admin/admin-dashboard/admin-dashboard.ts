import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { SkeletonLoaderComponent } from '../../../components/skeleton-loader/skeleton-loader';
import { BackendDeal, DealService } from '../../../services/deal.service';
import { ToastService } from '../../../services/toast.service';
import { UserService } from '../../../services/user.service';

export interface DashboardStat {
  title: string;
  value: string;
  sublabel: string;
  icon: string;
}

export interface CategorySlice {
  name: string;
  count: number;
  percent: number;
  color: string;
}

export interface RecentDealRow {
  dealId: number;
  title: string;
  brand: string;
  category: string;
  discount: string;
  status: BackendDeal['dealStatus'];
  published: boolean;
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, SkeletonLoaderComponent],
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.css'
})
export class AdminDashboard implements OnInit {
  isLoading: boolean = true;

  stats: DashboardStat[] = [
    { title: 'Total Users', value: '0', sublabel: 'Registered', icon: 'group' },
    { title: 'Total Brands', value: '0', sublabel: 'Active', icon: 'stars' },
    { title: 'Total Deals', value: '0', sublabel: 'All deals', icon: 'bolt' },
    { title: 'Active Deals', value: '0', sublabel: 'Live now', icon: 'local_fire_department' }
  ];

  totalDealsCount: number = 0;
  totalViews: number = 0;
  totalClicks: number = 0;
  totalConversions: number = 0;
  chartLabels: string[] = [];

  categorySlices: CategorySlice[] = [];
  donutGradient: string = 'conic-gradient(#e2e8f0 0% 100%)';

  recentDeals: RecentDealRow[] = [];

  private readonly sliceColors = ['#ff3f6c', '#6200ea', '#1a73e8', '#00ca72', '#f59e0b', '#94a3b8'];

  constructor(
    private dealService: DealService,
    private userService: UserService,
    public authService: AuthService,
    private toast: ToastService,
    private cdr: ChangeDetectorRef
  ) {}

  get isAdmin(): boolean {
    return this.authService.isAdmin();
  }

  get portalDisplayName(): string {
    return this.authService.portalDisplayName();
  }

  ngOnInit(): void {
    this.buildLast7DaysLabels();
    this.loadDashboardData();
  }

  private buildLast7DaysLabels(): void {
    const labels: string[] = [];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      labels.push(`${months[d.getMonth()]} ${d.getDate()}`);
    }
    this.chartLabels = labels;
  }

  loadDashboardData(): void {
    this.isLoading = true;
    const isAdminUser = this.authService.isAdmin();

    forkJoin({
      users: isAdminUser ? this.userService.getAllUsers(100, true).pipe(catchError(() => of([]))) : of([]),
      brands: isAdminUser ? this.dealService.getBrands().pipe(catchError(() => of([]))) : this.dealService.getBrands().pipe(catchError(() => of([]))),
      categories: this.dealService.getCategories().pipe(catchError(() => of([]))),
      products: this.dealService.getMyProducts().pipe(catchError(() => of([]))),
      deals: this.dealService.getMyDeals(100).pipe(catchError(() => of([]))),
    }).subscribe({
      next: ({ users, brands, categories, products, deals }) => {
        const activeUsers = users.filter((u) => !u.deleted).length;
        const activeBrands = brands.filter((b) => b.status === 'ACTIVE').length;
        const activeDeals = deals.filter((d) => d.dealStatus === 'ACTIVE').length;
        const scheduledDeals = deals.filter((d) => d.dealStatus === 'SCHEDULED').length;

        // Performance totals
        this.totalDealsCount = deals.length;
        this.totalViews = deals.reduce((sum, d) => sum + (d.impressionsCount ?? 0), 0);
        this.totalClicks = deals.reduce((sum, d) => sum + (d.clicksCount ?? 0), 0);
        this.totalConversions = deals.reduce((sum, d) => sum + (d.conversionsCount ?? 0), 0);

        if (isAdminUser) {
          this.stats = [
            {
              title: 'Total Users',
              value: users.length.toLocaleString('en-IN'),
              sublabel: `${activeUsers} active`,
              icon: 'group',
            },
            {
              title: 'Total Brands',
              value: brands.length.toLocaleString('en-IN'),
              sublabel: `${activeBrands} active`,
              icon: 'stars',
            },
            {
              title: 'Total Deals',
              value: deals.length.toLocaleString('en-IN'),
              sublabel: `${scheduledDeals} scheduled`,
              icon: 'bolt',
            },
            {
              title: 'Active Deals',
              value: activeDeals.toLocaleString('en-IN'),
              sublabel: 'Live now',
              icon: 'local_fire_department',
            },
          ];
        } else {
          this.stats = [
            {
              title: 'My Listed Deals',
              value: deals.length.toLocaleString('en-IN'),
              sublabel: `${scheduledDeals} scheduled`,
              icon: 'bolt',
            },
            {
              title: 'Active Deals',
              value: activeDeals.toLocaleString('en-IN'),
              sublabel: 'Live now',
              icon: 'local_fire_department',
            },
            {
              title: 'Total Views',
              value: this.totalViews.toLocaleString('en-IN'),
              sublabel: 'On your deals',
              icon: 'visibility',
            },
            {
              title: 'Clicks & Conversions',
              value: this.totalClicks.toLocaleString('en-IN'),
              sublabel: `${this.totalConversions} conversions`,
              icon: 'ads_click',
            },
          ];
        }

        const productMap = new Map(products.map((p) => [p.productId, p]));
        const brandMap = new Map(brands.map((b) => [b.brandId, b.brandName]));
        const categoryMap = new Map(categories.map((c) => [c.categoryId, c.categoryName]));

        // Deals by Category donut
        const catCounts = new Map<string, number>();
        for (const d of deals) {
          const prod = productMap.get(d.productId);
          const catName = prod ? categoryMap.get(prod.categoryId) || 'Uncategorized' : 'Uncategorized';
          catCounts.set(catName, (catCounts.get(catName) || 0) + 1);
        }

        const sortedCats = Array.from(catCounts.entries()).sort((a, b) => b[1] - a[1]);
        this.categorySlices = sortedCats.map(([name, count], idx) => ({
          name,
          count,
          percent: deals.length > 0 ? Math.round((count / deals.length) * 100) : 0,
          color: this.sliceColors[idx % this.sliceColors.length],
        }));

        if (deals.length > 0 && this.categorySlices.length > 0) {
          let acc = 0;
          const stops = this.categorySlices.map((s) => {
            const start = acc;
            acc += (s.count / deals.length) * 100;
            return `${s.color} ${start.toFixed(1)}% ${acc.toFixed(1)}%`;
          });
          this.donutGradient = `conic-gradient(${stops.join(', ')})`;
        } else {
          this.donutGradient = 'conic-gradient(#e2e8f0 0% 100%)';
        }

        // Recent Deals (latest 5)
        const sortedDeals = [...deals].sort((a, b) => b.dealId - a.dealId).slice(0, 5);
        this.recentDeals = sortedDeals.map((d) => {
          const prod = productMap.get(d.productId);
          const brandName = prod ? brandMap.get(prod.brandId) || '—' : '—';
          const categoryName = prod ? categoryMap.get(prod.categoryId) || '—' : '—';
          const saved = Math.max(0, Math.round((d.originalPrice ?? 0) - (d.discountedPrice ?? 0)));
          const pct =
            d.discountPercentage != null
              ? Math.round(d.discountPercentage)
              : d.originalPrice > 0
                ? Math.round((saved / d.originalPrice) * 100)
                : 0;

          return {
            dealId: d.dealId,
            title: d.dealTitle,
            brand: brandName,
            category: categoryName,
            discount: `₹${saved.toLocaleString('en-IN')} (${pct}%)`,
            status: d.dealStatus,
            published: d.dealStatus === 'ACTIVE',
          };
        });

        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        this.toast.error(err?.error?.message || 'Failed to load dashboard data.');
        this.cdr.detectChanges();
      },
    });
  }

  toggleDealStatus(deal: RecentDealRow): void {
    const nextStatus: BackendDeal['dealStatus'] = deal.published ? 'PAUSED' : 'ACTIVE';
    const userId = this.authService.currentUser()?.userId ?? undefined;

    this.dealService.updateDealStatus(deal.dealId, nextStatus, userId).subscribe({
      next: (updated) => {
        deal.status = updated.dealStatus;
        deal.published = updated.dealStatus === 'ACTIVE';
        const activeCount = this.recentDeals.filter((d) => d.published).length;
        this.toast.success(`Deal "${deal.title}" is now ${updated.dealStatus}.`);
        this.cdr.detectChanges();
        void activeCount;
      },
      error: (err) => {
        this.toast.error(err?.error?.message || 'Failed to update deal status.');
        this.cdr.detectChanges();
      },
    });
  }
}
