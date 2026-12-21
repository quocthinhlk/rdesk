// Accounts from the web (ADR-0015, ADR-0016): the seeded admin, a user it creates, that user's
// first sign-in, access tokens, forgot password, then lock and delete.
//
// The admin's password and TOTP secret change on the first run; they are kept in .e2e/admin.json so
// that later runs against the same database sign in with them. `task e2e:down` forgets both.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { e2eDir, fillPassword, freshTotp, snap, typeOtp } from './support.ts';

const adminFile = join(e2eDir, 'admin.json');
const adminPassword = 'e2e-admin-password-1';

type Admin = { password: string; secret: string };

function savedAdmin(): Admin | null {
  if (!existsSync(adminFile)) return null;
  return JSON.parse(readFileSync(adminFile, 'utf8')) as Admin;
}

/** First sign-in of an account without TOTP: reads the secret, confirms, saves the codes. */
async function setUpTotp(page: Page, key: string): Promise<{ secret: string; codes: string[] }> {
  await expect(page).toHaveURL(/\/login\/totp-setup$/);
  await expect(page.getByTestId('totp-qr')).toBeVisible();
  const secret = (await page.getByTestId('totp-secret').textContent())?.trim() ?? '';
  expect(secret).toMatch(/^[A-Z2-7]+$/);
  await typeOtp(page, await freshTotp(secret, key), 'setup-0');
  const list = page.getByTestId('recovery-codes').getByRole('listitem');
  await expect(list).toHaveCount(10);
  const codes = await list.allTextContents();
  await page.getByRole('button', { name: 'I have saved my recovery codes' }).click();
  return { secret, codes };
}

async function changePassword(page: Page, current: string, next: string) {
  await expect(page).toHaveURL(/\/change-password$/);
  await page.getByLabel('Current password').fill(current);
  await page.getByLabel('New password', { exact: true }).fill(next);
  await page.getByLabel('Repeat the new password').fill(next);
  await page.getByRole('button', { name: 'Change password' }).click();
}

async function signInAdmin(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  const saved = savedAdmin();
  if (!saved) {
    // Fresh database: admin/123456, TOTP setup, then the forced password change.
    await fillPassword(page, '123456', 'admin');
    const { secret } = await setUpTotp(page, 'admin');
    writeFileSync(adminFile, JSON.stringify({ password: '123456', secret } satisfies Admin));
    await changePassword(page, '123456', adminPassword);
    writeFileSync(adminFile, JSON.stringify({ password: adminPassword, secret } satisfies Admin));
  } else {
    await fillPassword(page, saved.password, 'admin');
    await expect(page).toHaveURL(/\/login\/totp$/);
    await typeOtp(page, await freshTotp(saved.secret, 'admin'));
  }
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: 'Users' })).toBeVisible();
  return page;
}

async function userAction(admin: Page, username: string, item: string) {
  await admin.getByRole('button', { name: `Actions: ${username}` }).click();
  await admin.getByRole('menuitem', { name: item }).click();
}

test.describe.configure({ mode: 'serial' });

test('admin creates a user who signs in, manages tokens, recovers the password, then is locked and deleted', async ({
  browser,
}, info) => {
  test.setTimeout(180_000);
  const admin = await signInAdmin(browser);
  // The admin has no devices.
  await admin.goto('/devices');
  await expect(admin).toHaveURL(/\/admin$/);

  const username = `u${Date.now().toString(36)}`;
  await admin.getByLabel('Username').fill(username);
  await admin.getByLabel('Temporary password').fill('temp-password-1');
  await admin.getByRole('button', { name: 'Create user' }).click();
  const row = admin.locator(`[data-testid="user-row"][data-username="${username}"]`);
  await expect(row).toContainText('Must change password');
  await expect(row).toContainText('2FA not set up');
  await snap(admin, info, 'admin-users');

  // The user's first sign-in: TOTP setup, recovery codes, forced password change.
  const user = await (await browser.newContext()).newPage();
  await fillPassword(user, 'temp-password-1', username);
  const { secret, codes } = await setUpTotp(user, username);
  await changePassword(user, 'temp-password-1', 'user-password-1');
  await expect(user).toHaveURL(/\/devices$/);
  // A regular user cannot open the admin page.
  await user.goto('/admin');
  await expect(user).toHaveURL(/\/devices$/);

  // Tokens: create one that never expires, see it once, revoke it.
  await user.getByRole('link', { name: 'Tokens', exact: true }).click();
  await expect(user).toHaveURL(/\/tokens$/);
  await user.getByLabel('Note (optional)').fill('Mac e2e');
  await user.getByLabel('Valid for').selectOption('never');
  await user.getByRole('button', { name: 'Create token' }).click();
  await expect(user.getByTestId('new-token')).toHaveText(/^rdt_/);
  await snap(user, info, 'token-created');
  await user.getByRole('button', { name: 'Done' }).click();
  const tokenRow = user.getByTestId('token-row').filter({ hasText: 'Mac e2e' });
  await expect(tokenRow).toContainText('Not used');
  await expect(tokenRow).toContainText('Never');
  await tokenRow.getByRole('button', { name: 'Revoke' }).click();
  await user.getByRole('dialog').getByRole('button', { name: 'Revoke' }).click();
  await expect(tokenRow).toContainText('Revoked');
  await snap(user, info, 'tokens');

  // Forgot password, with one of the recovery codes.
  await user.context().clearCookies();
  await user.goto('/forgot-password');
  await user.getByLabel('Username').fill(username);
  await user.getByLabel('Recovery code').fill(codes[0] ?? '');
  await user.getByLabel('New password', { exact: true }).fill('user-password-2');
  await user.getByLabel('Repeat the new password').fill('user-password-2');
  await user.getByRole('button', { name: 'Set new password' }).click();
  await expect(user.getByRole('status')).toContainText('Password changed');
  await fillPassword(user, 'user-password-2', username);
  await typeOtp(user, await freshTotp(secret, username));
  await expect(user).toHaveURL(/\/devices$/);

  // Lock: the user is signed out and cannot sign in. Unlock, then delete.
  await userAction(admin, username, 'Disable account');
  await admin.getByRole('dialog').getByRole('button', { name: 'Disable account' }).click();
  await expect(row).toContainText('Disabled');
  await fillPassword(user, 'user-password-2', username);
  await expect(user.getByRole('alert')).toHaveText('Incorrect username or password.');
  await userAction(admin, username, 'Enable');
  await expect(row).not.toContainText('Disabled');

  await userAction(admin, username, 'Delete user');
  await admin.getByRole('dialog').getByRole('button', { name: 'Delete user' }).click();
  await expect(row).toHaveCount(0);
});
