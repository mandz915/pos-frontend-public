import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiFailure } from '../../core/api-failure';
import { InventoryApi } from '../../core/api/resource.api';
import { NotifyService } from '../../core/notify.service';

/** Register a new company (tenant) together with its first ADMIN login. PLATFORM_ADMIN only. */
@Component({
  selector: 'app-add-tenant',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="card" style="max-width: 560px; margin: 0 auto">
      <h2>Add company</h2>

      <form (ngSubmit)="save()" class="stack">
        <label>Company name <input name="name" [(ngModel)]="name" required autocomplete="off" /></label>
        <label>Company code <input name="code" [(ngModel)]="code" required autocomplete="off" placeholder="2-30 letters, digits, - or _" /></label>
        <label>Admin username <input name="user" [(ngModel)]="adminUsername" required minlength="3" autocomplete="off" /></label>
        <label>Admin password <input name="pass" type="password" [(ngModel)]="adminPassword" required minlength="8" autocomplete="new-password" /></label>
        <label>Admin full name (optional) <input name="full" [(ngModel)]="adminFullName" autocomplete="off" /></label>
        @if (error()) { <p class="banner err">{{ error() }}</p> }
        <div class="row">
          <button class="btn primary" type="submit" [disabled]="saving()">Create company</button>
          <a class="btn" routerLink="/platform">Done</a>
        </div>
        <p class="muted">{{ added() }} company(ies) added this session.</p>
      </form>
    </section>
  `,
})
export class AddTenantComponent {
  private readonly inventory = inject(InventoryApi);
  private readonly notify = inject(NotifyService);

  protected name = '';
  protected code = '';
  protected adminUsername = '';
  protected adminPassword = '';
  protected adminFullName = '';

  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly added = signal(0);

  protected async save(): Promise<void> {
    if (!this.name.trim() || !this.code.trim() || this.adminUsername.trim().length < 3 || this.adminPassword.length < 8) {
      this.error.set('Name, code, an admin username (3+ characters) and an admin password (8+ characters) are required.');
      return;
    }
    this.error.set('');
    this.saving.set(true);
    try {
      await firstValueFrom(
        this.inventory.createTenant({
          code: this.code.trim(),
          name: this.name.trim(),
          adminUsername: this.adminUsername.trim(),
          adminPassword: this.adminPassword,
          adminFullName: this.adminFullName.trim() || null,
        }),
      );
      this.added.update((n) => n + 1);
      this.notify.success('Company created: ' + this.name.trim());
      this.name = this.code = this.adminUsername = this.adminPassword = this.adminFullName = '';
    } catch (e) {
      this.error.set(e instanceof ApiFailure && e.status === 409 ? e.message : 'Could not create company. Check the code and username are not already used.');
    } finally {
      this.saving.set(false);
    }
  }
}
