import { Route, Routes } from '@angular/router';
import { authGuard, homeGuard, roleGuard } from './core/guards';
import { Role } from './core/models';
import { A_M, A_M_S, A_ONLY, ALL_STAFF, PLATFORM } from './core/nav';
import { Tab } from './features/data/resource-list';

const list = () => import('./features/data/resource-list').then((m) => m.ResourceListComponent);
const tab = (label: string, path: string, extra: Partial<Tab> = {}): Tab => ({ label, path, ...extra });
// Plain-array endpoints (no paging): stores, terminals, categories, tax rates, promotions, counts, suppliers.
const invTabs = [
  tab('Stock', '/api/inventory/stock'),
  tab('Movements', '/api/inventory/movements'),
  tab('Counts', '/api/inventory/counts', { paged: false }),
];
const purTabs = [tab('Suppliers', '/api/purchasing/suppliers', { paged: false }), tab('Orders', '/api/purchasing/orders')];
// Deep links the help assistant uses (/inventory/stock etc.) open the right tab.
const alias = (path: string, roles: Role[], title: string, tabs: Tab[], initial: number): Route => ({
  path,
  canActivate: [roleGuard],
  loadComponent: list,
  data: { roles, title, tabs, initial },
});

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./features/auth/login').then((m) => m.LoginComponent) },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', canActivate: [homeGuard], children: [] },
      {
        path: 'till',
        canActivate: [roleGuard],
        data: { roles: ALL_STAFF },
        loadComponent: () => import('./features/till/till').then((m) => m.TillComponent),
      },
      {
        path: 'shift',
        canActivate: [roleGuard],
        data: { roles: ALL_STAFF },
        loadComponent: () => import('./features/shifts/shift').then((m) => m.ShiftComponent),
      },
      {
        path: 'sales',
        canActivate: [roleGuard],
        data: { roles: ALL_STAFF },
        loadComponent: () => import('./features/sales/sales-list').then((m) => m.SalesListComponent),
      },
      {
        path: 'sales/:id',
        canActivate: [roleGuard],
        data: { roles: ALL_STAFF },
        loadComponent: () => import('./features/sales/sale-detail').then((m) => m.SaleDetailComponent),
      },
      {
        path: 'catalog/new',
        canActivate: [roleGuard],
        data: { roles: A_M },
        loadComponent: () => import('./features/catalog/add-product').then((m) => m.AddProductComponent),
      },
      {
        path: 'catalog',
        canActivate: [roleGuard],
        loadComponent: list,
        data: {
          roles: A_M,
          title: 'Catalog',
          tabs: [
            tab('Products', '/api/catalog/products'),
            tab('Categories', '/api/catalog/categories', { paged: false }),
            tab('Tax rates', '/api/catalog/tax-rates', { paged: false }),
            tab('Promotions', '/api/catalog/promotions', { paged: false }),
          ],
        },
      },
      {
        path: 'inventory',
        canActivate: [roleGuard],
        loadComponent: list,
        data: {
          roles: A_M_S,
          title: 'Inventory',
          tabs: invTabs,
        },
      },
      {
        path: 'purchasing',
        canActivate: [roleGuard],
        loadComponent: list,
        data: {
          roles: A_M_S,
          title: 'Purchasing',
          tabs: purTabs,
        },
      },
      {
        path: 'customers',
        canActivate: [roleGuard],
        loadComponent: list,
        data: { roles: ALL_STAFF, title: 'Customers', tabs: [tab('Customers', '/api/customers')] },
      },
      {
        path: 'reports',
        canActivate: [roleGuard],
        loadComponent: list,
        data: {
          roles: A_M_S,
          title: 'Reports',
          tabs: [
            tab('Summary', '/api/reports/sales/summary', { paged: false, range: true }),
            tab('Daily', '/api/reports/sales/daily', { paged: false, range: true }),
            tab('Top products', '/api/reports/sales/top-products', { paged: false, range: true }),
            tab('By cashier', '/api/reports/sales/by-cashier', { paged: false, range: true }),
            tab('Daily CSV', '/api/reports/sales/daily.csv', { csv: true, paged: false, range: true }),
          ],
        },
      },
      {
        path: 'admin/stores/new',
        canActivate: [roleGuard],
        data: { roles: A_ONLY },
        loadComponent: () => import('./features/admin/add-store').then((m) => m.AddStoreComponent),
      },
      {
        path: 'admin',
        canActivate: [roleGuard],
        loadComponent: list,
        data: {
          roles: A_M,
          title: 'Administration',
          tabs: [
            tab('Stores', '/api/admin/stores', { paged: false }),
            tab('Terminals', '/api/admin/terminals', { paged: false }),
            tab('Settings', '/api/admin/settings', { paged: false }),
            tab('Users', '/api/users'),
            tab('Audit', '/api/audit'),
            tab('Notifications', '/api/notifications'),
          ],
        },
      },
      {
        path: 'platform/tenants/new',
        canActivate: [roleGuard],
        data: { roles: PLATFORM },
        loadComponent: () => import('./features/platform/add-tenant').then((m) => m.AddTenantComponent),
      },
      {
        path: 'platform',
        canActivate: [roleGuard],
        loadComponent: list,
        data: { roles: PLATFORM, title: 'Client companies', tabs: [tab('Companies', '/api/platform/tenants')] },
      },
      alias('inventory/stock', A_M_S, 'Inventory', invTabs, 0),
      alias('inventory/counts', A_M_S, 'Inventory', invTabs, 2),
      alias('purchasing/orders', A_M_S, 'Purchasing', purTabs, 1),
      {
        path: 'help',
        canActivate: [roleGuard],
        data: { roles: ALL_STAFF },
        loadComponent: () => import('./features/ai/help').then((m) => m.HelpComponent),
      },
      {
        path: 'ai/insights',
        canActivate: [roleGuard],
        data: { roles: A_M_S },
        loadComponent: () => import('./features/ai/insights').then((m) => m.InsightsComponent),
      },
      {
        path: 'ai/reorder',
        canActivate: [roleGuard],
        data: { roles: A_M_S },
        loadComponent: () => import('./features/ai/reorder').then((m) => m.ReorderComponent),
      },
      {
        path: 'ai/anomalies',
        canActivate: [roleGuard],
        data: { roles: A_M_S },
        loadComponent: () => import('./features/ai/anomalies').then((m) => m.AnomaliesComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
