import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';

const SELLER_ALLOWED_SUBPATHS = new Set([
  'dashboard',
  'add-deal',
  'edit-deal',
  'manage-deals',
  'scheduled-deals',
  'deal-analytics',
  'profile',
]);

function mapPortalUrlForRole(router: Router, url: string, fromPrefix: '/admin' | '/seller', toPrefix: '/admin' | '/seller'): UrlTree {
  const withoutPrefix = url.startsWith(fromPrefix) ? url.slice(fromPrefix.length) : '';
  if (!withoutPrefix || withoutPrefix === '/' || withoutPrefix.startsWith('?')) {
    return router.createUrlTree([`${toPrefix}/dashboard`]);
  }
  const firstSegment = withoutPrefix.replace(/^\/+/, '').split(/[/?#]/)[0];
  if (toPrefix === '/admin' || SELLER_ALLOWED_SUBPATHS.has(firstSegment)) {
    return router.parseUrl(`${toPrefix}${withoutPrefix.startsWith('/') ? withoutPrefix : `/${withoutPrefix}`}`);
  }
  return router.createUrlTree([`${toPrefix}/dashboard`]);
}

export const portalGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);

  if (authService.isAdmin()) {
    return true;
  }

  if (authService.isSeller()) {
    const withoutPrefix = state.url.startsWith('/admin') ? state.url.slice('/admin'.length) : '';
    const firstSegment = withoutPrefix.replace(/^\/+/, '').split(/[/?#]/)[0];
    if (firstSegment && !SELLER_ALLOWED_SUBPATHS.has(firstSegment)) {
      toast.error('Access denied. This section is restricted to Admins only.');
      return router.createUrlTree(['/seller/dashboard']);
    }
    return mapPortalUrlForRole(router, state.url, '/admin', '/seller');
  }

  toast.error('Please sign in with an Admin or Seller account to continue.');
  return router.createUrlTree(['/admin/login']);
};

export const sellerPortalGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);

  if (authService.isSeller()) {
    return true;
  }

  if (authService.isAdmin()) {
    return mapPortalUrlForRole(router, state.url, '/seller', '/admin');
  }

  toast.error('Please sign in with a Seller account to continue.');
  return router.createUrlTree(['/admin/login']);
};

export const adminOnlyGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);

  if (authService.isAdmin()) {
    return true;
  }

  if (authService.isSeller()) {
    toast.error('Access denied. This section is restricted to Admins only.');
    return router.createUrlTree(['/seller/dashboard']);
  }

  toast.error('Admin login required.');
  return router.createUrlTree(['/admin/login']);
};
