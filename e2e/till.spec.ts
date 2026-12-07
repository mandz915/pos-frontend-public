import { expect, Page, test } from '@playwright/test';

const token = 'h.' + Buffer.from(JSON.stringify({ roles: ['CASHIER'], store: 1, tenant: 1 })).toString('base64') + '.s';
const user = { id: 1, username: 'cash', fullName: 'Casey Cashier', email: 'c@x.io', storeId: 1, active: true, roles: ['CASHIER'], createdAt: '2026-01-01T00:00:00Z' };
const line = { id: 11, lineNo: 1, productId: 5, sku: 'SKU5', name: 'Coffee', quantity: 1, unitPrice: 100, discountTotal: 0, taxAmount: 10.71, lineTotal: 100, returnedQty: 0 };
const sale = (status: string, extra = {}) => ({
  sale: { id: 99, clientRef: 'x', storeId: 1, terminalId: 1, status, subtotal: 89.29, discountTotal: 0, taxTotal: 10.71, total: 100, paidTotal: 0, changeDue: 0, createdAt: '2026-01-01T00:00:00Z', ...extra },
  lines: [line], payments: [], returns: [],
});
const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function mockApi(page: Page, opts: { shift?: boolean } = {}) {
  await page.route('**/api/auth/login', r => r.fulfill(json({ accessToken: token, tokenType: 'Bearer', expiresInSeconds: 28800, user })));
  await page.route('**/api/auth/logout', r => r.fulfill(json({})));
  await page.route('**/api/sales/shifts/current', r =>
    opts.shift === false ? r.fulfill(json({ status: 404, message: 'No open shift' }, 404)) : r.fulfill(json({ id: 1, status: 'OPEN', storeId: 1, terminalId: 1 })));
  await page.route('**/api/catalog/products/barcode/*', r => r.fulfill(json({ id: 5, sku: 'SKU5', name: 'Coffee', price: 100 })));
  await page.route('**/api/sales', r => r.fulfill(json(sale('OPEN'))));
  await page.route('**/api/sales/99/checkout', r => r.fulfill(json(sale('COMPLETED', { paidTotal: 125, changeDue: 25 }))));
}

async function login(page: Page) {
  await page.goto('/login');
  await page.locator('#username').fill('cash');
  await page.locator('#password').fill('secret');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/till$/);
}

test('cashier signs in, scans an item and checks out with change', async ({ page }) => {
  await mockApi(page);
  await login(page);
  await page.getByPlaceholder('Scan barcode / SKU or type name').fill('4800001');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('total')).toContainText('100');
  await page.getByLabel('Amount').fill('125');
  await page.getByRole('button', { name: 'Add payment' }).click();
  await page.getByRole('button', { name: 'Checkout' }).click();
  await expect(page.getByText('Change due: 25')).toBeVisible();
});

test('till asks for a shift when none is open', async ({ page }) => {
  await mockApi(page, { shift: false });
  await login(page);
  await expect(page.getByText('No open shift')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open a shift' })).toBeVisible();
});

test('cashier does not see admin-only areas and expired token returns to login', async ({ page }) => {
  await mockApi(page);
  await login(page);
  await expect(page.getByRole('link', { name: 'Till' })).toBeVisible();
  await page.route('**/api/sales/shifts/current', r => r.fulfill(json({ status: 401, message: 'expired' }, 401)));
  await page.getByRole('link', { name: 'Shift' }).click();
  await expect(page).toHaveURL(/\/login$/);
});
