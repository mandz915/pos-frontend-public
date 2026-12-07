import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, UrlTree, provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { authGuard, roleGuard } from './guards';
import { Role } from './models';
import { NotifyService } from './notify.service';
import { loginReply } from './testing';

function routeWith(roles?: Role[]): ActivatedRouteSnapshot {
  return { data: { roles } } as unknown as ActivatedRouteSnapshot;
}
const run = (guard: typeof authGuard, route = routeWith()) =>
  TestBed.runInInjectionContext(() => guard(route, {} as never));

describe('guards', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  });

  function signIn(roles: string[]) {
    const auth = TestBed.inject(AuthService);
    // Seed through the public API path used by the app.
    auth['session'].set({ token: loginReply(roles).accessToken, user: loginReply(roles).user });
  }

  it('authGuard redirects anonymous users to /login', () => {
    const r = run(authGuard);
    expect(r instanceof UrlTree).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(r as UrlTree)).toBe('/login');
  });

  it('authGuard lets a signed-in user through', () => {
    signIn(['CASHIER']);
    expect(run(authGuard)).toBe(true);
  });

  it('roleGuard allows a matching role', () => {
    signIn(['SUPERVISOR']);
    expect(run(roleGuard, routeWith(['SUPERVISOR']))).toBe(true);
  });

  it('roleGuard sends a disallowed role home with a message', () => {
    signIn(['CASHIER']);
    const r = run(roleGuard, routeWith(['ADMIN', 'MANAGER']));
    expect(r instanceof UrlTree).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(r as UrlTree)).toBe('/till');
    expect(TestBed.inject(NotifyService).toasts().length).toBe(1);
  });

  it('platform operators only get the platform area', () => {
    signIn(['PLATFORM_ADMIN']);
    expect(run(roleGuard, routeWith(['PLATFORM_ADMIN']))).toBe(true);
    expect(run(roleGuard, routeWith(['ADMIN'])) instanceof UrlTree).toBe(true);
  });
});
