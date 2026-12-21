import { fromBinary } from '@bufbuild/protobuf';
import { InputEventSchema, Modifier, PointerButtonType } from '@rdesk/proto';
import { describe, expect, it } from 'vitest';
import {
  clampPoint,
  InputEncoder,
  modifierBits,
  pointerButton,
  swapCtrlCmd,
  videoPoint,
  wheelPixels,
} from './input.ts';

describe('videoPoint', () => {
  const box = { left: 100, top: 50, width: 1000, height: 500 };

  it('maps the letterboxed picture to [0, 1]', () => {
    // A 16:10 video in a 2:1 box: 800 x 500 wide, centred with 100 px bars left and right.
    expect(videoPoint(200, 50, box, 1600, 1000)).toEqual({ x: 0, y: 0 });
    expect(videoPoint(1000, 550, box, 1600, 1000)).toEqual({ x: 1, y: 1 });
    expect(videoPoint(600, 300, box, 1600, 1000)).toEqual({ x: 0.5, y: 0.5 });
  });

  it('returns null in the bars and before the first frame', () => {
    expect(videoPoint(150, 300, box, 1600, 1000)).toBeNull();
    expect(videoPoint(600, 300, box, 0, 0)).toBeNull();
  });

  it('clamps a drag that leaves the picture', () => {
    expect(clampPoint({ x: -0.2, y: 1.5 })).toEqual({ x: 0, y: 1 });
    expect(videoPoint(150, 600, box, 1600, 1000, true)).toEqual({ x: 0, y: 1 });
  });
});

describe('keys', () => {
  it('turns modifier flags into bits', () => {
    expect(modifierBits({ shiftKey: true, ctrlKey: true, altKey: false, metaKey: false })).toBe(
      Modifier.SHIFT | Modifier.CONTROL,
    );
    expect(modifierBits({ shiftKey: false, ctrlKey: false, altKey: true, metaKey: true, capsLock: true })).toBe(
      Modifier.ALT | Modifier.META | Modifier.CAPS_LOCK,
    );
  });

  it('swaps Ctrl and Cmd in codes and bits', () => {
    expect(swapCtrlCmd('ControlLeft', Modifier.CONTROL)).toEqual({ code: 'MetaLeft', modifiers: Modifier.META });
    expect(swapCtrlCmd('MetaRight', Modifier.META | Modifier.SHIFT)).toEqual({
      code: 'ControlRight',
      modifiers: Modifier.CONTROL | Modifier.SHIFT,
    });
    expect(swapCtrlCmd('KeyC', Modifier.CONTROL)).toEqual({ code: 'KeyC', modifiers: Modifier.META });
  });

  it('maps mouse buttons', () => {
    expect([0, 1, 2, 3, 4, 7].map(pointerButton)).toEqual([
      PointerButtonType.LEFT,
      PointerButtonType.MIDDLE,
      PointerButtonType.RIGHT,
      PointerButtonType.BACK,
      PointerButtonType.FORWARD,
      null,
    ]);
  });

  it('converts wheel lines and pages to pixels', () => {
    expect(wheelPixels(0, 3, 0, 800)).toEqual({ dx: 0, dy: 3 });
    expect(wheelPixels(1, 3, 1, 800)).toEqual({ dx: 16, dy: 48 });
    expect(wheelPixels(0, 1, 2, 800)).toEqual({ dx: 0, dy: 800 });
  });
});

describe('InputEncoder', () => {
  it('numbers each channel on its own and picks the channel', () => {
    const enc = new InputEncoder(() => 1234);
    const m1 = enc.pointerMove({ x: 0.25, y: 0.5 });
    const k1 = enc.key('KeyA', true, false, Modifier.SHIFT);
    const m2 = enc.pointerMove({ x: 0.3, y: 0.5 });
    const r = enc.releaseAll();
    expect([m1, k1, m2, r].map((e) => e.channel)).toEqual(['input-motion', 'input', 'input-motion', 'input']);
    const decoded = [m1, k1, m2, r].map((e) => fromBinary(InputEventSchema, e.bytes));
    expect(decoded.map((e) => e.seq)).toEqual([1n, 1n, 2n, 2n]);
    expect(decoded[0]?.tsMs).toBe(1234n);
    expect(decoded[1]?.event).toEqual({
      case: 'key',
      value: expect.objectContaining({ code: 'KeyA', key: '', down: true, modifiers: Modifier.SHIFT }),
    });
    expect(decoded[3]?.event.case).toBe('releaseAll');
  });

  it('carries the position with buttons and wheel', () => {
    const enc = new InputEncoder();
    const b = fromBinary(
      InputEventSchema,
      enc.pointerButton(PointerButtonType.RIGHT, true, { x: 0.5, y: 0.25 }, 2).bytes,
    );
    expect(b.event).toEqual({
      case: 'pointerButton',
      value: expect.objectContaining({ button: PointerButtonType.RIGHT, down: true, clickCount: 2, x: 0.5, y: 0.25 }),
    });
    const w = fromBinary(InputEventSchema, enc.wheel(0, -48, { x: 0.5, y: 0.5 }).bytes);
    expect(w.event).toEqual({ case: 'wheel', value: expect.objectContaining({ dx: 0, dy: -48 }) });
  });
});
