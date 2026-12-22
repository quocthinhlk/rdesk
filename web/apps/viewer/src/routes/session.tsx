import { SessionEndReason } from '@rdesk/proto';
import type { NetworkStats } from '@rdesk/session-core';
import { Badge, Button, cn, Switch, Tooltip, TooltipContent, TooltipTrigger } from '@rdesk/ui';
import { useMutation } from '@tanstack/react-query';
import { LoaderCircle, Maximize, Minimize, MonitorX, Unplug } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { NativeSelect } from '../components/select.tsx';
import { useDevicesQuery } from '../devices/realtime.ts';
import { endSession } from '../devices/session-panel.tsx';
import { errorMessage } from '../lib/api.ts';
import {
  type QualityName,
  qualityPresets,
  storedQuality,
  storedSwapCtrlCmd,
  storeQuality,
  storeSwapCtrlCmd,
} from '../session/prefs.ts';
import { RemoteScreen } from '../session/remote-screen.tsx';
import { useRemoteSession } from '../session/use-remote-session.ts';
import { t } from '../strings/index.ts';

type KeyboardLock = { lock?: (codes?: string[]) => Promise<void>; unlock?: () => void };

function keyboard(): KeyboardLock | undefined {
  return (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard;
}

function endReasonText(reason: SessionEndReason | null): string {
  if (reason === null) return t.session.ended;
  return t.session.endReason[SessionEndReason[reason]] ?? t.session.endReason.ERROR ?? t.session.ended;
}

/** The control screen of one session: the Mac's video, input, quality and Disconnect. */
export function SessionPage() {
  const { id = '', sid = '' } = useParams();
  const navigate = useNavigate();
  useDevicesQuery();
  const view = useRemoteSession(id, sid);
  const [quality, setQuality] = useState<QualityName>(storedQuality);
  const [swap, setSwap] = useState(storedSwapCtrlCmd);
  const [hasPicture, setHasPicture] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const [network, setNetwork] = useState<NetworkStats | null>(null);

  useEffect(() => {
    view.session.setQuality(qualityPresets[quality]);
  }, [quality, view.session]);

  // The media path, round trip and bitrate, every two seconds while connected.
  useEffect(() => {
    if (view.state !== 'connected') {
      setNetwork(null);
      return;
    }
    let live = true;
    const sample = () =>
      void view.session
        .networkStats()
        .then((n) => live && setNetwork(n))
        .catch(() => {});
    sample();
    const timer = window.setInterval(sample, 2000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [view.state, view.session]);

  useEffect(() => {
    const onChange = () => {
      const on = document.fullscreenElement === frameRef.current && frameRef.current !== null;
      setFullscreen(on);
      // In full screen, Chrome and Edge can pass shortcuts such as Alt+Tab and Esc to the page.
      if (on)
        void keyboard()
          ?.lock?.()
          .catch(() => {});
      else keyboard()?.unlock?.();
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const disconnect = useMutation({
    mutationFn: () => endSession(id, sid),
    onSuccess: () => {
      toast.success(t.devices.disconnected);
      navigate('/devices');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const onPicture = useCallback((v: boolean) => setHasPicture(v), []);
  const ended = view.state === 'ended';

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void frameRef.current?.requestFullscreen().catch(() => {});
  }

  let overlay: string | null = null;
  if (view.state === 'waiting') overlay = t.session.state.waiting;
  else if (view.state === 'connecting') overlay = t.session.state.connecting;
  else if (view.state === 'reconnecting') overlay = t.session.state.reconnecting;
  else if (view.state === 'connected' && !hasPicture) overlay = t.session.state.noPicture;

  const stats = view.stats;
  return (
    <div ref={frameRef} className="flex h-[calc(100dvh-3.5rem)] flex-col bg-background">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2 text-sm">
        <Badge
          variant={view.state === 'connected' ? 'success' : ended ? 'muted' : 'warning'}
          data-testid="session-state"
        >
          {view.state === 'connected'
            ? t.devices.session.state.active
            : ended
              ? t.devices.session.state.ended
              : t.devices.session.state.connecting}
        </Badge>
        {stats && view.state === 'connected' && (
          <span className="text-muted-foreground tabular-nums" data-testid="session-stats">
            {t.session.stats(stats.width, stats.height, stats.captureFps)}
          </span>
        )}
        {network && view.state === 'connected' && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                className={cn(
                  'tabular-nums',
                  network.path === 'direct' ? 'text-muted-foreground' : 'text-amber-600 dark:text-amber-500',
                )}
                data-testid="session-network"
              >
                {t.session.network(t.session.path[network.path], network.rttMs, network.receiveKbps)}
              </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">{t.session.networkHint}</TooltipContent>
          </Tooltip>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="session-quality" className="text-muted-foreground">
              {t.session.quality}
            </label>
            <NativeSelect
              id="session-quality"
              className="h-8 w-32"
              value={quality}
              disabled={ended}
              onChange={(e) => {
                const q = e.target.value as QualityName;
                setQuality(q);
                storeQuality(q);
              }}
            >
              {(Object.keys(qualityPresets) as QualityName[]).map((q) => (
                <option key={q} value={q}>
                  {t.settings.qualityPreset[q]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center gap-2">
                <Switch
                  id="session-swap"
                  checked={swap}
                  onCheckedChange={(on) => {
                    setSwap(on);
                    storeSwapCtrlCmd(on);
                  }}
                />
                <label htmlFor="session-swap">{t.session.swapCtrlCmd}</label>
              </div>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">{t.session.swapHint}</TooltipContent>
          </Tooltip>
          <Button variant="outline" size="sm" onClick={toggleFullscreen} disabled={ended}>
            {fullscreen ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
            {fullscreen ? t.session.exitFullscreen : t.session.fullscreen}
          </Button>
          {!ended && (
            <Button variant="destructive" size="sm" onClick={() => disconnect.mutate()} disabled={disconnect.isPending}>
              {disconnect.isPending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Unplug aria-hidden />}
              {t.session.disconnect}
            </Button>
          )}
        </div>
      </div>
      <RemoteScreen session={view.session} stream={view.stream} swapCtrlCmd={swap} onPicture={onPicture}>
        {(overlay || ended) && (
          <div
            className={cn(
              'absolute inset-0 flex flex-col items-center justify-center gap-4 text-center text-white',
              ended ? 'bg-black/85' : 'bg-black/60',
            )}
            data-testid="session-overlay"
          >
            {ended ? (
              <>
                <MonitorX className="size-10 opacity-70" aria-hidden />
                <p data-testid="session-ended">{endReasonText(view.endReason)}</p>
                <Button variant="secondary" asChild>
                  <Link to="/devices">{t.header.backToDevices}</Link>
                </Button>
              </>
            ) : (
              <>
                <LoaderCircle className="size-8 animate-spin opacity-80" aria-hidden />
                <p>{overlay}</p>
              </>
            )}
          </div>
        )}
      </RemoteScreen>
      {!ended && (
        <p className="border-t px-4 py-1.5 text-xs text-muted-foreground" data-testid="session-hint">
          {t.session.focusHint}
        </p>
      )}
    </div>
  );
}
