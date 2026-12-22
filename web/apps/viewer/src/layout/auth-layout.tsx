import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@rdesk/ui';
import { MonitorSmartphone } from 'lucide-react';
import type { ReactNode } from 'react';
import { t } from '../strings/index.ts';

/** A centred card for sign-in pages; `brand` shows the RDesk name above it. */
export function AuthLayout({
  title,
  subtitle,
  brand = true,
  children,
}: {
  title: string;
  subtitle?: string;
  brand?: boolean;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-4">
      {brand && (
        <div className="flex items-center gap-2 text-lg font-semibold">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <MonitorSmartphone className="size-4" aria-hidden />
          </span>
          {t.appName}
        </div>
      )}
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">{title}</CardTitle>
          {subtitle && <CardDescription>{subtitle}</CardDescription>}
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </main>
  );
}

export function FormAlert({
  id,
  children,
  tone = 'error',
}: {
  id?: string;
  children: ReactNode;
  tone?: 'error' | 'info';
}) {
  return (
    <p
      id={id}
      role={tone === 'error' ? 'alert' : 'status'}
      className={
        tone === 'error'
          ? 'rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive'
          : 'rounded-md border bg-muted px-3 py-2 text-sm text-muted-foreground'
      }
    >
      {children}
    </p>
  );
}
