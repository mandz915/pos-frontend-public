import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ApiFailure } from './api-failure';
import { AuthService } from './auth.service';
import { authInterceptor, errorInterceptor } from './interceptors';
import { NotifyService } from './notify.service';
import { loginReply } from './testing';

describe('interceptors', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor, authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    auth['session'].set({ token: loginReply(['ADMIN']).accessToken, user: loginReply(['ADMIN']).user });
  });

  const failure = (fn: (f: ApiFailure) => void) => ({ error: (e: unknown) => fn(e as ApiFailure) });

  it('adds the bearer token to API calls', () => {
    http.get('/api/sales').subscribe();
    const req = ctrl.expectOne('/api/sales');
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${auth.token()}`);
    req.flush({});
  });

  it('does not send the token on login', () => {
    http.post('/api/auth/login', {}).subscribe();
    const req = ctrl.expectOne('/api/auth/login');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('401 clears the session and goes to login', () => {
    const nav = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    http.get('/api/sales').subscribe(failure(() => undefined));
    ctrl.expectOne('/api/sales').flush({ message: 'expired' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.token()).toBeNull();
    expect(nav).toHaveBeenCalledWith(['/login'], { queryParams: { expired: 1 } });
  });

  it('429 exposes Retry-After seconds', () => {
    let got: ApiFailure | undefined;
    http.get('/api/sales').subscribe(failure((f) => (got = f)));
    ctrl.expectOne('/api/sales').flush({}, { status: 429, statusText: 'Too Many', headers: { 'Retry-After': '7' } });
    expect(got?.status).toBe(429);
    expect(got?.retryAfter).toBe(7);
    expect(TestBed.inject(NotifyService).toasts()[0].message).toContain('7s');
  });

  it('400 keeps field errors for the form and shows no toast', () => {
    let got: ApiFailure | undefined;
    http.post('/api/users', {}).subscribe(failure((f) => (got = f)));
    ctrl.expectOne('/api/users').flush(
      { status: 400, message: 'Validation failed', details: ['username: size must be between 3 and 60'] },
      { status: 400, statusText: 'Bad Request' },
    );
    expect(got?.fieldErrors['username']).toBe('size must be between 3 and 60');
    expect(TestBed.inject(NotifyService).toasts().length).toBe(0);
  });

  it('403, 409 and 503 get friendly messages', () => {
    const msgs: string[] = [];
    for (const status of [403, 409, 503]) {
      http.get(`/api/x${status}`).subscribe(failure((f) => msgs.push(f.message)));
      ctrl.expectOne(`/api/x${status}`).flush({ message: 'Conflict: stale' }, { status, statusText: 's' });
    }
    expect(msgs[0]).toContain('permission');
    expect(msgs[1]).toBe('Conflict: stale');
    expect(msgs[2]).toContain('unavailable');
  });
});
