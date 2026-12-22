// The public home page of self learning. Signed-in accounts never see it (RedirectIfSignedIn), and
// nothing on it links to the remote-control app.
import { ArrowRight, Check } from 'lucide-react';
import { Link } from 'react-router';
import { t } from '../strings/index.ts';
import { type Course, categories, courses, lessonCount } from './catalog.ts';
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
      <Featured />
      <How />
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
    <section className="border-y border-white/[0.06] bg-white/[0.015] py-16 sm:py-20">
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
