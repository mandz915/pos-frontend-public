import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SalesApi } from '../../core/api/sales.api';
import { AuthService } from '../../core/auth.service';
import { PaymentMethod, SaleView } from '../../core/models';
import { A_M_S } from '../../core/nav';
import { NotifyService } from '../../core/notify.service';
import { MoneyPipe } from '../../shared/money.pipe';

@Component({
  selector: 'app-sale-detail',
  imports: [DatePipe, FormsModule, RouterLink, MoneyPipe],
  template: `
    <p><a routerLink="/sales">← Sales</a></p>
    @if (view(); as v) {
      <h1>Sale {{ v.sale.receiptNo ?? '#' + v.sale.id }} <span [class]="'chip ' + v.sale.status">{{ v.sale.status }}</span></h1>
      <p class="muted">{{ v.sale.createdAt | date: 'medium' }} · Total {{ v.sale.total | money }} · Paid {{ v.sale.paidTotal | money }}</p>
      @if (v.sale.voidReason) { <p class="banner err">Voided: {{ v.sale.voidReason }}</p> }

      <div class="tablewrap">
        <table>
          <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Returned</th><th class="num">Total</th>
            @if (canRefund()) { <th class="num">Refund qty</th> }</tr></thead>
          <tbody>
            @for (l of v.lines; track l.id) {
              <tr>
                <td>{{ l.name }}<br /><small class="muted">{{ l.sku }}</small></td>
                <td class="num">{{ l.quantity }}</td>
                <td class="num">{{ l.returnedQty }}</td>
                <td class="num">{{ l.lineTotal | money }}</td>
                @if (canRefund()) {
                  <td class="num">
                    <input type="number" min="0" [max]="l.quantity - l.returnedQty" style="width:80px"
                      [name]="'rq' + l.id" [ngModel]="qty()[l.id] ?? 0" (ngModelChange)="setQty(l.id, $event)"
                      [disabled]="l.quantity - l.returnedQty <= 0" />
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>

      <div class="row" style="margin-top:12px">
        <button class="btn" type="button" (click)="showReceipt()">Receipt</button>
      </div>

      @if (canRefund()) {
        <form class="card" style="margin-top:12px;max-width:520px;display:grid;gap:8px" (submit)="refund($event)">
          <h2>Refund selected lines</h2>
          <input name="reason" [(ngModel)]="reason" placeholder="Reason (required)" />
          <select name="method" [(ngModel)]="method">
            <option>CASH</option><option>CARD</option><option>EWALLET</option>
          </select>
          <label class="row"><input type="checkbox" name="restock" [(ngModel)]="restock" /> Return items to stock</label>
          <button class="btn danger" type="submit" [disabled]="busy()">Refund</button>
        </form>
      }

      @if (v.payments.length) {
        <h2>Payments</h2>
        @for (p of v.payments; track $index) { <div>{{ p.method }} — {{ p.amount | money }}</div> }
      }
      @if (v.returns.length) {
        <h2>Returns</h2>
        @for (r of v.returns; track r.id) { <div>#{{ r.id }} {{ r.reason }} {{ r.total != null ? (r.total | money) : '' }}</div> }
      }
    } @else {
      <p class="muted">Loading…</p>
    }

    @if (receipt(); as r) {
      <div class="modal"><div class="card">
        <pre class="receipt">{{ r }}</pre>
        <div class="row"><button class="btn" type="button" (click)="print()">Print</button>
          <button class="btn primary" type="button" (click)="receipt.set(null)">Close</button></div>
      </div></div>
    }
  `,
})
export class SaleDetailComponent {
  /** Bound from the :id route param (withComponentInputBinding). */
  readonly id = input.required<string>();

  private readonly api = inject(SalesApi);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotifyService);

  protected readonly view = signal<SaleView | null>(null);
  protected readonly receipt = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly qty = signal<Record<number, number>>({});
  protected readonly canRefund = computed(
    () => this.auth.can(A_M_S) && (this.view()?.sale.status === 'COMPLETED'),
  );
  protected reason = '';
  protected method: PaymentMethod = 'CASH';
  protected restock = true;

  constructor() {
    effect(() => {
      const id = Number(this.id());
      this.view.set(null);
      this.api.get(id).subscribe({ next: (v) => this.view.set(v), error: () => undefined });
    });
  }

  protected setQty(lineId: number, v: number | null): void {
    this.qty.update((q) => ({ ...q, [lineId]: Math.max(0, Number(v ?? 0)) }));
  }

  protected async showReceipt(): Promise<void> {
    try {
      this.receipt.set(await firstValueFrom(this.api.receipt(Number(this.id()))));
    } catch {
      /* toast shown */
    }
  }
  protected print(): void {
    window.print();
  }

  protected async refund(ev: Event): Promise<void> {
    ev.preventDefault();
    const v = this.view();
    if (!v) return;
    const lines = v.lines
      .map((l) => ({ saleLineId: l.id, quantity: Math.min(this.qty()[l.id] ?? 0, l.quantity - l.returnedQty) }))
      .filter((l) => l.quantity > 0);
    if (!lines.length || !this.reason.trim()) {
      this.notify.error('Pick at least one line quantity and give a reason.');
      return;
    }
    this.busy.set(true);
    try {
      await firstValueFrom(
        this.api.refund(v.sale.id, { reason: this.reason.trim(), method: this.method, restock: this.restock, lines }),
      );
      this.notify.success('Refund recorded.');
      this.qty.set({});
      this.reason = '';
      this.view.set(await firstValueFrom(this.api.get(v.sale.id)));
    } catch {
      /* toast shown */
    } finally {
      this.busy.set(false);
    }
  }
}
