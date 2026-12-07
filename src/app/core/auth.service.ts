import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { catchError, finalize, of, tap } from 'rxjs';
import { LoginRequest, LoginResponse, PinLoginRequest, Role, TokenClaims, User } from './models';
import { api } from './util';

const KEY = 'pos.session';

interface Session {
  token: string;
  user: User;
}

export function decodeClaims(token: string): TokenClaims | null {
  try {
    const part = token.split('.')[1];
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='))
        .split('')
        .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join(''),
    );
    return JSON.parse(json) as TokenClaims;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly session = signal<Session | null>(this.restore());

  readonly token = computed(() => this.session()?.token ?? null);
  readonly user = computed(() => this.session()?.user ?? null);
  /** Decoded client-side only to drive the UI; the server stays the authority. */
  readonly claims = computed(() => {
    const t = this.token();
    return t ? decodeClaims(t) : null;
  });
  readonly roles = computed<Role[]>(() => this.claims()?.roles ?? this.user()?.roles ?? []);
  readonly storeId = computed(() => {
    const c = this.claims();
    return c ? c.store : (this.user()?.storeId ?? null);
  });
  readonly isAuthenticated = computed(() => {
    const exp = this.claims()?.exp;
    return !!this.token() && !(exp && exp * 1000 <= Date.now());
  });

  login(req: LoginRequest) {
    return this.http.post<LoginResponse>(api('/api/auth/login'), req).pipe(tap((r) => this.start(r)));
  }

  pinLogin(req: PinLoginRequest) {
    return this.http.post<LoginResponse>(api('/api/auth/pin-login'), req).pipe(tap((r) => this.start(r)));
  }

  /** Always revoke server-side; clear locally even if that call fails. */
  logout() {
    return this.http.post(api('/api/auth/logout'), {}).pipe(
      catchError(() => of(null)),
      finalize(() => this.clear()),
    );
  }

  clear(): void {
    this.session.set(null);
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }

  /** ADMIN may do anything inside a company; PLATFORM_ADMIN only what lists it. */
  can(required?: readonly Role[]): boolean {
    if (!required?.length) return this.isAuthenticated();
    const mine = this.roles();
    if (mine.includes('ADMIN') && !required.includes('PLATFORM_ADMIN')) return true;
    return required.some((r) => mine.includes(r));
  }

  hasAny(...required: Role[]): boolean {
    if (!required.length) return this.isAuthenticated();
    const mine = this.roles();
    return required.some((r) => mine.includes(r));
  }

  homeUrl(): string {
    const mine = this.roles();
    if (mine.includes('PLATFORM_ADMIN')) return '/platform';
    return mine.length === 1 && mine[0] === 'CASHIER' ? '/till' : '/sales';
  }

  private start(r: LoginResponse): void {
    const s: Session = { token: r.accessToken, user: r.user };
    this.session.set(s);
    try {
      sessionStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* memory only */
    }
  }

  private restore(): Session | null {
    try {
      const raw = sessionStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      return null;
    }
  }
}
