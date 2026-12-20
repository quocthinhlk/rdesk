import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Runs against `task e2e:up` (Caddy serving the built viewer on :8088, same origin as the API).
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:8088';

const edgePaths = [
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/opt/microsoft/msedge/msedge',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];
const withEdge = process.env.E2E_EDGE !== '0' && edgePaths.some((p) => existsSync(p));

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  // One worker: the tests share one account (TOTP codes are single-use) and one fake agent.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    locale: 'vi-VN',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    ...(withEdge ? [{ name: 'edge', use: { ...devices['Desktop Edge'], channel: 'msedge' } }] : []),
  ],
});
