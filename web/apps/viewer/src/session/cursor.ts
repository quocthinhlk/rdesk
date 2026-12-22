// The Mac's pointer as a CSS cursor (cursor channel, docs/PROTOCOL.md §2.5).
import type { RemoteCursor } from '@rdesk/session-core';

/** Browsers ignore cursor images larger than this. */
const maxCursorSide = 128;

function base64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/** The CSS cursor for the Mac's pointer; null when it cannot be shown as one. */
export function cursorCss(c: RemoteCursor): string | null {
  if (c.png.length === 0 || c.width > maxCursorSide || c.height > maxCursorSide) return null;
  const x = Math.min(c.hotspotX, Math.max(0, c.width - 1));
  const y = Math.min(c.hotspotY, Math.max(0, c.height - 1));
  return `url("data:image/png;base64,${base64(c.png)}") ${x} ${y}, default`;
}
