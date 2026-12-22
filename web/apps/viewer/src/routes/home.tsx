// The public landing page of selflearning.tech: learning tracks, today's technology headlines and a
// small checklist. Signed-in accounts never see it (RedirectIfSignedIn); nothing on it links to the
// remote-control app.
import type { NewsItem } from '@rdesk/api-client';
import { cn } from '@rdesk/ui';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { api } from '../lib/api.ts';
import { formatClock, relativeTime } from '../lib/format.ts';
import { queryKeys } from '../lib/query.ts';
import { useDocumentTitle } from '../lib/use-title.ts';
import { t } from '../strings/index.ts';

const L = t.landing;

type Tab = 'all' | NewsItem['source'];
const pageSize = 10;
const tabs: Tab[] = ['all', 'hackernews', 'devto'];

type Area = keyof typeof L.trackFilters;
const areas = Object.keys(L.trackFilters) as Area[];

async function fetchNews() {
  const { data } = await api.GET('/v1/news');
  return data ?? { items: [] };
}

function useNews() {
  return useQuery({ queryKey: queryKeys.news, queryFn: fetchNews, refetchInterval: 5 * 60_000 });
}

export function HomePage() {
  useDocumentTitle(L.title);
  return (
    <div className="min-h-dvh bg-[#0b0d12] text-slate-100 antialiased">
      <Header />
      <main>
        <Hero />
        <Stats />
        <Tracks />
        <Today />
        <Method />
      </main>
      <Footer />
    </div>
  );
}

