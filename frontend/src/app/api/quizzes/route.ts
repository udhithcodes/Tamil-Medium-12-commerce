import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { QuestionCategory } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser, isConsentBlocked } from "@/lib/auth/session";

const createQuizSchema = z.object({
  subjectId: z.string().min(1),
  unitId: z.string().optional().nullable(),
  chapterId: z.string().optional().nullable(),
  title: z.string().trim().min(3).max(140),
  durationMins: z.coerce.number().int().min(5).max(180).default(30),
  isUnitExam: z.boolean().default(false),
  questionIds: z.array(z.string()).optional(),
  category: z.nativeEnum(QuestionCategory).optional(),
  questionCount: z.coerce.number().int().min(1).max(500).optional(),
});

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const subjectId = req.nextUrl.searchParams.get("subjectId");
  const quizzes = await prisma.quiz.findMany({
    where: {
      userId: user.id,
      deletedAt: null,
      ...(subjectId ? { subjectId } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      subject: { select: { id: true, name: true, nameTamil: true } },
      unit: { select: { id: true, title: true } },
      _count: { select: { questions: true, attempts: true } },
      attempts: {
        where: { userId: user.id },
        orderBy: { startedAt: "desc" },
        take: 1,
        select: {
          id: true,
          status: true,
          objectiveScore: true,
          selfAssessedScore: true,
          totalMarks: true,
          submittedAt: true,
        },
      },
    },
  });

  return NextResponse.json({ quizzes });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (isConsentBlocked(user)) {
    return NextResponse.json(
      { error: "Parental consent must be verified first." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = createQuizSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid quiz payload" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const questions = await prisma.question.findMany({
    where: {
      userId: user.id,
      deletedAt: null,
      subjectId: data.subjectId,
      ...(data.unitId ? { unitId: data.unitId } : {}),
      ...(data.chapterId ? { chapterId: data.chapterId } : {}),
      ...(data.category ? { category: data.category } : {}),
      ...(data.questionIds && data.questionIds.length > 0
        ? { id: { in: data.questionIds } }
        : {}),
    },
    take: data.questionIds?.length
      ? data.questionIds.length
      : (data.questionCount ?? 500),
    orderBy: [{ chapter: { chapterNumber: "asc" } }, { marks: "asc" }, { createdAt: "asc" }],
  });

  if (questions.length === 0) {
    return NextResponse.json(
      {
        error:
          "No questions found matching your selection. Generate questions first before creating a quiz.",
      },
      { status: 400 }
    );
  }

  const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);

  const quiz = await prisma.quiz.create({
    data: {
      userId: user.id,
      subjectId: data.subjectId,
      unitId: data.unitId ?? null,
      chapterId: data.chapterId ?? null,
      title: data.title,
      durationMins: data.durationMins,
      totalMarks,
      isUnitExam: data.isUnitExam,
      questions: {
        create: questions.map((q, idx) => ({
          questionId: q.id,
          sortOrder: idx + 1,
          marks: q.marks,
        })),
      },
    },
    include: {
      _count: { select: { questions: true } },
    },
  });

  return NextResponse.json({ quiz }, { status: 201 });
}
