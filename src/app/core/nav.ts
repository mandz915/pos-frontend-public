import { Role } from './models';

export const ALL_STAFF: Role[] = ['ADMIN', 'MANAGER', 'SUPERVISOR', 'CASHIER'];
export const A_M_S: Role[] = ['ADMIN', 'MANAGER', 'SUPERVISOR'];
export const A_M: Role[] = ['ADMIN', 'MANAGER'];
export const A_ONLY: Role[] = ['ADMIN'];
export const PLATFORM: Role[] = ['PLATFORM_ADMIN'];

export interface NavItem {
  label: string;
  path: string;
  roles: Role[];
}

export const NAV: NavItem[] = [
  { label: 'Till', path: '/till', roles: ALL_STAFF },
  { label: 'Shift', path: '/shift', roles: ALL_STAFF },
  { label: 'Sales', path: '/sales', roles: ALL_STAFF },
  { label: 'Catalog', path: '/catalog', roles: A_M },
  { label: 'Add product', path: '/catalog/new', roles: A_M },
  { label: 'Inventory', path: '/inventory', roles: A_M_S },
  { label: 'Purchasing', path: '/purchasing', roles: A_M_S },
  { label: 'Customers', path: '/customers', roles: ALL_STAFF },
  { label: 'Reports', path: '/reports', roles: A_M_S },
  { label: 'AI Insights', path: '/ai/insights', roles: A_M_S },
  { label: 'AI Reorder', path: '/ai/reorder', roles: A_M_S },
  { label: 'AI Flags', path: '/ai/anomalies', roles: A_M_S },
  { label: '✨ Help', path: '/help', roles: ALL_STAFF },
  { label: 'Admin', path: '/admin', roles: A_M },
  { label: 'Add store', path: '/admin/stores/new', roles: A_ONLY },
  { label: 'Companies', path: '/platform', roles: PLATFORM },
  { label: 'Add company', path: '/platform/tenants/new', roles: PLATFORM },
];
