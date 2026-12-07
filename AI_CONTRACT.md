# AI endpoints the frontend expects

The backend brief has **no AI endpoints**. The frontend assumes these four sit behind the gateway
(`/api/ai/*`, bearer token like every other call). The model API key must live on the server; the
browser never sees it. Until they exist, `environment.aiMock = true` (dev) answers from canned data
in `src/app/core/ai-mock.interceptor.ts`. Set it to `false` (already so in `environment.prod.ts`) to
call the real endpoints.

All shapes are TypeScript interfaces in `src/app/core/models.ts` (section "AI contract").

| Feature | Call | Who | Request | Response |
|---|---|---|---|---|
| Natural-language product search (Till, ✨ toggle) | `POST /api/ai/product-search` | any signed-in | `{ query, storeId }` | `{ interpretation, products: [{ id, sku, name, price, barcode?, reason? }] }` |
| Sales insights assistant (AI Insights) | `POST /api/ai/insights/ask` | A, M, S | `{ question, from?, to?, history: [{ role, content }] }` | `{ answer, followUps: string[] }` |
| Smart reorder suggestions (AI Reorder) | `POST /api/ai/reorder/suggestions` | A, M, S | `{ storeId }` | `{ generatedAt, suggestions: [{ productId, sku, name, currentQty, reorderLevel, suggestedLevel, suggestedOrderQty, supplierId?, rationale }] }` |
| Refund/void/cash flags (AI Flags) | `POST /api/ai/anomalies/scan` | A, M, S | `{ storeId?, from?, to? }` | `{ flags: [{ id, kind: REFUND\|VOID\|CASH_VARIANCE, severity: LOW\|MEDIUM\|HIGH, summary, detail, saleId?, shiftId?, cashierId?, occurredAt? }] }` |

Server-side rules the UI relies on:

- Enforce role and store scope from the token, exactly like the other services. A store-scoped user must
  only get data for their own store, whatever `storeId` is sent.
- Product search must return only products that exist in the caller's catalog (the till adds by `id`;
  the sales service still computes price, tax and promotions).
- The UI only **displays** suggestions and flags. Nothing is applied automatically (no stock, price, refund
  or order changes), and flags are worded as "worth a look", not as findings.
- Use the standard `ApiError` body and status codes (429 with `Retry-After`, 502/503 if the model is down).
  The UI shows a retry message and the till keeps working with normal search.

## Status (confirmed by the backend review)

All five endpoints exist in `ai-api`, including `POST /api/ai/help` (request `{ question, route? }`,
response `{ answer, steps[], links[{ label, path }] }`).

- 429 carries `Retry-After`; 503 = Anthropic key not set or provider busy; 502 = provider failed; 504 = timeout (~40 s).
- Insights: `from`/`to` default to the last 7 days, max range 31 days; only the last 10 history turns are used,
  more than 100 turns is a 400; history roles must be exactly `user` or `assistant`.
- Reorder: head office (no store) must send `storeId`; a store user's `storeId` is ignored.
- Anomalies: `storeId`, `from`, `to` are all optional.
- Help links are in-app paths. The frontend serves `/till`, `/shift`, `/sales`, `/inventory`, `/inventory/stock`,
  `/inventory/counts`, `/purchasing`, `/purchasing/orders`, `/catalog`, `/customers`, `/reports`, `/admin`, `/help`;
  anything else is shown as text, not a link.
- The procedures document was written by Claude and needs a person's review.
