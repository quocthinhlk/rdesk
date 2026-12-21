import type { ClipboardItemLike } from '@rdesk/session-core';

export interface ClipboardPanelProps {
  /** Toggle for auto-sync. */
  autoSync: boolean;
  onToggleAutoSync: (value: boolean) => void;
  /** Recent clipboard content from Mac (text or image preview). */
  lastContent?: { mime: string; data: string | Uint8Array } | null;
  /** Manual paste mode: textarea + send button (when clipboard API denied). */
  manualMode?: boolean;
  onManualPaste: (text: string) => void;
  onCopyFromMac: () => void;
  /** Toast message to show (already formatted string). */
  toast?: string | null;
  /** Whether a session is active. */
  hasSession: boolean;
  /** Whether clipboard permission is denied (manual mode available). */
  clipboardDenied: boolean;
}

export function ClipboardPanel({
  autoSync,
  onToggleAutoSync,
  lastContent,
  manualMode,
  onManualPaste,
  onCopyFromMac,
  toast,
  hasSession,
  clipboardDenied,
}: ClipboardPanelProps) {
  const textPreview = lastContent?.mime === 'text/plain' ? String(lastContent.data) : null;
  const imagePreview = lastContent?.mime === 'image/png' ? lastContent.data : null;

  return (
    <div data-testid="clipboard-panel" className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onToggleAutoSync(!autoSync)}
        aria-pressed={autoSync}
        title={autoSync ? 'Auto-sync ON' : 'Auto-sync OFF'}
      >
        {autoSync ? 'Auto-sync: ON' : 'Auto-sync: OFF'}
      </button>

      {hasSession && (
        <button type="button" onClick={onCopyFromMac} disabled={!lastContent}>
          Copy from Mac
        </button>
      )}

      {manualMode && (
        <div>
          <textarea
            data-testid="clipboard-manual-textarea"
            placeholder="Paste text here"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.ctrlKey) onManualPaste((e.target as HTMLTextAreaElement).value);
            }}
          />
          <button type="button" onClick={() => onManualPaste((e.target as HTMLTextAreaElement).value)}>
            Send
          </button>
        </div>
      )}

      {toast && <span data-testid="clipboard-toast">{toast}</span>}
      {textPreview !== null && <span data-testid="clipboard-text-preview">{textPreview}</span>}
      {imagePreview !== null && <span data-testid="clipboard-image-preview">(image)</span>}
    </div>
  );
}