function Shell({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mx-auto w-full max-w-6xl px-5 sm:px-8', className)}>{children}</div>;
}

function Wordmark() {
  return (
    <span className="font-mono text-[15px] font-semibold tracking-tight">
      {L.site}
      <span className="text-sky-400">{L.tld}</span>
    </span>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-[#0b0d12]/85 backdrop-blur">
      <Shell className="flex h-16 items-center justify-between gap-6">
        <a href="#top" aria-label={L.title}>
          <Wordmark />
        </a>
        <nav aria-label="Sections" className="hidden items-center gap-8 text-sm text-slate-400 md:flex">
          <a href="#tracks" className="transition-colors hover:text-slate-100">
            {L.nav.tracks}
          </a>
          <a href="#today" className="transition-colors hover:text-slate-100">
            {L.nav.today}
          </a>
          <a href="#checklist" className="transition-colors hover:text-slate-100">
            {L.nav.checklist}
          </a>
        </nav>
        <a
          href="#tracks"
          className="rounded-md bg-sky-400 px-3.5 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300"
        >
          {L.start}
        </a>
      </Shell>
    </header>
  );
}

function Hero() {
  return (
    <section id="top" className="border-b border-white/[0.06]">
      <Shell className="grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="inline-flex rounded-full border border-sky-400/30 bg-sky-400/[0.06] px-3 py-1 text-xs font-medium tracking-wide text-sky-300">
            {L.eyebrow}
          </p>
          <h1 className="mt-6 text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">
            {L.headline[0]} <span className="text-sky-400">{L.headline[1]}</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-400">{L.lead}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <a
              href="#tracks"
              className="inline-flex items-center gap-2 rounded-md bg-sky-400 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300"
            >
              {L.browseTracks}
              <ArrowRight className="size-4" aria-hidden />
            </a>
            <a
              href="#today"
              className="inline-flex items-center rounded-md border border-white/10 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-white/20 hover:bg-white/[0.06]"
            >
              {L.readToday}
            </a>
          </div>
        </div>
        <Terminal />
      </Shell>
    </section>
  );
}

/** A terminal window that prints the first live headlines; the titles are real, not decoration. */
function Terminal() {
  const news = useNews();
  const items = news.data?.items ?? [];
  const first = items.slice(0, 5);
  return (
    <figure
      aria-hidden
      className="overflow-hidden rounded-xl border border-white/10 bg-[#10141c] shadow-2xl shadow-black/40"
    >
      <div className="flex items-center gap-2 border-b border-white/[0.06] bg-white/[0.03] px-4 py-3">
        <span className="size-3 rounded-full bg-[#ff5f57]" />
        <span className="size-3 rounded-full bg-[#febc2e]" />
        <span className="size-3 rounded-full bg-[#28c840]" />
        <span className="ml-3 font-mono text-xs text-slate-500">{L.terminal.title}</span>
      </div>
      <div className="space-y-1.5 px-5 py-5 font-mono text-[13px] leading-relaxed">
        <p>
          <span className="text-emerald-400">$</span> <span className="text-slate-200">{L.terminal.command}</span>
        </p>
        {news.isPending ? (
          <p className="text-slate-500">{L.terminal.loading}</p>
        ) : news.isError ? (
          <p className="text-rose-400">{L.terminal.failed}</p>
        ) : (
          <>
            {first.map((item, i) => (
              <p key={item.url + item.source} className="truncate text-slate-300">
                <span className="text-sky-400">[{String(i + 1).padStart(2, '0')}]</span> {item.title}
              </p>
            ))}
            <p className="pt-1 text-amber-300">✓ {L.terminal.done(items.length)}</p>
          </>
        )}
        <p className="text-slate-500">
          <span className="text-emerald-400">$</span>{' '}
          <span className="inline-block h-4 w-2 animate-pulse bg-slate-400 align-middle" />
        </p>
      </div>
    </figure>
  );
}

function Stats() {
  const news = useNews();
  const stats: [string, string][] = [
    [news.data ? String(news.data.items.length) : '–', L.stats.headlines],
    ['2', L.stats.communities],
    [String(L.tracks.length), L.stats.tracks],
    [L.stats.free, L.stats.price],
  ];
  return (
    <Shell className="py-12">
      <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.02] md:grid-cols-4">
        {stats.map(([value, label]) => (
          <div
            key={label}
            className="border-white/[0.07] px-6 py-7 text-center odd:border-r md:border-r md:last:border-r-0"
          >
            <dt className="sr-only">{label}</dt>
            <dd className="text-3xl font-bold tracking-tight text-white tabular-nums">{value}</dd>
            <dd className="mt-1.5 text-sm text-slate-400">{label}</dd>
          </div>
        ))}
      </dl>
    </Shell>
  );
}

function SectionHeading({ title, lead }: { title: string; lead: string }) {
  return (
    <div className="max-w-2xl">
      <h2 className="text-3xl font-bold tracking-tight text-white sm:text-[2.1rem]">{title}</h2>
      <p className="mt-3 text-base leading-relaxed text-slate-400">{lead}</p>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-full border px-4 py-1.5 text-sm transition-colors',
        active
          ? 'border-sky-400 bg-sky-400 font-semibold text-slate-950'
          : 'border-white/10 text-slate-300 hover:border-white/25 hover:text-white',
      )}
    >
      {children}
    </button>
  );
}

const tagColor: Record<string, string> = {
  frontend: 'bg-sky-400/10 text-sky-300',
  backend: 'bg-violet-400/10 text-violet-300',
  devops: 'bg-emerald-400/10 text-emerald-300',
  data: 'bg-amber-400/10 text-amber-300',
};

