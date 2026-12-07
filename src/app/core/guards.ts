import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { Role } from './models';
import { NotifyService } from './notify.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() ? true : inject(Router).createUrlTree(['/login']);
};

/** Reads route.data['roles']; the server still has the final say (403 is handled by the interceptor). */
export const roleGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const roles = route.data['roles'] as Role[] | undefined;
  if (auth.can(roles)) return true;
  inject(NotifyService).error('You do not have access to that area.');
  return inject(Router).createUrlTree([auth.homeUrl()]);
};

export const homeGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return inject(Router).createUrlTree([auth.homeUrl()]);
};
