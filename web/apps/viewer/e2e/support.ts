// Shared helpers for the browser tests. They expect `task e2e:up`: the e2e account, its fixed TOTP
// secret and an enrolled fake agent whose identity is in .e2e/state.
import { type ChildProcess, spawn } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, type Page, type TestInfo } from '@playwright/test';
import { generateSync } from 'otplib';

export const repoRoot = resolve(import.meta.dirname, '../../../..');
export const e2eDir = join(repoRoot, '.e2e');

export const account = {
  username: process.env.E2E_USERNAME ?? 'e2e',
  password: process.env.E2E_PASSWORD ?? 'e2e-password-0123456789',
  totpSecret: process.env.E2E_TOTP_SECRET ?? 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
};

export const serverUrl = process.env.E2E_SERVER_URL ?? 'http://localhost:8080';
/** RDESK_PRESENCE_TIMEOUT of the e2e server (docker-compose.e2e.yml), in seconds. */
export const presenceTimeoutS = Number(process.env.E2E_PRESENCE_TIMEOUT_S ?? 15);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// --- TOTP ---------------------------------------------------------------------------------------
// The server accepts the codes of steps now-1 … now+1, but each step at most once per user and
// never one older than the last accepted (docs/security/auth.md). The last step used is kept in a
// file so that it survives across test files and runs.
const period = 30;

/** One file per account: each account has its own last used step. */
function stepFile(key: string): string {
  return join(e2eDir, key === 'e2e' ? 'playwright-totp-step' : `playwright-totp-step-${key}`);
}

function lastStep(key: string): number {
  try {
    return Number(readFileSync(stepFile(key), 'utf8')) || 0;
  } catch {
    return 0;
  }
}

function nowStep(): number {
  return Math.floor(Date.now() / 1000 / period);
}

/** The next step that has not been used yet, preferring the oldest one the server still accepts. */
function candidateStep(key: string): number {
  const now = nowStep();
  const intoStep = (Date.now() / 1000) % period;
  // now-1 is only safe early in the step; later it may expire before the request arrives.
  const oldest = intoStep < 20 ? now - 1 : now;
  return Math.max(lastStep(key) + 1, oldest);
}

/** Waits until a code can be produced without waiting, so a time-critical step does not stall. */
export async function waitForFreshTotp(key = 'e2e'): Promise<void> {
  while (candidateStep(key) > nowStep() + 1) await sleep(500);
}

/**
 * A TOTP code that was never used before, waiting for the next 30-second step if needed. Defaults
 * to the e2e account; other accounts pass their secret and a key naming them.
 */
export async function freshTotp(secret = account.totpSecret, key = 'e2e'): Promise<string> {
  await waitForFreshTotp(key);
  const step = candidateStep(key);
  mkdirSync(e2eDir, { recursive: true });
  writeFileSync(stepFile(key), String(step));
  return generateSync({ secret, epoch: step * period });
}

// --- sign-in ------------------------------------------------------------------------------------

export async function fillPassword(page: Page, password = account.password, username = account.username) {
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Continue' }).click();
}

/** Types a code into the six boxes, one key at a time, like a user. */
export async function typeOtp(page: Page, code: string, firstBoxId = 'totp-0') {
  await page.locator(`#${firstBoxId}`).focus();
  await page.keyboard.type(code, { delay: 20 });
}

export async function login(page: Page) {
  await fillPassword(page);
  await expect(page).toHaveURL(/\/login\/totp$/);
  await typeOtp(page, await freshTotp());
  await expect(page).toHaveURL(/\/devices$/);
  await expect(page.getByRole('heading', { name: 'Devices', exact: true })).toBeVisible();
}

// --- screenshots for the report -----------------------------------------------------------------

export const screenshotDir = process.env.E2E_SCREENSHOTS ?? join(e2eDir, 'screenshots');

/** Saves a full-page screenshot as <project>-<name>.png. */
export async function snap(page: Page, info: TestInfo, name: string) {
  await page.screenshot({ path: join(screenshotDir, `${info.project.name}-${name}.png`), fullPage: true });
}

