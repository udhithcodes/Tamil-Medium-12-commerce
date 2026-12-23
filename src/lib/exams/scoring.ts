import { QuestionType } from "@prisma/client";

const OBJECTIVE_TYPES = new Set<QuestionType>([
  QuestionType.MCQ,
  QuestionType.TRUE_FALSE,
  QuestionType.FILL_BLANK,
  QuestionType.ONE_WORD,
]);

export function isObjectiveQuestionType(type: QuestionType): boolean {
  return OBJECTIVE_TYPES.has(type);
}

export function normalizeObjectiveAnswer(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function scoreObjectiveAnswer(
  type: QuestionType,
  studentAnswer: string | null | undefined,
  correctAnswer: string,
  maxMarks: number
): { isCorrect: boolean | null; marksAwarded: number } {
  if (!isObjectiveQuestionType(type)) {
    return { isCorrect: null, marksAwarded: 0 };
  }
  if (!studentAnswer || !studentAnswer.trim()) {
    return { isCorrect: false, marksAwarded: 0 };
  }
  const isCorrect =
    normalizeObjectiveAnswer(studentAnswer) ===
    normalizeObjectiveAnswer(correctAnswer);
  return {
    isCorrect,
    marksAwarded: isCorrect ? maxMarks : 0,
  };
}
