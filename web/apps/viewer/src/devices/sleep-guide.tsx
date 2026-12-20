import { Button, Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@rdesk/ui';
import { t } from '../strings/index.ts';

export function SleepGuide() {
  const g = t.devices.sleepGuide;
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="link" size="sm" className="h-auto p-0">
          {g.link}
        </Button>
      </SheetTrigger>
      <SheetContent closeLabel={t.common.close}>
        <SheetTitle>{g.title}</SheetTitle>
        <SheetDescription>{g.intro}</SheetDescription>
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">
          {g.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </SheetContent>
    </Sheet>
  );
}
