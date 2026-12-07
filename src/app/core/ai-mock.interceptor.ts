import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { InjectionToken, inject } from '@angular/core';
import { delay, of } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  AiAnomalyResponse,
  AiAskRequest,
  AiAskResponse,
  AiHelpRequest,
  AiHelpResponse,
  AiProductHit,
  AiProductSearchRequest,
  AiProductSearchResponse,
  AiReorderResponse,
} from './models';

export const AI_MOCK = new InjectionToken<boolean>('AI_MOCK', { factory: () => environment.aiMock });

interface MockProduct extends AiProductHit {
  tags: string[];
}
const CATALOG: MockProduct[] = [
  { id: 1, sku: 'COLA-330', name: 'Cola 330ml', price: 35, barcode: '4800001', tags: ['drink', 'cold', 'soda'] },
  { id: 2, sku: 'WATER-500', name: 'Mineral Water 500ml', price: 20, barcode: '4800002', tags: ['drink', 'cold', 'water'] },
  { id: 3, sku: 'COFFEE-3IN1', name: 'Coffee 3-in-1 Sachet', price: 8, barcode: '4800003', tags: ['drink', 'hot', 'coffee'] },
  { id: 4, sku: 'CHIPS-BBQ', name: 'BBQ Potato Chips', price: 45, barcode: '4800004', tags: ['snack', 'chips'] },
  { id: 5, sku: 'NOODLE-CUP', name: 'Instant Noodles Cup', price: 28, barcode: '4800005', tags: ['food', 'noodles', 'hot'] },
];
const STOP = new Set(['the', 'a', 'an', 'for', 'with', 'and', 'under', 'below', 'less', 'than', 'show', 'me', 'find', 'items']);

function searchProducts(req: AiProductSearchRequest): AiProductSearchResponse {
  const q = req.query.toLowerCase();
  const cap = /(?:under|below|less than|<)\s*(\d+(?:\.\d+)?)/.exec(q);
  const max = cap ? Number(cap[1]) : Infinity;
  const words = q.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(w) && !/^\d/.test(w));
  const products = CATALOG.filter(
    (p) =>
      p.price <= max &&
      (!words.length ||
        words.some((w) => p.name.toLowerCase().includes(w) || p.tags.some((t) => t.includes(w) || w.includes(t)))),
  ).map(({ tags: _tags, ...hit }) => ({ ...hit, reason: 'Matches your description (mock)' }));
  const parts = [words.length ? `keywords: ${words.join(', ')}` : null, cap ? `max price ${cap[1]}` : null].filter(Boolean);
  return { interpretation: `Mock interpretation – ${parts.join('; ') || 'all products'}`, products };
}

function ask(req: AiAskRequest): AiAskResponse {
  return {
    answer:
      `(Mock answer) You asked: "${req.question}". A live AI service would query the sales reports for the selected ` +
      `period${req.from || req.to ? ` (${req.from ?? '…'} to ${req.to ?? '…'})` : ''} and summarise the findings here.`,
    followUps: ['Which products drove the most revenue?', 'How do weekdays compare with weekends?'],
  };
}

function help(req: AiHelpRequest): AiHelpResponse {
  const q = req.question.toLowerCase();
  if (/refund|return/.test(q))
    return {
      answer: '(Mock) A supervisor or above can refund from the sale detail screen.',
      steps: ['Open Sales and pick the sale', 'Enter the quantity to refund on each line', 'Give a reason and choose the method', 'Tick restock if items go back on the shelf, then press Refund'],
      links: [{ label: 'Sales', path: '/sales' }],
    };
  if (/shift|close|cash|float/.test(q))
    return {
      answer: '(Mock) Shifts are opened, counted and closed on the Shift screen.',
      steps: ['Open Shift and enter the opening cash', 'Use Cash in / out for floats and drops', 'At the end, count the drawer and press Close shift', 'Check the variance shown afterwards'],
      links: [{ label: 'Shift', path: '/shift' }],
    };
  return {
    answer: '(Mock) I could not find that procedure. Try asking about refunds, shifts, holding a sale or stock counts.',
    steps: [],
    links: [{ label: 'Till', path: '/till' }],
  };
}

const reorder = (): AiReorderResponse => ({
  generatedAt: new Date().toISOString(),
  suggestions: [
    { productId: 1, sku: 'COLA-330', name: 'Cola 330ml', currentQty: 6, reorderLevel: 12, suggestedLevel: 40, suggestedOrderQty: 60, rationale: 'Sells about 18 a day; stock covers under one day (mock).' },
    { productId: 4, sku: 'CHIPS-BBQ', name: 'BBQ Potato Chips', currentQty: 15, reorderLevel: null, suggestedLevel: 20, suggestedOrderQty: 24, rationale: 'No reorder level set; steady demand (mock).' },
  ],
});

const anomalies = (): AiAnomalyResponse => ({
  flags: [
    { id: 'm1', kind: 'REFUND', severity: 'HIGH', summary: 'Refund rate 4x store average', detail: 'Cashier 3 refunded 9 of 31 sales this week, mostly cash (mock).', cashierId: 3 },
    { id: 'm2', kind: 'CASH_VARIANCE', severity: 'MEDIUM', summary: 'Shift closed 250.00 short', detail: 'Counted cash was below expected cash (mock).', shiftId: 12 },
    { id: 'm3', kind: 'VOID', severity: 'LOW', summary: 'Three voids within ten minutes', detail: 'All on terminal 2 near closing (mock).', saleId: 120 },
  ],
});

/** Serves /api/ai/* from canned data while the backend has no AI endpoints (environment.aiMock). */
export const aiMockInterceptor: HttpInterceptorFn = (req, next) => {
  if (!inject(AI_MOCK) || !req.url.includes('/api/ai/')) return next(req);
  const path = req.url.split('?')[0];
  let body: unknown;
  if (path.endsWith('/product-search')) body = searchProducts(req.body as AiProductSearchRequest);
  else if (path.endsWith('/insights/ask')) body = ask(req.body as AiAskRequest);
  else if (path.endsWith('/reorder/suggestions')) body = reorder();
  else if (path.endsWith('/anomalies/scan')) body = anomalies();
  else if (path.endsWith('/help')) body = help(req.body as AiHelpRequest);
  else return next(req);
  return of(new HttpResponse({ status: 200, body })).pipe(delay(350));
};
