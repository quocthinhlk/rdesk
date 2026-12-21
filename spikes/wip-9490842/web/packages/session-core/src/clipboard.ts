// session-core/clipboard – ClipboardSync: two-way clipboard sync between viewer (Windows) and agent (Mac).
// No React import (ADR-0008). All types are defined in RDProto-generated types.

import type { ClipboardMessage, ClipboardOrigin, ClipboardItem } from '@rdesk/proto';

export interface ClipboardItemLike {
  mime: string;
  data: string | Uint8Array;
}

export interface ClipboardSession {
  onClipboardUpdate?: (msg: ClipboardMessage) => void;
}

function computeItemsHash(items: ClipboardItem[]): string {
  const str = items.map((i) => i.mime + ':' + String(i.data.length)).join('|');
  return btoa(str);
}

function computeSerializedHash(items: ClipboardItemLike[]): string {
  const str = items.map((i) => i.mime + ':' + String(i.data.length)).join('|');
  return btoa(str);
}

/** ClipboardSync – manages bidirectional clipboard sync via DataChannel. */
export class ClipboardSync {
  private seq = 0;
  private lastHash = '';
  private autoSync = true;
  private pendingClipboard: ClipboardItemLike[] | null = null;
  private onClipboardUpdate?: (msg: ClipboardMessage) => void;

  constructor(autoSync: boolean = true) {
    this.autoSync = autoSync;
  }

  setOnClipboardUpdate(handler: (msg: ClipboardMessage) => void): void {
    this.onClipboardUpdate = handler;
  }

  /** Receive a ClipboardMessage from the agent (Mac → Windows side). */
  async receiveUpdate(msg: ClipboardMessage): Promise<void> {
    const items = msg.items;
    if (!items?.length) return;

    const hash = computeItemsHash(items);
    if (hash === this.lastHash) {
      console.debug('[ClipboardSync] Skipping echo (hash unchanged)');
      return;
    }
    this.lastHash = hash;

    if (!document.hasFocus()) {
      console.debug('[ClipboardSync] Window out of focus — queueing clipboard write');
      this.pendingClipboard = items.map((i) => ({ mime: i.mime, data: new Uint8Array(i.data) }));
      return;
    }

    this.writeToBrowserClipboard(items);
  }

  /** Windows → Mac: read browser clipboard, send update if hash changed, wait for Ack. */
  async readAndSync(): Promise<void> {
    if (!this.autoSync) return;

    try {
      const items = await navigator.clipboard.read();
      if (!items?.length) return;

      const serialized = items.map((i) => ({
        mime: i.types?.[0] ?? 'text/plain',
        data: new Uint8Array(
          i.types?.[0] === 'text/plain'
            ? new TextEncoder().encode(i.getType?.('text/plain') ?? '')
            : [],
        ),
      }));

      const hash = computeSerializedHash(serialized);
      if (hash === this.lastHash) {
        console.debug('[ClipboardSync] Hash unchanged — not sending update');
        return;
      }
      this.lastHash = hash;

      const msg: ClipboardMessage = {
        update: {
          seq: ++this.seq,
          origin: ClipboardOrigin.CLIPBOARD_ORIGIN_VIEWER,
          items: serialized.map((s) => ({ mime: s.mime, data: new Uint8Array(s.data) })),
        },
      };

      if (this.onClipboardUpdate) {
        await this.waitForAck(msg.update.seq);
        this.onClipboardUpdate(msg);
      }
    } catch (err) {
      console.debug('[ClipboardSync] Failed to read clipboard', err);
    }
  }

  /** Called before Ctrl+V / Cmd+V paste to sync Windows clipboard to Mac first. */
  async beforePaste(): Promise<void> {
    await this.readAndSync();
  }

  /** Called when window gains focus to flush pending clipboard writes. */
  onFocus(): void {
    if (this.pendingClipboard != null && document.hasFocus()) {
      const items = this.pendingClipboard;
      this.pendingClipboard = null;
      this.writeToBrowserClipboard(items.map((i) => ({ mime: i.mime, data: i.data })));
    }
  }

  setAutoSync(enabled: boolean): void {
    this.autoSync = enabled;
  }

  getAutoSync(): boolean {
    return this.autoSync;
  }

  private writeToBrowserClipboard(items: ClipboardItem[]): void {
    const clipboardItems: ClipboardItem[] = [];
    for (const item of items) {
      const blob = new Blob([item.data], { type: item.mime });
      clipboardItems.push(new ClipboardItem({ [item.mime]: blob }));
    }
    navigator.clipboard.write(clipboardItems).catch((err) => {
      console.debug('[ClipboardSync] write clipboard failed', err);
    });
  }

  private waitForAck(seq: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        console.debug('[ClipboardSync] Ack timeout for seq', seq);
        resolve();
      }, 300);

      // Listen for ClipboardAck message from agent
      window.addEventListener('clipboardack', (event) => {
        if ((event as CustomEvent).detail === seq) {
          clearTimeout(timer);
          resolve();
        }
      });

      window.addEventListener('unload', () => {
        clearTimeout(timer);
      });
    });
  }
}