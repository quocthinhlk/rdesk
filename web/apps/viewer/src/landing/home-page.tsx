// The public home page of self learning. Signed-in accounts never see it (RedirectIfSignedIn), and
// nothing on it links to the remote-control app.
import { cn } from '@rdesk/ui';
import { ArrowRight, BookOpen, Check, ChevronDown, ListChecks, MessageCircleQuestion, Wrench, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { t } from '../strings/index.ts';
import { type Course, categories, courses, lessonCount } from './catalog.ts';
import { Inline } from './rich-text.tsx';
import {
  CategoryIcon,
  CategoryTag,
  CourseCard,
  CourseMeta,
  PrimaryLink,
  SecondaryLink,
  SectionHeading,
  Shell,
  SitePage,
} from './site.tsx';

const L = t.landing;

/** The first beginner course of each category. */
const featured = categories
  .map((c) => courses.find((course) => course.category === c.id && course.level === 'Beginner'))
  .filter((course): course is Course => course !== undefined);

const preview = courses.find((c) => c.slug === 'ai-for-everyday-work') ?? courses[0];

export function HomePage() {
  return (
    <SitePage title={L.title}>
      <Hero />
      <Stats />
      <Categories />
      <Paths />
      <Featured />
      <Inside />
      <How />
      <Faq />
      <CallToAction />
    </SitePage>
  );
}

function Hero() {
  return (
    <section className="border-b border-white/[0.06]">
      <Shell className="grid grid-cols-1 items-center gap-14 py-16 sm:py-24 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <p className="inline-flex rounded-full border border-brand/30 bg-brand/[0.07] px-3 py-1 text-xs font-medium tracking-wide text-brand">
            {L.hero.eyebrow}
          </p>
          <h1 className="mt-6 text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.35rem]">
            {L.hero.headline[0]} <span className="text-brand">{L.hero.headline[1]}</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-400">{L.hero.lead}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <PrimaryLink to="/courses">
              {L.browse}
              <ArrowRight className="size-4" aria-hidden />
            </PrimaryLink>
            <SecondaryLink to="/#how">{L.hero.secondary}</SecondaryLink>
          </div>
        </div>
        {preview && <Preview course={preview} />}
      </Shell>
    </section>
  );
}

/** A real course from the catalogue, shown the way its page lays it out. */
function Preview({ course }: { course: Course }) {
  return (
    <Link
      to={`/courses/${course.slug}`}
      aria-label={`${L.hero.previewLabel}: ${course.title}`}
      className="group block rounded-2xl border border-white/10 bg-[#10141c] p-6 shadow-2xl shadow-black/40 transition-colors hover:border-brand/40 sm:p-7"
    >
      <div className="flex items-center justify-between gap-4">
        <CategoryTag id={course.category} />
        <span className="text-xs text-slate-500">{L.hero.previewLabel}</span>
      </div>
      <h2 className="mt-4 text-xl font-semibold text-white">{course.title}</h2>
      <CourseMeta course={course} className="mt-2" />
      <ol className="mt-6 space-y-2.5">
        {course.modules.map((m, i) => (
          <li key={m.title} className="flex items-center gap-3 rounded-lg border border-white/[0.06] px-3.5 py-3">
            <span
              className={
                i < 2
                  ? 'flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-strong text-white'
                  : 'flex size-6 shrink-0 items-center justify-center rounded-full border border-white/15 font-mono text-[11px] text-slate-400'
              }
            >
              {i < 2 ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-slate-200">{m.title}</span>
              <span className="block truncate text-xs text-slate-500">
                {L.projectLabel}: {m.project}
              </span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <div className="h-full w-1/2 rounded-full bg-brand-strong" />
      </div>
      <p className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand">
        {L.hero.previewOpen}
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </p>
    </Link>
  );
}

function Stats() {
  const lessons = courses.reduce((n, c) => n + lessonCount(c), 0);
  const stats: [string, string][] = [
    [String(categories.length), L.stats.categories],
    [String(courses.length), L.stats.courses],
    [String(lessons), L.stats.lessons],
    [L.stats.free, L.stats.price],
  ];
  return (
    <Shell className="py-12">
      <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.02] md:grid-cols-4">
        {stats.map(([value, label]) => (
          <div
            key={label}
            className="flex flex-col-reverse border-white/[0.07] px-6 py-7 text-center odd:border-r md:border-r md:last:border-r-0 [&:nth-child(-n+2)]:border-b md:[&:nth-child(-n+2)]:border-b-0"
          >
            <dt className="mt-1.5 text-sm text-slate-400">{label}</dt>
            <dd className="text-3xl font-bold tracking-tight text-white tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </Shell>
  );
}

function Categories() {
  return (
    <section id="categories" className="scroll-mt-16 py-16 sm:py-20">
      <Shell>
        <SectionHeading title={L.categoriesTitle} lead={L.categoriesLead} />
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((c) => {
            const n = courses.filter((course) => course.category === c.id).length;
            return (
              <li key={c.id}>
                <Link
                  to={`/courses?category=${c.id}`}
                  className="group flex h-full flex-col rounded-xl border border-white/[0.07] bg-white/[0.02] p-6 transition-colors hover:border-brand/40 hover:bg-white/[0.035]"
                >
                  <CategoryIcon id={c.id} />
                  <h3 className="mt-5 text-lg font-semibold text-white">{c.name}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">{c.blurb}</p>
                  <p className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-slate-300 group-hover:text-brand">
                    {L.courseCount(n)}
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      </Shell>
    </section>
  );
}

function Featured() {
  return (
    <section className="py-16 sm:py-20">
      <Shell>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading title={L.featuredTitle} lead={L.featuredLead} />
          <Link
            to="/courses"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:text-white"
          >
            {L.allCourses}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <ul className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {featured.map((course) => (
            <li key={course.slug}>
              <CourseCard course={course} />
            </li>
          ))}
        </ul>
      </Shell>
    </section>
  );
}

function How() {
  return (
    <section id="how" className="scroll-mt-16 py-16 sm:py-20">
      <Shell>
        <SectionHeading title={L.howTitle} />
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {L.how.map((step, i) => (
            <li key={step.title} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-6">
              <span className="font-mono text-sm font-semibold text-brand">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="mt-3 text-lg font-semibold text-white">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{step.body}</p>
            </li>
          ))}
        </ol>
      </Shell>
    </section>
  );
}

function CallToAction() {
  return (
    <Shell className="pb-20">
      <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-brand/25 bg-brand/[0.06] px-7 py-10 sm:px-10 md:flex-row md:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">{L.ctaTitle}</h2>
          <p className="mt-2 text-slate-400">{L.ctaBody}</p>
        </div>
        <PrimaryLink to="/courses">
          {L.browse}
          <ArrowRight className="size-4" aria-hidden />
        </PrimaryLink>
      </div>
    </Shell>
  );
}

function Paths() {
  return (
    <section className="border-y border-white/[0.06] bg-white/[0.015] py-16 sm:py-20">
      <Shell>
        <SectionHeading title={L.pathsTitle} lead={L.pathsLead} />
        <ul className="mt-10 grid gap-4 lg:grid-cols-3">
          {L.paths.map((path) => {
            const steps = path.courses
              .map((slug) => courses.find((c) => c.slug === slug))
              .filter((c): c is Course => c !== undefined);
            const weeks = steps.reduce((n, c) => n + c.weeks, 0);
            return (
              <li key={path.name} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-6">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-lg font-semibold text-white">{path.name}</h3>
                  <span className="shrink-0 text-xs text-slate-500">{L.weeks(weeks)}</span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{path.goal}</p>
                <ol className="relative mt-6 space-y-1 before:absolute before:top-3 before:bottom-3 before:left-[11px] before:w-px before:bg-white/10">
                  {steps.map((c, i) => (
                    <li key={c.slug} className="relative">
                      <Link
                        to={`/courses/${c.slug}`}
                        className="group flex items-center gap-3 rounded-md py-1.5 pr-2 text-sm"
                      >
                        <span className="z-10 flex size-6 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#0b0d12] font-mono text-[11px] text-slate-400 group-hover:border-brand group-hover:text-brand">
                          {i + 1}
                        </span>
                        <span className="flex-1 text-slate-200 group-hover:text-white">{c.title}</span>
                        <span className="text-xs text-slate-600">{c.level}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </li>
            );
          })}
        </ul>
      </Shell>
    </section>
  );
}

const insideIcons = [BookOpen, ListChecks, Wrench, MessageCircleQuestion];

function Inside() {
  const sample = L.insideSample;
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <section className="border-y border-white/[0.06] bg-white/[0.015] py-16 sm:py-20">
      <Shell className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2">
        <div>
          <SectionHeading title={L.insideTitle} lead={L.insideLead} />
          <ul className="mt-8 grid gap-5 sm:grid-cols-2">
            {L.inside.map((item, i) => {
              const Icon = insideIcons[i] ?? BookOpen;
              return (
                <li key={item.title} className="flex gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <div>
                    <h3 className="font-semibold text-white">{item.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-400">{item.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#10141c] p-6 shadow-2xl shadow-black/40 sm:p-7">
          <p className="text-xs text-slate-500">
            {sample.label} · <span className="text-slate-400">{sample.course}</span>
          </p>
          <p className="mt-2 font-mono text-xs font-semibold uppercase tracking-wider text-brand">
            {L.lesson.position(1, 1)}
          </p>
          <h3 className="mt-1.5 text-xl font-semibold text-white">{sample.lesson}</h3>
          <pre className="mt-5 overflow-x-auto rounded-lg border border-white/[0.08] bg-[#0b0d12] px-4 py-3 font-mono text-[13px] leading-relaxed">
            <code>
              <span className="text-slate-500">&lt;</span>
              <span className="text-sky-300">a</span> <span className="text-violet-300">href</span>
              <span className="text-slate-500">=</span>
              <span className="text-emerald-300">"/about"</span>
              <span className="text-slate-500">&gt;</span>
              <span className="text-slate-200">About</span>
              <span className="text-slate-500">&lt;/</span>
              <span className="text-sky-300">a</span>
              <span className="text-slate-500">&gt;</span>
            </code>
          </pre>
          <div className="mt-5 rounded-lg border border-white/[0.07] p-4">
            <p className="text-sm font-medium text-slate-100">
              <Inline text={sample.question} />
            </p>
            <div className="mt-3 grid gap-2">
              {sample.options.map((opt, i) => {
                const answered = picked !== null;
                const right = i === sample.answer;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={answered}
                    onClick={() => setPicked(i)}
                    className={cn(
                      'flex items-center justify-between rounded-md border px-3.5 py-2 text-left text-sm transition-colors',
                      !answered && 'border-white/[0.08] text-slate-300 hover:border-brand/40',
                      answered && right && 'border-emerald-400/40 bg-emerald-400/10 text-emerald-100',
                      answered && !right && i === picked && 'border-rose-400/40 bg-rose-400/10 text-rose-100',
                      answered && !right && i !== picked && 'border-white/[0.05] text-slate-500',
                    )}
                  >
                    <Inline text={opt} />
                    {answered && right && <Check className="size-4 text-emerald-300" aria-hidden />}
                    {answered && !right && i === picked && <X className="size-4 text-rose-300" aria-hidden />}
                  </button>
                );
              })}
            </div>
          </div>
          <Link
            to="/courses/html-and-css/lessons/1-1"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:text-white"
          >
            {sample.open}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </Shell>
    </section>
  );
}

function Faq() {
  return (
    <section className="border-t border-white/[0.06] py-16 sm:py-20">
      <Shell className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_1.6fr]">
        <SectionHeading title={L.faqTitle} />
        <div className="divide-y divide-white/[0.07] border-y border-white/[0.07]">
          {L.faq.map((item) => (
            <details key={item.q} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium text-slate-100 [&::-webkit-details-marker]:hidden">
                {item.q}
                <ChevronDown
                  className="size-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <p className="pb-5 text-sm leading-relaxed text-slate-400">{item.a}</p>
            </details>
          ))}
        </div>
      </Shell>
    </section>
  );
}
