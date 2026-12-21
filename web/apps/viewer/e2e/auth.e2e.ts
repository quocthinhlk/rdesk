import { expect, test } from '@playwright/test';
import { account, fillPassword, freshTotp, login, snap, typeOtp } from './support.ts';

test.describe('auth', () => {
  test('sign in with password and TOTP, stay signed in after reload', async ({ page }, info) => {
    const cspErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error' && /Content Security Policy/i.test(m.text())) cspErrors.push(m.text());
    });

    const res = await page.goto('/login');
    expect(res?.headers()['content-security-policy']).toContain("script-src 'self'");
    await expect(page.getByLabel('Tên đăng nhập')).toBeFocused();
    await snap(page, info, 'login');

    await fillPassword(page);
    await expect(page).toHaveURL(/\/login\/totp$/);
    // The first box has focus at once; six boxes, each labelled.
    await expect(page.locator('#totp-0')).toBeFocused();
    await expect(page.getByRole('group', { name: 'Mã xác thực 6 số' }).getByRole('textbox')).toHaveCount(6);
    await snap(page, info, 'totp');

    // Paste the whole code into the first box: it fills every box and submits by itself.
    const code = await freshTotp();
    await page.locator('#totp-0').evaluate((el, text) => {
      const data = new DataTransfer();
      data.setData('text/plain', text);
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    }, code);
    await expect(page).toHaveURL(/\/devices$/);
    await expect(page.getByRole('heading', { name: 'Thiết bị', exact: true })).toBeVisible();

    // The session is an HttpOnly cookie: nothing about it is in web storage.
    const storage = await page.evaluate(
      () => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }),
    );
    expect(storage).not.toMatch(/rds_|session|token/i);
    const cookie = (await page.context().cookies()).find((c) => c.name === '__Host-rdesk_session');
    expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Strict', path: '/' });

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Thiết bị', exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/devices$/);
    expect(cspErrors).toEqual([]);
  });

  test('wrong password shows a generic error', async ({ page }) => {
    await fillPassword(page, 'not-the-password');
    await expect(page.getByRole('alert')).toHaveText('Tên đăng nhập hoặc mật khẩu không đúng.');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveValue('');
  });

  test('wrong TOTP code is rejected, a fresh one works', async ({ page }) => {
    await fillPassword(page);
    await expect(page).toHaveURL(/\/login\/totp$/);
    const good = await freshTotp();
    const bad = good === '000000' ? '111111' : '000000';
    await typeOtp(page, bad);
    await expect(page.getByRole('alert')).toContainText('Mã không đúng');
    await expect(page.locator('#totp-0')).toHaveValue('');
    await typeOtp(page, good);
    await expect(page).toHaveURL(/\/devices$/);
  });

  test('recovery code link switches to a single field', async ({ page }) => {
    await fillPassword(page);
    await page.getByRole('button', { name: 'Dùng mã khôi phục' }).click();
    await expect(page.getByLabel('Mã khôi phục')).toBeFocused();
    await page.getByLabel('Mã khôi phục').fill('not a code');
    await page.getByRole('button', { name: 'Xác thực', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText('Mã khôi phục không hợp lệ.');
    await page.getByRole('button', { name: 'Dùng mã từ ứng dụng xác thực' }).click();
    await expect(page.locator('#totp-0')).toBeFocused();
  });

  test('sign out returns to /login and protects the app again', async ({ page }) => {
    await login(page);
    // Keyboard only: open the account menu and choose "Đăng xuất".
    await page.getByRole('button', { name: 'Menu tài khoản' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('account-username')).toHaveText(account.username);
    await page.getByRole('menuitem', { name: 'Đăng xuất' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('status').filter({ hasText: 'Bạn đã đăng xuất.' })).toBeVisible();
    expect((await page.context().cookies()).find((c) => c.name === '__Host-rdesk_session')).toBeUndefined();

    await page.goto('/devices');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('home page welcomes visitors with login and forgot password', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Chào mừng đến với RDesk' })).toBeVisible();
    await page.getByRole('link', { name: 'Quên mật khẩu?' }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
    await page.goto('/');
    await page.getByRole('link', { name: 'Đăng nhập' }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('a signed-in user opening / goes to the devices', async ({ page }) => {
    await login(page);
    await page.goto('/');
    await expect(page).toHaveURL(/\/devices$/);
  });

  test('a page opened while signed out comes back after sign-in', async ({ page }) => {
    await page.goto('/devices/00000000-0000-7000-8000-000000000000/session/00000000-0000-7000-8000-000000000001');
    await expect(page).toHaveURL(/\/login$/);
    await fillPassword(page);
    await typeOtp(page, await freshTotp());
    await expect(page).toHaveURL(/\/devices\/.+\/session\/.+$/);
  });
});
