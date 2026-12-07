import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiFailure } from '../../core/api-failure';
import { CatalogApi, ResourceApi, InventoryApi } from '../../core/api/resource.api';
import { AuthService } from '../../core/auth.service';
import { NotifyService } from '../../core/notify.service';
import { CameraScannerComponent } from '../till/camera-scanner';

interface Option {
  id: number;
  name: string;
  code?: string;
  rate?: number;
}

/** Add grocery items one by one: scan (or type) the barcode, fill name and price, save, next. */
@Component({
  selector: 'app-add-product',
  standalone: true,
  imports: [FormsModule, RouterLink, CameraScannerComponent],
  template: `
    <section class="card" style="max-width: 560px; margin: 0 auto">
      <h2>Add product</h2>

      @if (scanning()) {
        <app-camera-scanner (scanned)="onScanned($event)" (closed)="scanning.set(false)" />
      }

      <form (ngSubmit)="save()" class="stack">
        <label>Barcode
          <span class="row">
            <input class="grow" name="barcode" [(ngModel)]="barcode" inputmode="numeric" autocomplete="off" (change)="checkExisting()" />
            <button class="btn" type="button" (click)="scanning.set(!scanning())">📷 Scan</button>
          </span>
        </label>
        @if (existing()) { <p class="banner err">This barcode is already in the catalog: {{ existing() }}.</p> }
        <label>Name <input name="name" [(ngModel)]="name" required autocomplete="off" /></label>
        <label>Price <input name="price" type="number" step="0.01" min="0" inputmode="decimal" [(ngModel)]="price" required /></label>
        <label>Initial stock quantity <input name="qty" type="number" step="1" min="0" inputmode="numeric" [(ngModel)]="quantity" placeholder="0" /></label>
        <label>Category
          <select name="cat" [(ngModel)]="categoryId">
            <option [ngValue]="null">None</option>
            @for (c of categories(); track c.id) { <option [ngValue]="c.id">{{ c.name }}</option> }
          </select>
        </label>
        <label>Tax
          <select name="tax" [(ngModel)]="taxRateId">
            <option [ngValue]="null">None</option>
            @for (t of taxRates(); track t.id) { <option [ngValue]="t.id">{{ t.name }} ({{ t.rate }}%)</option> }
          </select>
        </label>
        <label>Unit <input name="uom" [(ngModel)]="uom" placeholder="pc, kg, pack" /></label>
        <label>SKU (blank = use the barcode) <input name="sku" [(ngModel)]="sku" autocomplete="off" /></label>
        @if (error()) { <p class="banner err">{{ error() }}</p> }
        <div class="row">
          <button class="btn primary" type="submit" [disabled]="saving() || !!existing()">Save and next</button>
          <a class="btn" routerLink="/catalog">Done</a>
        </div>
        <p class="muted">Added this session: {{ added() }}</p>
      </form>
    </section>
  `,
})
export class AddProductComponent implements OnInit {
  private readonly catalog = inject(CatalogApi);
  private readonly resource = inject(ResourceApi);
  private readonly inventory = inject(InventoryApi);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotifyService);

  protected barcode = '';
  protected name = '';
  protected price: number | null = null;
  protected quantity = 0;
  protected categoryId: number | null = null;
  protected taxRateId: number | null = null;
  protected uom = 'pc';
  protected sku = '';

  protected readonly categories = signal<Option[]>([]);
  protected readonly taxRates = signal<Option[]>([]);
  protected readonly scanning = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly existing = signal('');
  protected readonly added = signal(0);

  ngOnInit(): void {
    const load = (path: string, set: (v: Option[]) => void) =>
      this.resource.get(path, false, 0, 0).subscribe({ next: (v) => set(Array.isArray(v) ? (v as Option[]) : []), error: () => set([]) });
    load('/api/catalog/categories', (v) => this.categories.set(v));
    load('/api/catalog/tax-rates', (v) => this.taxRates.set(v));
  }

  protected onScanned(code: string): void {
    this.barcode = code;
    this.scanning.set(false);
    void this.checkExisting();
  }

  protected async checkExisting(): Promise<void> {
    const code = this.barcode.trim();
    const found = code ? await firstValueFrom(this.catalog.byBarcode(code)) : null;
    this.existing.set(found ? found.name : '');
  }

  protected async save(): Promise<void> {
    const barcode = this.barcode.trim();
    const sku = this.sku.trim() || barcode;
    if (!sku || !this.name.trim() || this.price === null) {
      this.error.set('Barcode (or SKU), name and price are required.');
      return;
    }
    this.error.set('');
    this.saving.set(true);
    try {
      const saved = await firstValueFrom(
        this.catalog.createProduct({
          name: this.name.trim(),
          categoryId: this.categoryId,
          taxRateId: this.taxRateId,
          uom: this.uom.trim() || null,
          active: true,
          trackVariants: false,
          variants: [
            {
              variantName: 'Default',
              sku,
              basePrice: this.price,
              barcodes: barcode ? [{ barcode, packQuantity: 1, isPrimary: true }] : [],
            },
          ],
        }),
      );
      this.added.update((n) => n + 1);
      this.notify.success('Saved ' + this.name.trim());

      // Starting stock goes through inventory "receive", for the signed-in user's store.
      const qty = this.quantity;
      if (qty && qty > 0) {
        const storeId = this.auth.storeId();
        if (storeId == null) {
          this.notify.error('Product saved, but your login has no store, so no stock was added. Add it from Inventory.');
        } else {
          try {
            await firstValueFrom(this.inventory.receive({ storeId, productId: saved.id, quantity: qty, note: 'Starting stock' }));
            this.notify.success(`Stock added: ${qty}`);
          } catch {
            this.notify.error('Product saved, but the stock was not added. Add it from Inventory.');
          }
        }
      }

      // keep category, tax and unit: groceries usually come in batches
      this.barcode = this.name = this.sku = '';
      this.price = null;
      this.quantity = 0;
      this.existing.set('');
    } catch (e) {
      this.error.set(e instanceof ApiFailure && e.status === 409 ? e.message : 'Could not save. Check the details and try again.');
    } finally {
      this.saving.set(false);
    }
  }
}
