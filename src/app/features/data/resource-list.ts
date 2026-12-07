import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ResourceApi } from '../../core/api/resource.api';
import { ApiFailure } from '../../core/api-failure';
import { filenameFromDisposition, saveBlob } from '../../core/util';

export interface Tab {
  label: string;
  path: string;
  /** false for plain-array lists, settings and reports (page/size are only sent when paged). Default true. */
  paged?: boolean;
  /** Download instead of render (text/csv). */
  csv?: boolean;
  /** Needs a required from/to date range (the report endpoints). */
  range?: boolean;
}
type Row = Record<string, unknown>;

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return iso(d);
};

/**
 * Read-only view for areas whose models are not typed yet. Columns come from the response itself
 * (flat fields only). Replace per area with typed screens once the DTOs are confirmed.
 */
@Component({
  selector: 'app-resource-list',
  template: `
    <h1>{{ title }}</h1>
    @if (tabs.length > 1) {
      <div class="tabs">
        @for (t of tabs; track t.path) {
          <button type="button" class="btn" [class.primary]="t === active()" (click)="select(t)">{{ t.label }}</button>
        }
      </div>
    }

    @if (active().range) {
      <div class="row" style="margin-bottom:12px">
        <label>From <input type="date" [value]="from()" (input)="from.set($any($event.target).value)" /></label>
        <label>To <input type="date" [value]="to()" (input)="to.set($any($event.target).value)" /></label>
        @if (!active().csv) {
          <button class="btn primary" type="button" style="align-self:end" (click)="load()">Load</button>
        }
      </div>
      @if (rangeError()) { <p class="banner err">{{ rangeError() }}</p> }
    }

    @if (active().csv) {
      <button class="btn primary" type="button" (click)="download()">Download {{ active().label }}</button>
    } @else {
      @if (error()) { <p class="banner err">{{ error() }} <button class="btn sm" type="button" (click)="load()">Retry</button></p> }
      <div class="tablewrap">
        <table>
          <thead><tr>@for (c of columns(); track c) { <th>{{ c }}</th> }</tr></thead>
          <tbody>
            @for (r of rows(); track $index) {
              <tr>@for (c of columns(); track c) { <td>{{ fmt(r[c]) }}</td> }</tr>
            } @empty {
              <tr><td [attr.colspan]="columns().length || 1" class="muted">{{ loading() ? 'Loading…' : 'Nothing to show.' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
      @if (total() !== null) {
        <div class="pager">
          <span class="muted">Page {{ page() + 1 }} of {{ pages() }} · {{ total() }} rows</span>
          <button class="btn" type="button" [disabled]="page() === 0" (click)="go(-1)">Previous</button>
          <button class="btn" type="button" [disabled]="page() + 1 >= pages()" (click)="go(1)">Next</button>
        </div>
      }
    }
  `,
})
export class ResourceListComponent implements OnInit {
  private readonly api = inject(ResourceApi);
  private readonly route = inject(ActivatedRoute);

  protected readonly title = this.route.snapshot.data['title'] as string;
  protected readonly tabs = this.route.snapshot.data['tabs'] as Tab[];
  protected readonly active = signal<Tab>(this.tabs[(this.route.snapshot.data['initial'] as number | undefined) ?? 0]);
  protected readonly page = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<Row[]>([]);
  protected readonly total = signal<number | null>(null);
  protected readonly from = signal(daysAgo(6));
  protected readonly to = signal(daysAgo(0));
  private readonly size = 50;

  protected readonly rangeError = computed(() =>
    this.active().range && (!this.from() || !this.to() || this.from() > this.to()) ? 'Pick a valid range: From must not be after To.' : null,
  );
  private readonly extra = computed<Record<string, string>>(() =>
    this.active().range ? { from: this.from(), to: this.to() } : ({} as Record<string, string>),
  );
  protected readonly pages = computed(() => Math.max(1, Math.ceil((this.total() ?? 0) / this.size)));
  protected readonly columns = computed(() => {
    const keys: string[] = [];
    for (const r of this.rows().slice(0, 25)) {
      for (const [k, v] of Object.entries(r)) {
        if (!keys.includes(k) && (v === null || typeof v !== 'object')) keys.push(k);
      }
    }
    return keys.slice(0, 10);
  });

  ngOnInit(): void {
    if (!this.active().csv) this.load();
  }

  protected select(t: Tab): void {
    this.active.set(t);
    this.page.set(0);
    this.rows.set([]);
    this.total.set(null);
    this.error.set(null);
    if (!t.csv) this.load();
  }
  protected go(d: number): void {
    this.page.update((p) => p + d);
    this.load();
  }

  protected load(): void {
    if (this.rangeError()) return;
    const t = this.active();
    this.loading.set(true);
    this.error.set(null);
    this.api.get(t.path, t.paged !== false, this.page(), this.size, this.extra()).subscribe({
      next: (d) => {
        this.ingest(d);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.error.set(e instanceof ApiFailure ? e.message : 'Request failed.');
        this.rows.set([]);
        this.loading.set(false);
      },
    });
  }

  protected download(): void {
    if (this.rangeError()) return;
    this.api.blob(this.active().path, this.extra()).subscribe((res) => {
      if (res.body) saveBlob(res.body, filenameFromDisposition(res.headers.get('Content-Disposition'), 'report.csv'));
    });
  }

  protected fmt(v: unknown): string {
    if (v === null || v === undefined) return '';
    if (typeof v === 'boolean') return v ? '✓' : '—';
    return String(v);
  }

  private ingest(d: unknown): void {
    if (Array.isArray(d)) {
      this.rows.set(d as Row[]);
      this.total.set(null);
    } else if (d && typeof d === 'object' && Array.isArray((d as { items?: unknown }).items)) {
      const p = d as { items: Row[]; total?: number };
      this.rows.set(p.items);
      this.total.set(typeof p.total === 'number' ? p.total : null);
    } else if (d && typeof d === 'object') {
      // e.g. /api/admin/settings is a { key: value } map
      this.rows.set(Object.entries(d as Row).map(([key, value]) => ({ key, value: typeof value === 'object' ? JSON.stringify(value) : value })));
      this.total.set(null);
    } else this.rows.set([]);
  }
}
