import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, of, throwError } from 'rxjs';
import { ApiFailure } from '../api-failure';
import { SILENT } from '../interceptors';
import {
  CartRequest,
  CashMovementRequest,
  CreateSaleRequest,
  PageResult,
  PaymentInput,
  RefundRequest,
  Sale,
  SaleStatus,
  SaleView,
  Shift,
  ShiftReport,
} from '../models';
import { api } from '../util';

export interface SalesFilter {
  status?: SaleStatus;
  storeId?: number;
  from?: string;
  to?: string;
}

@Injectable({ providedIn: 'root' })
export class SalesApi {
  private readonly http = inject(HttpClient);

  create(body: CreateSaleRequest) {
    return this.http.post<SaleView>(api('/api/sales'), body);
  }
  /** The server rejects an empty list (400) and edits only OPEN sales (409 when HELD). */
  updateLines(id: number, body: CartRequest) {
    return this.http.put<SaleView>(api(`/api/sales/${id}/lines`), body);
  }
  get(id: number) {
    return this.http.get<SaleView>(api(`/api/sales/${id}`));
  }
  list(page = 0, size = 50, filter: SalesFilter = {}) {
    let params = new HttpParams().set('page', page).set('size', size);
    for (const [k, v] of Object.entries(filter)) {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    }
    return this.http.get<PageResult<Sale>>(api('/api/sales'), { params });
  }
  hold(id: number) {
    return this.http.post<SaleView>(api(`/api/sales/${id}/hold`), {});
  }
  resume(id: number) {
    return this.http.post<SaleView>(api(`/api/sales/${id}/resume`), {});
  }
  /** A declined card returns 402 with a message. */
  checkout(id: number, payments: PaymentInput[]) {
    return this.http.post<SaleView>(api(`/api/sales/${id}/checkout`), { payments });
  }
  void(id: number, reason: string) {
    return this.http.post<SaleView>(api(`/api/sales/${id}/void`), { reason });
  }
  refund(id: number, body: RefundRequest) {
    return this.http.post<SaleView>(api(`/api/sales/${id}/refund`), body);
  }
  receipt(id: number) {
    return this.http.get(api(`/api/sales/${id}/receipt`), { responseType: 'text' });
  }
}

@Injectable({ providedIn: 'root' })
export class ShiftsApi {
  private readonly http = inject(HttpClient);

  open(body: { storeId: number; terminalId: number; openingCash: number }) {
    return this.http.post<Shift>(api('/api/sales/shifts/open'), body);
  }
  /** terminalId is required (400 without it). 404 means no open shift, returned here as null. */
  current(terminalId: number) {
    return this.http
      .get<Shift | null>(api('/api/sales/shifts/current'), {
        params: new HttpParams().set('terminalId', terminalId),
        context: new HttpContext().set(SILENT, true),
      })
      .pipe(
        catchError((e: unknown) =>
          e instanceof ApiFailure && e.status === 404 ? of(null) : throwError(() => e),
        ),
      );
  }
  xRead(id: number) {
    return this.http.get<ShiftReport>(api(`/api/sales/shifts/${id}/x-read`));
  }
  close(id: number, countedCash: number) {
    return this.http.post<ShiftReport>(api(`/api/sales/shifts/${id}/close`), { countedCash });
  }
  cashMovement(id: number, body: CashMovementRequest) {
    return this.http.post<unknown>(api(`/api/sales/shifts/${id}/cash-movements`), body);
  }
}
