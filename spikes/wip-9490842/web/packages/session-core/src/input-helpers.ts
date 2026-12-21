// Pure input-mapping helpers – framework-free (ADR-0008).
// No React. All functions are unit-testable with happy-dom / fake DOM.

import type { PointerMove, Wheel, Key, TextInput, ReleaseAll } from '@rdesk/proto';

/** Modifier bitmask (mirrors rdesk.v1.Modifier). */
export const MODIFIER_SHIFT = 1;
export const MODIFIER_CONTROL = 2;
export const MODIFIER_ALT = 4;
export const MODIFIER_META = 8;
export const MODIFIER_CAPS_LOCK = 16;

/** Extract modifier mask from a keyboard-like event. */
export function modifiersOf({
  ctrlKey,
  altKey,
  metaKey,
  shiftKey,
}: {
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
}): number {
  let m = 0;
  if (shiftKey) m |= MODIFIER_SHIFT;
  if (ctrlKey) m |= MODIFIER_CONTROL;
  if (altKey) m |= MODIFIER_ALT;
  if (metaKey) m |= MODIFIER_META;
  return m;
}

/** Swap Ctrl and Meta codes (default ON – Windows style). */
const ctrlToMeta: Record<string, string> = {
  ControlLeft: 'MetaLeft',
  ControlRight: 'MetaRight',
};
const metaToCtrl: Record<string, string> = {
  MetaLeft: 'ControlLeft',
  MetaRight: 'ControlRight',
};
export function swapCtrlMeta(code: string): string {
  if (code in ctrlToMeta) return ctrlToMeta[code];
  if (code in metaToCtrl) return metaToCtrl[code];
  return code;
}
export function swapModifierCode(code: string): string {
  return swapCtrlMeta(code);
}

/** Normalize Wheel deltaMode → pixel delta. deltaMode:
 *  0 = pixels (deltaX/deltaY already pixels),
 *  1 = lines (multiply by lineHeight, default 20),
 *  2 = pages (multiply by pageHeight). */
export function normalizeWheel(
  deltaMode: number,
  deltaX: number,
  deltaY: number,
  lineHeight?: number,
  pageHeight?: number,
): { dx: number; dy: number } {
  let dy = deltaY;
  let dx = deltaX;
  switch (deltaMode) {
    case 1: // lines
      dy *= lineHeight ?? 20;
      break;
    case 2: // pages
      const ph = pageHeight ?? (typeof globalThis !== 'undefined'
        ? globalThis.innerHeight ?? 800
        : 800);
      dy *= ph;
      dx *= ph;
      break;
    default:
      // pixels
      break;
  }
  return { dx, dy };
}

/** Compute the contain-display rect of a video inside its element (object-fit: contain). */
export function videoDisplayRect(
  elementRect: { width: number; height: number },
  video: { width: number; height: number },
): { x: number; y: number; width: number; height: number } {
  const scale = Math.min(elementRect.width / video.width, elementRect.height / video.height);
  const dw = video.width * scale;
  const dh = video.height * scale;
  const ox = (elementRect.width - dw) / 2;
  const oy = (elementRect.height - dh) / 2;
  return { x: ox, y: oy, width: dw, height: dh };
}

/** Map a point (x,y) in element coordinates to normalized [0,1] video coords. */
export function mapPointToVideo(
  x: number,
  y: number,
  elementRect: { left: number; top: number; width: number; height: number },
  videoSize: { width: number; height: number },
): { x: number; y: number } {
  const display = videoDisplayRect(
    { width: elementRect.width, height: elementRect.height },
    videoSize,
  );
  // The displayed video region starts at (display.x, display.y) in element coords.
  // Any point inside that rect maps via offset/scale to the video's intrinsic coords.
  // Formula: u = (x - display.x) / display.width;   v = (y - display.y) / display.height
  // Clamp to [0,1].
  const u = Math.max(0, Math.min(1, (x - display.x) / display.width));
  const v = Math.max(0, Math.min(1, (y - display.y) / display.height));
  return { x: u, y: v };
}

/** Convert a keyboard event (code+key+modifiers) into a proto Key message. */
export function keyToInput(
  code: string,
  key: string,
  down: boolean,
  repeat: boolean,
  modifiers: number,
): Key {
  return {
    code: swapModifierCode(code), // apply Ctrl↔Cmd swap
    key,
    down,
    repeat,
    modifiers,
  };
}

/** ReleaseAll proto message. */
export function releaseAllMsg(): ReleaseAll {
  return {};
}

/** TextInput proto message. */
export function textInputMsg(text: string): TextInput {
  return { text };
}

/** Wheel proto message payload. */
export function wheelPayload(dx: number, dy: number, x?: number, y?: number): Wheel {
  return { dx, dy, x, y };
}

/** PointerMove proto message payload. */
export function pointerMovePayload(x: number, y: number): PointerMove {
  return { x, y };
}
