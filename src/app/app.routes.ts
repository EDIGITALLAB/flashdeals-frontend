import { Routes } from '@angular/router';
import { Home } from './pages/home/home';
import { Explore } from './pages/explore/explore';
import { Stores } from './pages/stores/stores';
import { StoreDetails } from './pages/store-details/store-details';
import { DealDetails } from './pages/deal-details/deal-details';
import { Profile } from './pages/profile/profile';
import { Notifications } from './pages/notifications/notifications';
import { AdminAddDeal } from './pages/admin/admin-add-deal/admin-add-deal';
import { AdminLogin } from './pages/admin/admin-login/admin-login';
import { AdminRegister } from './pages/admin/admin-register/admin-register';
import { SellerRegister } from './pages/admin/seller-register/seller-register';
import { AdminDashboard } from './pages/admin/admin-dashboard/admin-dashboard';
import { AdminBrands } from './pages/admin/admin-brands/admin-brands';
import { AdminCategories } from './pages/admin/admin-categories/admin-categories';
import { AdminManageDeals } from './pages/admin/admin-manage-deals/admin-manage-deals';
import { AdminScheduledDeals } from './pages/admin/admin-scheduled-deals/admin-scheduled-deals';
import { AdminDealAnalytics } from './pages/admin/admin-deal-analytics/admin-deal-analytics';
import { AdminNotifications } from './pages/admin/admin-notifications/admin-notifications';
import { AdminUsers } from './pages/admin/admin-users/admin-users';
import { AdminSellers } from './pages/admin/admin-sellers/admin-sellers';
import { AdminSettings } from './pages/admin/admin-settings/admin-settings';
import { AdminProfile } from './pages/admin/admin-profile/admin-profile';

import { AdminLayout } from './pages/admin/admin-layout/admin-layout';
import { adminOnlyGuard, portalGuard, sellerPortalGuard } from './guards/auth.guard';

function createSharedPortalChildren(): Routes {
  return [
    { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    { path: 'dashboard', component: AdminDashboard },
    { path: 'add-deal', component: AdminAddDeal },
    { path: 'edit-deal/:dealId', component: AdminAddDeal },
    { path: 'manage-deals', component: AdminManageDeals },
    { path: 'scheduled-deals', component: AdminScheduledDeals },
    { path: 'deal-analytics', component: AdminDealAnalytics },
    { path: 'profile', component: AdminProfile }
  ];
}

export const routes: Routes = [
  { path: '', component: Home },
  { path: 'explore', component: Explore },
  { path: 'stores', component: Stores },
  { path: 'store-details', component: StoreDetails },
  { path: 'deal-details/:slug/p/:code', component: DealDetails },
  { path: 'deal-details/p/:code', component: DealDetails },
  { path: 'deal-details/:code', component: DealDetails },
  { path: 'deal-details', component: DealDetails },
  { path: 'profile', component: Profile },
  { path: 'notifications', component: Notifications },

  // Auth & Portal Routes
  { path: 'login', component: AdminLogin },
  { path: 'admin/login', component: AdminLogin },
  { path: 'register', component: AdminRegister },
  { path: 'admin/register', redirectTo: '/register', pathMatch: 'full' },
  { path: 'seller/register', component: SellerRegister },
  { path: 'seller-register', redirectTo: '/seller/register', pathMatch: 'full' },
  { path: 'admin/seller-register', redirectTo: '/seller/register', pathMatch: 'full' },
  {
    path: 'seller',
    component: AdminLayout,
    canActivate: [sellerPortalGuard],
    children: createSharedPortalChildren()
  },
  {
    path: 'admin',
    component: AdminLayout,
    canActivate: [portalGuard],
    children: [
      ...createSharedPortalChildren(),
      { path: 'brands', component: AdminBrands, canActivate: [adminOnlyGuard] },
      { path: 'categories', component: AdminCategories, canActivate: [adminOnlyGuard] },
      { path: 'seller-inventory', component: AdminManageDeals, canActivate: [adminOnlyGuard], data: { defaultView: 'sellers' } },
      { path: 'notifications', component: AdminNotifications, canActivate: [adminOnlyGuard] },
      { path: 'sellers', component: AdminSellers, canActivate: [adminOnlyGuard] },
      { path: 'users', component: AdminUsers, canActivate: [adminOnlyGuard] },
      { path: 'settings', component: AdminSettings, canActivate: [adminOnlyGuard] }
    ]
  },
  { path: 'admin-add-deal', redirectTo: 'admin/add-deal', pathMatch: 'full' }
];
