import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiApi } from '../../core/api/ai.api';
import { AuthService } from '../../core/auth.service';
import { AiAnomalyFlag } from '../../core/models';

@Component({
  selector: 'app-anomalies',
  imports: [FormsModule, RouterLink],
  template: `
    <h1>✨ Refund, void and cash flags</h1>
    <p class="ai-note">Unusual activity worth a look. A flag is a prompt to review, not a finding of wrongdoing.</p>

    <form class="row" style="margin-bottom:12px" (submit)="scan($event)">
      <label>Store ID <input name="s" type="number" [(ngModel)]="storeId" [disabled]="lockedStore" style="width:120px" placeholder="all" /></label>
      <label>From <input name="f" type="date" [(ngModel)]="from" /></label>
      <label>To <input name="t" type="date" [(ngModel)]="to" /></label>
      <button class="btn primary" type="submit" [disabled]="busy()" style="align-self:end">{{ busy() ? 'Scanning…' : 'Scan' }}</button>
    </form>

    @if (flags(); as list) {
      @for (f of list; track f.id) {
        <div class="card">
          <div class="row">
            <span [class]="'chip ' + f.severity">{{ f.severity }}</span>
            <span class="chip">{{ label(f) }}</span>
            <b class="grow">{{ f.summary }}</b>
          </div>
          <p>{{ f.detail }}</p>
          <div class="row">
            @if (f.saleId) { <a class="btn sm" [routerLink]="['/sales', f.saleId]">Open sale #{{ f.saleId }}</a> }
            @if (f.shiftId) { <span class="muted">Shift #{{ f.shiftId }}</span> }
            @if (f.cashierId) { <span class="muted">Cashier #{{ f.cashierId }}</span> }
          </div>
        </div>
      } @empty {
        <p class="card muted">No unusual activity found for that period.</p>
      }
    }
  `,
})
export class AnomaliesComponent {
  private readonly ai = inject(AiApi);
  private readonly auth = inject(AuthService);
  protected readonly busy = signal(false);
  protected readonly flags = signal<AiAnomalyFlag[] | null>(null);
  protected storeId: number | null = this.auth.storeId();
  protected readonly lockedStore = this.auth.storeId() !== null;
  protected from = '';
  protected to = '';

  protected label(f: AiAnomalyFlag): string {
    return { REFUND: 'Refund', VOID: 'Void', CASH_VARIANCE: 'Cash variance' }[f.kind];
  }

  protected async scan(ev: Event): Promise<void> {
    ev.preventDefault();
    this.busy.set(true);
    try {
      const r = await firstValueFrom(
        this.ai.scanAnomalies({ storeId: this.storeId, from: this.from || null, to: this.to || null }),
      );
      const rank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
      this.flags.set([...r.flags].sort((a, b) => rank[a.severity] - rank[b.severity]));
    } catch {
      /* toast shown */
    } finally {
      this.busy.set(false);
    }
  }
}
