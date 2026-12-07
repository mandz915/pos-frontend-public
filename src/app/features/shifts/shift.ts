import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ShiftsApi } from '../../core/api/sales.api';
import { AuthService } from '../../core/auth.service';
import { Shift, ShiftReport } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { TerminalService } from '../../core/terminal.service';
import { MoneyPipe } from '../../shared/money.pipe';

@Component({
  selector: 'app-shift',
  imports: [FormsModule, MoneyPipe],
  template: `
    <h1>Shift</h1>
    @if (terminal.terminalId() === null) {
      <form class="card" style="max-width:420px;display:grid;gap:12px" (submit)="saveTerminal($event)">
        <h2>Which till is this?</h2>
        <p class="muted">The server looks up your shift by terminal, so this device needs its terminal ID. It is remembered on this device.</p>
        <label>Terminal ID <input name="tid" type="number" min="1" [(ngModel)]="terminalInput" /></label>
        <button class="btn primary big" type="submit">Save</button>
      </form>
    } @else if (loading()) {
      <p class="muted">Loading…</p>
    } @else if (!shift()) {
      <p class="muted">Terminal #{{ terminal.terminalId() }} · <button class="btn sm" type="button" (click)="changeTerminal()">Change</button></p>
      <form class="card" style="max-width:420px;display:grid;gap:12px" (submit)="open($event)">
        <h2>Open a shift</h2>
        <label>Store ID <input name="s" type="number" [(ngModel)]="storeId" [disabled]="auth.storeId() !== null" /></label>
        <label>Opening cash <input name="c" type="number" step="0.01" [(ngModel)]="openingCash" /></label>
        <button class="btn primary big" type="submit" [disabled]="busy()">Open shift</button>
      </form>
      @if (lastReport(); as r) {
        <p class="card">Last shift closed: variance <b [class]="(r.variance ?? 0) === 0 ? 'ok' : 'err'">{{ r.variance | money }}</b></p>
      }
    } @else {
      <div class="card">
        <p>Shift #{{ shift()!.id }} on terminal #{{ terminal.terminalId() }} is open @if (shift()!.openedAt) { since {{ shift()!.openedAt }} }</p>
        <div class="row">
          <button class="btn" type="button" (click)="xRead()">X-read</button>
        </div>
      </div>

      @if (report(); as r) {
        <div class="card">
          <h2>X-read</h2>
          <table>
            <tbody>
              <tr><td>Sales</td><td class="num">{{ r.salesCount }}</td></tr>
              <tr><td>Gross sales</td><td class="num">{{ r.grossSales | money }}</td></tr>
              <tr><td>Discounts</td><td class="num">{{ r.discountTotal | money }}</td></tr>
              <tr><td>Tax</td><td class="num">{{ r.taxTotal | money }}</td></tr>
              <tr><td>Refunds</td><td class="num">{{ r.refundTotal | money }}</td></tr>
              <tr><td>Net sales</td><td class="num">{{ r.netSales | money }}</td></tr>
              @for (m of methods(r); track m[0]) { <tr><td>Paid by {{ m[0] }}</td><td class="num">{{ m[1] | money }}</td></tr> }
              <tr><td>Cash in / out</td><td class="num">{{ r.cashIn | money }} / {{ r.cashOut | money }}</td></tr>
              <tr><td>Opening cash</td><td class="num">{{ r.openingCash | money }}</td></tr>
              <tr><td>Expected cash</td><td class="num">{{ r.expectedCash | money }}</td></tr>
            </tbody>
          </table>
        </div>
      }

      <form class="card" style="max-width:520px;display:grid;gap:8px" (submit)="cashMove($event)">
        <h2>Cash in / out</h2>
        <div class="row">
          <select name="mt" [(ngModel)]="moveType" style="width:140px"><option value="CASH_IN">Cash in</option><option value="CASH_OUT">Cash out</option></select>
          <input class="grow" name="ma" type="number" step="0.01" [(ngModel)]="moveAmount" placeholder="Amount" />
        </div>
        <input name="mr" [(ngModel)]="moveReason" placeholder="Reason" />
        <button class="btn" type="submit" [disabled]="busy()">Record</button>
      </form>

      <form class="card" style="max-width:520px;display:grid;gap:8px" (submit)="close($event)">
        <h2>Close shift</h2>
        <label>Counted cash <input name="cc" type="number" step="0.01" [(ngModel)]="counted" /></label>
        <button class="btn danger" type="submit" [disabled]="busy()">Close shift</button>
      </form>
    }
  `,
})
export class ShiftComponent implements OnInit {
  private readonly api = inject(ShiftsApi);
  private readonly notify = inject(NotifyService);
  protected readonly terminal = inject(TerminalService);
  protected readonly auth = inject(AuthService);

  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly shift = signal<Shift | null>(null);
  protected readonly report = signal<ShiftReport | null>(null);
  protected readonly lastReport = signal<ShiftReport | null>(null);