// --- fake agent ---------------------------------------------------------------------------------

export function deviceId(): string {
  const raw = JSON.parse(readFileSync(join(e2eDir, 'state', 'device.json'), 'utf8')) as { device_id: string };
  return raw.device_id;
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function killAndWait(pid: number) {
  if (!alive(pid)) return;
  process.kill(pid, 'SIGTERM');
  for (let i = 0; i < 100 && alive(pid); i++) await sleep(100);
  if (alive(pid)) process.kill(pid, 'SIGKILL');
}

const pidFile = join(e2eDir, 'fakeagent.pid');
const binary = join(e2eDir, 'fakeagent');
// Same port as `task e2e:up` (E2E_DEBUG_PORT), so a stray agent on the default port does not break the run.
const debugAddr = `127.0.0.1:${process.env.E2E_DEBUG_PORT ?? '9191'}`;

function agentArgs(extra: string[]): string[] {
  return ['--server', serverUrl, '--state-dir', join(e2eDir, 'state'), '--sandbox', join(e2eDir, 'sandbox'), ...extra];
}

/** One entry of the fake agent's event log (GET /debug/events); `data` is protojson or plain JSON. */
export type AgentEvent = { seq: number; kind: string; name: string; data?: Record<string, unknown> };

/** Events the fake agent saw after `since`, optionally of one kind (input, control, session…). */
export async function agentEvents(kind = '', since = 0): Promise<AgentEvent[]> {
  const res = await fetch(`http://${debugAddr}/debug/events?kind=${kind}&since=${since}`);
  return (await res.json()) as AgentEvent[];
}

/** The sequence number of the agent's latest event, to read only what happens next. */
export async function lastAgentEventSeq(): Promise<number> {
  return (await agentEvents()).reduce((max, e) => Math.max(max, e.seq), 0);
}

/** Copies text on the fake Mac (POST /debug/clipboard), as if someone pressed Cmd+C there. */
export async function copyOnAgent(text: string): Promise<void> {
  const res = await fetch(`http://${debugAddr}/debug/clipboard`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) throw new Error(`debug/clipboard: ${res.status}`);
}

/** What the fake Mac's clipboard holds (GET /debug/state). */
export async function agentClipboardText(): Promise<string | undefined> {
  const res = await fetch(`http://${debugAddr}/debug/state`);
  const state = (await res.json()) as { clipboard?: { items: { mime: string; data: string }[] } };
  return state.clipboard?.items.find((i) => i.mime === 'text/plain')?.data;
}

/** Stops the fake agent that `task e2e:up` started in the background, if it runs. */
export async function stopBackgroundAgent() {
  if (!existsSync(pidFile)) return;
  const pid = Number(readFileSync(pidFile, 'utf8'));
  if (pid) await killAndWait(pid);
}

/** Starts the background agent again, as `task e2e:up` left it, so `task e2e:down` can stop it. */
export function restoreBackgroundAgent() {
  const out = openSync(join(e2eDir, 'fakeagent.log'), 'a');
  const child = spawn(binary, agentArgs(['--debug-addr', debugAddr]), {
    detached: true,
    stdio: ['ignore', out, out],
  });
  child.unref();
  if (child.pid) writeFileSync(pidFile, String(child.pid));
}

/** A fake agent process owned by one test. */
export class FakeAgent {
  private child: ChildProcess | null = null;

  start(opts: { simulateSleep?: boolean; sleepFor?: string } = {}) {
    if (!existsSync(binary)) throw new Error(`${binary} is missing: run task e2e:up first`);
    const extra = ['--debug-addr', debugAddr];
    if (opts.simulateSleep) extra.push('--simulate-sleep', '--sleep-for', opts.sleepFor ?? '30s');
    const out = openSync(join(e2eDir, 'fakeagent-playwright.log'), 'a');
    this.child = spawn(binary, agentArgs(extra), { stdio: ['ignore', out, out] });
  }

  async stop() {
    const pid = this.child?.pid;
    this.child = null;
    if (pid) await killAndWait(pid);
  }
}
