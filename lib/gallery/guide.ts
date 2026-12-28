/** What a visitor needs to know to get around, in the order it is shown. */
export const LESSONS = ["look", "walk", "through"] as const;
export type Lesson = (typeof LESSONS)[number];

export function nextLesson(learned: readonly Lesson[]): Lesson | null {
  return LESSONS.find((lesson) => !learned.includes(lesson)) ?? null;
}
