import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiFailure } from '../../core/api-failure';
import { InventoryApi } from '../../core/api/resource.api';
import { NotifyService } from '../../core/notify.service';

/** Add a store to your own company. The company comes from your login, so there is nothing to pick. ADMIN only. */
@Component({
  selector: 'app-add-store',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="card" style="max-width: 560px; margin: 0 auto">
      <h2>Add store</h2>

      <form (ngSubmit)="save()" class="stack">
        <label>Store name <input name="name" [(ngModel)]="name" required autocomplete="off" /></label>
        <label>Store code <input name="code" [(ngModel)]="code" required maxlength="20" autocomplete="off" placeholder="e.g. STORE-01" /></label>
        <label>Address <input name="address" [(ngModel)]="address" autocomplete="off" /></label>
        <label>Phone <input name="phone" [(ngModel)]="phone" autocomplete="off" /></label>
        <label>TIN (optional) <input name="tin" [(ngModel)]="tin" autocomplete="off" /></label>
        @if (error()) { <p class="banner err">{{ error() }}</p> }
        <div class="row">
          <button class="btn primary" type="submit" [disabled]="saving()">Create store</button>
          <a class="btn" routerLink="/admin">Done</a>
        </div>
        <p class="muted">{{ added() }} store(s) added this session.</p>
      </form>
    </section>
  `,
})
export class AddStoreComponent {
  private readonly inventory = inject(InventoryApi);
  private readonly notify = inject(NotifyService);

  protected name = '';
  protected code = '';
  protected address = '';
  protected phone = '';
  protected tin = '';

  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly added = signal(0);

  protected async save(): Promise<void> {
    if (!this.name.trim() || !this.code.trim()) {
      this.error.set('Store name and code are required.');
      return;
    }
    this.error.set('');
    this.saving.set(true);
    try {
      await firstValueFrom(
        this.inventory.createStore({
          code: this.code.trim(),
          name: this.name.trim(),
          address: this.address.trim() || null,
          phone: this.phone.trim() || null,
          tin: this.tin.trim() || null,
        }),
      );
      this.added.update((n) => n + 1);
      this.notify.success('Store created: ' + this.name.trim());
      this.name = this.code = this.address = this.phone = this.tin = '';
    } catch (e) {
      this.error.set(e instanceof ApiFailure && e.status === 409 ? e.message : 'Could not create store. Check that the store code is not already used.');
    } finally {
      this.saving.set(false);
    }
  }
}
