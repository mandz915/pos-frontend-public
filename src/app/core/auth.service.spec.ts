import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { loginReply } from './testing';

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  it('logs in, keeps the token and decodes claims', () => {
    auth.login({ tenant: 'DEFAULT', username: 'admin', password: 'x' }).subscribe();
    const req = http.expectOne('/api/auth/login');
    expect(req.request.body).toEqual({ tenant: 'DEFAULT', username: 'admin', password: 'x' });
    req.flush(loginReply(['ADMIN']));

    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.roles()).toEqual(['ADMIN']);
    expect(auth.token()).toBeTruthy();
  });

  it('uses the pin-login endpoint', () => {
    auth.pinLogin({ tenant: 'DEFAULT', username: 'c1', pin: '1234' }).subscribe();
    http.expectOne('/api/auth/pin-login').flush(loginReply(['CASHIER']));
    expect(auth.homeUrl()).toBe('/till');
  });

  it('treats an expired token as signed out', () => {
    auth.login({ username: 'a', password: 'b' }).subscribe();
    http.expectOne('/api/auth/login').flush(loginReply(['ADMIN'], { exp: 1 }));
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('ADMIN passes company checks but not platform-only ones', () => {
    auth.login({ username: 'a', password: 'b' }).subscribe();
    http.expectOne('/api/auth/login').flush(loginReply(['ADMIN']));
    expect(auth.can(['SUPERVISOR'])).toBe(true);
    expect(auth.can(['PLATFORM_ADMIN'])).toBe(false);
  });

  it('a CASHIER cannot reach manager screens', () => {
    auth.login({ username: 'a', password: 'b' }).subscribe();
    http.expectOne('/api/auth/login').flush(loginReply(['CASHIER']));
    expect(auth.can(['ADMIN', 'MANAGER'])).toBe(false);
    expect(auth.can(['CASHIER'])).toBe(true);
  });

  it('logout calls the server and clears state even if the call fails', () => {
    auth.login({ username: 'a', password: 'b' }).subscribe();
    http.expectOne('/api/auth/login').flush(loginReply(['ADMIN']));
    auth.logout().subscribe();
    http.expectOne('/api/auth/logout').flush('boom', { status: 500, statusText: 'err' });
    expect(auth.token()).toBeNull();
    expect(auth.isAuthenticated()).toBe(false);
  });
});
