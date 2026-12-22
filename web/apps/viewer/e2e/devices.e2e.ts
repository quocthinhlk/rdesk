import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  agentClipboardText,
  agentEvents,
  copyOnAgent,
  deviceId,
  FakeAgent,
  freshTotp,
  lastAgentEventSeq,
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
    await expect(card(page).getByRole('button', { name: 'Connect', exact: true })).toBeDisabled();
    await expect(card(page).getByTestId('connect-reason')).toContainText('The Mac is offline');
    await expect(card(page).getByTestId('last-seen')).toContainText('Last seen');
    await snap(page, info, 'devices-offline');

    const started = Date.now();
    agent.start();
    await expect(badge(page)).toHaveAttribute('data-state', 'online', { timeout: 5000 });
    info.annotations.push({ type: 'online-after-ms', description: String(Date.now() - started) });
    await expect(card(page).getByRole('button', { name: 'Connect', exact: true })).toBeEnabled();
    await expect(card(page).getByTestId('last-seen')).toHaveText('Online now');
    await snap(page, info, 'devices-online');
  });

  test('controls the Mac: video, mouse, keys with Ctrl → Cmd, quality, disconnect', async ({ page }, info) => {
    await login(page);
    await expect(badge(page)).toHaveAttribute('data-state', 'online');
    await card(page).getByRole('button', { name: 'Connect', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/devices/${id}/session/[0-9a-f-]{36}$`));

    // The fake agent's test pattern is 1280x800 H.264.
    await expect(page.getByTestId('session-state')).toHaveText('Connected', { timeout: 15_000 });
    await page.waitForFunction(
      () => (document.querySelector('[data-testid="remote-video"]') as HTMLVideoElement | null)?.videoWidth === 1280,
      undefined,
      { timeout: 15_000 },
    );
    await expect(page.getByTestId('session-overlay')).toHaveCount(0);
    await expect(page.getByTestId('session-stats')).toHaveText('1280×800 · 30 fps', { timeout: 5000 });
    await snap(page, info, 'session-connected');

    const since = await lastAgentEventSeq();
    const screen = page.getByTestId('remote-screen');
    const box = await screen.boundingBox();
    if (!box) throw new Error('remote screen has no box');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.up();
    await page.keyboard.press('Control+KeyC');

    const input = () => agentEvents('input', since);
    await expect.poll(async () => (await input()).some((e) => e.name === 'input-motion')).toBe(true);
    await expect
      .poll(async () => (await input()).filter((e) => e.data?.pointerButton).map((e) => e.data?.pointerButton))
      .toEqual([
        expect.objectContaining({ button: 'POINTER_BUTTON_TYPE_LEFT', down: true, clickCount: 1 }),
        expect.objectContaining({ button: 'POINTER_BUTTON_TYPE_LEFT', clickCount: 1 }),
      ]);
    // Ctrl on this keyboard arrives as Cmd (Meta) on the Mac; key text is never sent.
    await expect
      .poll(async () => (await input()).filter((e) => e.data?.key).map((e) => e.data?.key))
      .toEqual([
        expect.objectContaining({ code: 'MetaLeft', down: true, modifiers: 8 }),
        expect.objectContaining({ code: 'KeyC', down: true, modifiers: 8 }),
        expect.objectContaining({ code: 'KeyC', modifiers: 8 }),
        expect.objectContaining({ code: 'MetaLeft' }),
      ]);
    expect((await input()).every((e) => !(e.data?.key as { key?: string } | undefined)?.key)).toBe(true);

    await page.getByLabel('Quality').selectOption('sharp');
    await expect
      .poll(async () => (await agentEvents('control', since)).map((e) => e.data?.preset))
      .toContain('QUALITY_PRESET_SHARP');

    await page.getByRole('button', { name: 'Disconnect' }).click();
    await expect(page).toHaveURL(/\/devices$/);
    await expect(card(page).getByTestId('session-panel')).toHaveCount(0);
    await expect.poll(async () => (await agentEvents('session', since)).some((e) => e.name === 'closed')).toBe(true);
  });

  test('copy and paste both ways, and the network line', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await login(page);
    await expect(badge(page)).toHaveAttribute('data-state', 'online');
    await card(page).getByRole('button', { name: 'Connect', exact: true }).click();
    await expect(page.getByTestId('session-state')).toHaveText('Connected', { timeout: 15_000 });
    // Browser and fake agent run on one machine: the path is direct.
    await expect(page.getByTestId('session-network')).toContainText('Direct', { timeout: 10_000 });

    // This computer → Mac: the paste shortcut sends the clipboard first, then the key, as Cmd+V.
    // Chrome fires its paste event only for the platform's shortcut: Ctrl+V on Windows (Ctrl → Cmd
    // on), Cmd+V when the tests run on a Mac (Ctrl → Cmd off). The Mac gets the same keys either way.
    const mac = process.platform === 'darwin';
    if (mac) await page.getByLabel('Ctrl → Cmd').click();
    const since = await lastAgentEventSeq();
    await page.evaluate(() => navigator.clipboard.writeText('from Windows ✓'));
    await page.getByTestId('remote-screen').focus();
    await page.keyboard.press(mac ? 'Meta+KeyV' : 'Control+KeyV');
    await expect.poll(agentClipboardText).toBe('from Windows ✓');
    const keys = async () => (await agentEvents('input', since)).filter((e) => e.data?.key);
    await expect
      .poll(async () => (await keys()).map((e) => e.data?.key))
      .toEqual([
        expect.objectContaining({ code: 'MetaLeft', down: true, modifiers: 8 }),
        expect.objectContaining({ code: 'KeyV', down: true, modifiers: 8 }),
        expect.objectContaining({ code: 'KeyV', modifiers: 8 }),
        expect.objectContaining({ code: 'MetaLeft' }),
      ]);
    const received = (await agentEvents('clipboard', since)).find((e) => e.name === 'received');
    const vDown = (await keys()).find((e) => (e.data?.key as { code?: string } | undefined)?.code === 'KeyV');
    expect(received && vDown && received.seq < vDown.seq).toBe(true);

    // Mac → this computer: what is copied on the Mac lands in this browser's clipboard.
    await copyOnAgent('from Mac ✓');
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('from Mac ✓');

    await page.getByRole('button', { name: 'Disconnect' }).click();
    await expect(page).toHaveURL(/\/devices$/);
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
    await card(page).getByRole('button', { name: 'Connect', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/devices/${id}/session/[0-9a-f-]{36}$`));
    const first = page.url().split('/').at(-1);
    await expect(page.getByTestId('session-state')).toHaveText('Connected', { timeout: 15_000 });
    await expect(page.getByRole('banner')).toContainText('fakeagent');

    // Browser B sees the session through presence, with a running clock.
    const panelB = card(pageB).getByTestId('session-panel');
    await expect(panelB).toBeVisible();
    await expect(panelB.getByTestId('session-timer')).toHaveText(/\d+:\d{2}/);
    await snap(pageB, info, 'devices-session');

    // Connect from B: 409 session_active opens the dialog with the holder's details.
    await card(pageB).getByRole('button', { name: 'Connect', exact: true }).click();
    const dialog = pageB.getByRole('dialog', { name: 'The device is in another session' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('holder-browser')).toHaveText(/Chrome \d+/);
    await expect(dialog.getByTestId('holder-started')).not.toHaveText('–');
    await snap(pageB, info, 'devices-conflict');

    // Take over with a fresh TOTP code.
    await dialog.getByRole('button', { name: 'Take over' }).click();
    await expect(pageB.locator('#takeover-0')).toBeFocused();
    await typeOtp(pageB, await freshTotp(), 'takeover-0');
    await expect(pageB).toHaveURL(new RegExp(`/devices/${id}/session/[0-9a-f-]{36}$`));
    const second = pageB.url().split('/').at(-1);
    expect(second).not.toBe(first);

    // Browser A learns that its session is over, and why.
    await expect(page.getByTestId('session-ended')).toHaveText('The session was taken over from another browser.');
    await expect(pageB.getByTestId('session-state')).toHaveText('Connected', { timeout: 15_000 });

    // Leaving the control screen ends the session.
    await pageB.getByRole('link', { name: 'Back to devices' }).first().click();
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
    await expect(card(page).getByRole('button', { name: 'Connect', exact: true })).toBeDisabled();
    await expect(card(page).getByTestId('connect-reason')).toContainText(
      'The Mac is asleep and cannot be woken remotely.',
    );
    await snap(page, info, 'devices-sleep');

    await card(page).getByRole('button', { name: 'How to keep the Mac awake' }).click();
    const sheet = page.getByRole('dialog', { name: 'Keep the Mac ready' });
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);

    // It wakes up again after --sleep-for.
    await expect(badge(page)).toHaveAttribute('data-state', 'online', { timeout: 30_000 });
    await agent.stop();
  });

  test('shows "Reconnecting…" while the viewer WebSocket is down', async ({ page }) => {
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
    await expect(page.getByTestId('realtime-banner')).toHaveText(/Reconnecting…/);
    up = true;
    await expect(page.getByTestId('realtime-banner')).toHaveCount(0, { timeout: 15_000 });
  });

  test('empty state explains how to add a Mac', async ({ page }, info) => {
    await page.route('**/v1/devices', (route) => route.fulfill({ json: [] }));
    // No presence either: otherwise the store learns the real devices from the viewer WebSocket.
    await page.routeWebSocket('**/v1/viewer/ws', () => {});
    await login(page);
    const empty = page.getByTestId('devices-empty');
    await expect(empty).toContainText('No devices yet');
    await snap(page, info, 'devices-empty');
    await empty.getByRole('link', { name: 'Create token' }).click();
    await expect(page).toHaveURL(/\/tokens$/);
  });
});
