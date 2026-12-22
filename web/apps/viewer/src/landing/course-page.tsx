// /courses/:slug: one course's study path.

import { cn } from '@rdesk/ui';
import { ArrowRight, ArrowUpRight, BookOpen, Check, ChevronDown, Clock, Layers, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { t } from '../strings/index.ts';
import { type Course, categoryOf, courses, lessonCount } from './catalog.ts';
import { lessonId } from './content-loader.ts';
import { CourseCover } from './cover.tsx';
import { useCourseProgress } from './progress.ts';
import { CategoryTag, CourseCard, CourseMeta, PrimaryLink, SecondaryLink, Shell, SitePage } from './site.tsx';

const L = t.landing;

export function CoursePage() {
  const { slug } = useParams();
  const course = courses.find((c) => c.slug === slug);
  if (!course) return <Missing />;
  return <CourseView course={course} />;
}

function Missing() {
  return (
    <SitePage title={L.pageTitle(L.notFoundTitle)}>
      <Shell className="py-24 text-center">
        <h1 className="text-3xl font-bold text-white">{L.notFoundTitle}</h1>
        <p className="mt-3 text-slate-400">{L.notFoundBody}</p>
        <div className="mt-8 flex justify-center">
          <PrimaryLink to="/courses">{L.browse}</PrimaryLink>
        </div>
      </Shell>
    </SitePage>
  );
}

function CourseView({ course }: { course: Course }) {
  const category = categoryOf(course.category);
  const related = courses.filter((c) => c.category === course.category && c.slug !== course.slug);
  const { done } = useCourseProgress(course.slug);
  const ids = course.modules.flatMap((m, mi) => m.lessons.map((_, li) => lessonId(mi, li)));
  const nextId = ids.find((id) => !done.includes(id)) ?? ids[0] ?? '1-1';
  const total = ids.length;
  const finished = ids.filter((id) => done.includes(id)).length;
  return (
    <SitePage title={L.pageTitle(course.title)}>
      <section className="border-b border-white/[0.06]">
        <Shell className="grid grid-cols-1 items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.25fr_1fr]">
          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-slate-500">
              <Link to="/courses" className="hover:text-white">
                {L.breadcrumbCourses}
              </Link>
              <span aria-hidden>/</span>
              <Link to={`/courses?category=${category.id}`} className="hover:text-white">
                {category.name}
              </Link>
            </nav>
            <div className="mt-6">
              <CategoryTag id={course.category} />
            </div>
            <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
              {course.title}
            </h1>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-400">{course.tagline}</p>
            <CourseMeta course={course} className="mt-6" />
            <div className="mt-8 flex flex-wrap gap-3">
              <PrimaryLink to={`/courses/${course.slug}/lessons/${nextId}`}>
                {finished > 0 ? L.continueLesson : L.startLesson}
                <ArrowRight className="size-4" aria-hidden />
              </PrimaryLink>
              <SecondaryLink to="#syllabus">{L.seeSyllabus}</SecondaryLink>
            </div>
            {finished > 0 && (
              <div className="mt-6 max-w-sm">
                <p className="text-xs text-slate-400">{L.progress(finished, total)}</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-emerald-400"
                    style={{ width: `${(finished / total) * 100}%` }}
                  />
                </div>
              </div>
            )}
          </div>
          <CourseCover
            course={course}
            className="aspect-[2/1] rounded-2xl border border-white/[0.08] shadow-2xl shadow-black/40"
          />
        </Shell>
      </section>

      <Shell className="grid grid-cols-1 gap-12 py-12 sm:py-16 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-14">
          <Block title={L.about}>
            <p className="text-base leading-relaxed text-slate-300">{course.about}</p>
          </Block>

          <Block title={L.outcomesTitle}>
            <ul className="grid gap-3 sm:grid-cols-2">
              {course.outcomes.map((o) => (
                <li key={o} className="flex gap-3 text-sm leading-relaxed text-slate-300">
                  <Check className="mt-0.5 size-4 shrink-0 text-brand" strokeWidth={2.5} aria-hidden />
                  {o}
                </li>
              ))}
            </ul>
          </Block>

          <Block title={L.syllabusTitle} id="syllabus">
            <ol className="space-y-3">
              {course.modules.map((m, i) => (
                <li key={m.title}>
                  <details
                    open={i === 0}
                    className="group rounded-xl border border-white/[0.07] bg-white/[0.02] open:bg-white/[0.03]"
                  >
                    <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-4 [&::-webkit-details-marker]:hidden">
                      <span className="font-mono text-xs font-semibold text-brand">{L.moduleLabel(i + 1)}</span>
                      <span className="flex-1 font-semibold text-white">{m.title}</span>
                      <span className="hidden text-xs text-slate-500 sm:inline">{L.lessons(m.lessons.length)}</span>
                      <ChevronDown
                        className="size-4 text-slate-500 transition-transform group-open:rotate-180"
                        aria-hidden
                      />
                    </summary>
                    <div className="border-t border-white/[0.06] px-5 py-4">
                      <ol className="space-y-2.5">
                        {m.lessons.map((lesson, j) => {
                          const id = lessonId(i, j);
                          const isDone = done.includes(id);
                          return (
                            <li key={lesson}>
                              <Link
                                to={`/courses/${course.slug}/lessons/${id}`}
                                className="group -mx-2 flex items-center gap-3 rounded-md px-2 py-1.5 text-sm text-slate-300 hover:bg-white/[0.04] hover:text-white"
                              >
                                <span
                                  className={cn(
                                    'flex size-5 shrink-0 items-center justify-center rounded-full border font-mono text-[10px]',
                                    isDone
                                      ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                                      : 'border-white/15 text-slate-500',
                                  )}
                                >
                                  {isDone ? <Check className="size-3" strokeWidth={3} aria-hidden /> : j + 1}
                                </span>
                                <span className="flex-1">{lesson}</span>
                                <ArrowRight
                                  className="size-3.5 text-slate-600 opacity-0 transition-opacity group-hover:opacity-100"
                                  aria-hidden
                                />
                              </Link>
                            </li>
                          );
                        })}
                      </ol>
                      <p className="mt-4 flex items-start gap-2 rounded-lg bg-brand/[0.07] px-3.5 py-2.5 text-sm text-slate-200">
                        <Wrench className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                        <span>
                          <span className="font-semibold">{L.projectLabel}:</span> {m.project}
                        </span>
                      </p>
                    </div>
                  </details>
                </li>
              ))}
            </ol>
          </Block>

          <div className="grid gap-10 sm:grid-cols-2">
            <Block title={L.audienceTitle} small>
              <List items={course.audience} />
            </Block>
            <Block title={L.prerequisitesTitle} small>
              <List items={course.prerequisites} />
            </Block>
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-6">
            <h2 className="font-semibold text-white">{L.includesTitle}</h2>
            <ul className="mt-4 space-y-3 text-sm text-slate-300">
              <Include icon={<Layers className="size-4" aria-hidden />}>
                {L.includes.modules(course.modules.length)}
              </Include>
              <Include icon={<BookOpen className="size-4" aria-hidden />}>
                {L.includes.lessons(lessonCount(course))}
              </Include>
              <Include icon={<Clock className="size-4" aria-hidden />}>
                {L.includes.pace(course.weeks, course.hoursPerWeek)}
              </Include>
              <Include icon={<Check className="size-4" aria-hidden />}>{L.includes.free}</Include>
            </ul>
          </div>
          <div id="resources" className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.02] p-6">
            <h2 className="font-semibold text-white">{L.resourcesTitle}</h2>
            <p className="mt-1 text-xs text-slate-500">{L.resourcesNote}</p>
            <ul className="mt-4 space-y-1">
              {course.resources.map((r) => (
                <li key={r.url}>
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group -mx-2 flex items-start justify-between gap-3 rounded-md px-2 py-2 hover:bg-white/[0.04]"
                  >
                    <span>
                      <span className="block text-sm font-medium text-slate-200 group-hover:text-brand">{r.label}</span>
                      <span className="block text-xs text-slate-500">{r.by}</span>
                    </span>
                    <ArrowUpRight
                      className="mt-0.5 size-4 shrink-0 text-slate-500 group-hover:text-brand"
                      aria-hidden
                    />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </Shell>

      {related.length > 0 && (
        <section className="border-t border-white/[0.06] bg-white/[0.015] py-14">
          <Shell>
            <div className="flex items-end justify-between gap-6">
              <h2 className="text-2xl font-bold tracking-tight text-white">{L.relatedTitle}</h2>
              <Link
                to={`/courses?category=${category.id}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:text-white"
              >
                {category.name}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {related.map((c) => (
                <li key={c.slug}>
                  <CourseCard course={c} />
                </li>
              ))}
            </ul>
          </Shell>
        </section>
      )}
    </SitePage>
  );
}

function Block({ title, id, small, children }: { title: string; id?: string; small?: boolean; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className={small ? 'text-lg font-semibold text-white' : 'text-2xl font-bold tracking-tight text-white'}>
        {title}
      </h2>
      <div className={small ? 'mt-4' : 'mt-5'}>{children}</div>
    </section>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex gap-3 text-sm leading-relaxed text-slate-300">
          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
          {item}
        </li>
      ))}
    </ul>
  );
}

function Include({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <span className="text-brand">{icon}</span>
      {children}
    </li>
  );
}
