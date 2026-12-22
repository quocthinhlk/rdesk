// /courses/:slug/lessons/:lessonId: one lesson to read, with an exercise, a short quiz and progress.
import { cn } from '@rdesk/ui';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, CircleCheck, Clock, ListChecks, Wrench, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { t } from '../strings/index.ts';
import { type Course, courses } from './catalog.ts';
import { lessonId, loadCourseContent, parseLessonId } from './content-loader.ts';
import type { Lesson, QuizQuestion } from './lesson-types.ts';
import { useCourseProgress } from './progress.ts';
import { Blocks, Inline } from './rich-text.tsx';
import { PrimaryLink, Shell, SitePage } from './site.tsx';

const L = t.landing;
const T = t.landing.lesson;

export function useCourseContent(slug: string) {
  return useQuery({
    queryKey: ['course-content', slug],
    queryFn: () => loadCourseContent(slug),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function LessonPage() {
  const { slug, lessonId: raw } = useParams();
  const course = courses.find((c) => c.slug === slug);
  const at = parseLessonId(raw);
  const mod = course && at ? course.modules[at[0]] : undefined;
  const title = mod && at ? mod.lessons[at[1]] : undefined;
  if (!course || !at || !mod || title === undefined) return <Missing />;
  return <LessonView course={course} at={at} />;
}

function Missing() {
  return (
    <SitePage title={L.pageTitle(T.notFound)}>
      <Shell className="py-24 text-center">
        <h1 className="text-3xl font-bold text-white">{T.notFound}</h1>
        <p className="mt-3 text-slate-400">{L.notFoundBody}</p>
        <div className="mt-8 flex justify-center">
          <PrimaryLink to="/courses">{L.browse}</PrimaryLink>
        </div>
      </Shell>
    </SitePage>
  );
}

/** Every lesson of a course in reading order, with its id. */
function flatten(course: Course) {
  return course.modules.flatMap((m, mi) =>
    m.lessons.map((title, li) => ({ id: lessonId(mi, li), title, module: mi, index: li })),
  );
}

function LessonView({ course, at }: { course: Course; at: [number, number] }) {
  const [mi, li] = at;
  const id = lessonId(mi, li);
  const content = useCourseContent(course.slug);
  const lesson = content.data?.modules[mi]?.lessons[li];
  const all = flatten(course);
  const pos = all.findIndex((x) => x.id === id);
  const prev = all[pos - 1];
  const next = all[pos + 1];
  const { done, setDone } = useCourseProgress(course.slug);
  const finished = done.includes(id);
  const title = course.modules[mi]?.lessons[li] ?? '';

  return (
    <SitePage title={L.pageTitle(title)}>
      <div className="border-b border-white/[0.06]">
        <Shell className="flex flex-wrap items-center gap-2 py-4 text-sm text-slate-500">
          <Link to="/courses" className="hover:text-white">
            {L.breadcrumbCourses}
          </Link>
          <span aria-hidden>/</span>
          <Link to={`/courses/${course.slug}`} className="hover:text-white">
            {course.title}
          </Link>
          <span aria-hidden>/</span>
          <span className="text-slate-400">{L.moduleLabel(mi + 1)}</span>
        </Shell>
      </div>

      <Shell className="grid grid-cols-1 gap-10 py-10 lg:grid-cols-[280px_1fr] lg:gap-14">
        <Outline course={course} current={id} done={done} />

        <article className="min-w-0 max-w-3xl">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-brand">
            {T.position(mi + 1, li + 1)}
          </p>
          <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl">{title}</h1>

          {content.isPending ? (
            <div aria-busy="true" className="mt-8 space-y-4">
              {[90, 100, 80, 95, 70].map((w) => (
                <span key={w} className="block h-4 animate-pulse rounded bg-white/[0.06]" style={{ width: `${w}%` }} />
              ))}
            </div>
          ) : content.isError ? (
            <p className="mt-8 text-slate-400">{T.unavailable}</p>
          ) : !lesson ? (
            <p className="mt-8 text-slate-400">{T.missing}</p>
          ) : (
            <LessonBody key={id} lesson={lesson} />
          )}

          <div className="mt-12 flex flex-col gap-4 border-t border-white/[0.06] pt-8">
            <button
              type="button"
              onClick={() => setDone(id, !finished)}
              aria-pressed={finished}
              className={cn(
                'inline-flex items-center justify-center gap-2 self-start rounded-md px-5 py-3 text-sm font-semibold transition-colors',
                finished
                  ? 'border border-emerald-400/30 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/15'
                  : 'bg-brand-strong text-on-brand hover:bg-brand',
              )}
            >
              {finished ? <CircleCheck className="size-4" aria-hidden /> : <Check className="size-4" aria-hidden />}
              {finished ? T.completed : T.markComplete}
            </button>
            <nav aria-label={T.navLabel} className="grid gap-3 sm:grid-cols-2">
              {prev ? (
                <Link
                  to={`/courses/${course.slug}/lessons/${prev.id}`}
                  className="group rounded-lg border border-white/[0.07] px-4 py-3 hover:border-white/20"
                >
                  <span className="flex items-center gap-1.5 text-xs text-slate-500">
                    <ArrowLeft className="size-3.5" aria-hidden />
                    {T.previous}
                  </span>
                  <span className="mt-1 block text-sm font-medium text-slate-200 group-hover:text-white">
                    {prev.title}
                  </span>
                </Link>
              ) : (
                <span />
              )}
              {next ? (
                <Link
                  to={`/courses/${course.slug}/lessons/${next.id}`}
                  className="group rounded-lg border border-white/[0.07] px-4 py-3 text-right hover:border-brand/40"
                >
                  <span className="flex items-center justify-end gap-1.5 text-xs text-slate-500">
                    {T.next}
                    <ArrowRight className="size-3.5" aria-hidden />
                  </span>
                  <span className="mt-1 block text-sm font-medium text-slate-200 group-hover:text-white">
                    {next.title}
                  </span>
                </Link>
              ) : (
                <Link
                  to={`/courses/${course.slug}`}
                  className="group rounded-lg border border-white/[0.07] px-4 py-3 text-right hover:border-brand/40"
                >
                  <span className="block text-xs text-slate-500">{T.finishedCourse}</span>
                  <span className="mt-1 block text-sm font-medium text-slate-200 group-hover:text-white">
                    {T.backToCourse}
                  </span>
                </Link>
              )}
            </nav>
          </div>
        </article>
      </Shell>
    </SitePage>
  );
}

function Outline({ course, current, done }: { course: Course; current: string; done: string[] }) {
  const total = course.modules.reduce((n, m) => n + m.lessons.length, 0);
  const finished = done.length;
  const list = (
    <ol className="space-y-5">
      {course.modules.map((m, mi) => (
        <li key={m.title}>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {mi + 1}. {m.title}
          </p>
          <ol className="mt-2 space-y-0.5">
            {m.lessons.map((title, li) => {
              const id = lessonId(mi, li);
              const isDone = done.includes(id);
              return (
                <li key={id}>
                  <Link
                    to={`/courses/${course.slug}/lessons/${id}`}
                    aria-current={id === current ? 'page' : undefined}
                    className={cn(
                      '-mx-2 flex items-start gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors',
                      id === current
                        ? 'bg-brand/[0.1] text-white'
                        : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border',
                        isDone ? 'border-emerald-400 bg-emerald-400 text-slate-950' : 'border-white/20',
                      )}
                    >
                      {isDone && <Check className="size-3" strokeWidth={3} aria-hidden />}
                    </span>
                    {title}
                  </Link>
                </li>
              );
            })}
          </ol>
        </li>
      ))}
    </ol>
  );
  const header = (
    <div>
      <Link to={`/courses/${course.slug}`} className="font-semibold text-white hover:text-brand">
        {course.title}
      </Link>
      <p className="mt-1 text-xs text-slate-500">{L.progress(finished, total)}</p>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/[0.06]">
        <div className="h-full rounded-full bg-emerald-400" style={{ width: `${(finished / total) * 100}%` }} />
      </div>
    </div>
  );
  return (
    <>
      <details className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-5 lg:hidden">
        <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">{header}</summary>
        <div className="mt-5">{list}</div>
      </details>
      <aside className="hidden lg:sticky lg:top-24 lg:block lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto lg:pr-2">
        {header}
        <div className="mt-6">{list}</div>
      </aside>
    </>
  );
}

function LessonBody({ lesson }: { lesson: Lesson }) {
  return (
    <>
      <p className="mt-4 flex items-center gap-1.5 text-sm text-slate-500">
        <Clock className="size-3.5" aria-hidden />
        {T.minutes(lesson.minutes)}
      </p>
      <p className="mt-5 text-lg leading-relaxed text-slate-300">
        <Inline text={lesson.summary} />
      </p>
      <div className="mt-8">
        <Blocks blocks={lesson.body} />
      </div>

      <section className="mt-12 rounded-xl border border-brand/20 bg-brand/[0.05] p-6">
        <h2 className="flex items-center gap-2 font-semibold text-white">
          <ListChecks className="size-4 text-brand" aria-hidden />
          {T.takeaways}
        </h2>
        <ul className="mt-4 space-y-2.5">
          {lesson.takeaways.map((k) => (
            <li key={k} className="flex gap-3 text-[0.97rem] leading-relaxed text-slate-300">
              <Check className="mt-1 size-4 shrink-0 text-brand" strokeWidth={2.5} aria-hidden />
              <span>
                <Inline text={k} />
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 rounded-xl border border-white/[0.07] bg-white/[0.02] p-6">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
          <Wrench className="size-3.5" aria-hidden />
          {T.exercise}
        </p>
        <h2 className="mt-2 text-lg font-semibold text-white">
          <Inline text={lesson.exercise.title} />
        </h2>
        <ol className="mt-4 space-y-3">
          {lesson.exercise.steps.map((s, i) => (
            <li key={s} className="flex gap-3 text-[0.97rem] leading-relaxed text-slate-300">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/[0.06] font-mono text-xs text-slate-300">
                {i + 1}
              </span>
              <span>
                <Inline text={s} />
              </span>
            </li>
          ))}
        </ol>
      </section>

      {lesson.quiz.length > 0 && (
        <section className="mt-6">
          <h2 className="text-lg font-semibold text-white">{T.quiz}</h2>
          <div className="mt-4 space-y-4">
            {lesson.quiz.map((q, i) => (
              <Question key={q.question} q={q} n={i + 1} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function Question({ q, n }: { q: QuizQuestion; n: number }) {
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null;
  return (
    <fieldset className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-5">
      <legend className="sr-only">{T.questionLabel(n)}</legend>
      <p className="font-medium text-slate-100">
        <span className="mr-2 font-mono text-sm text-brand">{n}.</span>
        <Inline text={q.question} />
      </p>
      <div className="mt-4 grid gap-2">
        {q.options.map((opt, i) => {
          const right = i === q.answer;
          const chosen = i === picked;
          return (
            <button
              key={opt}
              type="button"
              disabled={answered}
              onClick={() => setPicked(i)}
              className={cn(
                'flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-left text-sm transition-colors',
                !answered && 'border-white/[0.08] text-slate-300 hover:border-brand/40 hover:bg-white/[0.03]',
                answered && right && 'border-emerald-400/40 bg-emerald-400/10 text-emerald-100',
                answered && chosen && !right && 'border-rose-400/40 bg-rose-400/10 text-rose-100',
                answered && !right && !chosen && 'border-white/[0.05] text-slate-500',
              )}
            >
              <span>
                <Inline text={opt} />
              </span>
              {answered && right && <Check className="size-4 shrink-0 text-emerald-300" aria-hidden />}
              {answered && chosen && !right && <X className="size-4 shrink-0 text-rose-300" aria-hidden />}
            </button>
          );
        })}
      </div>
      {answered && (
        <p className="mt-4 text-sm leading-relaxed text-slate-400" role="status">
          <span className={picked === q.answer ? 'font-semibold text-emerald-300' : 'font-semibold text-rose-300'}>
            {picked === q.answer ? T.correct : T.incorrect}
          </span>{' '}
          <Inline text={q.explain} />{' '}
          <button
            type="button"
            onClick={() => setPicked(null)}
            className="text-slate-300 underline underline-offset-4 hover:text-white"
          >
            {T.tryAgain}
          </button>
        </p>
      )}
    </fieldset>
  );
}
