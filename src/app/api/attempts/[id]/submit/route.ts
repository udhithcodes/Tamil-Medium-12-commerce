import { NextRequest, NextResponse } from "next/server";
import { AttemptStatus, UnitStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { scoreObjectiveAnswer } from "@/lib/exams/scoring";
import { recordAuditLog } from "@/lib/audit";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const attempt = await prisma.attempt.findFirst({
    where: { id, userId: user.id },
    include: {
      answers: true,
      quiz: {
        include: {
          questions: {
            include: { question: true },
          },
        },
      },
    },
  });

  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
  }
  if (attempt.status !== AttemptStatus.IN_PROGRESS) {
    return NextResponse.json(
      { error: "Examination has already been submitted." },
      { status: 409 }
    );
  }

  const now = new Date();
  const isTimedOut = now > attempt.expiresAt;
  const finalStatus = isTimedOut
    ? AttemptStatus.TIMED_OUT
    : AttemptStatus.SUBMITTED;
  const timeTakenSecs = Math.min(
    attempt.quiz.durationMins * 60,
    Math.max(1, Math.floor((now.getTime() - attempt.startedAt.getTime()) / 1000))
  );

  const answerMap = new Map(attempt.answers.map((a) => [a.questionId, a.answerText]));
  let objectiveScore = 0;
  let objectiveAnswered = 0;
  let objectiveCorrect = 0;

  for (const qq of attempt.quiz.questions) {
    const studentAnswer = answerMap.get(qq.questionId) ?? "";
    const scored = scoreObjectiveAnswer(
      qq.question.type,
      studentAnswer,
      qq.question.correctAnswer,
      qq.marks
    );

    if (scored.isCorrect !== null) {
      objectiveAnswered++;
      if (scored.isCorrect) objectiveCorrect++;
      objectiveScore += scored.marksAwarded;
    }

    await prisma.attemptAnswer.upsert({
      where: {
        attemptId_questionId: {
          attemptId: id,
          questionId: qq.questionId,
        },
      },
      update: {
        isCorrect: scored.isCorrect,
        marksAwarded: scored.marksAwarded,
      },
      create: {
        attemptId: id,
        questionId: qq.questionId,
        answerText: studentAnswer,
        isCorrect: scored.isCorrect,
        marksAwarded: scored.marksAwarded,
      },
    });

    if (scored.isCorrect === false) {
      await prisma.mistakeEntry.create({
        data: {
          userId: user.id,
          subjectId: attempt.quiz.subjectId,
          questionId: qq.questionId,
          prompt: qq.question.questionText,
          wrongAnswer: studentAnswer || "(No answer)",
          correctNote: `${qq.question.correctAnswer} — ${qq.question.explanation}`,
        },
      });
    }
  }

  const updated = await prisma.attempt.update({
    where: { id },
    data: {
      status: finalStatus,
      submittedAt: now,
      objectiveScore,
      timeTakenSecs,
    },
  });

  if (attempt.quiz.unitId) {
    const existingProg = await prisma.unitProgress.findUnique({
      where: {
        userId_unitId: { userId: user.id, unitId: attempt.quiz.unitId },
      },
    });
    const totalAnswered = (existingProg?.questionsAnswered ?? 0) + objectiveAnswered;
    const totalCorrect = (existingProg?.questionsCorrect ?? 0) + objectiveCorrect;
    const masteryPercentage =
      totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

    const unitStatus: UnitStatus =
      masteryPercentage >= 75
        ? UnitStatus.COMPLETED
        : masteryPercentage < 50 && totalAnswered > 0
          ? UnitStatus.NEEDS_REVISION
          : UnitStatus.IN_PROGRESS;

    await prisma.unitProgress.upsert({
      where: {
        userId_unitId: { userId: user.id, unitId: attempt.quiz.unitId },
      },
      update: {
        questionsAnswered: totalAnswered,
        questionsCorrect: totalCorrect,
        masteryPercentage,
        status: unitStatus,
        lastStudiedAt: now,
      },
      create: {
        userId: user.id,
        unitId: attempt.quiz.unitId,
        questionsAnswered: totalAnswered,
        questionsCorrect: totalCorrect,
        masteryPercentage,
        status: unitStatus,
        lastStudiedAt: now,
      },
    });
  }

  await recordAuditLog({
    userId: user.id,
    action: "EXAM_SUBMITTED",
    resource: "Attempt",
    resourceId: id,
    metadata: { objectiveScore, totalMarks: attempt.totalMarks, finalStatus },
  });

  return NextResponse.json({ attempt: updated });
}
