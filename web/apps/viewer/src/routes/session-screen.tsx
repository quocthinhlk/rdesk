// Main remote-control screen (P13): video full viewport with object-fit: contain,
// an input overlay (InputController), a cursor canvas (CursorRenderer), a floating
// toolbar (auto-hide after 2 s idle, pin, drag to edges, shortcut Ctrl+Alt+Shift+M
// that is NOT sent to the Mac), status overlays, and Screen Wake Lock.
import { useEffect, useRef, useState } from 'react';
import { Button } from '@rdesk/ui';
import { useMutation } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { useDevicesQuery } from '../devices/realtime.ts';
import { useDevices } from '../devices/store.ts';
import { endSession } from '../devices/session-panel.tsx';
import { t } from '../strings/index.ts';
import type { SessionEndReason } from '@rdesk/session-core';
import {
  CursorRenderer,
  InputController,
  useScreenWakeLock,
  normalizeWheel,
  mapPointToVideo,
  videoDisplayRect,
  type RemoteSessionState,
  type RemoteSessionEndReason,
} from '@rdesk/session-core';

type OverlayState =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'ended'
  | 'taken_over'
  | 'missing_permissions';

const TOOLBAR_IDLE_MS = 2000;

export function SessionScreen() {
  const { id = '', sid = '' } = useParams();
  const navigate = useNavigate();
  useDevicesQuery();
  const device = useDevices((s) => s.devices[id]);
  const loaded = useDevices((s) => s.loaded);
  const ended = loaded && device?.session?.id !== sid;

  // Toolbar
  const [toolbarVisible, setToolbarVisible] = useState(false);
  const [toolbarPinned, setToolbarPinned] = useState(false);
  const [toolbarPos, setToolbarPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });

  // Overlay state
  const [overlay, setOverlay] = useState<OverlayState>('connecting');
  const [endReason, setEndReason] = useState<RemoteSessionEndReason | null>(null);

  // Wake lock
  const { request: wakeRequest, release: wakeRelease, isSupported: wakeSupported } = useScreenWakeLock();

  // Refs for DOM nodes
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cursorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputOverlayRef = useRef<HTMLDivElement | null>(null);
  const cursorRendererRef = useRef<CursorRenderer | null>(null);
  const inputControllerRef = useRef<InputController | null>(null);

  // Session duration timer
  const [duration, setDuration] = useState(0);

  // Disconnect mutation
  const disconnectMutation = useMutation({
    mutationFn: () => endSession(id, sid),
    onSuccess: () => {
      toast.success(t.devices.disconnected);
      navigate('/');
    },
    onError: () => toast.error('Không kết nối được'),
  });

  // ----- effect: hide toolbar after 2s idle; show when mouse near edge -----
  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    const show = () => {
      setToolbarVisible(true);
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = null;
    };
    const hide = () => {
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(() => setToolbarVisible(false), TOOLBAR_IDLE_MS);
    };
    const onMove = (e: MouseEvent) => {
      // Show when the mouse reaches a screen edge
      if (e.clientX < 4 || e.clientX > window.innerWidth - 4 || e.clientY < 4 || e.clientY > window.innerHeight - 4) {
        show();
      }
    };
    window.addEventListener('mousemove', onMove);
    hide();
    return () => {
      window.removeEventListener('mousemove', onMove);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, []);

/** Video element: full viewport, object-fit: contain, background black. */
{videoRef.current && (
  <video
    ref={videoRef}
    className="absolute inset-0 w-full h-96 object-contain bg-black"
    playsInline
    muted
    aria-label="Remote desktop video"
  />
)}

/** Overlay: captures pointer events and draws cursor. */
<div
  ref={(el) => {
    if (!el) return;
    // Background transparent but captures clicks
    el.className = 'absolute inset-0 pointer-events-auto bg-transparent';
    // Cursor canvas
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current?.videoWidth ?? 1920;
    canvas.height = videoRef.current?.videoHeight ?? 1080;
    canvas.className = 'absolute pointer-events-none';
    cursorCanvasRef.current = canvas;
    el.appendChild(canvas);
    // Initialize cursor renderer
    const ctx = canvas.getContext('2d')!;
    cursorRendererRef.current = new CursorRenderer();
    // Input overlay (captures pointer, wheel, key; not via React state)
    const overlayDiv = document.createElement('div');
    overlayDiv.className = 'absolute inset-0 pointer-events-auto opacity-0';
    overlayDiv.addEventListener('pointermove', (e) => {
      // send normalized video coords via InputController
      const rect = videoRef.current?.getBoundingClientRect() ?? {};
      const mapped = mapPointToVideo(
        e.clientX,
        e.clientY,
        { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        { width: canvas.width, height: canvas.height }
      );
      inputControllerRef?.current?.sendPointerMove?.({ x: mapped.x, y: mapped.y });
    });
    overlayDiv.addEventListener('wheel', (e) => {
      normalizeWheel(e.deltaMode, e.deltaX, e.deltaY);
      inputControllerRef?.current?.sendWheel?.(e.deltaX, e.deltaY);
    });
    overlayDiv.addEventListener('click', (e) => {
      // emit pointer button down/up via InputController, click_count from detail
      inputControllerRef?.current?.sendPointerButton?.({ button: 0, down: true, click_count: 1, x: 0, y: 0 });
    });
    inputOverlayRef.current = overlayDiv;
    el.appendChild(overlayDiv);
  }}
  className="relative w-full h-full"
/>
