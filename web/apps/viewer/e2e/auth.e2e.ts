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
    await expect(page.getByLabel('Username')).toBeFocused();
    await snap(page, info, 'login');

    await fillPassword(page);
    await expect(page).toHaveURL(/\/login\/totp$/);
    // The first box has focus at once; six boxes, each labelled.
    await expect(page.locator('#totp-0')).toBeFocused();
    await expect(page.getByRole('group', { name: '6-digit verification code' }).getByRole('textbox')).toHaveCount(6);
    await snap(page, info, 'totp');

    // Paste the whole code into the first box: it fills every box and submits by itself.
    const code = await freshTotp();
    await page.locator('#totp-0').evaluate((el, text) => {
      const data = new DataTransfer();
      data.setData('text/plain', text);
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    }, code);
    await expect(page).toHaveURL(/\/devices$/);
    await expect(page.getByRole('heading', { name: 'Devices', exact: true })).toBeVisible();

    // The session is an HttpOnly cookie: nothing about it is in web storage.
    const storage = await page.evaluate(
      () => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }),
    );
    expect(storage).not.toMatch(/rds_|session|token/i);
    const cookie = (await page.context().cookies()).find((c) => c.name === '__Host-rdesk_session');
    expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Strict', path: '/' });

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Devices', exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/devices$/);
    expect(cspErrors).toEqual([]);
  });

  test('wrong password shows a generic error', async ({ page }) => {
    await fillPassword(page, 'not-the-password');
    await expect(page.getByRole('alert')).toHaveText('Incorrect username or password.');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  });

  test('wrong TOTP code is rejected, a fresh one works', async ({ page }) => {
    await fillPassword(page);
    await expect(page).toHaveURL(/\/login\/totp$/);
    const good = await freshTotp();
    const bad = good === '000000' ? '111111' : '000000';
    await typeOtp(page, bad);
    await expect(page.getByRole('alert')).toContainText('The code is wrong');
    await expect(page.locator('#totp-0')).toHaveValue('');
    await typeOtp(page, good);
    await expect(page).toHaveURL(/\/devices$/);
  });

  test('recovery code link switches to a single field', async ({ page }) => {
    await fillPassword(page);
    await page.getByRole('button', { name: 'Use a recovery code' }).click();
    await expect(page.getByLabel('Recovery code')).toBeFocused();
    await page.getByLabel('Recovery code').fill('not a code');
    await page.getByRole('button', { name: 'Verify', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText('Invalid recovery code.');
    await page.getByRole('button', { name: 'Use a code from the authenticator app' }).click();
    await expect(page.locator('#totp-0')).toBeFocused();
  });

  test('sign out returns to /login and protects the app again', async ({ page }) => {
    await login(page);
    // Keyboard only: open the account menu and choose "Sign out".
    await page.getByRole('button', { name: 'Account menu' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('account-username')).toHaveText(account.username);
    await page.getByRole('menuitem', { name: 'Sign out' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('status').filter({ hasText: 'You have signed out.' })).toBeVisible();
    expect((await page.context().cookies()).find((c) => c.name === '__Host-rdesk_session')).toBeUndefined();

    await page.goto('/devices');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('visitors see a reading list, with no way into the app', async ({ page }) => {
    // The server's headlines come from the internet; the test serves its own.
    await page.route('**/v1/news', (route) =>
      route.fulfill({
        json: {
          updatedAt: '2026-12-22T10:00:00Z',
          items: [
            {
              title: 'A tiny compiler, explained',
              url: 'https://example.com/compiler',
              source: 'hackernews',
              site: 'example.com',
              publishedAt: '2026-12-22T08:00:00Z',
              score: 120,
              comments: 40,
              discussionUrl: 'https://news.ycombinator.com/item?id=1',
              author: 'ada',
            },
            {
              title: 'Rust ownership in ten minutes',
              url: 'https://dev.to/carol/rust',
              source: 'devto',
              site: 'dev.to',
              publishedAt: '2026-12-22T09:00:00Z',
              score: 30,
              comments: 2,
              discussionUrl: 'https://dev.to/carol/rust',
              author: 'Carol',
            },
          ],
        },
      }),
    );
    await page.goto('/');
    await expect(page).toHaveTitle('selflearning.tech');
    const list = page.getByTestId('news-list');
    await expect(list.getByRole('listitem')).toHaveCount(2);
    await expect(list.getByRole('link', { name: /A tiny compiler, explained/ })).toHaveAttribute(
      'href',
      'https://example.com/compiler',
    );
    await expect(list.getByText('120 points')).toBeVisible();
    await page.getByRole('button', { name: 'DEV', exact: true }).click();
    await expect(list.getByRole('listitem')).toHaveCount(1);
    await expect(list.getByRole('link', { name: /Rust ownership/ })).toBeVisible();
    // The checklist is kept in this browser.
    const git = page.getByRole('checkbox', { name: 'Make a Git repository and push it' });
    await git.check({ force: true });
    await expect(page.getByText('1 of 6 done')).toBeVisible();
    await page.reload();
    await expect(git).toBeChecked();
    // Nothing on the page leads to the app.
    await expect(page.locator('a[href^="/"]')).toHaveCount(0);
    await expect(page.getByText(/sign in|RDesk|remote/i)).toHaveCount(0);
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
