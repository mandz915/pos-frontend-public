export type Role = 'PLATFORM_ADMIN' | 'ADMIN' | 'MANAGER' | 'SUPERVISOR' | 'CASHIER';

export interface User {
  id: number;
  username: string;
  fullName: string;
  email: string | null;
  storeId: number | null;
  active: boolean;
  roles: Role[];
  createdAt: string;
}

export interface LoginRequest {
  tenant?: string;
  username: string;
  password: string;
}
export interface PinLoginRequest {
  tenant?: string;
  username: string;
  pin: string;
}
export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: User;
}
export interface TokenClaims {
  roles: Role[];
  store: number | null;
  tenant: number;
  exp?: number;
  sub?: string;
}

export interface PageResult<T> {
  items: T[];
  page: number;
  size: number;
  total: number;
}

export interface ApiError {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  details: string[];
}

/** Confirmed by the backend. effectivePrice is the price after a promotion; cashiers get cost as null. */
export interface Product {
  id: number;
  sku: string;
  name: string;
  price: number;
  barcode?: string | null;
  description?: string | null;
  categoryId?: number | null;
  taxRateId?: number | null;
  taxRate?: number | null;
  taxInclusive?: boolean;
  uom?: string | null;
  cost?: number | null;
  discountPerUnit?: number;
  effectivePrice?: number;
  imageUrl?: string | null;
  active?: boolean;
  tax?: { id: number; code: string; rate: number; inclusive: boolean } | null;
}

export type SaleStatus = 'OPEN' | 'HELD' | 'COMPLETED' | 'VOIDED' | 'REFUNDED';
export type PaymentMethod = 'CASH' | 'CARD' | 'EWALLET';

export interface TaxInput {
  code: string;
  rate: number;
  inclusive: boolean;
}
export interface LineInput {
  productId: number;
  quantity: number;
  tax?: TaxInput;
}
export interface CartRequest {
  lines: LineInput[];
  couponCodes: string[];
}
export interface CreateSaleRequest extends CartRequest {
  clientRef: string;
  storeId: number;
  terminalId: number;
  customerId: number | null;
}

export interface Sale {
  id: number;
  clientRef: string;
  receiptNo: string | null;
  storeId: number;
  terminalId: number;
  shiftId: number | null;
  cashierId: number;
  customerId: number | null;
  status: SaleStatus;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number;
  paidTotal: number;
  changeDue: number;
  voidReason: string | null;
  createdAt: string;
  completedAt: string | null;
}
export interface SaleLine {
  id: number;
  lineNo: number;
  productId: number;
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
  discountPerUnit: number;
  discountTotal: number;
  taxRate: number;
  taxCode: string;
  taxOverridden: boolean;
  taxInclusive: boolean;
  taxAmount: number;
  promotionCode: string | null;
  lineTotal: number;
  returnedQty: number;
}
export interface PaymentInput {
  method: PaymentMethod;
  amount: number;
  reference: string | null;
}
export interface SalePayment extends PaymentInput {
  id?: number;
}
export interface SaleReturn {
  id: number;
  reason?: string;
  method?: PaymentMethod;
  total?: number;
  createdAt?: string;
}
export interface SaleView {
  sale: Sale;
  lines: SaleLine[];
  payments: SalePayment[];
  returns: SaleReturn[];
}
export interface RefundRequest {
  reason: string;
  method: PaymentMethod;
  restock: boolean;
  lines: { saleLineId: number; quantity: number }[];
}

/** Confirmed by the backend. Variance is not on the shift; it is on the ShiftReport from x-read and close. */
export interface Shift {
  id: number;
  status: 'OPEN' | 'CLOSED';
  storeId?: number;
  terminalId?: number;
  cashierId?: number;
  openingCash?: number;
  closingCash?: number | null;
  expectedCash?: number | null;
  openedAt?: string;
  closedAt?: string | null;
}
export interface ShiftReport {
  shiftId: number;
  status: 'OPEN' | 'CLOSED';
  openedAt: string;
  closedAt: string | null;
  openingCash: number;
  salesCount: number;
  grossSales: number;
  discountTotal: number;
  taxTotal: number;
  refundTotal: number;
  netSales: number;
  paymentsByMethod: Record<string, number>;
  cashIn: number;
  cashOut: number;
  expectedCash: number;
  countedCash: number | null;
  variance: number | null;
}
export interface CashMovementRequest {
  type: 'CASH_IN' | 'CASH_OUT';
  amount: number;
  reason: string;
}

// ---- AI contract (assumed gateway endpoints, see AI_CONTRACT.md) ----

export interface AiProductSearchRequest {
  query: string;
  storeId: number | null;
}
export interface AiProductHit {
  id: number;
  sku: string;
  name: string;
  price: number;
  barcode?: string | null;
  reason?: string;
}
export interface AiProductSearchResponse {
  interpretation: string;
  products: AiProductHit[];
}

export interface AiChatTurn {
  role: 'user' | 'assistant';
  content: string;
}
export interface AiAskRequest {
  question: string;
  from?: string | null;
  to?: string | null;
  history: AiChatTurn[];
}
export interface AiAskResponse {
  answer: string;
  followUps: string[];
}

export interface AiReorderRequest {
  storeId: number;
}
export interface AiReorderSuggestion {
  productId: number;
  sku: string;
  name: string;
  currentQty: number;
  reorderLevel: number | null;
  suggestedLevel: number;
  suggestedOrderQty: number;
  supplierId?: number | null;
  rationale: string;
}
export interface AiReorderResponse {
  generatedAt: string;
  suggestions: AiReorderSuggestion[];
}

export type AnomalyKind = 'REFUND' | 'VOID' | 'CASH_VARIANCE';
export type Severity = 'LOW' | 'MEDIUM' | 'HIGH';
export interface AiAnomalyRequest {
  storeId?: number | null;
  from?: string | null;
  to?: string | null;
}
export interface AiAnomalyFlag {
  id: string;
  kind: AnomalyKind;
  severity: Severity;
  summary: string;
  detail: string;
  saleId?: number | null;
  shiftId?: number | null;
  cashierId?: number | null;
  occurredAt?: string | null;
}
export interface AiAnomalyResponse {
  flags: AiAnomalyFlag[];
}

export interface AiHelpRequest {
  question: string;
  route?: string | null;
}
export interface AiHelpLink {
  label: string;
  path: string;
}
export interface AiHelpResponse {
  answer: string;
  steps: string[];
  links: AiHelpLink[];
}

/** Input for creating a company (tenant) on the platform. */
export interface TenantInput {
  code: string;
  name: string;
  adminUsername: string;
  adminPassword: string;
  adminFullName?: string | null;
}

/** A company / tenant in the multi-tenant platform. */
export interface Tenant {
  id: number;
  name: string;
  code?: string | null;
  active?: boolean;
  createdAt?: string;
}

/** A physical point of sale belonging to a company (tenant). */
export interface Store {
  id: number;
  tenantId: number;
  name: string;
  code?: string | null;
  address?: string | null;
  phone?: string | null;
  active?: boolean;
  createdAt?: string;
}

/** Input for creating a store under a company. */
export interface StoreInput {
  code: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  tin?: string | null;
}
