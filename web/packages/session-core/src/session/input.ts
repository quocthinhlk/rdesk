// Turns browser input into InputEvent messages (docs/PROTOCOL.md §2.5). Pure functions plus a small
// encoder that numbers the events; no DOM access, so it runs in tests without a browser.
import { create, toBinary } from '@bufbuild/protobuf';
import {
  type InputEvent,
  InputEventSchema,
  KeySchema,
  Modifier,
  PointerButtonSchema,
  PointerButtonType,
  PointerMoveSchema,
  ReleaseAllSchema,
  WheelSchema,
} from '@rdesk/proto';

/** A position in the video frame: fractions in [0, 1], origin at the top left. */
export type VideoPoint = { x: number; y: number };

export type Rect = { left: number; top: number; width: number; height: number };

/**
 * Maps a pointer position in client pixels to the video frame, for a video element drawn with
 * `object-fit: contain` (letterboxed). Returns null outside the picture, unless `clamp` pulls the
 * point to the nearest edge (a drag that leaves the picture), and always before the first frame.
 */
export function videoPoint(
  clientX: number,
  clientY: number,
  element: Rect,
  videoWidth: number,
  videoHeight: number,
  clamp = false,
): VideoPoint | null {
  if (videoWidth <= 0 || videoHeight <= 0 || element.width <= 0 || element.height <= 0) return null;
  const scale = Math.min(element.width / videoWidth, element.height / videoHeight);
  const width = videoWidth * scale;
  const height = videoHeight * scale;
  const left = element.left + (element.width - width) / 2;
  const top = element.top + (element.height - height) / 2;
  const x = (clientX - left) / width;
  const y = (clientY - top) / height;
  if (clamp) return clampPoint({ x, y });
  if (x < 0 || x > 1 || y < 0 || y > 1) return null;
  return { x, y };
}

/** Clamps a point into the frame, for a drag that leaves the picture while a button is held. */
export function clampPoint(p: VideoPoint): VideoPoint {
  return { x: Math.min(1, Math.max(0, p.x)), y: Math.min(1, Math.max(0, p.y)) };
}

export type ModifierState = {
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  capsLock?: boolean;
};

/** Key.modifiers: an OR of Modifier bits. */
export function modifierBits(m: ModifierState): number {
  return (
    (m.shiftKey ? Modifier.SHIFT : 0) |
    (m.ctrlKey ? Modifier.CONTROL : 0) |
    (m.altKey ? Modifier.ALT : 0) |
    (m.metaKey ? Modifier.META : 0) |
    (m.capsLock ? Modifier.CAPS_LOCK : 0)
  );
}

const swappedCodes: Record<string, string> = {
  ControlLeft: 'MetaLeft',
  ControlRight: 'MetaRight',
  MetaLeft: 'ControlLeft',
  MetaRight: 'ControlRight',
};

/**
 * Ctrl ↔ Cmd: on a Windows keyboard Ctrl+C should copy on the Mac, which means Cmd+C. The swap
 * changes the key code and the modifier bits; the agent posts exactly what it receives.
 */
export function swapCtrlCmd(code: string, modifiers: number): { code: string; modifiers: number } {
  const ctrl = modifiers & Modifier.CONTROL;
  const meta = modifiers & Modifier.META;
  const rest = modifiers & ~(Modifier.CONTROL | Modifier.META);
  return {
    code: swappedCodes[code] ?? code,
    modifiers: rest | (ctrl ? Modifier.META : 0) | (meta ? Modifier.CONTROL : 0),
  };
}

/** MouseEvent.button to PointerButtonType; null for buttons the protocol does not carry. */
export function pointerButton(button: number): PointerButtonType | null {
  switch (button) {
    case 0:
      return PointerButtonType.LEFT;
    case 1:
      return PointerButtonType.MIDDLE;
    case 2:
      return PointerButtonType.RIGHT;
    case 3:
      return PointerButtonType.BACK;
    case 4:
      return PointerButtonType.FORWARD;
    default:
      return null;
  }
}

const lineHeightPx = 16;

/** WheelEvent deltas in CSS pixels, whatever the deltaMode (pixels, lines or pages). */
export function wheelPixels(
  deltaX: number,
  deltaY: number,
  deltaMode: number,
  pageHeight: number,
): { dx: number; dy: number } {
  const factor = deltaMode === 1 ? lineHeightPx : deltaMode === 2 ? pageHeight : 1;
  return { dx: deltaX * factor, dy: deltaY * factor };
}

/** The DataChannel an encoded event goes on. */
export type InputChannel = 'input' | 'input-motion';

export type EncodedInput = { channel: InputChannel; bytes: Uint8Array<ArrayBuffer> };

/** Numbers and serializes input events; each channel has its own sequence (PROTOCOL.md §2.5). */
export class InputEncoder {
  private motionSeq = 0n;
  private inputSeq = 0n;

  constructor(private readonly now: () => number = Date.now) {}

  pointerMove(p: VideoPoint): EncodedInput {
    return this.encode('input-motion', { case: 'pointerMove', value: create(PointerMoveSchema, p) });
  }

  pointerButton(button: PointerButtonType, down: boolean, p: VideoPoint, clickCount: number): EncodedInput {
    return this.encode('input', {
      case: 'pointerButton',
      value: create(PointerButtonSchema, { button, down, clickCount, x: p.x, y: p.y }),
    });
  }

  wheel(dx: number, dy: number, p: VideoPoint): EncodedInput {
    return this.encode('input', { case: 'wheel', value: create(WheelSchema, { dx, dy, x: p.x, y: p.y }) });
  }

  /** KeyboardEvent.key is left out: the agent maps `code`, and less typed text travels. */
  key(code: string, down: boolean, repeat: boolean, modifiers: number): EncodedInput {
    return this.encode('input', { case: 'key', value: create(KeySchema, { code, down, repeat, modifiers }) });
  }

  releaseAll(): EncodedInput {
    return this.encode('input', { case: 'releaseAll', value: create(ReleaseAllSchema) });
  }

  private encode(channel: InputChannel, event: InputEvent['event']): EncodedInput {
    const seq = channel === 'input-motion' ? ++this.motionSeq : ++this.inputSeq;
    const message = create(InputEventSchema, { seq, tsMs: BigInt(this.now()), event });
    return { channel, bytes: toBinary(InputEventSchema, message) as Uint8Array<ArrayBuffer> };
  }
}