function Tracks() {
  const [area, setArea] = useState<Area>('all');
  const shown = L.tracks.filter((track) => area === 'all' || track.area === area);
  return (
    <section id="tracks" className="scroll-mt-16 py-16 sm:py-20">
      <Shell>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading title={L.tracksTitle} lead={L.tracksLead} />
          <fieldset aria-label="Track filter" className="flex flex-wrap gap-2">
            {areas.map((name) => (
              <Chip key={name} active={area === name} onClick={() => setArea(name)}>
                {L.trackFilters[name]}
              </Chip>
            ))}
          </fieldset>
        </div>
        <ul className="mt-10 grid gap-4 md:grid-cols-2">
          {shown.map((track) => (
            <li
              key={track.id}
              className="flex flex-col rounded-xl border border-white/[0.07] bg-white/[0.02] p-6 transition-colors hover:border-white/15"
            >
              <span
                className={cn(
                  'self-start rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider',
                  tagColor[track.id],
                )}
              >
                {track.tag}
              </span>
              <h3 className="mt-4 text-xl font-semibold text-white">{track.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{track.summary}</p>
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {track.topics.map((topic) => (
                  <li
                    key={topic}
                    className="rounded border border-white/[0.08] px-2 py-0.5 font-mono text-xs text-slate-400"
                  >
                    {topic}
                  </li>
                ))}
              </ul>
              <div className="mt-6 border-t border-white/[0.06] pt-4">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{L.resources}</p>
                <ul className="mt-2 space-y-1">
                  {track.links.map((link) => (
                    <li key={link.url}>
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group inline-flex items-center gap-1 text-sm text-slate-200 hover:text-sky-300"
                      >
                        {link.label}
                        <ArrowUpRight
                          className="size-3.5 text-slate-500 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-sky-300"
                          aria-hidden
                        />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ul>
      </Shell>
    </section>
  );
}

function Today() {
  const news = useNews();
  const [tab, setTab] = useState<Tab>('all');
  const [limit, setLimit] = useState(pageSize);
  const now = Date.now();
  const items = useMemo(
    () => (news.data?.items ?? []).filter((item) => tab === 'all' || item.source === tab),
    [news.data, tab],
  );
  return (
    <section id="today" className="scroll-mt-16 border-y border-white/[0.06] bg-white/[0.015] py-16 sm:py-20">
      <Shell>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading title={L.todayTitle} lead={L.todayLead} />
          <fieldset aria-label="Sources" className="flex flex-wrap gap-2">
            {tabs.map((name) => (
              <Chip
                key={name}
                active={tab === name}
                onClick={() => {
                  setTab(name);
                  setLimit(pageSize);
                }}
              >
                {L.tabs[name]}
              </Chip>
            ))}
          </fieldset>
        </div>
        <div className="mt-10 overflow-hidden rounded-xl border border-white/[0.07] bg-[#0b0d12]">
          {news.isPending ? (
            <ol aria-busy="true" className="divide-y divide-white/[0.06]">
              {Array.from({ length: 6 }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: placeholders have no identity
                <li key={i} className="flex flex-col gap-2 px-6 py-5">
                  <span className="h-4 w-4/5 animate-pulse rounded bg-white/[0.06]" />
                  <span className="h-3 w-2/5 animate-pulse rounded bg-white/[0.04]" />
                </li>
              ))}
            </ol>
          ) : news.isError ? (
            <p className="px-6 py-10 text-slate-400">
              {L.failed}{' '}
              <button
                type="button"
                className="text-sky-300 underline underline-offset-4"
                onClick={() => void news.refetch()}
              >
                {L.retry}
              </button>
            </p>
          ) : items.length === 0 ? (
            <p className="px-6 py-10 text-slate-400">{L.empty}</p>
          ) : (
            <ol className="divide-y divide-white/[0.06]" data-testid="news-list">
              {items.slice(0, limit).map((item, i) => (
                <Headline key={item.url + item.source} item={item} rank={i + 1} now={now} />
              ))}
            </ol>
          )}
        </div>
        {items.length > limit && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => setLimit((n) => n + pageSize)}
              className="rounded-md border border-white/10 bg-white/[0.03] px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-white/20 hover:bg-white/[0.06]"
            >
              {L.more(items.length - limit)}
            </button>
          </div>
        )}
        {news.data?.updatedAt && (
          <p className="mt-3 text-right text-xs text-slate-500">
            {L.updated(formatClock(new Date(news.data.updatedAt)))}
          </p>
        )}
      </Shell>
    </section>
  );
}

function Headline({ item, rank, now }: { item: NewsItem; rank: number; now: number }) {
  const meta: string[] = [];
  if (item.score !== undefined) {
    meta.push(item.source === 'hackernews' ? L.points(item.score) : L.reactions(item.score));
  }
  meta.push(relativeTime(new Date(item.publishedAt), now));
  if (item.author) meta.push(L.by(item.author));
  return (
    <li className="flex gap-4 px-6 py-5 transition-colors hover:bg-white/[0.02]">
      <span className="w-6 shrink-0 pt-0.5 text-right font-mono text-sm tabular-nums text-slate-600">
        {String(rank).padStart(2, '0')}
      </span>
      <div className="flex min-w-0 flex-col gap-1.5">
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[1.02rem] font-medium leading-snug text-slate-100 hover:text-sky-300"
        >
          {item.title}
          <span className="ml-2 text-sm font-normal text-slate-500">{item.site}</span>
        </a>
        <p className="flex flex-wrap gap-x-2 text-sm text-slate-500">
          <span className={item.source === 'hackernews' ? 'text-orange-300/80' : 'text-slate-300/80'}>
            {L.sourceName[item.source]}
          </span>
          {meta.map((part) => (
            <span key={part} className="before:mr-2 before:content-['·']">
              {part}
            </span>
          ))}
          {item.discussionUrl && item.discussionUrl !== item.url && (
            <a
              href={item.discussionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="before:mr-2 before:content-['·'] hover:text-slate-200"
            >
              {L.comments(item.comments ?? 0)}
            </a>
          )}
        </p>
      </div>
    </li>
  );
}

const checklistKey = 'selflearning.checklist';

function loadChecked(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(checklistKey) ?? '[]');
    return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function Method() {
  const [checked, setChecked] = useState<string[]>(loadChecked);
  const toggle = (id: string) => {
    const next = checked.includes(id) ? checked.filter((v) => v !== id) : [...checked, id];
    setChecked(next);
    try {
      localStorage.setItem(checklistKey, JSON.stringify(next));
    } catch {
      // Private mode or full storage: the list still works for this visit.
    }
  };
  const total = L.checklist.length;
  const done = L.checklist.filter((item) => checked.includes(item.id)).length;
  return (
    <section id="checklist" className="scroll-mt-16 py-16 sm:py-20">
      <Shell className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-7 sm:p-8">
          <h2 className="text-2xl font-bold tracking-tight text-white">{L.methodTitle}</h2>
          <ol className="mt-7 space-y-7">
            {L.method.map((step, i) => (
              <li key={step.title} className="flex gap-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-sky-400/10 font-mono text-sm font-semibold text-sky-300">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div>
                  <h3 className="font-semibold text-white">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-400">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-7 sm:p-8">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-2xl font-bold tracking-tight text-white">{L.checklistTitle}</h2>
            <span className="shrink-0 text-sm font-medium text-sky-300 tabular-nums">{L.progress(done, total)}</span>
          </div>
          <div
            className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={done}
            aria-label={L.checklistTitle}
          >
            <div
              className="h-full rounded-full bg-sky-400 transition-[width] duration-300"
              style={{ width: `${(done / total) * 100}%` }}
            />
          </div>
          <ul className="mt-6 space-y-2">
            {L.checklist.map((item) => {
              const on = checked.includes(item.id);
              return (
                <li key={item.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-white/[0.06] px-4 py-3 transition-colors hover:border-white/15">
                    <input type="checkbox" className="peer sr-only" checked={on} onChange={() => toggle(item.id)} />
                    <span
                      className={cn(
                        'flex size-5 shrink-0 items-center justify-center rounded border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-sky-400',
                        on ? 'border-sky-400 bg-sky-400 text-slate-950' : 'border-white/20',
                      )}
                    >
                      {on && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
                    </span>
                    <span className={cn('text-sm', on ? 'text-slate-500 line-through' : 'text-slate-200')}>
                      {item.label}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-xs text-slate-500">{L.checklistNote}</p>
        </div>
      </Shell>
    </section>
  );
}

function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-white/[0.06]">
      <Shell className="flex flex-col gap-3 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <span className="flex items-center gap-3">
          <Wordmark />
          <span>© {year}</span>
        </span>
        <span>{L.footer}</span>
      </Shell>
    </footer>
  );
}
