import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiApi } from '../../core/api/ai.api';
import { AuthService } from '../../core/auth.service';
import { InventoryApi } from '../../core/api/resource.api';
import { AiReorderResponse, AiReorderSuggestion } from '../../core/models';
import { A_M } from '../../core/nav';
import { NotifyService } from '../../core/notify.service';

@Component({
  selector: 'app-reorder',
  imports: [FormsModule, RouterLink, DatePipe],
  template: `
    <h1>✨ Reorder suggestions</h1>
    <p class="ai-note">Suggestions only — nothing changes until you press Apply on a row. Review them, then set reorder levels in
      <a routerLink="/inventory">Inventory</a> or raise an order in <a routerLink="/purchasing">Purchasing</a>.</p>

    <form class="row" style="margin-bottom:12px" (submit)="run($event)">
      <label>Store ID <input name="s" type="number" [(ngModel)]="storeId" [disabled]="lockedStore" style="width:140px" /></label>
      <button class="btn primary" type="submit" [disabled]="busy()" style="align-self:end">{{ busy() ? 'Analysing…' : 'Suggest' }}</button>
    </form>

    @if (result(); as r) {
      <p class="muted">Generated {{ r.generatedAt | date: 'medium' }}</p>
      <div class="tablewrap">
        <table>
          <thead><tr><th>Product</th><th class="num">On hand</th><th class="num">Level now</th><th class="num">Suggested level</th><th class="num">Order qty</th><th>Why</th>@if (canApply) { <th></th> }</tr></thead>
          <tbody>
            @for (s of r.suggestions; track s.productId) {
              <tr>
                <td>{{ s.name }}<br /><small class="muted">{{ s.sku }}</small></td>
                <td class="num">{{ s.currentQty }}</td>
                <td class="num">{{ s.reorderLevel ?? '—' }}</td>
                <td class="num">{{ s.suggestedLevel }}</td>
                <td class="num"><b>{{ s.suggestedOrderQty }}</b></td>
                <td>{{ s.rationale }}</td>
                @if (canApply) {
                  <td><button class="btn sm" type="button" (click)="apply(s)" [disabled]="applying() === s.productId">Set level {{ s.suggestedLevel }}</button></td>
                }
              </tr>
            } @empty {
              <tr><td [attr.colspan]="canApply ? 7 : 6" class="muted">Stock looks healthy — nothing to reorder.</td></tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class ReorderComponent {
  private readonly ai = inject(AiApi);
  private readonly notify = inject(NotifyService);
  private readonly auth = inject(AuthService);
  protected readonly busy = signal(false);
  protected readonly result = signal<AiReorderResponse | null>(null);
  protected storeId: number | null = this.auth.storeId();
  protected readonly lockedStore = this.auth.storeId() !== null;
  private readonly inventory = inject(InventoryApi);
  /** The reorder-level endpoint is ADMIN or MANAGER only. */
  protected readonly canApply = this.auth.can(A_M);
  protected readonly applying = signal<number | null>(null);

  protected async apply(s: AiReorderSuggestion): Promise<void> {
    if (this.storeId == null) return;
    if (!window.confirm(`Set the reorder level of ${s.name} to ${s.suggestedLevel}?`)) return;
    this.applying.set(s.productId);
    try {
      await firstValueFrom(
        this.inventory.setReorderLevel({ storeId: this.storeId, productId: s.productId, reorderLevel: s.suggestedLevel }),
      );
      this.notify.success(`Reorder level for ${s.name} set to ${s.suggestedLevel}.`);
      this.result.update((r) =>
        r && { ...r, suggestions: r.suggestions.map((x) => (x.productId === s.productId ? { ...x, reorderLevel: s.suggestedLevel } : x)) },
      );
    } catch {
      /* toast shown */
    } finally {
      this.applying.set(null);
    }
  }

  protected async run(ev: Event): Promise<void> {
    ev.preventDefault();
    if (this.storeId == null) {
      this.notify.error('Enter a store ID.');
      return;
    }
    this.busy.set(true);
    try {
      this.result.set(await firstValueFrom(this.ai.reorderSuggestions({ storeId: this.storeId })));
    } catch {
      /* toast shown */
    } finally {
      this.busy.set(false);
    }
  }
}
