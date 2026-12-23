import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AttemptStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

const autosaveSchema = z.object({
  questionId: z.string().min(1),
  answerText: z.string().max(10000).optional(),
  markedForReview: z.array(z.string()).optional(),
});

export async function GET(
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
          subject: { select: { id: true, name: true, nameTamil: true } },
          unit: { select: { id: true, title: true } },
          questions: {
            orderBy: { sortOrder: "asc" },
            include: {
              question: true,
            },
          },
        },
      },
    },
  });

  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
  }

  const isInProgress = attempt.status === AttemptStatus.IN_PROGRESS;

  // SECURITY: Never send correctAnswer, explanation, or markingPoints before submission!
  const sanitizedQuestions = attempt.quiz.questions.map((qq) => ({
    id: qq.question.id,
    sortOrder: qq.sortOrder,
    marks: qq.marks,
    category: qq.question.category,
    type: qq.question.type,
    difficulty: qq.question.difficulty,
    language: qq.question.language,
    questionText: qq.question.questionText,
    options: qq.question.options,
    ...(isInProgress
      ? {}
      : {
          correctAnswer: qq.question.correctAnswer,
          explanation: qq.question.explanation,
          markingPoints: qq.question.markingPoints,
        }),
  }));

  return NextResponse.json({
    attempt: {
      id: attempt.id,
      quizId: attempt.quizId,
      status: attempt.status,
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      submittedAt: attempt.submittedAt,
      objectiveScore: attempt.objectiveScore,
      selfAssessedScore: attempt.selfAssessedScore,
      totalMarks: attempt.totalMarks,
      timeTakenSecs: attempt.timeTakenSecs,
      markedForReview: attempt.markedForReview,
      answers: attempt.answers,
    },
    quiz: {
      id: attempt.quiz.id,
      title: attempt.quiz.title,
      durationMins: attempt.quiz.durationMins,
      subject: attempt.quiz.subject,
      unit: attempt.quiz.unit,
      questions: sanitizedQuestions,
    },
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const attempt = await prisma.attempt.findFirst({
    where: { id, userId: user.id },
  });
  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
  }
  if (attempt.status !== AttemptStatus.IN_PROGRESS) {
    return NextResponse.json(
      { error: "Attempt is already submitted." },
      { status: 409 }
    );
  }
  if (new Date() > attempt.expiresAt) {
    return NextResponse.json(
      { error: "Examination timer has expired. Please submit." },
      { status: 409 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = autosaveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid autosave payload" }, { status: 400 });
  }

  if (parsed.data.answerText !== undefined) {
    await prisma.attemptAnswer.upsert({
      where: {
        attemptId_questionId: {
          attemptId: id,
          questionId: parsed.data.questionId,
        },
      },
      update: { answerText: parsed.data.answerText },
      create: {
        attemptId: id,
        questionId: parsed.data.questionId,
        answerText: parsed.data.answerText,
      },
    });
  }

  if (parsed.data.markedForReview) {
    await prisma.attempt.update({
      where: { id },
      data: { markedForReview: parsed.data.markedForReview },
    });
  }

  return NextResponse.json({ ok: true });
}
