// Loads a course's lessons on demand: each content file becomes its own chunk.
import type { CourseContent } from './lesson-types.ts';

const files = import.meta.glob<{ default: CourseContent }>('./content/*.ts');

export async function loadCourseContent(slug: string): Promise<CourseContent | null> {
  const load = files[`./content/${slug}.ts`];
  if (!load) return null;
  return (await load()).default;
}

/** "2-3" is the third lesson of the second module, both counted from 1. */
export function lessonId(moduleIndex: number, lessonIndex: number): string {
  return `${moduleIndex + 1}-${lessonIndex + 1}`;
}

export function parseLessonId(id: string | undefined): [number, number] | null {
  const m = /^(\d+)-(\d+)$/.exec(id ?? '');
  if (!m) return null;
  return [Number(m[1]) - 1, Number(m[2]) - 1];
}
