import type { AdminUser } from '@rdesk/api-client';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
} from '@rdesk/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { KeyRound, LoaderCircle, Lock, LockOpen, MoreHorizontal, ShieldOff, Trash2, UserPlus } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '../components/confirm-dialog.tsx';
import { Field } from '../components/field.tsx';
import { FormAlert } from '../layout/auth-layout.tsx';
import { api, errorMessage, isApiError } from '../lib/api.ts';
import { formatDateTime } from '../lib/format.ts';
import { minPasswordLength } from '../lib/password.ts';
import { queryClient, queryKeys } from '../lib/query.ts';
import { t } from '../strings/index.ts';

const usernamePattern = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;

async function fetchUsers(): Promise<AdminUser[]> {
  const { data } = await api.GET('/v1/admin/users');
  return data ?? [];
}

type Action = { kind: 'password' | 'totp' | 'disable' | 'delete'; user: AdminUser };

/** Account management for the platform administrator (ADR-0015). */
export function AdminPage() {
  const users = useQuery({ queryKey: queryKeys.adminUsers, queryFn: fetchUsers, staleTime: 0 });
  const [action, setAction] = useState<Action | null>(null);
  const [tempPassword, setTempPassword] = useState('');

  const run = useMutation({
    mutationFn: async (a: Action | { kind: 'enable'; user: AdminUser }) => {
      const path = { params: { path: { id: a.user.id } } };
      switch (a.kind) {
        case 'password':
          await api.POST('/v1/admin/users/{id}/password', { ...path, body: { password: tempPassword } });
          break;
        case 'totp':
          await api.POST('/v1/admin/users/{id}/totp/reset', path);
          break;
        case 'disable':
          await api.POST('/v1/admin/users/{id}/disable', path);
          break;
        case 'enable':
          await api.POST('/v1/admin/users/{id}/enable', path);
          break;
        case 'delete':
          await api.DELETE('/v1/admin/users/{id}', path);
          break;
      }
    },
    onSuccess: () => {
      toast.success(t.admin.done);
      setAction(null);
      setTempPassword('');
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminUsers });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const name = action?.user.username ?? '';
  const dialog =
    action?.kind === 'totp'
      ? {
          title: t.admin.resetTotpTitle(name),
          body: t.admin.resetTotpBody,
          label: t.admin.resetTotp,
          destructive: false,
        }
      : action?.kind === 'disable'
        ? { title: t.admin.disableTitle(name), body: t.admin.disableBody, label: t.admin.disable, destructive: true }
        : action?.kind === 'delete'
          ? { title: t.admin.deleteTitle(name), body: t.admin.deleteBody, label: t.admin.delete, destructive: true }
          : {
              title: t.admin.resetPasswordTitle(name),
              body: t.admin.resetPasswordHint,
              label: t.admin.resetPassword,
              destructive: false,
            };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold tracking-tight">{t.admin.title}</h1>
      <CreateUserCard />

      {users.isPending && (
        <div className="flex justify-center py-8" role="status">
          <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-hidden />
          <span className="sr-only">{t.common.loading}</span>
        </div>
      )}
      {users.isError && (
        <div className="flex flex-col items-center gap-3 py-8 text-center" role="alert">
          <p className="text-muted-foreground">{t.admin.loadFailed}</p>
          <Button variant="outline" onClick={() => users.refetch()}>
            {t.common.retry}
          </Button>
        </div>
      )}
      {users.data && (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm" data-testid="users-table">
            <thead className="bg-muted/50 text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">{t.admin.colUser}</th>
                <th className="px-3 py-2 font-medium">{t.admin.colStatus}</th>
                <th className="px-3 py-2 font-medium">{t.admin.colLastLogin}</th>
                <th className="px-3 py-2">
                  <span className="sr-only">{t.admin.actions}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {users.data.map((u) => (
                <tr key={u.id} className="border-t" data-testid="user-row" data-username={u.username}>
                  <td className="px-3 py-2">
                    <div className="font-medium">{u.username}</div>
                    {u.email && <div className="text-xs text-muted-foreground">{u.email}</div>}
                  </td>
                  <td className="px-3 py-2">
                    <UserBadges user={u} />
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {u.last_login_at ? formatDateTime(new Date(u.last_login_at)) : t.admin.neverLoggedIn}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {!u.is_platform_admin && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label={`${t.admin.actions}: ${u.username}`}>
                            <MoreHorizontal aria-hidden />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => setAction({ kind: 'password', user: u })}>
                            <KeyRound aria-hidden />
                            {t.admin.resetPassword}
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => setAction({ kind: 'totp', user: u })}>
                            <ShieldOff aria-hidden />
                            {t.admin.resetTotp}
                          </DropdownMenuItem>
                          {u.disabled ? (
                            <DropdownMenuItem onSelect={() => run.mutate({ kind: 'enable', user: u })}>
                              <LockOpen aria-hidden />
                              {t.admin.enable}
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onSelect={() => setAction({ kind: 'disable', user: u })}>
                              <Lock aria-hidden />
                              {t.admin.disable}
                            </DropdownMenuItem>
                          )}
                          {u.locked && !u.disabled && (
                            <DropdownMenuItem onSelect={() => run.mutate({ kind: 'enable', user: u })}>
                              <LockOpen aria-hidden />
                              {t.admin.enable}
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onSelect={() => setAction({ kind: 'delete', user: u })}
                          >
                            <Trash2 aria-hidden />
                            {t.admin.delete}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={action !== null}
        onOpenChange={(open) => {
          if (!open) {
            setAction(null);
            setTempPassword('');
          }
        }}
        title={dialog.title}
        body={dialog.body}
        confirmLabel={dialog.label}
        destructive={dialog.destructive}
        busy={run.isPending}
        onConfirm={() => {
          if (!action) return;
          if (action.kind === 'password' && tempPassword.length < minPasswordLength) {
            toast.error(t.password.tooShort(minPasswordLength));
            return;
          }
          run.mutate(action);
        }}
      >
        {action?.kind === 'password' && (
          <Field id="temp-password" label={t.admin.password}>
            <Input
              id="temp-password"
              type="text"
              autoComplete="off"
              value={tempPassword}
              onChange={(e) => setTempPassword(e.target.value)}
            />
          </Field>
        )}
      </ConfirmDialog>
    </div>
  );
}

function UserBadges({ user }: { user: AdminUser }) {
  const badges: { label: string; variant: 'default' | 'destructive' | 'warning' | 'muted' | 'success' }[] = [];
  if (user.is_platform_admin) badges.push({ label: t.admin.badge.admin, variant: 'default' });
  if (user.disabled) badges.push({ label: t.admin.badge.disabled, variant: 'destructive' });
  if (user.locked) badges.push({ label: t.admin.badge.locked, variant: 'warning' });
  if (!user.totp_enabled) badges.push({ label: t.admin.badge.noTotp, variant: 'muted' });
  if (user.must_change_password) badges.push({ label: t.admin.badge.mustChange, variant: 'muted' });
  if (badges.length === 0) badges.push({ label: t.admin.badge.active, variant: 'success' });
  return (
    <div className="flex flex-wrap gap-1">
      {badges.map((b) => (
        <Badge key={b.label} variant={b.variant}>
          {b.label}
        </Badge>
      ))}
    </div>
  );
}

function CreateUserCard() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: async () => {
      const { data } = await api.POST('/v1/admin/users', {
        body: { username: username.trim(), password, ...(email.trim() ? { email: email.trim() } : {}) },
      });
      return data;
    },
    onSuccess: (data) => {
      toast.success(t.admin.created(data?.username ?? username));
      setUsername('');
      setEmail('');
      setPassword('');
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminUsers });
    },
    onError: (err) => setError(isApiError(err, 'username_taken') ? t.admin.taken : errorMessage(err)),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (create.isPending) return;
    if (!usernamePattern.test(username.trim())) return setError(t.admin.usernameHint);
    if (password.length < minPasswordLength) return setError(t.password.tooShort(minPasswordLength));
    setError(null);
    create.mutate();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <UserPlus className="size-4" aria-hidden />
          {t.admin.create}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
          {error && <FormAlert>{error}</FormAlert>}
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="new-username" label={t.admin.username} hint={t.admin.usernameHint}>
              <Input
                id="new-username"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </Field>
            <Field id="new-email" label={t.admin.email}>
              <Input
                id="new-email"
                type="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field id="new-password" label={t.admin.password} hint={t.admin.passwordHint}>
              <Input
                id="new-password"
                type="text"
                autoComplete="off"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
          </div>
          <Button type="submit" className="self-start" disabled={create.isPending || !username || !password}>
            {create.isPending && <LoaderCircle className="animate-spin" aria-hidden />}
            {create.isPending ? t.admin.creating : t.admin.create}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
