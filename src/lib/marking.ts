import type { AbacusQuestionWithAnswer, QuestionBreakdown } from "./types";

/** One mark per exactly right answer. Anything that isn't a number is blank. */
export function markAnswers(
  questions: AbacusQuestionWithAnswer[],
  answers: unknown
): QuestionBreakdown[] {
  const given = (answers && typeof answers === "object" ? answers : {}) as Record<number, unknown>;
  return questions.map((q) => {
    const raw = given[q.qNo];
    const value = typeof raw === "number" && Number.isFinite(raw) ? raw : null;
    return {
      qNo: q.qNo,
      values: q.values,
      signs: q.signs,
      opKind: q.opKind,
      correctAnswer: q.answer,
      givenAnswer: value,
      isCorrect: value !== null && value === q.answer,
    };
  });
}

/** The time to record: what the browser reports, but never more than has really
 * passed since the test was created, nor more than an exam allows. */
export function recordedSeconds(
  reported: unknown,
  test: { mode: string; durationMinutes: number; createdAt: string },
  now: number = Date.now()
): number {
  const seconds = typeof reported === "number" && Number.isFinite(reported) ? reported : 0;
  const passed = Math.max(0, (now - new Date(test.createdAt).getTime()) / 1000) + 5; // small leeway
  const limit = test.mode === "exam" ? Math.min(passed, test.durationMinutes * 60) : passed;
  return Math.round(Math.min(Math.max(0, seconds), limit));
}
