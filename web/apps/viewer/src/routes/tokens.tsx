import type { AccessToken, TokenDuration } from '@rdesk/api-client';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from '@rdesk/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { KeyRound, LoaderCircle } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '../components/confirm-dialog.tsx';
import { CopyButton } from '../components/copy-button.tsx';
import { Field } from '../components/field.tsx';
import { NativeSelect } from '../components/select.tsx';
import { api, errorMessage } from '../lib/api.ts';
import { formatDateTime } from '../lib/format.ts';
import { queryClient, queryKeys } from '../lib/query.ts';
import { t } from '../strings/index.ts';

const durations: TokenDuration[] = ['1h', '1d', '7d', '30d', '90d', '180d', '1y', 'never'];

const statusVariant: Record<AccessToken['status'], 'success' | 'muted' | 'warning' | 'destructive'> = {
  active: 'success',
  unused: 'muted',
  expired: 'warning',
  revoked: 'destructive',
};

async function fetchTokens(): Promise<AccessToken[]> {
  const { data } = await api.GET('/v1/tokens');
  return data ?? [];
}

/** Access tokens: one per Mac, with a lifetime that bounds the Mac's access (ADR-0016). */
export function TokensPage() {
  const tokens = useQuery({ queryKey: queryKeys.tokens, queryFn: fetchTokens, staleTime: 0 });
  const [created, setCreated] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<AccessToken | null>(null);

  const revoke = useMutation({
    mutationFn: async (id: string) => {
      await api.DELETE('/v1/tokens/{id}', { params: { path: { id } } });
    },
    onSuccess: () => {
      toast.success(t.tokens.revoked);
      setRevoking(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.tokens });
      void queryClient.invalidateQueries({ queryKey: queryKeys.devices });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">{t.tokens.title}</h1>
        <p className="text-sm text-muted-foreground">{t.tokens.intro}</p>
      </div>

      <CreateTokenCard onCreated={setCreated} />

      {tokens.isPending && (
        <div className="flex justify-center py-8" role="status">
          <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-hidden />
          <span className="sr-only">{t.common.loading}</span>
        </div>
      )}
      {tokens.isError && (
        <div className="flex flex-col items-center gap-3 py-8 text-center" role="alert">
          <p className="text-muted-foreground">{t.tokens.loadFailed}</p>
          <Button variant="outline" onClick={() => tokens.refetch()}>
            {t.common.retry}
          </Button>
        </div>
      )}
      {tokens.data?.length === 0 && <p className="py-6 text-center text-muted-foreground">{t.tokens.empty}</p>}
      {tokens.data && tokens.data.length > 0 && (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm" data-testid="tokens-table">
            <thead className="bg-muted/50 text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">{t.tokens.colLabel}</th>
                <th className="px-3 py-2 font-medium">{t.tokens.colDevice}</th>
                <th className="px-3 py-2 font-medium">{t.tokens.colExpires}</th>
                <th className="px-3 py-2 font-medium">{t.tokens.colStatus}</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {tokens.data.map((tok) => (
                <tr key={tok.id} className="border-t" data-testid="token-row">
                  <td className="px-3 py-2">
                    <div className="font-medium">{tok.label || '—'}</div>
                    <div className="text-xs text-muted-foreground">{formatDateTime(new Date(tok.created_at))}</div>
                  </td>
                  <td className="px-3 py-2">{tok.device?.name ?? t.tokens.noDevice}</td>
                  <td className="px-3 py-2">
                    {tok.expires_at ? formatDateTime(new Date(tok.expires_at)) : t.tokens.never}
                  </td>
                  <td className="px-3 py-2">
                    <Badge variant={statusVariant[tok.status]}>{t.tokens.status[tok.status]}</Badge>
                  </td>
                  <td className="px-3 py-2 text-right">
                    {tok.status !== 'revoked' && (
                      <Button variant="ghost" size="sm" onClick={() => setRevoking(tok)}>
                        {t.tokens.revoke}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={revoking !== null}
        onOpenChange={(open) => !open && setRevoking(null)}
        title={t.tokens.revokeTitle}
        body={t.tokens.revokeBody(revoking?.device?.name ?? null)}
        confirmLabel={t.tokens.revoke}
        destructive
        busy={revoke.isPending}
        onConfirm={() => revoking && revoke.mutate(revoking.id)}
      />

      <Dialog open={created !== null} onOpenChange={(open) => !open && setCreated(null)}>
        <DialogContent closeLabel={t.common.close}>
          <DialogHeader>
            <DialogTitle>{t.tokens.createdTitle}</DialogTitle>
            <DialogDescription>{t.tokens.createdHint}</DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <code className="flex-1 break-all rounded-md bg-muted px-2 py-2 font-mono text-sm" data-testid="new-token">
              {created}
            </code>
            {created && <CopyButton text={created} />}
          </div>
          <DialogFooter>
            <Button onClick={() => setCreated(null)}>{t.tokens.done}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CreateTokenCard({ onCreated }: { onCreated: (token: string) => void }) {
  const [label, setLabel] = useState('');
  const [duration, setDuration] = useState<TokenDuration>('30d');
  const create = useMutation({
    mutationFn: async () => {
      const { data } = await api.POST('/v1/tokens', {
        body: { duration, ...(label.trim() ? { label: label.trim() } : {}) },
      });
      return data;
    },
    onSuccess: (data) => {
      setLabel('');
      void queryClient.invalidateQueries({ queryKey: queryKeys.tokens });
      if (data) onCreated(data.token);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!create.isPending) create.mutate();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="size-4" aria-hidden />
          {t.tokens.create}
        </CardTitle>
        <CardDescription className="sr-only">{t.tokens.intro}</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="grid gap-4 sm:grid-cols-[1fr_12rem_auto] sm:items-end" onSubmit={onSubmit}>
          <Field id="token-label" label={t.tokens.label}>
            <Input
              id="token-label"
              maxLength={100}
              placeholder={t.tokens.labelPlaceholder}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </Field>
          <Field id="token-duration" label={t.tokens.duration}>
            <NativeSelect
              id="token-duration"
              value={duration}
              onChange={(e) => setDuration(e.target.value as TokenDuration)}
            >
              {durations.map((d) => (
                <option key={d} value={d}>
                  {t.tokens.durations[d]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending && <LoaderCircle className="animate-spin" aria-hidden />}
            {create.isPending ? t.tokens.creating : t.tokens.create}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
