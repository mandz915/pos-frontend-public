import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SalesApi } from '../../core/api/sales.api';
import { Sale } from '../../core/models';
import { MoneyPipe } from '../../shared/money.pipe';

@Component({
  selector: 'app-sales-list',
  imports: [DatePipe, MoneyPipe],
  template: `
    <h1>Sales</h1>
    <div class="tablewrap">
      <table>
        <thead><tr><th>Receipt</th><th>Status</th><th>Created</th><th class="num">Total</th></tr></thead>
        <tbody>
          @for (s of rows(); track s.id) {
            <tr class="click" tabindex="0" (click)="open(s.id)" (keydown.enter)="open(s.id)">
              <td>{{ s.receiptNo ?? '#' + s.id }}</td>
              <td><span [class]="'chip ' + s.status">{{ s.status }}</span></td>
              <td>{{ s.createdAt | date: 'medium' }}</td>
              <td class="num">{{ s.total | money }}</td>
            </tr>
          } @empty {
            <tr><td colspan="4" class="muted">{{ loading() ? 'Loading…' : 'No sales.' }}</td></tr>
          }
        </tbody>
      </table>
    </div>
    <div class="pager">
      <span class="muted">Page {{ page() + 1 }} of {{ pages() }} · {{ total() }} sales</span>
      <button class="btn" type="button" [disabled]="page() === 0" (click)="go(-1)">Previous</button>
      <button class="btn" type="button" [disabled]="page() + 1 >= pages()" (click)="go(1)">Next</button>
    </div>
  `,
})
export class SalesListComponent implements OnInit {
  private readonly api = inject(SalesApi);
  private readonly router = inject(Router);
  protected readonly rows = signal<Sale[]>([]);
  protected readonly page = signal(0);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  private readonly size = 50;
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.size)));

  ngOnInit(): void {
    this.load();
  }
  protected go(d: number): void {
    this.page.update((p) => p + d);
    this.load();
  }
  protected open(id: number): void {
    void this.router.navigate(['/sales', id]);
  }
  private load(): void {
    this.loading.set(true);
    this.api.list(this.page(), this.size).subscribe({
      next: (r) => {
        this.rows.set(r.items);
        this.total.set(r.total);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
