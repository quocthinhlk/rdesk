import type { IncomingMessage } from 'node:http';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type ProxyOptions } from 'vite';

// The API server (task dev:server or task up). Override with RDESK_API_TARGET.
const apiTarget = process.env.RDESK_API_TARGET ?? 'http://localhost:8080';
// The server accepts only RDESK_PUBLIC_URL as Origin (CLAUDE.md §7.8). This dev proxy stands in for
// the same-origin deployment: it presents its *own* origin as the public one. Any other Origin
// passes through unchanged and is still rejected by the server.
const publicOrigin = new URL(process.env.RDESK_PUBLIC_URL ?? apiTarget).origin;

function translateOrigin(
  proxyReq: { getHeader(n: string): unknown; setHeader(n: string, v: string): void },
  req: IncomingMessage,
) {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host && (origin === `http://${host}` || origin === `https://${host}`)) {
    proxyReq.setHeader('origin', publicOrigin);
  }
}

const api: ProxyOptions = {
  target: apiTarget,
  ws: true,
  configure(proxy) {
    proxy.on('proxyReq', (proxyReq, req) => translateOrigin(proxyReq, req));
    proxy.on('proxyReqWs', (proxyReq, req) => translateOrigin(proxyReq, req));
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true, proxy: { '/v1': api } },
  preview: { port: 4173, strictPort: true, proxy: { '/v1': api } },
  build: { outDir: 'dist', sourcemap: true, target: 'es2023' },
});
