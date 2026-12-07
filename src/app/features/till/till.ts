import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiApi } from '../../core/api/ai.api';
import { CatalogApi } from '../../core/api/resource.api';
import { SalesApi, ShiftsApi } from '../../core/api/sales.api';
import { AuthService } from '../../core/auth.service';
import { LineInput, PaymentInput, PaymentMethod, Product, Sale, SaleLine, SaleView, Shift, TaxInput } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { TerminalService } from '../../core/terminal.service';
import { uuid } from '../../core/util';
import { MoneyPipe } from '../../shared/money.pipe';
import { BarcodeScannerComponent } from './barcode-scanner';

type Card = Pick<Product, 'id' | 'sku' | 'name' | 'price' | 'effectivePrice'> & { reason?: string };

@Component({
  selector: 'app-till',
  imports: [FormsModule, RouterLink, MoneyPipe, BarcodeScannerComponent],
  template: `
    @if (!shiftChecked()) {
      <p class="muted">Loading shift…</p>
    } @else if (terminal.terminalId() === null) {
      <div class="card center">
        <h2>This till is not set up</h2>
        <p class="muted">Choose which terminal this device is, then open a shift.</p>
        <a class="btn primary" routerLink="/shift">Set up till</a>
      </div>
    } @else if (!shift()) {
      <div class="card center">
        <h2>No open shift</h2>
        <p class="muted">Open a shift before selling.</p>
        <a class="btn primary" routerLink="/shift">Open shift</a>
      </div>
    } @else {
      <div class="till">
        <section>
          <div class="card">
            <form class="row" (submit)="search($event)">
              <input class="grow" name="q" [(ngModel)]="query" autocomplete="off"
                [placeholder]="useAi() ? 'Describe it: cold drinks under 50' : 'Scan barcode, SKU or name'" />
              <button class="btn primary" type="submit" [disabled]="searching()">Search</button>
              <button class="btn" type="button" (click)="startScan()" [disabled]="searching() || scanning()">Scan barcode</button>
              <label class="row"><input type="checkbox" name="ai" [ngModel]="useAi()" (ngModelChange)="useAi.set($event)" /> ✨ AI search</label>
            </form>
            @if (scanning()) {
              <app-barcode-scanner (scanned)="handleScan($event)" (cancelled)="stopScan()"></app-barcode-scanner>
            }
            @if (interpretation()) {
              <p class="ai-note">AI understood: {{ interpretation() }}</p>
            }
            <div class="grid">
              @for (p of results(); track p.id) {
                <button type="button" class="btn tile" (click)="add(p.id)">
                  <b>{{ p.name }}</b>
                  <small>{{ p.sku }}</small>
                  <span>{{ (p.effectivePrice ?? p.price) | money }}</span>
                  @if (p.reason) { <small>{{ p.reason }}</small> }
                </button>
              } @empty {
                @if (searched()) { <p class="muted">No products found.</p> }
              }
            </div>
          </div>
          <div class="row">
            <button class="btn" type="button" (click)="openHeld()">Held sales</button>
            <span class="muted">Shift #{{ shift()!.id }}</span>
          </div>
        </section>

        <section class="card">
          <h2>Cart @if (busy()) { <small class="muted">updating…</small> }</h2>
          @for (l of lines(); track l.id) {
            <div class="cartline">
              <div>
                <b>{{ l.name }}</b>
                <div class="muted">{{ l.unitPrice | money }} × {{ l.quantity }}
                  @if (l.discountTotal > 0) { · −{{ l.discountTotal | money }} {{ l.promotionCode }} }
                  @if (l.taxOverridden) { · tax {{ l.taxCode }} {{ l.taxRate }}% }
                </div>
                @if (editTax() === l.productId) {
                  <div class="row">
                    <input style="width:90px" name="tc" [(ngModel)]="taxCode" placeholder="Code" />
                    <input style="width:80px" name="tr" type="number" [(ngModel)]="taxRate" placeholder="%" />
                    <label class="row"><input type="checkbox" name="ti" [(ngModel)]="taxIncl" /> incl.</label>
                    <button class="btn sm primary" type="button" (click)="applyTax(l.productId)">Apply</button>
                  </div>
                }
              </div>
              <div class="qty">
                <button class="btn sm" type="button" (click)="bump(l.productId, -1)" aria-label="Less">−</button>
                <b>{{ l.quantity }}</b>
                <button class="btn sm" type="button" (click)="bump(l.productId, 1)" aria-label="More">+</button>
              </div>
              <div class="right">
                <b>{{ l.lineTotal | money }}</b><br />
                <button class="btn sm" type="button" (click)="toggleTax(l)">Tax</button>
                <button class="btn sm danger" type="button" (click)="remove(l.productId)" aria-label="Remove">✕</button>
              </div>
            </div>
          } @empty {
            <p class="muted">Cart is empty. Scan or search to add items.</p>
          }

          <form class="row" style="margin-top:8px" (submit)="addCoupon($event)">
            <input class="grow" name="cp" [(ngModel)]="couponInput" placeholder="Coupon code" />
            <button class="btn" type="submit">Apply</button>
          </form>
          @if (coupons().length) {
            <p class="muted">Coupons: {{ coupons().join(', ') }}</p>
          }

          @if (cart(); as v) {
            <div class="totals">
              <div><span>Subtotal</span><span>{{ v.sale.subtotal | money }}</span></div>
              <div><span>Discounts</span><span>−{{ v.sale.discountTotal | money }}</span></div>
              <div><span>Tax</span><span>{{ v.sale.taxTotal | money }}</span></div>
              <div class="grand"><span>Total</span><span>{{ v.sale.total | money }}</span></div>
            </div>

            <h2>Payment</h2>
            @for (p of payments(); track $index) {
              <div class="row"><span class="grow">{{ p.method }}{{ p.reference ? ' · ' + p.reference : '' }}</span>
                <b>{{ p.amount | money }}</b>
                <button class="btn sm" type="button" (click)="removePayment($index)">✕</button></div>
            }
            <form class="row" (submit)="addPayment($event)">
              <select name="pm" [(ngModel)]="payMethod" style="width:120px">
                <option>CASH</option><option>CARD</option><option>EWALLET</option>
              </select>
              <input class="grow" name="pa" type="number" step="0.01" [(ngModel)]="payAmount" placeholder="Amount" />
              <input style="width:120px" name="pr" [(ngModel)]="payRef" placeholder="Ref" />
              <button class="btn" type="submit">Add</button>
              <button class="btn" type="button" (click)="exact()">Exact</button>
            </form>
            <p>Remaining: <b>{{ remaining() | money }}</b>
              @if (change() > 0) { · Change: <b>{{ change() | money }}</b> }</p>

            <div class="row">
              <button class="btn" type="button" (click)="hold()" [disabled]="busy()">Hold</button>
              <button class="btn danger" type="button" (click)="voidSale()" [disabled]="busy()">Void</button>
              <button class="btn primary big grow" type="button" (click)="checkout()" [disabled]="busy() || remaining() > 0 || !lines().length">
                Charge {{ v.sale.total | money }}
              </button>
            </div>
          }
        </section>
      </div>
    }

    @if (heldOpen()) {
      <div class="modal"><div class="card">
        <h2>Held sales</h2>
        @for (s of held(); track s.id) {
          <div class="row"><span class="grow">#{{ s.receiptNo ?? s.id }} · {{ s.total | money }}</span>
            <button class="btn sm primary" type="button" (click)="resume(s.id)">Resume</button></div>
        } @empty { <p class="muted">None on this shift.</p> }
        <button class="btn" type="button" (click)="heldOpen.set(false)">Close</button>
      </div></div>
    }

    @if (done(); as d) {
      <div class="modal"><div class="card">
        <h2>Sale complete</h2>
        @if (d.sale.changeDue > 0) { <p class="grand">Change due: <b>{{ d.sale.changeDue | money }}</b></p> }
        <pre class="receipt">{{ receipt() }}</pre>
        <div class="row">
          <button class="btn" type="button" (click)="print()">Print</button>
          <button class="btn primary grow" type="button" (click)="done.set(null)">New sale</button>
        </div>
      </div></div>
    }
  `,
})
export class TillComponent implements OnInit {
  private readonly salesApi = inject(SalesApi);
  private readonly shiftsApi = inject(ShiftsApi);
  private readonly catalog = inject(CatalogApi);
  private readonly ai = inject(AiApi);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotifyService);
  protected readonly terminal = inject(TerminalService);

  protected readonly shift = signal<Shift | null>(null);
  protected readonly shiftChecked = signal(false);

  // search
  protected query = '';
  protected readonly useAi = signal(false);
  protected readonly searching = signal(false);
  protected readonly scanning = signal(false);
  protected readonly searched = signal(false);
  protected readonly results = signal<Card[]>([]);
  protected readonly interpretation = signal('');

  // cart: draft is what we send, view is what the server computed
  private readonly draft = signal<LineInput[]>([]);
  protected readonly coupons = signal<string[]>([]);
  protected readonly view = signal<SaleView | null>(null);
  /** Set when the last line is removed: the server rejects an empty list (400), so the cart is hidden locally until an item is added. */
  private readonly emptied = signal(false);
  protected readonly cart = computed(() => (this.emptied() ? null : this.view()));
  protected readonly lines = computed<SaleLine[]>(() => this.cart()?.lines ?? []);
  protected readonly busy = signal(false);
  private clientRef = uuid(); // once per cart, reused on retry
  private syncing = false;
  private dirty = false;
  private goodCoupons: string[] = [];

  protected couponInput = '';
  protected readonly editTax = signal<number | null>(null);
  protected taxCode = '';
  protected taxRate: number | null = null;
  protected taxIncl = true;

  // payment
  protected readonly payments = signal<PaymentInput[]>([]);
  protected payMethod: PaymentMethod = 'CASH';
  protected payAmount: number | null = null;
  protected payRef = '';
  protected readonly paid = computed(() => this.payments().reduce((s, p) => s + p.amount, 0));
  protected readonly remaining = computed(() => Math.max(0, round2((this.view()?.sale.total ?? 0) - this.paid())));
  protected readonly change = computed(() => {
    const cash = this.payments().filter((p) => p.method === 'CASH').reduce((s, p) => s + p.amount, 0);
    return Math.max(0, round2(Math.min(cash, this.paid() - (this.view()?.sale.total ?? 0))));
  });

  protected readonly held = signal<Sale[]>([]);
  protected readonly heldOpen = signal(false);
  protected readonly done = signal<SaleView | null>(null);
  protected readonly receipt = signal('');

  ngOnInit(): void {
    const tid = this.terminal.terminalId();
    if (tid === null) {
      this.shiftChecked.set(true); // the server finds a shift by terminal; the shift screen sets it
    } else {
      this.shiftsApi.current(tid).subscribe({
        next: (s) => {
          this.shift.set(s && s.status !== 'CLOSED' ? s : null);
          this.shiftChecked.set(true);
        },
        error: () => this.shiftChecked.set(true),
      });
    }
    this.catalog.products(0, 12).subscribe({
      next: (r) => this.results.set(r.items),
      error: () => undefined,
    });
  }

  // ---------- search ----------
  protected async search(ev: Event): Promise<void> {
    ev.preventDefault();
    const q = this.query.trim();
    if (!q) return;
    this.searching.set(true);
    this.interpretation.set('');
    try {
      if (this.useAi()) {
        const r = await firstValueFrom(this.ai.searchProducts({ query: q, storeId: this.storeId() }));
        this.results.set(r.products);
        this.interpretation.set(r.interpretation);
      } else {
        const exact = (await firstValueFrom(this.catalog.byBarcode(q))) ?? (/\s/.test(q) ? null : await firstValueFrom(this.catalog.bySku(q)));
        if (exact) {
          this.results.set([exact]);
          this.query = '';
          this.add(exact.id); // scanner: add straight to cart
        } else {
          // q matches name, SKU or barcode anywhere in the text (server side)
          this.results.set((await firstValueFrom(this.catalog.products(0, 24, q))).items);
        }
      }
      this.searched.set(true);
    } catch {
      /* interceptor already showed the reason */
    } finally {
      this.searching.set(false);
    }
  }

  // ---------- barcode scanner ----------
  protected startScan(): void {
    this.scanning.set(true);
  }

  protected stopScan(): void {
    this.scanning.set(false);
  }

  protected async handleScan(code: string): Promise<void> {
    this.stopScan();
    this.query = code;
    const exact = await firstValueFrom(this.catalog.byBarcode(code));
    if (exact) {
      this.results.set([exact]);
      this.add(exact.id);
      this.notify.success(`Added ${exact.name}`);
    } else {
      this.notify.error(`No product found for barcode ${code}`);
    }
  }

  // ---------- cart ----------
  protected add(productId: number): void {
    this.draft.update((d) => {
      const i = d.findIndex((l) => l.productId === productId);
      return i < 0
        ? [...d, { productId, quantity: 1 }]
        : d.map((l, k) => (k === i ? { ...l, quantity: l.quantity + 1 } : l));
    });
    void this.sync();
  }
  protected bump(productId: number, delta: number): void {
    this.draft.update((d) =>
      d.map((l) => (l.productId === productId ? { ...l, quantity: l.quantity + delta } : l)).filter((l) => l.quantity > 0),
    );
    void this.sync();
  }
  protected remove(productId: number): void {
    this.draft.update((d) => d.filter((l) => l.productId !== productId));
    void this.sync();
  }
  protected toggleTax(l: SaleLine): void {
    if (this.editTax() === l.productId) return this.editTax.set(null);
    this.taxCode = l.taxCode;
    this.taxRate = l.taxRate;
    this.taxIncl = l.taxInclusive;
    this.editTax.set(l.productId);
  }
  protected applyTax(productId: number): void {
    if (!this.taxCode || this.taxRate == null) return;
    const tax: TaxInput = { code: this.taxCode, rate: this.taxRate, inclusive: this.taxIncl };
    this.draft.update((d) => d.map((l) => (l.productId === productId ? { ...l, tax } : l)));
    this.editTax.set(null);
    void this.sync();
  }
  protected addCoupon(ev: Event): void {
    ev.preventDefault();
    const c = this.couponInput.trim();
    if (!c || this.coupons().includes(c)) return;
    this.coupons.update((x) => [...x, c]);
    this.couponInput = '';
    void this.sync();
  }

  /** Create the sale on first change, then PUT lines. Taps made mid-request are coalesced. */
  private async sync(): Promise<void> {
    if (this.syncing) {
      this.dirty = true;
      return;
    }
    this.syncing = true;
    this.busy.set(true);
    try {
      do {
        this.dirty = false;
        const body = { lines: this.draft(), couponCodes: this.coupons() };
        const cur = this.view();
        if (!body.lines.length) {
          if (cur) this.emptied.set(true);
          break;
        }
        this.emptied.set(false);
        if (!cur) {
          this.view.set(
            await firstValueFrom(
              this.salesApi.create({
                clientRef: this.clientRef,
                storeId: this.storeId() ?? 0,
                terminalId: this.shift()?.terminalId ?? this.terminal.terminalId() ?? 0,
                customerId: null,
                ...body,
              }),
            ),
          );
        } else {
          this.view.set(await firstValueFrom(this.salesApi.updateLines(cur.sale.id, body)));
        }
        this.goodCoupons = [...this.coupons()];
      } while (this.dirty);
    } catch {
      // Roll the draft back to what the server last accepted.
      const v = this.view();
      this.draft.set(v ? fromView(v) : []);
      this.coupons.set(this.goodCoupons);
    } finally {
      this.syncing = false;
      this.busy.set(false);
    }
  }

  // ---------- payment & lifecycle ----------
  protected addPayment(ev?: Event): void {
    ev?.preventDefault();
    if (!this.payAmount || this.payAmount <= 0) return;
    this.payments.update((p) => [...p, { method: this.payMethod, amount: this.payAmount!, reference: this.payRef.trim() || null }]);
    this.payAmount = null;
    this.payRef = '';
  }
  protected exact(): void {
    this.payAmount = this.remaining();
  }
  protected removePayment(i: number): void {
    this.payments.update((p) => p.filter((_, k) => k !== i));
  }

  protected async checkout(): Promise<void> {
    const v = this.view();
    if (!v) return;
    this.busy.set(true);
    try {
      const final = await firstValueFrom(this.salesApi.checkout(v.sale.id, this.payments()));
      this.receipt.set(await firstValueFrom(this.salesApi.receipt(v.sale.id)));
      this.done.set(final);
      this.reset();
    } catch {
      /* toast shown */
    } finally {
      this.busy.set(false);
    }
  }
  protected async hold(): Promise<void> {
    const v = this.view();
    if (!v) return;
    try {
      await firstValueFrom(this.salesApi.hold(v.sale.id));
      this.notify.success('Sale held.');
      this.reset();
    } catch {
      /* toast shown */
    }
  }
  protected async voidSale(): Promise<void> {
    const v = this.view();
    const reason = v && window.prompt('Reason for voiding this sale?');
    if (!v || !reason) return;
    try {
      await firstValueFrom(this.salesApi.void(v.sale.id, reason));
      this.notify.success('Sale voided.');
      this.reset();
    } catch {
      /* toast shown */
    }
  }
  protected async openHeld(): Promise<void> {
    try {
      const page = await firstValueFrom(
        this.salesApi.list(0, 200, { status: 'HELD', storeId: this.storeId() ?? undefined }),
      );
      this.held.set(page.items);
      this.heldOpen.set(true);
    } catch {
      /* toast shown */
    }
  }
  protected async resume(id: number): Promise<void> {
    try {
      const v = await firstValueFrom(this.salesApi.resume(id));
      this.clientRef = v.sale.clientRef;
      this.view.set(v);
      this.emptied.set(false);
      this.draft.set(fromView(v));
      this.coupons.set([]);
      this.goodCoupons = [];
      this.payments.set([]);
      this.heldOpen.set(false);
    } catch {
      /* toast shown */
    }
  }
  protected print(): void {
    window.print();
  }

  private reset(): void {
    this.draft.set([]);
    this.coupons.set([]);
    this.goodCoupons = [];
    this.view.set(null);
    this.emptied.set(false);
    this.payments.set([]);
    this.editTax.set(null);
    this.clientRef = uuid();
  }
  private storeId(): number | null {
    return this.shift()?.storeId ?? this.auth.storeId();
  }
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function fromView(v: SaleView): LineInput[] {
  return v.lines.map((l) => ({
    productId: l.productId,
    quantity: l.quantity,
    ...(l.taxOverridden ? { tax: { code: l.taxCode, rate: l.taxRate, inclusive: l.taxInclusive } } : {}),
  }));
}
