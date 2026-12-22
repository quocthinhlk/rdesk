// Shared pieces of the public self learning site: page frame, header, footer and course cards.
import { cn } from '@rdesk/ui';
import { ArrowRight, BrainCircuit, Clock, CodeXml, Megaphone, Server, Signal } from 'lucide-react';
import { type ReactNode, useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { useDocumentTitle } from '../lib/use-title.ts';
import { t } from '../strings/index.ts';
import { type CategoryId, type Course, categories, categoryOf, lessonCount } from './catalog.ts';
import { Logo } from './logo.tsx';

const L = t.landing;

export function Shell({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mx-auto w-full max-w-6xl px-5 sm:px-8', className)}>{children}</div>;
}

/** Scrolls to the top on a new page, or to the element a #hash names. */
function useScrollOnNavigate() {
  const { pathname, hash } = useLocation();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new pathname is the trigger, not an input
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);
}

export function SitePage({ title, children }: { title: string; children: ReactNode }) {
  useDocumentTitle(title);
  useScrollOnNavigate();
  return (
    <div className="flex min-h-dvh flex-col bg-[#0b0d12] text-slate-100 antialiased">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

const navLink = 'text-sm text-slate-400 transition-colors hover:text-white';

function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#0b0d12]/85 backdrop-blur">
      <Shell className="flex h-16 items-center justify-between gap-6">
        <Link to="/" aria-label={L.brand}>
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
          <Link to="/courses" className={navLink}>
            {L.nav.courses}
          </Link>
          <Link to="/#categories" className={navLink}>
            {L.nav.categories}
          </Link>
          <Link to="/#how" className={navLink}>
            {L.nav.how}
          </Link>
        </nav>
        <PrimaryLink to="/courses" small>
          {L.browse}
        </PrimaryLink>
      </Shell>
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t border-white/[0.06]">
      <Shell className="grid gap-10 py-12 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-slate-500">{L.footerNote}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{L.nav.categories}</p>
          <ul className="mt-4 space-y-2.5">
            {categories.map((c) => (
              <li key={c.id}>
                <Link to={`/courses?category=${c.id}`} className={navLink}>
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{L.footerExplore}</p>
          <ul className="mt-4 space-y-2.5">
            <li>
              <Link to="/courses" className={navLink}>
                {L.coursesTitle}
              </Link>
            </li>
            <li>
              <Link to="/#how" className={navLink}>
                {L.nav.how}
              </Link>
            </li>
          </ul>
        </div>
      </Shell>
      <Shell className="border-t border-white/[0.06] py-6 text-xs text-slate-600">
        © {new Date().getFullYear()} {L.brand}
      </Shell>
    </footer>
  );
}

export function PrimaryLink({ to, children, small }: { to: string; children: ReactNode; small?: boolean }) {
  return (
    <Link
      to={to}
      className={cn(
        'inline-flex items-center gap-2 rounded-md bg-brand-strong font-semibold text-white transition-colors hover:bg-brand',
        small ? 'px-3.5 py-2 text-sm' : 'px-5 py-3 text-sm',
      )}
    >
      {children}
    </Link>
  );
}

export function SecondaryLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center rounded-md border border-white/10 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-white/20 hover:bg-white/[0.06]"
    >
      {children}
    </Link>
  );
}

export function SectionHeading({ title, lead, id }: { title: string; lead?: string; id?: string }) {
  return (
    <div className="max-w-2xl">
      <h2 id={id} className="text-3xl font-bold tracking-tight text-white sm:text-[2.1rem]">
        {title}
      </h2>
      {lead && <p className="mt-3 text-base leading-relaxed text-slate-400">{lead}</p>}
    </div>
  );
}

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

export function CourseMeta({ course, className }: { course: Course; className?: string }) {
  return (
    <p className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-400', className)}>
      <span className="inline-flex items-center gap-1.5">
        <Signal className="size-3.5" aria-hidden />
        {course.level}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Clock className="size-3.5" aria-hidden />
        {L.weeks(course.weeks)}
      </span>
      <span>{L.lessons(lessonCount(course))}</span>
    </p>
  );
}

export function CourseCard({ course }: { course: Course }) {
  return (
    <Link
      to={`/courses/${course.slug}`}
      className="group flex h-full flex-col rounded-xl border border-white/[0.07] bg-white/[0.02] p-6 transition-colors hover:border-brand/40 hover:bg-white/[0.035]"
    >
      <span className="self-start">
        <CategoryTag id={course.category} />
      </span>
      <h3 className="mt-4 text-lg font-semibold leading-snug text-white group-hover:text-brand">{course.title}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">{course.tagline}</p>
      <div className="mt-6 flex items-center justify-between border-t border-white/[0.06] pt-4">
        <CourseMeta course={course} />
        <ArrowRight
          className="size-4 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
          aria-hidden
        />
      </div>
    </Link>
  );
}