  protected terminalInput: number | null = null;
  protected storeId: number | null = this.auth.storeId();
  protected openingCash: number | null = 0;
  protected moveType: 'CASH_IN' | 'CASH_OUT' = 'CASH_IN';
  protected moveAmount: number | null = null;
  protected moveReason = '';
  protected counted: number | null = null;

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    const tid = this.terminal.terminalId();
    if (tid === null) {
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    this.api.current(tid).subscribe({
      next: (s) => {
        this.shift.set(s && s.status !== 'CLOSED' ? s : null);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected saveTerminal(ev: Event): void {
    ev.preventDefault();
    if (!this.terminalInput || this.terminalInput < 1) {
      this.notify.error('Enter the terminal ID.');
      return;
    }
    this.terminal.set(this.terminalInput);
    this.shift.set(null);
    this.load();
  }
  protected changeTerminal(): void {
    this.terminal.set(null);
    this.shift.set(null);
  }

  protected methods(r: ShiftReport): [string, number][] {
    return Object.entries(r.paymentsByMethod ?? {});
  }

  protected async open(ev: Event): Promise<void> {
    ev.preventDefault();
    const terminalId = this.terminal.terminalId();
    if (this.storeId == null || terminalId === null || this.openingCash == null) {
      this.notify.error('Store and opening cash are required.');
      return;
    }
    this.busy.set(true);
    try {
      const s = await firstValueFrom(this.api.open({ storeId: this.storeId, terminalId, openingCash: this.openingCash }));
      this.shift.set({ ...s, storeId: s.storeId ?? this.storeId, terminalId: s.terminalId ?? terminalId });
      this.lastReport.set(null);
      this.notify.success('Shift opened.');
    } catch {
      /* toast shown */
    } finally {
      this.busy.set(false);
    }
  }

  protected async xRead(): Promise<void> {
    const s = this.shift();
    if (!s) return;
    try {
      this.report.set(await firstValueFrom(this.api.xRead(s.id)));
    } catch {
      /* toast shown */
    }
  }

  protected async cashMove(ev: Event): Promise<void> {
    ev.preventDefault();
    const s = this.shift();
    if (!s || !this.moveAmount || this.moveAmount <= 0 || !this.moveReason.trim()) {
      this.notify.error('Amount and reason are required.');
      return;
    }
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.cashMovement(s.id, { type: this.moveType, amount: this.moveAmount, reason: this.moveReason.trim() }));
      this.moveAmount = null;
      this.moveReason = '';
      this.notify.success('Cash movement recorded.');
      if (this.report()) await this.xRead();
    } catch {
      /* toast shown */
    } finally {
      this.busy.set(false);
    }
  }

  protected async close(ev: Event): Promise<void> {
    ev.preventDefault();
    const s = this.shift();
    if (!s || this.counted == null) {
      this.notify.error('Enter the counted cash.');
      return;
    }
    if (!window.confirm('Close this shift? This cannot be undone.')) return;
    this.busy.set(true);
    try {
      // close returns the ShiftReport (with variance); fall back to x-read if the body is not one.
      const closed = await firstValueFrom(this.api.close(s.id, this.counted));
      this.lastReport.set(closed && 'variance' in closed ? closed : await firstValueFrom(this.api.xRead(s.id)));
      this.shift.set(null);
      this.report.set(null);
      this.counted = null;
    } catch {
      /* toast shown */
    } finally {
      this.busy.set(false);
    }
  }
}
