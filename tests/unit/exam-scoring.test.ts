import { describe, it, expect } from "vitest";
import { QuestionType } from "@prisma/client";
import { scoreObjectiveAnswer } from "@/lib/exams/scoring";

describe("Objective exam scoring", () => {
  it("scores MCQ answers case-insensitively", () => {
    expect(
      scoreObjectiveAnswer(QuestionType.MCQ, " option a ", "Option A", 1)
    ).toEqual({ isCorrect: true, marksAwarded: 1 });

    expect(
      scoreObjectiveAnswer(QuestionType.MCQ, "Option B", "Option A", 1)
    ).toEqual({ isCorrect: false, marksAwarded: 0 });
  });

  it("leaves descriptive answers for self-assessment", () => {
    expect(
      scoreObjectiveAnswer(QuestionType.DESCRIPTIVE, "Long essay...", "Key points", 5)
    ).toEqual({ isCorrect: null, marksAwarded: 0 });
  });
});
