// The shape of written lesson content. Each course has one file in ./content/<slug>.ts whose default
// export is a CourseContent; it is loaded only when a lesson of that course is opened.
//
// Text fields allow three inline marks and nothing else: `code`, **bold** and [label](https://url).

export type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h'; text: string }
  | { kind: 'list'; items: string[]; ordered?: boolean }
  | { kind: 'code'; lang: string; code: string; caption?: string }
  | { kind: 'note'; tone: 'tip' | 'warning'; text: string }
  | { kind: 'table'; head: string[]; rows: string[][] };

export type QuizQuestion = {
  question: string;
  options: string[];
  /** Index into options. */
  answer: number;
  /** Shown after answering. */
  explain: string;
};

export type Lesson = {
  /** Must equal the lesson title in catalog.ts. */
  title: string;
  minutes: number;
  /** One or two sentences shown under the title. */
  summary: string;
  body: Block[];
  takeaways: string[];
  exercise: { title: string; steps: string[] };
  quiz: QuizQuestion[];
};

export type CourseContent = {
  slug: string;
  /** One entry per module in catalog order; lessons in catalog order. */
  modules: { lessons: Lesson[] }[];
};
