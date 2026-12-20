import { cn } from '@rdesk/ui';
import { type ClipboardEvent, type KeyboardEvent, useEffect, useRef } from 'react';
import { t } from '../strings/index.ts';

export const otpLength = 6;

export type OtpInputProps = {
  value: string;
  onChange: (value: string) => void;
  /** Called once all six digits are filled. */
  onComplete?: (code: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  /** id of the element that describes an error, for aria-describedby. */
  describedBy?: string;
  /** Prefix for the input ids; the first box gets `${idPrefix}-0`, so a <label htmlFor> can target it. */
  idPrefix: string;
};

/**
 * Six one-digit boxes. Typing moves forward, Backspace moves back, arrows move freely, and pasting
 * (in any box) fills every box. `value` holds only the digits entered so far.
 */
export function OtpInput({
  value,
  onChange,
  onComplete,
  disabled,
  invalid,
  autoFocus,
  describedBy,
  idPrefix,
}: OtpInputProps) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: otpLength }, (_, i) => value[i] ?? '');

  const focus = (i: number) => {
    const el = refs.current[Math.max(0, Math.min(otpLength - 1, i))];
    el?.focus();
    el?.select();
  };

  // Focus on mount and when re-enabled after an error, not on every keystroke.
  // biome-ignore lint/correctness/useExhaustiveDependencies: value and focus are read once on purpose
  useEffect(() => {
    if (autoFocus && !disabled) focus(Math.min(value.length, otpLength - 1));
  }, [autoFocus, disabled]);

  const update = (next: string) => {
    const clean = next.replace(/\D/g, '').slice(0, otpLength);
    onChange(clean);
    if (clean.length === otpLength) onComplete?.(clean);
    return clean;
  };

  const setDigitAt = (i: number, d: string) => {
    // Boxes fill left to right: typing past the end of what was entered appends.
    const at = Math.min(i, value.length);
    const next = value.slice(0, at) + d + value.slice(at + 1);
    update(next);
    focus(at + 1);
  };

  const onInput = (i: number, raw: string) => {
    const d = raw.replace(/\D/g, '');
    if (!d) return;
    if (d.length > 1) {
      // Some keyboards and password managers put several digits into one box.
      const filled = update(value.slice(0, Math.min(i, value.length)) + d);
      focus(filled.length);
      return;
    }
    setDigitAt(i, d);
  };

  const onKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case 'Backspace':
        e.preventDefault();
        if (digits[i]) {
          update(value.slice(0, i) + value.slice(i + 1));
          focus(i);
        } else if (i > 0) {
          update(value.slice(0, i - 1) + value.slice(i));
          focus(i - 1);
        }
        break;
      case 'ArrowLeft':
        e.preventDefault();
        focus(i - 1);
        break;
      case 'ArrowRight':
        e.preventDefault();
        focus(Math.min(i + 1, value.length));
        break;
      default:
        break;
    }
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const filled = update(e.clipboardData.getData('text'));
    focus(filled.length);
  };

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would add a visible border and legend
    <div role="group" aria-label={t.totp.groupLabel} className="flex justify-center gap-2 sm:gap-3">
      {digits.map((d, i) => (
        <input
          // biome-ignore lint/suspicious/noArrayIndexKey: the boxes are positions
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          id={`${idPrefix}-${i}`}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={otpLength}
          aria-label={t.totp.digitLabel(i + 1)}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          disabled={disabled}
          value={d}
          onChange={(e) => onInput(i, e.target.value)}
          onKeyDown={(e) => onKeyDown(i, e)}
          onPaste={onPaste}
          onFocus={(e) => e.target.select()}
          className={cn(
            'size-11 rounded-md border border-input bg-transparent text-center font-mono text-lg shadow-xs transition-colors outline-none sm:size-12 sm:text-xl dark:bg-input/20',
            'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50',
            invalid && 'border-destructive',
          )}
        />
      ))}
    </div>
  );
}
