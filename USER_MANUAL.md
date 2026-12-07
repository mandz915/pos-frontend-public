# POS Frontend — User Manual

## 1. Overview

POS Frontend is an Angular 22 single-page application for point-of-sale and inventory management. It connects to a POS backend API over HTTP and provides role-based access to sales, shifts, inventory, purchasing, reports, administration, and AI-assisted features.

The UI is built with PrimeNG v22 and uses Angular signals throughout.

## 2. Prerequisites

- Node.js (>= 20) and npm
- Git

## 3. Getting Started

### 3.1 Clone and install

```bash
git clone https://github.com/mandz915/pos-frontend.git
cd pos-frontend
npm ci
```

### 3.2 Run in development

```bash
npm start
# http://localhost:4200
```

A proxy (`proxy.conf.json`) forwards `/api/*` requests to the backend. Adjust `proxy.conf.json` and `src/environments/environment.ts` if your backend runs on a different host/port.

### 3.3 Run tests

```bash
npm test        # watch mode
npm test -- --watch=false   # single run
```

### 3.4 Build for production

```bash
npm run build
# output: dist/pos-frontend/browser
```

### 3.5 Docker

```bash
docker build -t pos/frontend .
docker run -p 80:80 pos/frontend
```

### 3.6 Kubernetes

`k8s/frontend.yaml` contains a Deployment, Service, and Ingress in the `pos` namespace. Apply with:

```bash
kubectl apply -f k8s/frontend.yaml
```

Set the `${TAG}` image placeholder before applying (e.g. `localhost:5000/pos/frontend:v1.0.0`).

## 4. User Guide

### 4.1 Login

Open `http://localhost:4200/login`. Enter credentials provided by your administrator. Successful login stores a session token and redirects to the home screen.

Roles: `ADMIN`, `MANAGER`, `SUPERVISOR`, `CASHIER`, `PLATFORM_ADMIN`.

### 4.2 Navigation

After login, a topbar shows the POS brand, menu items (filtered by your role), the logged-in user name, and a Sign out button. A toast area at the bottom shows success/error notifications.

### 4.3 Till (cashier)

Path: `/till` — Roles: all staff

Open and close shifts, record cash in/out movements, and view the current open shift.

#### Barcode scanning (tablet / phone)

On the till screen, tap **Scan barcode** next to the search field. The device will request camera access — grant it, then point the camera at a product barcode. When a barcode is recognized, the system looks up the product by barcode and adds it straight to the cart.

Requirements:
- A device with a rear-facing camera
- HTTPS (or localhost) — browsers only allow camera access on secure origins
- Camera permission granted when prompted

### 4.4 Shifts

Path: `/shift` — Roles: all staff

View shift details, open a new shift, record cash movements, close a shift, and print an X-read report.

### 4.5 Sales

Path: `/sales` — Roles: all staff

List completed sales with pagination. Open a sale to view its line items. Users with refund rights (`ADMIN`, `MANAGER`, `SUPERVISOR`) can process refunds by selecting line quantities.

Path: `/sales/:id` — view a single sale's details.

### 4.6 Catalog

Path: `/catalog` — Roles: ADMIN, MANAGER

Browse products, categories, tax rates, and promotions in tabbed views.

### 4.7 Add product

Path: `/catalog/new` — Roles: ADMIN, MANAGER

Add new products one at a time from a phone or tablet:

1. Tap **📷 Scan** next to the Barcode field to open the device camera (Chrome on Android recommended). Point the camera at the product barcode — the code is filled in automatically. You can also type the barcode or SKU manually.
2. Enter the product **Name** and **Price** (required).
3. Optionally enter **Cost**, **Category**, **Tax**, **Unit**, and **SKU** (if SKU is blank, the barcode is used as the SKU).
4. Enter an **Initial stock quantity** to set the on-hand inventory for this product at your store right away.
5. Tap **Save and next**. The form clears (keeping category, tax, and unit) so you can quickly add multiple products in a batch.
6. Tap **Done** to return to the catalog.

If a barcode is already in the catalog, an error banner shows the existing product name and saves are blocked until you change the barcode/SKU.

Camera requirements: secure origin (HTTPS or localhost) and camera permission granted. On unsupported browsers, type the barcode manually.

### 4.8 Inventory

Path: `/inventory` — Roles: ADMIN, MANAGER, SUPERVISOR

Tabs: Stock, Movements, Counts. Counts are unpaged. Deep-link aliases `/inventory/stock` and `/inventory/counts` open the respective tab directly.

### 4.8 Purchasing

