import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  deviceId,
  FakeAgent,
  freshTotp,
  login,
  presenceTimeoutS,
  restoreBackgroundAgent,
  snap,
  stopBackgroundAgent,
  typeOtp,
  waitForFreshTotp,
} from './support.ts';

// One fake agent, one device, steps that build on each other.
test.describe.configure({ mode: 'serial' });

const agent = new FakeAgent();
let id = '';

const card = (page: Page): Locator => page.locator(`[data-testid="device-card"][data-device-id="${id}"]`);
const badge = (page: Page) => card(page).getByTestId('presence-badge');

test.describe('devices', () => {
  test.beforeAll(async () => {
    id = deviceId();
    await stopBackgroundAgent();
  });

  test.afterAll(async () => {
    await agent.stop();
    restoreBackgroundAgent();
  });

  test('presence: OFFLINE when stopped, ONLINE within 5 s of starting', async ({ page }, info) => {
    await login(page);
    await expect(badge(page)).toHaveAttribute('data-state', 'offline', { timeout: (presenceTimeoutS + 5) * 1000 });
    await expect(card(page).getByRole('button', { name: 'Kết nối', exact: true })).toBeDisabled();
    await expect(card(page).getByTestId('connect-reason')).toContainText('Mac đang ngoại tuyến');
    await expect(card(page).getByTestId('last-seen')).toContainText('Nhìn thấy lần cuối');
    await snap(page, info, 'devices-offline');

    const started = Date.now();
    agent.start();
    await expect(badge(page)).toHaveAttribute('data-state', 'online', { timeout: 5000 });
    info.annotations.push({ type: 'online-after-ms', description: String(Date.now() - started) });
    await expect(card(page).getByRole('button', { name: 'Kết nối', exact: true })).toBeEnabled();
    await expect(card(page).getByTestId('last-seen')).toHaveText('Đang trực tuyến');
    await snap(page, info, 'devices-online');
  });

  test('connect, 409 in a second browser, takeover, disconnect', async ({ page, browser }, info) => {
    await login(page);
    await expect(badge(page)).toHaveAttribute('data-state', 'online');

    // The second browser signs in first: a session that nobody joins lives only 30 seconds.
    const other = await browser.newContext({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
    });
    const pageB = await other.newPage();
    await login(pageB);
    await waitForFreshTotp();

    // Browser A connects.
    await card(page).getByRole('button', { name: 'Kết nối', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/devices/${id}/session/[0-9a-f-]{36}$`));
    const first = page.url().split('/').at(-1);
    await expect(page.getByTestId('session-placeholder')).toBeVisible();
    await expect(page.getByRole('banner')).toContainText('fakeagent');

    // Browser B sees the session through presence, with a running clock.
    const panelB = card(pageB).getByTestId('session-panel');
    await expect(panelB).toBeVisible();
    await expect(panelB.getByTestId('session-timer')).toHaveText(/\d+:\d{2}/);
    await snap(pageB, info, 'devices-session');

    // Connect from B: 409 session_active opens the dialog with the holder's details.
    await card(pageB).getByRole('button', { name: 'Kết nối', exact: true }).click();
    const dialog = pageB.getByRole('dialog', { name: 'Thiết bị đang trong một phiên khác' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('holder-browser')).toHaveText(/Chrome \d+/);
    await expect(dialog.getByTestId('holder-started')).not.toHaveText('–');
    await snap(pageB, info, 'devices-conflict');

    // Take over with a fresh TOTP code.
    await dialog.getByRole('button', { name: 'Chiếm phiên' }).click();
    await expect(pageB.locator('#takeover-0')).toBeFocused();
    await typeOtp(pageB, await freshTotp(), 'takeover-0');
    await expect(pageB).toHaveURL(new RegExp(`/devices/${id}/session/[0-9a-f-]{36}$`));
    const second = pageB.url().split('/').at(-1);
    expect(second).not.toBe(first);

    // Browser A learns that its session is over.
    await expect(page.getByTestId('session-placeholder')).toHaveText('Phiên đã kết thúc.');

    // Disconnect from the device list ends the session for everyone.
    await pageB.getByRole('link', { name: 'Về danh sách thiết bị' }).first().click();
    await card(pageB).getByRole('button', { name: 'Ngắt kết nối' }).click();
    await expect(card(pageB).getByTestId('session-panel')).toHaveCount(0);
    await page.goto('/devices');
    await expect(card(page).getByTestId('session-panel')).toHaveCount(0);
    await expect(badge(page)).toHaveAttribute('data-state', 'online');
    await other.close();
  });

  test('OFFLINE within the presence timeout after the agent stops', async ({ page }) => {
    await login(page);
    await expect(badge(page)).toHaveAttribute('data-state', 'online');
    await agent.stop();
    await expect(badge(page)).toHaveAttribute('data-state', 'offline', { timeout: (presenceTimeoutS + 5) * 1000 });
  });

  test('SLEEP shows at once with --simulate-sleep', async ({ page }, info) => {
    await login(page);
    agent.start({ simulateSleep: true, sleepFor: '20s' });
    await expect(badge(page)).toHaveAttribute('data-state', 'online', { timeout: 5000 });
    // The agent reports WILL_SLEEP one second after connecting.
    await expect(badge(page)).toHaveAttribute('data-state', 'sleep', { timeout: 3000 });
    await expect(card(page).getByRole('button', { name: 'Kết nối', exact: true })).toBeDisabled();
    await expect(card(page).getByTestId('connect-reason')).toContainText('Mac đang ngủ, không thể đánh thức từ xa.');
    await snap(page, info, 'devices-sleep');

    await card(page).getByRole('button', { name: 'Cách giữ Mac không ngủ' }).click();
    const sheet = page.getByRole('dialog', { name: 'Giữ Mac luôn sẵn sàng' });
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);

    // It wakes up again after --sleep-for.
    await expect(badge(page)).toHaveAttribute('data-state', 'online', { timeout: 30_000 });
    await agent.stop();
  });

  test('shows "Đang kết nối lại…" while the viewer WebSocket is down', async ({ page }) => {
    let up = true;
    await page.routeWebSocket('**/v1/viewer/ws', (ws) => {
      if (!up) {
        ws.close({ code: 4000, reason: 'test: server down' });
        return;
      }
      const server = ws.connectToServer();
      // Close from the "server" side when the test takes the connection down.
      const id = setInterval(() => {
        if (!up) {
          clearInterval(id);
          server.close();
          ws.close({ code: 1001, reason: 'test: going away' });
        }
      }, 100);
    });
    await login(page);
    await expect(page.getByTestId('realtime-banner')).toHaveCount(0);
    up = false;
    await expect(page.getByTestId('realtime-banner')).toHaveText(/Đang kết nối lại…/);
    up = true;
    await expect(page.getByTestId('realtime-banner')).toHaveCount(0, { timeout: 15_000 });
  });

  test('empty state explains how to add a Mac', async ({ page }, info) => {
    await page.route('**/v1/devices', (route) => route.fulfill({ json: [] }));
    // No presence either: otherwise the store learns the real devices from the viewer WebSocket.
    await page.routeWebSocket('**/v1/viewer/ws', () => {});
    await login(page);
    const empty = page.getByTestId('devices-empty');
    await expect(empty).toContainText('Chưa có thiết bị nào');
    await snap(page, info, 'devices-empty');
    await empty.getByRole('link', { name: 'Tạo token' }).click();
    await expect(page).toHaveURL(/\/tokens$/);
  });
});
