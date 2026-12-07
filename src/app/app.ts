import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';
import { NAV } from './core/nav';
import { NotifyService } from './core/notify.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (auth.isAuthenticated()) {
      <header class="topbar">
        <a class="brand" routerLink="/">POS</a>
        <nav aria-label="Main">
          @for (item of menu(); track item.path) {
            <a [routerLink]="item.path" routerLinkActive="active">{{ item.label }}</a>
          }
        </nav>
        <span class="grow"></span>
        <span class="who">{{ auth.user()?.fullName }}</span>
        <button class="btn" type="button" (click)="logout()">Sign out</button>
      </header>
    }
    <main><router-outlet /></main>
    <div class="toasts" aria-live="polite">
      @for (t of notify.toasts(); track t.id) {
        <button type="button" [class]="'toast ' + t.kind" (click)="notify.dismiss(t.id)">{{ t.message }}</button>
      }
    </div>
  `,
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly notify = inject(NotifyService);
  private readonly router = inject(Router);
  /** Hide what the role cannot use; 403s are still handled if the guess is wrong. */
  protected readonly menu = computed(() => NAV.filter((n) => this.auth.can(n.roles)));

  protected logout(): void {
    this.auth.logout().subscribe(() => void this.router.navigate(['/login']));
  }
}
