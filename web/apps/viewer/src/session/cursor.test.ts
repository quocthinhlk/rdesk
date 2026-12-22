import { describe, expect, it } from 'vitest';
import { cursorCss } from './cursor.ts';

const cursor = {
  shapeId: 1,
  png: new Uint8Array([1, 2, 3]),
  width: 28,
  height: 40,
  hotspotX: 4,
  hotspotY: 4,
  visible: true,
};

describe('cursorCss', () => {
  it('turns the PNG and hotspot into a CSS cursor', () => {
    expect(cursorCss(cursor)).toBe('url("data:image/png;base64,AQID") 4 4, default');
  });

  it('keeps the hotspot inside the image and refuses what browsers would ignore', () => {
    expect(cursorCss({ ...cursor, hotspotX: 99 })).toContain(' 27 4,');
    expect(cursorCss({ ...cursor, width: 200 })).toBeNull();
    expect(cursorCss({ ...cursor, png: new Uint8Array() })).toBeNull();
  });
});