Path: `/purchasing` — Roles: ADMIN, MANAGER, SUPERVISOR

Tabs: Suppliers, Orders.

### 4.9 Customers

Path: `/customers` — Roles: all staff

List customers.

### 4.10 Reports

Path: `/reports` — Roles: ADMIN, MANAGER, SUPERVISOR

Tabs: Summary, Daily, Top products, By cashier, Daily CSV. Range-based reports require a From/To date range. CSV reports download a file.

### 4.11 Administration

Path: `/admin` — Roles: ADMIN, MANAGER

Tabs: Stores, Terminals, Settings, Users, Audit, Notifications.

### 4.12 Add company

Path: `/platform/tenants/new` — Roles: PLATFORM_ADMIN

Register a new company (tenant) on the platform:

1. Enter the **Company name** (required).
2. Optionally enter a **Company code** (e.g. `ACME`).
3. Optionally toggle **Active** on/off.
4. Tap **Create company**.

### 4.13 Add store

Path: `/admin/stores/new` — Roles: ADMIN, MANAGER

Add a physical POS location (store) under a company:

1. Select the **Company** from the dropdown.
2. Enter the **Store name** (required).
3. Optionally enter **Store code**, **Address**, and **Phone**.
4. Optionally toggle **Active** on/off.
5. Tap **Create store**.

A company can have many stores under it. Each till device is set up to a specific store via the Shift screen.

### 4.14 Platform

Path: `/platform` — Roles: PLATFORM_ADMIN

Tab: Companies (multi-tenant platform administration).

### 4.15 AI Features

Path: `/help` — Roles: all staff
AI help assistant that can deep-link to inventory/purchasing tabs.

Path: `/ai/insights` — Roles: ADMIN, MANAGER, SUPERVISOR
AI-generated business insights.

Path: `/ai/reorder` — Roles: ADMIN, MANAGER, SUPERVISOR
AI reorder suggestions.

Path: `/ai/anomalies` — Roles: ADMIN, MANAGER, SUPERVISOR
AI anomaly detection.

## 5. Role Matrix

| Feature | ADMIN | MANAGER | SUPERVISOR | CASHIER | PLATFORM_ADMIN |
|---------|-------|---------|------------|---------|----------------|
| Till | yes | yes | yes | yes | no |
| Shift | yes | yes | yes | yes | no |
| Sales | yes | yes | yes | yes | no |
| Refunds | yes | yes | yes | no | no |
| Catalog | yes | yes | no | no | no |
| Add product | yes | yes | no | no | no |
| Add company | no | no | no | no | yes |
| Add store | yes | yes | no | no | no |
| Inventory | yes | yes | yes | no | no |
| Purchasing | yes | yes | yes | no | no |
| Customers | yes | yes | yes | yes | no |
| Reports | yes | yes | yes | no | no |
| Admin | yes | yes | no | no | no |
| Platform | no | no | no | no | yes |
| AI Help | yes | yes | yes | yes | no |
| AI Insights | yes | yes | yes | no | no |
| AI Reorder | yes | yes | yes | no | no |
| AI Anomalies | yes | yes | yes | no | no |

## 6. Configuration

### 6.1 Environment

`src/environments/environment.ts` (dev) and `environment.prod.ts` (prod) define `apiBase` — the base URL for the backend API.

### 6.2 Proxy

`proxy.conf.json` is used by `ng serve` to proxy `/api/*` to the backend during development.

## 7. Testing

```bash
npm test -- --watch=false
```

Tests use Angular's testing utilities + Vitest. Spec files live alongside source files (`*.spec.ts`).

## 8. Deployment

### Docker (production)

```bash
docker build -t pos/frontend:latest .
docker run -p 80:80 pos/frontend:latest
```

The Dockerfile is multi-stage: builds with Node 24 Alpine, serves with nginx Alpine using `nginx.conf` (SPA fallback to `index.html`).

### Kubernetes

```bash
kubectl apply -f k8s/frontend.yaml
```

Ensure the image referenced in the Deployment (`localhost:5000/pos/frontend:${TAG}`) is available to the cluster.

## 9. Troubleshooting

| Issue | Fix |
|-------|-----|
| `npm start` fails | Run `npm ci` first; ensure Node >= 20 |
| 401 / Session expired | Log in again; token may have expired |
| 403 on a feature | Your role lacks permission; contact administrator |
| Build fails | Run `npm test -- --watch=false` to surface type errors |
| API unreachable | Check `apiBase` in `environment.ts` and the proxy config |

## 10. Repository

Source: https://github.com/mandz915/pos-frontend
