import { describe, expect, it } from 'vitest';
import { describeUserAgent, formatDuration, relativeTime } from './format.ts';

describe('format', () => {
  it('formats durations', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65_000)).toBe('1:05');
    expect(formatDuration(3_725_000)).toBe('1:02:05');
    expect(formatDuration(-5)).toBe('0:00');
  });

  it('formats relative times in Vietnamese', () => {
    const now = Date.parse('2026-12-19T10:00:00Z');
    expect(relativeTime(new Date(now - 3_000), now)).toBe('vừa xong');
    expect(relativeTime(new Date(now - 5 * 60_000), now)).toBe('5 phút trước');
    expect(relativeTime(new Date(now - 2 * 3600_000), now)).toBe('2 giờ trước');
  });

  it('describes user agents', () => {
    expect(
      describeUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
      ),
    ).toBe('Edge 143 · Windows');
    expect(
      describeUserAgent(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
      ),
    ).toBe('Chrome 143 · macOS');
    expect(describeUserAgent('')).toBe('');
    expect(describeUserAgent('curl/8.0')).toBe('curl/8.0');
  });
});
