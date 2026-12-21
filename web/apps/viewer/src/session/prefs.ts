// Viewer preferences kept in localStorage: video quality and the Ctrl ↔ Cmd swap.
import { QualityPreset } from '@rdesk/proto';

export type QualityName = 'smooth' | 'balanced' | 'sharp';

export const qualityPresets: Record<QualityName, QualityPreset> = {
  smooth: QualityPreset.SMOOTH,
  balanced: QualityPreset.BALANCED,
  sharp: QualityPreset.SHARP,
};

const qualityKey = 'rdesk.quality';
const swapKey = 'rdesk.swapCtrlCmd';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // not persisted; the choice still applies to this page
  }
}

export function storedQuality(): QualityName {
  const v = read(qualityKey);
  return v === 'smooth' || v === 'sharp' ? v : 'balanced';
}

export function storeQuality(q: QualityName): void {
  write(qualityKey, q);
}

/** On by default: Ctrl on a Windows keyboard acts as Cmd on the Mac. */
export function storedSwapCtrlCmd(): boolean {
  return read(swapKey) !== 'false';
}

export function storeSwapCtrlCmd(on: boolean): void {
  write(swapKey, String(on));
}
