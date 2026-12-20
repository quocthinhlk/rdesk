import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@rdesk/ui';
import { Laptop } from 'lucide-react';
import { t } from '../strings/index.ts';

export function EmptyState() {
  const e = t.devices.empty;
  return (
    <Card data-testid="devices-empty" className="items-center text-center">
      <CardHeader className="items-center">
        <span className="mb-2 flex size-12 items-center justify-center rounded-full bg-secondary" aria-hidden>
          <Laptop className="size-6 text-muted-foreground" />
        </span>
        <CardTitle>{e.title}</CardTitle>
        <CardDescription>{e.intro}</CardDescription>
      </CardHeader>
      <CardContent className="w-full max-w-lg text-left">
        <ol className="flex list-decimal flex-col gap-3 pl-5 text-sm">
          <li>
            {e.step1}
            <pre className="mt-2 overflow-x-auto rounded-md bg-muted px-3 py-2 font-mono text-xs">
              <code>{e.step1Command}</code>
            </pre>
          </li>
          <li>{e.step2}</li>
          <li>{e.step3}</li>
        </ol>
      </CardContent>
    </Card>
  );
}
