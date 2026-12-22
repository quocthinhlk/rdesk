// The Mac's screen: plays the video, turns mouse, wheel and keyboard into InputEvents, draws the
// Mac's pointer locally and keeps the clipboard in step (text only).
import {
  type EncodedInput,
  InputEncoder,
  modifierBits,
  pointerButton,
  type RemoteSession,
  swapCtrlCmd,
  videoPoint,
  wheelPixels,
} from '@rdesk/session-core';
import { type ReactNode, useEffect, useRef } from 'react';
import { t } from '../strings/index.ts';
import { cursorCss } from './cursor.ts';

/** How long Ctrl+V waits for the browser's paste event before the key goes to the Mac anyway. */
const pasteEventWaitMs = 150;
type Props = {
  session: RemoteSession;
  stream: MediaStream | null;
  swapCtrlCmd: boolean;
  onPicture: (hasPicture: boolean) => void;
  children?: ReactNode;
};

export function RemoteScreen({ session, stream, swapCtrlCmd: swap, onPicture, children }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  // Read by the listeners, which are bound once per session.
  const swapRef = useRef(swap);
  swapRef.current = swap;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    const update = () => onPicture(video.videoWidth > 0);
    video.addEventListener('loadeddata', update);
    video.addEventListener('resize', update);
    update();
    return () => {
      video.removeEventListener('loadeddata', update);
      video.removeEventListener('resize', update);
    };
  }, [stream, onPicture]);

  useEffect(() => {
    const stage = stageRef.current;
    const video = videoRef.current;
    if (!stage || !video) return;
    const enc = new InputEncoder();
    /** Bits of MouseEvent.button values held down inside the picture. */
    let held = 0;

    // --- Ctrl+V: the Mac gets this computer's clipboard first, then the key -----------------------
    // The browser hands the clipboard over in a paste event, which follows the keydown when the
    // keydown is not cancelled. Keys typed meanwhile wait, so that Ctrl is not let go before V.
    let paste: { held: (() => EncodedInput)[]; timer: number; token: number } | null = null;
    let pasteToken = 0;
    const sendKey = (make: () => EncodedInput) => {
      if (paste) paste.held.push(make);
      else session.sendInput(make());
    };
    const finishPaste = (token: number) => {
      if (!paste || paste.token !== token) return;
      window.clearTimeout(paste.timer);
      const held = paste.held;
      paste = null;
      for (const make of held) session.sendInput(make());
    };
    const onPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      if (!paste) return;
      const token = paste.token;
      window.clearTimeout(paste.timer);
      const text = e.clipboardData?.getData('text/plain') ?? '';
      if (text === '') finishPaste(token);
      else void session.sendClipboardText(text).then(() => finishPaste(token));
    };

    // --- the Mac's clipboard, written here while this page has the focus -------------------------
    let unwritten: string | null = null;
    const writeClipboard = () => {
      const text = unwritten;
      if (text === null || !document.hasFocus()) return;
      unwritten = null;
      void navigator.clipboard?.writeText(text).catch(() => {
        unwritten = text;
      });
    };
    const offClipboard = session.on('clipboard', ({ text }) => {
      unwritten = text;
      writeClipboard();
    });

    // --- the Mac's pointer, drawn by the browser so that it moves without delay ------------------
    const cursors = new Map<number, string | null>();
    const offCursor = session.on('cursor', (c) => {
      if (!cursors.has(c.shapeId) && c.png.length > 0) cursors.set(c.shapeId, cursorCss(c));
      const css = cursors.get(c.shapeId);
      if (css === undefined) return;
      stage.style.cursor = !c.visible ? 'none' : (css ?? 'default');
    });

    const point = (e: MouseEvent, clamp: boolean) =>
      videoPoint(e.clientX, e.clientY, video.getBoundingClientRect(), video.videoWidth, video.videoHeight, clamp);

    const onMouseMove = (e: MouseEvent) => {
      if (held === 0 && !stage.contains(e.target as Node)) return;
      const p = point(e, held !== 0);
      if (p) session.sendInput(enc.pointerMove(p));
    };
    const onMouseDown = (e: MouseEvent) => {
      e.preventDefault();
      stage.focus({ preventScroll: true });
      const button = pointerButton(e.button);
      const p = point(e, false);
      if (button === null || !p) return;
      held |= 1 << e.button;
      session.sendInput(enc.pointerButton(button, true, p, Math.max(1, e.detail)));
    };
    const onMouseUp = (e: MouseEvent) => {
      const bit = 1 << e.button;
      const button = pointerButton(e.button);
      if (!(held & bit) || button === null) return;
      held &= ~bit;
      const p = point(e, true);
      if (p) session.sendInput(enc.pointerButton(button, false, p, Math.max(1, e.detail)));
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = point(e, false);
      if (!p) return;
      const { dx, dy } = wheelPixels(e.deltaX, e.deltaY, e.deltaMode, stage.clientHeight);
      session.sendInput(enc.wheel(dx, dy, p));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || !e.code) return;
      // Every key goes to the Mac; the browser must not act on it (Ctrl+W, F5, Tab…). Only Ctrl+V
      // is let through below, for its paste event.
      e.stopPropagation();
      const bits = modifierBits({
        shiftKey: e.shiftKey,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        metaKey: e.metaKey,
        capsLock: e.getModifierState('CapsLock'),
      });
      const k = swapRef.current ? swapCtrlCmd(e.code, bits) : { code: e.code, modifiers: bits };
      const down = e.type === 'keydown';
      const make = () => enc.key(k.code, down, e.repeat, k.modifiers);
      if (down && e.code === 'KeyV' && (e.ctrlKey || e.metaKey) && !e.altKey && !paste) {
        // Let the browser go on to its paste event (see onPaste); the key is sent afterwards.
        pasteToken += 1;
        const token = pasteToken;
        paste = { held: [make], token, timer: window.setTimeout(() => finishPaste(token), pasteEventWaitMs) };
        return;
      }
      e.preventDefault();
      sendKey(make);
    };
    /** Nothing may stay pressed on the Mac once this page stops receiving input (PROTOCOL.md §2.5). */
    const releaseAll = () => {
      held = 0;
      if (paste) finishPaste(paste.token);
      session.sendInput(enc.releaseAll());
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') releaseAll();
    };
    const prevent = (e: Event) => e.preventDefault();

    stage.addEventListener('mousedown', onMouseDown);
    stage.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('contextmenu', prevent);
    stage.addEventListener('keydown', onKey);
    stage.addEventListener('keyup', onKey);
    stage.addEventListener('blur', releaseAll);
    stage.addEventListener('paste', onPaste);
    window.addEventListener('focus', writeClipboard);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', onVisibility);
    stage.focus({ preventScroll: true });
    return () => {
      releaseAll();
      stage.removeEventListener('mousedown', onMouseDown);
      stage.removeEventListener('wheel', onWheel);
      stage.removeEventListener('contextmenu', prevent);
      stage.removeEventListener('keydown', onKey);
      stage.removeEventListener('keyup', onKey);
      stage.removeEventListener('blur', releaseAll);
      stage.removeEventListener('paste', onPaste);
      window.removeEventListener('focus', writeClipboard);
      offClipboard();
      offCursor();
      stage.style.cursor = '';
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [session]);

  return (
    <div
      ref={stageRef}
      role="application"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the remote screen takes keyboard input
      tabIndex={0}
      aria-label={t.session.screenLabel}
      data-testid="remote-screen"
      className="relative min-h-0 flex-1 overflow-hidden bg-black outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        data-testid="remote-video"
        className="pointer-events-none size-full select-none object-contain"
      />
      {children}
    </div>
  );
}
