import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiFailure } from './api-failure';
import { AuthService } from './auth.service';
import { ApiError } from './models';
import { NotifyService } from './notify.service';

/** Set on a request to skip the automatic error toast (caller handles the failure). */
export const SILENT = new HttpContextToken<boolean>(() => false);

const isLogin = (url: string) => /\/api\/auth\/(login|pin-login)$/.test(url.split('?')[0]);
const isApi = (url: string) => url.startsWith(environment.apiBase + '/api/');

/** Adds the bearer token; sends the user to login on 401. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.token();
  const outgoing =
    token && isApi(req.url) && !isLogin(req.url)
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

  return next(outgoing).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && isApi(req.url) && !isLogin(req.url)) {
        auth.clear();
        void router.navigate(['/login'], { queryParams: { expired: 1 } });
      }
      return throwError(() => err);
    }),
  );
};

/** Maps every HttpErrorResponse to ApiFailure and shows a toast unless the caller handles it. */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notify = inject(NotifyService);
  return next(req).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse)) return throwError(() => err);

      const body =
        err.error && typeof err.error === 'object' && !(err.error instanceof Blob)
          ? (err.error as Partial<ApiError>)
          : null;
      const raw = err.headers?.get('Retry-After');
      const retry = raw ? Number(raw) : NaN;
      const retryAfter = Number.isFinite(retry) && retry > 0 ? retry : null;
      const details = Array.isArray(body?.details) ? body.details : [];

      let message: string;
      switch (err.status) {
        case 0:
          message = 'Cannot reach the server. Check the connection and retry.';
          break;
        case 401:
          message = isLogin(req.url) ? (body?.message ?? 'Invalid credentials.') : 'Session expired. Please sign in again.';
          break;
        case 403:
          message = 'You do not have permission for this action.';
          break;
        case 429:
          message = `Too many requests. Try again${retryAfter ? ` in ${retryAfter}s` : ' shortly'}.`;
          break;
        case 502:
        case 503:
          message = 'A service is unavailable right now. Please retry.';
          break;
        default:
          message = body?.message ?? err.statusText ?? 'Request failed.';
      }

      const handledByForm = err.status === 400 && details.length > 0;
      const handledByLogin = err.status === 401 && isLogin(req.url);
      if (!req.context.get(SILENT) && !handledByForm && !handledByLogin) notify.error(message);

      return throwError(() => new ApiFailure(err.status, message, details, retryAfter));
    }),
  );
};
