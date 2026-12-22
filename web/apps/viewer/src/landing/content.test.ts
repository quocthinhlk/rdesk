import { describe, expect, it } from 'vitest';
import { courses } from './catalog.ts';
import type { Block, CourseContent, Lesson } from './lesson-types.ts';

const files = import.meta.glob<{ default: CourseContent }>('./content/*.ts', { eager: true });

function texts(lesson: Lesson): string[] {
  const fromBlock = (b: Block): string[] => {
    switch (b.kind) {
      case 'p':
      case 'h':
      case 'note':
        return [b.text];
      case 'list':
        return b.items;
      case 'code':
        return b.caption ? [b.caption] : [];
      case 'table':
        return [...b.head, ...b.rows.flat()];
    }
  };
  return [
    lesson.summary,
    ...lesson.body.flatMap(fromBlock),
    ...lesson.takeaways,
    lesson.exercise.title,
    ...lesson.exercise.steps,
    ...lesson.quiz.flatMap((q) => [q.question, ...q.options, q.explain]),
  ];
}

describe('course content', () => {
  it('has no file without a course', () => {
    const slugs = new Set(courses.map((c) => c.slug));
    for (const path of Object.keys(files)) {
      expect(slugs.has(path.replace('./content/', '').replace('.ts', ''))).toBe(true);
    }
  });

  for (const course of courses) {
    describe(course.slug, () => {
      const content = files[`./content/${course.slug}.ts`]?.default;

      it('exists and follows the syllabus', () => {
        expect(content, `missing content/${course.slug}.ts`).toBeDefined();
        if (!content) return;
        expect(content.slug).toBe(course.slug);
        expect(content.modules.map((m) => m.lessons.map((l) => l.title))).toEqual(course.modules.map((m) => m.lessons));
      });

      it('has a body, an exercise and a fair quiz in every lesson', () => {
        for (const lesson of content?.modules.flatMap((m) => m.lessons) ?? []) {
          expect(lesson.body.length, lesson.title).toBeGreaterThan(3);
          expect(lesson.minutes, lesson.title).toBeGreaterThan(0);
          expect(lesson.takeaways.length, lesson.title).toBeGreaterThan(0);
          expect(lesson.exercise.steps.length, lesson.title).toBeGreaterThan(0);
          expect(lesson.quiz.length, lesson.title).toBeGreaterThan(0);
          for (const q of lesson.quiz) {
            expect(q.answer, q.question).toBeGreaterThanOrEqual(0);
            expect(q.answer, q.question).toBeLessThan(q.options.length);
            expect(new Set(q.options).size, q.question).toBe(q.options.length);
          }
        }
      });

      it('links only to the course material', () => {
        const allowed = new Set(course.resources.map((r) => r.url));
        for (const lesson of content?.modules.flatMap((m) => m.lessons) ?? []) {
          for (const text of texts(lesson)) {
            for (const m of text.matchAll(/\]\((\S+?)\)/g)) {
              expect(allowed.has(m[1] ?? ''), `${lesson.title}: ${m[1]}`).toBe(true);
            }
          }
        }
      });
    });
  }
});
