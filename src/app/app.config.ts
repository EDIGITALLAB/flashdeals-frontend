import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { catchError, firstValueFrom, throwError } from 'rxjs';
import { AuthService } from './services/auth.service';
import { ToastService } from './services/toast.service';
import { routes } from './app.routes';

const credentialsInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.url.startsWith('http://localhost:8080') || req.url.startsWith('/api/')) {
    return next(req.clone({ withCredentials: true }));
  }
  return next(req);
};

const accountStatusInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const toast = inject(ToastService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((err) => {
      if (err?.status === 401 && authService.isLoggedIn()) {
        const msg = String(err?.error?.message || '');
        if (/suspended|LOCKED|INACTIVE|DELETED|revoked/i.test(msg)) {
          authService.logout('all');
          toast.error(msg || 'Your account access has been suspended. Please contact support.');
          if (router.url.startsWith('/admin') || router.url.startsWith('/seller')) {
            router.navigate(['/admin/login'], { queryParams: { blockedMsg: msg } });
          } else {
            router.navigateByUrl('/');
          }
        }
      }
      return throwError(() => err);
    })
  );
};

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([credentialsInterceptor, accountStatusInterceptor])),
    provideAppInitializer(() => firstValueFrom(inject(AuthService).restoreSession())),
  ]
};
