// Category colors, icons and tags shared by the public pages.
import { cn } from '@rdesk/ui';
import { BrainCircuit, CodeXml, Megaphone, Server } from 'lucide-react';
import { type CategoryId, categoryOf } from './catalog.ts';

const categoryStyle: Record<CategoryId, { icon: typeof Megaphone; tone: string }> = {
  marketing: { icon: Megaphone, tone: 'bg-rose-400/10 text-rose-300' },
  ai: { icon: BrainCircuit, tone: 'bg-violet-400/10 text-violet-300' },
  web: { icon: CodeXml, tone: 'bg-sky-400/10 text-sky-300' },
  tech: { icon: Server, tone: 'bg-emerald-400/10 text-emerald-300' },
};

export function CategoryIcon({ id, className }: { id: CategoryId; className?: string }) {
  const { icon: Icon, tone } = categoryStyle[id];
  return (
    <span className={cn('flex size-11 items-center justify-center rounded-lg', tone, className)}>
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

export function CategoryTag({ id }: { id: CategoryId }) {
  return (
    <span
      className={cn('rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider', categoryStyle[id].tone)}
    >
      {categoryOf(id).name}
    </span>
  );
}
