import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AI_MOCK, aiMockInterceptor } from './ai-mock.interceptor';
import { AiApi } from './api/ai.api';

function setup(mock: boolean) {
  TestBed.configureTestingModule({
    providers: [
      { provide: AI_MOCK, useValue: mock },
      provideHttpClient(withInterceptors([aiMockInterceptor])),
      provideHttpClientTesting(),
    ],
  });
  return { api: TestBed.inject(AiApi), ctrl: TestBed.inject(HttpTestingController) };
}

describe('AiApi', () => {
  it('posts to the assumed gateway endpoints when the mock is off', () => {
    const { api, ctrl } = setup(false);
    api.searchProducts({ query: 'cola', storeId: 1 }).subscribe();
    api.ask({ question: 'q', history: [] }).subscribe();
    api.reorderSuggestions({ storeId: 1 }).subscribe();
    api.scanAnomalies({ storeId: null }).subscribe();
    for (const url of ['/api/ai/product-search', '/api/ai/insights/ask', '/api/ai/reorder/suggestions', '/api/ai/anomalies/scan']) {
      const req = ctrl.expectOne(url);
      expect(req.request.method).toBe('POST');
      req.flush({});
    }
    ctrl.verify();
  });

  it('mock: understands a price cap in product search', async () => {
    const { api, ctrl } = setup(true);
    const res = await new Promise<{ products: { price: number; name: string }[] }>((ok) =>
      api.searchProducts({ query: 'cold drinks under 30', storeId: null }).subscribe(ok),
    );
    expect(res.products.length).toBeGreaterThan(0);
    expect(res.products.every((p) => p.price <= 30)).toBe(true);
    ctrl.expectNone('/api/ai/product-search');
  });

  it('mock: returns anomaly flags and reorder suggestions', async () => {
    const { api } = setup(true);
    const flags = await new Promise<{ flags: unknown[] }>((ok) => api.scanAnomalies({}).subscribe(ok));
    const re = await new Promise<{ suggestions: unknown[] }>((ok) => api.reorderSuggestions({ storeId: 1 }).subscribe(ok));
    expect(flags.flags.length).toBe(3);
    expect(re.suggestions.length).toBeGreaterThan(0);
  });
});
