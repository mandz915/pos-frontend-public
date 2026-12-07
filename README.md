# POS frontend (Angular 22)

Angular 22 · standalone components · signals · zoneless · new control flow · typed reactive forms ·
functional interceptors/guards · lazy routes · Vitest (`ng test`). No UI library: plain CSS, touch-sized targets.

## Run

Needs Node `^22.22.3`, `^24.15.0` or `^26` (Angular 22).

```bash
npm install
npm start          # http://localhost:4200, /api proxied to the gateway on :8080 (proxy.conf.json)
npm test
npm run build
```

Demo logins (from the brief): company `DEFAULT` / `admin` / `Admin#12345`; platform operator `platform` / `Platform#12345` (no company).

## What is in it

| Area | Route | Notes |
|---|---|---|
| Login (password + PIN) | `/login` | token kept in sessionStorage, 401 returns here |
| Till | `/till` | shift check, barcode/SKU/name search, per-line tax override, coupons, hold/resume, split payments, receipt print, void. One `clientRef` UUID per cart |
| Shift | `/shift` | open, cash in/out, X-read, close with variance |
| Sales + refunds | `/sales`, `/sales/:id` | refund by line, reason, method, restock (A/M/S) |
| Catalog, Inventory, Purchasing, Customers, Reports, Admin, Companies | see `app.routes.ts` | **read-only generic lists** with tabs (see below); CSV download for the daily report |
| ✨ AI product search | in the Till | toggle next to the search box |
| ✨ AI Insights | `/ai/insights` | chat over sales reports |
| ✨ AI Reorder | `/ai/reorder` | suggested reorder levels and order quantities |
| ✨ AI Flags | `/ai/anomalies` | unusual refunds, voids, cash variances |

Cross-cutting: `authInterceptor` (bearer, 401 -> login), `errorInterceptor` (400 field errors, 403, 429 with
`Retry-After`, 502/503 -> `ApiFailure` + toast), `roleGuard`, role-aware menu (ADMIN sees everything in the company).

## AI features

Five screens call the backend `ai-api` (via the gateway): product search (✨ toggle in the Till), AI Insights,
AI Reorder (with a per-row "Set level" for ADMIN/MANAGER), AI Flags and Help. See **AI_CONTRACT.md**.
`environment.aiMock` is `false`; set it to `true` in `src/environments/environment.ts` to use canned answers
when `ai-api` is not running. AI output is advisory; the only write is the confirmed reorder-level change.
Angular has no default HTTP timeout, and the backend gives up after about 40 s (504).

## Confirmed against the backend (not run, per its review)

- Reports need `from` and `to` (ISO dates): the Reports tabs have a date range (default last 7 days).
- `GET /api/sales/shifts/current` needs `?terminalId=`: each device stores its terminal ID (Shift screen) and
  the till asks for it first. 404 = no open shift.
- `PUT /api/sales/{id}/lines` rejects an empty list: removing the last item hides the cart locally and the next
  item replaces the lines. Backend option: accept an empty list. The abandoned OPEN sale stays on the server.
- hold, resume, checkout, void and refund return a SaleView (no extra GET). A declined card is 402.
- Server filters used: `GET /api/sales?status=HELD&storeId=`, `GET /api/catalog/products?q=`.
- Plain-array lists (stores, terminals, categories, tax rates, promotions, counts, suppliers) get no page/size.
- Help deep links `/inventory/stock`, `/inventory/counts`, `/purchasing/orders` open the matching tab.

## Still to build or verify

- Typed screens and forms for customers (loyalty, credit), users, stores, terminals, stock actions, purchasing orders
  and settings write: the endpoints exist, the frontend only lists them. Open the matching DTOs first.
- Exact field lists for customers, stores, terminals, orders, counts, movements, suppliers and audit.
- The Angular 22 / Vitest / TypeScript 6 setup has not been installed, compiled or tested here.
