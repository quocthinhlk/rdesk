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

  test('visitors see the courses, with no way into the app', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle('selflearning.tech');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Learn marketing, AI and the web');

    // The theme switch is remembered.
    const site = page.locator('.site');
    const before = await site.getAttribute('data-theme');
    await page.getByRole('button', { name: /Switch to (light|dark) theme/ }).click();
    const after = before === 'dark' ? 'light' : 'dark';
    await expect(site).toHaveAttribute('data-theme', after);
    await page.reload();
    await expect(page.locator('.site')).toHaveAttribute('data-theme', after);

    // A category opens the course list filtered to it.
    await page
      .locator('#categories')
      .getByRole('link', { name: /Marketing/ })
      .click();
    await expect(page).toHaveURL(/\/courses\?category=marketing$/);
    const list = page.getByTestId('course-list');
    await expect(list.getByRole('listitem')).toHaveCount(3);
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await expect(list.getByRole('listitem')).toHaveCount(12);

    // A course has its own page with a syllabus and free material.
    await list.getByRole('link', { name: /SEO and content marketing/ }).click();
    await expect(page).toHaveURL(/\/courses\/seo-and-content$/);
    await expect(page).toHaveTitle('SEO and content marketing · self learning');
    await expect(page.getByRole('heading', { name: 'Syllabus' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Beginner's Guide to SEO/ })).toHaveAttribute(
      'href',
      'https://moz.com/beginners-guide-to-seo',
    );

    // Lessons have content, a quiz and progress kept in this browser.
    await page.getByRole('link', { name: 'Start the first lesson' }).click();
    await expect(page).toHaveURL(/\/courses\/seo-and-content\/lessons\/1-1$/);
    await expect(page.getByRole('heading', { name: 'Key takeaways' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Check yourself' })).toBeVisible();
    await page.locator('fieldset').first().getByRole('button').first().click();
    await expect(page.locator('fieldset').first().getByRole('status')).toBeVisible();
    await page.getByRole('button', { name: 'Mark lesson as complete' }).click();
    await page.getByRole('link', { name: /Next lesson/ }).click();
    await expect(page).toHaveURL(/\/lessons\/1-2$/);
    await page.goto('/courses/seo-and-content');
    await expect(page.getByText('1 of 14 lessons done')).toBeVisible();
    await expect(page.getByRole('link', { name: /Continue learning/ })).toHaveAttribute(
      'href',
      '/courses/seo-and-content/lessons/1-2',
    );

    // An unknown course says so.
    await page.goto('/courses/nope');
    await expect(page.getByRole('heading', { name: 'Course not found' })).toBeVisible();

    // Nothing on the public pages leads to the app.
    for (const path of ['/', '/courses', '/courses/html-and-css']) {
      await page.goto(path);
      const hrefs = await page.locator('a[href^="/"]').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
      expect(hrefs.filter((h) => h !== '/' && !h?.startsWith('/courses') && !h?.startsWith('/#'))).toEqual([]);
      await expect(page.getByText(/sign in|RDesk|remote/i)).toHaveCount(0);
    }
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
