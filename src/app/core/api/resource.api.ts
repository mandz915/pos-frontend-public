import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, of, throwError } from 'rxjs';
import { ApiFailure } from '../api-failure';
import { SILENT } from '../interceptors';
import { PageResult, Product, Store, StoreInput, Tenant, TenantInput } from '../models';
import { api } from '../util';

const toParams = (extra: Record<string, string>, base = new HttpParams()) =>
  Object.entries(extra).reduce((p, [k, v]) => (v ? p.set(k, v) : p), base);

/** Untyped reads for screens whose models are not typed yet. */
@Injectable({ providedIn: 'root' })
export class ResourceApi {
  private readonly http = inject(HttpClient);

  /** Paged lists take page/size; plain-array lists and reports must not be sent them. Reports need from and to. */
  get(path: string, paged: boolean, page: number, size: number, extra: Record<string, string> = {}) {
    const base = paged ? new HttpParams().set('page', page).set('size', size) : new HttpParams();
    return this.http.get<unknown>(api(path), { params: toParams(extra, base) });
  }
  blob(path: string, extra: Record<string, string> = {}) {
    return this.http.get(api(path), { params: toParams(extra), responseType: 'blob', observe: 'response' });
  }
}

export interface BarcodeInput {
  barcode: string;
  packQuantity?: number;
  overridePrice?: number | null;
  isPrimary?: boolean;
}

export interface VariantInput {
  variantName?: string;
  sku: string;
  basePrice: number;
  barcodes?: BarcodeInput[];
}

/** Matches the backend ProductRequest: price, SKU and barcodes belong to variants. */
export interface ProductInput {
  name: string;
  description?: string | null;
  categoryId?: number | null;
  taxRateId?: number | null;
  uom?: string | null;
  active?: boolean;
  trackVariants?: boolean;
  variants: VariantInput[];
}

@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly http = inject(HttpClient);
  private readonly quiet = () => ({ context: new HttpContext().set(SILENT, true) });

  /** q matches name, SKU or barcode anywhere in the text. */
  products(page = 0, size = 24, q?: string) {
    let params = new HttpParams().set('page', page).set('size', size);
    if (q) params = params.set('q', q);
    return this.http.get<PageResult<Product>>(api('/api/catalog/products'), { params });
  }
  byBarcode(code: string) {
    return this.http
      .get<Product>(api(`/api/catalog/products/barcode/${encodeURIComponent(code)}`), this.quiet())
      .pipe(catchError((e: unknown) => this.notFoundToNull(e)));
  }
  bySku(sku: string) {
    return this.http
      .get<Product>(api(`/api/catalog/products/sku/${encodeURIComponent(sku)}`), this.quiet())
      .pipe(catchError((e: unknown) => this.notFoundToNull(e)));
  }
  /** ADMIN or MANAGER only. Creates a product in the catalog. */
  createProduct(body: ProductInput) {
    return this.http.post<Product>(api('/api/catalog/products'), body);
  }
  private notFoundToNull(e: unknown) {
    return e instanceof ApiFailure && e.status === 404 ? of(null) : throwError(() => e);
  }
}

@Injectable({ providedIn: 'root' })
export class InventoryApi {
  private readonly http = inject(HttpClient);

  /** ADMIN or MANAGER only; reorderLevel is a number of 0 or more. Returns the stock level. */
  setReorderLevel(body: { storeId: number; productId: number; reorderLevel: number }) {
    return this.http.put<unknown>(api('/api/inventory/stock/reorder-level'), body);
  }
  /** ADMIN, MANAGER or SUPERVISOR. Adds quantity to a store's stock for a product. */
  receive(body: { storeId: number; productId: number; quantity: number; note?: string }) {
    return this.http.post<unknown>(api('/api/inventory/receive'), body);
  }
  /** ADMIN only. The store is created in the caller's own company (taken from the login). */
  createStore(body: StoreInput) {
    return this.http.post<Store>(api('/api/admin/stores'), body);
  }
  /** PLATFORM_ADMIN only. Creates a company (tenant) on the platform. */
  createTenant(body: TenantInput) {
    return this.http.post<Tenant>(api('/api/platform/tenants'), body);
  }
}
