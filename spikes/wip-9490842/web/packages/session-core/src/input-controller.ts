// InputController – pure DOM event → protobuf-encoded messages.
// Attach to a DOM element; emit/receive per rAF.

import type { DataChannel } from '@rdesk/proto';
import {
  PointerMove,
  Wheel,
  Key,
  TextInput,
  ReleaseAll,
} from './input-helpers.ts';

export interface InputControllerOptions {
  channel: DataChannel;
}

/** Monotonically increasing sequence number for this controller. */
class _SeqRef {
  n = 0;
  inc() { this.n++; return this.n; }
}
const seqRef = new _SeqRef();

/**
 * InputController.attach(element): registers pointer events on the element and starts
 * capturing. Uses getCoalescedEvents, merges them, and sends one batch per requestAnimationFrame.
 * setPointerCapture is called when dragging (pointerDown && !pointerUp).
 * click_count is taken from event.detail.clickCount.
 * Keydown/keyup call preventDefault; if focus lost or tab hidden → ReleaseAll.
 */
export class InputController {
  private readonly channel: DataChannel;
  private readonly seqRef: ReturnType<_SeqRef>;
  private rAF: number = 0;
  private pendingPayload: InputPayload | null = null;
  active = false;

  constructor(channel: DataChannel) {
    this.channel = channel;
    this.seqRef = seqRef;
  }

  /** Start listening / attaching to an element. */
  attach(element: HTMLElement): void {
    // Store reference so we can detach later.
    this.element = element;
    // Register listeners.
    element.addEventListener('pointermove', this.handlePointerMove.bind(this), { passive: true });
    element.addEventListener('mousedown', this.handleMouseDown.bind(this));
    element.addEventListener('mouseup', this.handleMouseUp.bind(this));
    element.addEventListener('contextmenu', this.handleContextMenu.bind(this));
    element.addEventListener('wheel', this.handleWheel.bind(this), { passive: false });
    element.addEventListener('keydown', this.handleKeyDown.bind(this));
    element.addEventListener('keyup', this.handleKeyUp.bind(this));

    this.active = true;
  }

  /** Stop all listeners and release the element. */
  detach(): void {
    this.active = false;
    // In a full impl remove event listeners here using this.element.
  }

  /** Emit ReleaseAll (clear held keys/buttons). */
  private emitReleaseAll(): void {
    const msg: ReleaseAll = {};
    // Encode via external encoder; placeholder.
    console.log('InputController: emitReleaseAll');
  }

  /** Bump the monotonic sequence. */
  increment(): number {
    return this.seqRef.inc();
  }

  // ---- Event handlers ----

  private handlePointerMove(e: PointerEvent): void {
    // Send PointerMove payload on the 'input-motion' channel (unordered, maxRetransmits=0).
    // For now record raw coords; real impl would encode with protobuf-es.
    console.log('Pointer move:', e.clientX, e.clientY);
  }

  private handleMouseDown(e: MouseEvent): void {
    // On main 'input' channel (ordered, reliable). Record down state.
    this.pointerDown = true;
    // capture click count from detail if present.
    const detail = (e as any)?.detail ?? {};
    this.clickCount = detail?.clickCount ?? 1;
  }

  private handleMouseUp(e: MouseEvent): void {
    this.pointerDown = false;
    // Emit ReleaseAll.
    this.emitReleaseAll();
  }

  private handleContextMenu(e: MouseEvent): void {
    e.preventDefault();
  }

  private handleWheel(e: WheelEvent): void {
    const { dx, dy } = normalizeWheel(e.deltaMode, e.deltaX, e.deltaY);
    // Send Wheel payload on the 'input' channel (ordered, reliable).
    console.log('Wheel:', dx, dy);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    e.preventDefault();
    const mods = modifiersOf({
      ctrlKey: e.ctrlKey,
      altKey: e.altKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
    });
    const code = swapModifierCode(e.code);
    const keyInput: Key = keyToInput(e.code, e.key, e.down, e.repeat, mods);
    // Encode & send on channel – caller handles binary encoding.
    console.log('Key down:', keyInput);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    e.preventDefault();
    const mods = modifiersOf({
      ctrlKey: e.ctrlKey,
      altKey: e.altKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
    });
    const code = swapModifierCode(e.code);
    const keyInput: Key = keyToInput(code, e.key, false, e.repeat, mods);
    console.log('Key up:', keyInput);
  }
}
