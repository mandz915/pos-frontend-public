import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SalesApi, ShiftsApi } from './sales.api';

describe('SalesApi / ShiftsApi', () => {
  let ctrl: HttpTestingController;
  let sales: SalesApi;
  let shifts: ShiftsApi;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    ctrl = TestBed.inject(HttpTestingController);
    sales = TestBed.inject(SalesApi);
    shifts = TestBed.inject(ShiftsApi);
  });
  afterEach(() => ctrl.verify());

  it('creates a cart with the client-generated clientRef', () => {
    const body = { clientRef: 'abc', storeId: 1, terminalId: 1, customerId: null, lines: [{ productId: 5, quantity: 2 }], couponCodes: [] };
    sales.create(body).subscribe();
    const req = ctrl.expectOne('/api/sales');
    expect(req.request.method).toBe('POST');
    expect(req.request.body.clientRef).toBe('abc');
    req.flush({});
  });

  it('pages the list with page and size', () => {
    sales.list(2, 50).subscribe();
    const req = ctrl.expectOne((r) => r.url === '/api/sales');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('size')).toBe('50');
    req.flush({ items: [], page: 2, size: 50, total: 0 });
  });

  it('checks out with split payments', () => {
    const payments = [{ method: 'CASH' as const, amount: 100, reference: null }, { method: 'CARD' as const, amount: 50, reference: 'x1' }];
    sales.checkout(9, payments).subscribe();
    const req = ctrl.expectOne('/api/sales/9/checkout');
    expect(req.request.body).toEqual({ payments });
    req.flush({});
  });

  it('refunds selected lines', () => {
    sales.refund(9, { reason: 'damaged', method: 'CASH', restock: true, lines: [{ saleLineId: 12, quantity: 1 }] }).subscribe();
    const req = ctrl.expectOne('/api/sales/9/refund');
    expect(req.request.body.lines).toEqual([{ saleLineId: 12, quantity: 1 }]);
    req.flush({});
  });

  it('reads the receipt as text', () => {
    let text = '';
    sales.receipt(9).subscribe((t) => (text = t));
    const req = ctrl.expectOne('/api/sales/9/receipt');
    expect(req.request.responseType).toBe('text');
    req.flush('RECEIPT');
    expect(text).toBe('RECEIPT');
  });

  it('opens and closes a shift', () => {
    shifts.open({ storeId: 1, terminalId: 1, openingCash: 2000 }).subscribe();
    ctrl.expectOne('/api/sales/shifts/open').flush({});
    shifts.close(3, 4310.5).subscribe();
    const req = ctrl.expectOne('/api/sales/shifts/3/close');
    expect(req.request.body).toEqual({ countedCash: 4310.5 });
    req.flush({});
  });
});
