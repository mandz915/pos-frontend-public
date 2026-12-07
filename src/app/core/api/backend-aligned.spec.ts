import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { internalLinks } from '../../features/ai/help';
import { errorInterceptor } from '../interceptors';
import { AiApi } from './ai.api';
import { CatalogApi, InventoryApi, ResourceApi } from './resource.api';
import { SalesApi, ShiftsApi } from './sales.api';

describe('calls aligned with the backend findings', () => {
  let ctrl: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([errorInterceptor])), provideHttpClientTesting()],
    });
    ctrl = TestBed.inject(HttpTestingController);
  });
  afterEach(() => ctrl.verify());

  it('current shift sends terminalId', () => {
    TestBed.inject(ShiftsApi).current(7).subscribe();
    const req = ctrl.expectOne((r) => r.url === '/api/sales/shifts/current');
    expect(req.request.params.get('terminalId')).toBe('7');
    req.flush({ id: 1, status: 'OPEN' });
  });

  it('current shift: 404 means no open shift (null), no toast needed', () => {
    let got: unknown = 'unset';
    TestBed.inject(ShiftsApi).current(7).subscribe((s) => (got = s));
    ctrl.expectOne((r) => r.url === '/api/sales/shifts/current').flush({ message: 'none' }, { status: 404, statusText: 'Not Found' });
    expect(got).toBeNull();
  });

  it('held sales use the server-side status filter', () => {
    TestBed.inject(SalesApi).list(0, 200, { status: 'HELD', storeId: 3 }).subscribe();
    const req = ctrl.expectOne((r) => r.url === '/api/sales');
    expect(req.request.params.get('status')).toBe('HELD');
    expect(req.request.params.get('storeId')).toBe('3');
    req.flush({ items: [], page: 0, size: 200, total: 0 });
  });

  it('product search uses q', () => {
    TestBed.inject(CatalogApi).products(0, 24, 'cola').subscribe();
    const req = ctrl.expectOne((r) => r.url === '/api/catalog/products');
    expect(req.request.params.get('q')).toBe('cola');
    req.flush({ items: [], page: 0, size: 24, total: 0 });
  });

  it('reports send from and to and no paging', () => {
    TestBed.inject(ResourceApi).get('/api/reports/sales/daily', false, 0, 50, { from: '2026-11-01', to: '2026-11-07' }).subscribe();
    const req = ctrl.expectOne((r) => r.url === '/api/reports/sales/daily');
    expect(req.request.params.get('from')).toBe('2026-11-01');
    expect(req.request.params.get('to')).toBe('2026-11-07');
    expect(req.request.params.has('page')).toBe(false);
    req.flush([]);
  });

  it('plain-array lists are not sent page/size', () => {
    TestBed.inject(ResourceApi).get('/api/admin/stores', false, 0, 50).subscribe();
    const req = ctrl.expectOne('/api/admin/stores');
    expect(req.request.params.keys().length).toBe(0);
    req.flush([]);
  });

  it('checkout and refund return the SaleView directly', () => {
    let status = '';
    TestBed.inject(SalesApi).checkout(5, [{ method: 'CASH', amount: 10, reference: null }]).subscribe((v) => (status = v.sale.status));
    ctrl.expectOne('/api/sales/5/checkout').flush({ sale: { status: 'COMPLETED' }, lines: [], payments: [], returns: [] });
    expect(status).toBe('COMPLETED');
  });

  it('sets a reorder level with storeId, productId and reorderLevel', () => {
    TestBed.inject(InventoryApi).setReorderLevel({ storeId: 1, productId: 2, reorderLevel: 40 }).subscribe();
    const req = ctrl.expectOne('/api/inventory/stock/reorder-level');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ storeId: 1, productId: 2, reorderLevel: 40 });
    req.flush({});
  });

  it('asks the help endpoint with the current route', () => {
    TestBed.inject(AiApi).help({ question: 'How do I refund?', route: '/sales' }).subscribe();
    const req = ctrl.expectOne('/api/ai/help');
    expect(req.request.body).toEqual({ question: 'How do I refund?', route: '/sales' });
    req.flush({ answer: 'x', steps: [], links: [] });
  });

  it('429 from an AI call surfaces Retry-After', () => {
    let retry: number | null = null;
    TestBed.inject(AiApi).ask({ question: 'q', history: [] }).subscribe({ error: (e: { retryAfter: number | null }) => (retry = e.retryAfter) });
    ctrl.expectOne('/api/ai/insights/ask').flush({}, { status: 429, statusText: 'x', headers: { 'Retry-After': '12' } });
    expect(retry).toBe(12);
  });
});

describe('help links', () => {
  it('keeps only in-app paths', () => {
    const out = internalLinks([
      { label: 'Shift', path: '/shift' },
      { label: 'Stock', path: '/inventory/stock' },
      { label: 'Bad', path: 'https://evil.example' },
      { label: 'Bad2', path: '//evil.example' },
    ]);
    expect(out.map((l) => l.path)).toEqual(['/shift', '/inventory/stock']);
  });
});
