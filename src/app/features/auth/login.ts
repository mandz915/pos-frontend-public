import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiFailure, applyFieldErrors } from '../../core/api-failure';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  template: `
    <form class="card login" [formGroup]="form" (ngSubmit)="submit()">
      <h1>Sign in</h1>
      @if (expired) {
        <p class="banner warn">Your session expired. Please sign in again.</p>
      }
      <div class="seg" role="tablist">
        <button type="button" [class.on]="!pin()" (click)="pin.set(false)">Password</button>
        <button type="button" [class.on]="pin()" (click)="pin.set(true)">PIN (till)</button>
      </div>

      <label>Company code
        <input formControlName="tenant" autocomplete="organization" placeholder="DEFAULT (blank for platform)" />
      </label>
      <label>Username
        <input formControlName="username" autocomplete="username" />
        @if (form.controls.username.errors?.['server']) {
          <small class="err">{{ form.controls.username.errors?.['server'] }}</small>
        }
      </label>
      @if (pin()) {
        <label>PIN (4–8 digits)
          <input formControlName="pin" inputmode="numeric" type="password" autocomplete="off" />
        </label>
      } @else {
        <label>Password
          <input formControlName="password" type="password" autocomplete="current-password" />
          @if (form.controls.password.errors?.['server']) {
            <small class="err">{{ form.controls.password.errors?.['server'] }}</small>
          }
        </label>
      }
      @if (error()) {
        <p class="banner err">{{ error() }}</p>
      }
      <button class="btn primary big" type="submit" [disabled]="busy()">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
    </form>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly expired = !!inject(ActivatedRoute).snapshot.queryParamMap.get('expired');
  protected readonly pin = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    tenant: [''],
    username: ['', Validators.required],
    password: [''],
    pin: [''],
  });

  protected submit(): void {
    const v = this.form.getRawValue();
    const tenant = v.tenant.trim() || undefined;
    if (!v.username || (this.pin() ? !v.pin : !v.password)) {
      this.error.set('Enter your credentials.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    const call = this.pin()
      ? this.auth.pinLogin({ tenant, username: v.username, pin: v.pin })
      : this.auth.login({ tenant, username: v.username, password: v.password });
    call.subscribe({
      next: () => void this.router.navigateByUrl(this.auth.homeUrl()),
      error: (e: unknown) => {
        this.busy.set(false);
        if (e instanceof ApiFailure) {
          const rest = applyFieldErrors(this.form, e);
          this.error.set(rest.length || !e.details.length ? e.message : null);
        } else this.error.set('Sign-in failed.');
      },
    });
  }
}
