// /courses: every course, filtered by ?category=.
import { cn } from '@rdesk/ui';
import { useSearchParams } from 'react-router';
import { t } from '../strings/index.ts';
import { type CategoryId, categories, courses } from './catalog.ts';
import { CourseCard, Shell, SitePage } from './site.tsx';

const L = t.landing;

function isCategory(v: string | null): v is CategoryId {
  return categories.some((c) => c.id === v);
}

export function CoursesPage() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('category');
  const category = isCategory(raw) ? raw : null;
  const shown = courses.filter((c) => category === null || c.category === category);

  const choose = (id: CategoryId | null) => {
    setParams(id ? { category: id } : {}, { preventScrollReset: true });
  };

  const filters: [CategoryId | null, string][] = [
    [null, L.filterAll],
    ...categories.map((c): [CategoryId, string] => [c.id, c.name]),
  ];

  return (
    <SitePage title={L.pageTitle(L.coursesTitle)}>
      <section className="border-b border-white/[0.06]">
        <Shell className="py-14 sm:py-16">
          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">{L.coursesTitle}</h1>
          <p className="mt-4 max-w-2xl text-lg text-slate-400">{L.coursesLead}</p>
          <fieldset aria-label={L.nav.categories} className="mt-8 flex flex-wrap gap-2">
            {filters.map(([id, name]) => (
              <button
                key={name}
                type="button"
                onClick={() => choose(id)}
                aria-pressed={category === id}
                className={cn(
                  'rounded-full border px-4 py-1.5 text-sm transition-colors',
                  category === id
                    ? 'border-brand-strong bg-brand-strong font-semibold text-on-brand'
                    : 'border-white/10 text-slate-300 hover:border-white/25 hover:text-white',
                )}
              >
                {name}
              </button>
            ))}
          </fieldset>
        </Shell>
      </section>
      <Shell className="py-12 sm:py-14">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="course-list">
          {shown.map((course) => (
            <li key={course.slug}>
              <CourseCard course={course} />
            </li>
          ))}
        </ul>
      </Shell>
    </SitePage>
  );
}
