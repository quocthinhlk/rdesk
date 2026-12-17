import { describe, expect, it } from 'vitest';
import * as core from './index.ts';

describe('session-core', () => {
  it('loads without a UI framework', () => {
    expect(core).toBeTypeOf('object');
  });
});
