// The public landing page of selflearning.tech: a reading list of technology headlines. Signed-in
// accounts never see it (RedirectIfSignedIn); nothing on it links to the remote-control app.
import type { NewsItem } from '@rdesk/api-client';
import { cn } from '@rdesk/ui';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { api } from '../lib/api.ts';
import { formatClock, relativeTime } from '../lib/format.ts';
import { queryKeys } from '../lib/query.ts';
import { useDocumentTitle } from '../lib/use-title.ts';
import { locale, t } from '../strings/index.ts';

type Tab = 'all' | NewsItem['source'];
const tabs: Tab[] = ['all', 'hackernews', 'devto'];

async function fetchNews() {
  const { data } = await api.GET('/v1/news');
  return data ?? { items: [] };
}

const today = new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' });

export function HomePage() {
  const news = useQuery({ queryKey: queryKeys.news, queryFn: fetchNews, refetchInterval: 5 * 60_000 });
  const [tab, setTab] = useState<Tab>('all');
  const now = Date.now();

  useDocumentTitle(t.landing.title);

  const items = useMemo(
    () => (news.data?.items ?? []).filter((item) => tab === 'all' || item.source === tab),
    [news.data, tab],
  );

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto flex max-w-3xl flex-col px-5 sm:px-8">
        <header className="flex items-baseline justify-between border-b py-6">
          <span className="text-lg font-semibold tracking-tight">
            {t.landing.site}
            <span className="text-primary">{t.landing.tld}</span>
          </span>
          <span className="hidden text-sm text-muted-foreground sm:inline">{today.format(now)}</span>
        </header>

        <section className="py-10 sm:py-14">
          <p className="max-w-xl text-2xl leading-snug tracking-tight text-foreground/90 sm:text-[1.65rem]">
            {t.landing.intro}
          </p>
        </section>

        <nav aria-label="Sources" className="flex gap-5 border-b text-sm">
          {tabs.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setTab(name)}
              aria-pressed={tab === name}
              className={cn(
                '-mb-px border-b-2 pb-3 transition-colors',
                tab === name
                  ? 'border-foreground text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {t.landing.tabs[name]}
            </button>
          ))}
        </nav>

        <main className="pb-16">
          {news.isPending ? (
            <ol aria-busy="true" className="divide-y">
              {Array.from({ length: 8 }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: placeholders have no identity
                <li key={i} className="flex flex-col gap-2 py-5">
                  <span className="h-4 w-4/5 animate-pulse rounded bg-muted" />
                  <span className="h-3 w-2/5 animate-pulse rounded bg-muted/70" />
                </li>
              ))}
            </ol>
          ) : news.isError ? (
            <p className="py-10 text-muted-foreground">
              {t.landing.failed}{' '}
              <button type="button" className="underline underline-offset-4" onClick={() => void news.refetch()}>
                {t.landing.retry}
              </button>
            </p>
          ) : items.length === 0 ? (
            <p className="py-10 text-muted-foreground">{t.landing.empty}</p>
          ) : (
            <ol className="divide-y" data-testid="news-list">
              {items.map((item, i) => (
                <Headline key={item.url + item.source} item={item} rank={i + 1} now={now} />
              ))}
            </ol>
          )}
        </main>

        <footer className="flex flex-col gap-1 border-t py-8 text-xs text-muted-foreground sm:flex-row sm:justify-between">
          <span>{t.landing.footer}</span>
          {news.data?.updatedAt && <span>{t.landing.updated(formatClock(new Date(news.data.updatedAt)))}</span>}
        </footer>
      </div>
    </div>
  );
}

function Headline({ item, rank, now }: { item: NewsItem; rank: number; now: number }) {
  const meta: string[] = [];
  if (item.score !== undefined) {
    meta.push(item.source === 'hackernews' ? t.landing.points(item.score) : t.landing.reactions(item.score));
  }
  meta.push(relativeTime(new Date(item.publishedAt), now));
  if (item.author) meta.push(t.landing.by(item.author));
  return (
    <li className="group flex gap-4 py-5">
      <span className="w-6 shrink-0 pt-0.5 text-right text-sm tabular-nums text-muted-foreground/70">{rank}</span>
      <div className="flex min-w-0 flex-col gap-1.5">
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[1.05rem] font-medium leading-snug text-foreground decoration-muted-foreground/40 underline-offset-4 hover:underline"
        >
          {item.title}
          <span className="ml-2 text-sm font-normal text-muted-foreground">{item.site}</span>
        </a>
        <p className="flex flex-wrap gap-x-2 text-sm text-muted-foreground">
          <span>{t.landing.sourceName[item.source]}</span>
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
              className="before:mr-2 before:content-['·'] hover:text-foreground"
            >
              {t.landing.comments(item.comments ?? 0)}
            </a>
          )}
        </p>
      </div>
    </li>
  );
}
