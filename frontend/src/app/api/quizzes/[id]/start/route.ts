import { NextRequest, NextResponse } from "next/server";
import { AttemptStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: quizId } = await context.params;
  const quiz = await prisma.quiz.findFirst({
    where: { id: quizId, userId: user.id, deletedAt: null },
  });
  if (!quiz) {
    return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
  }

  // Resume existing active attempt if not expired
  const existing = await prisma.attempt.findFirst({
    where: {
      quizId,
      userId: user.id,
      status: AttemptStatus.IN_PROGRESS,
    },
    orderBy: { startedAt: "desc" },
  });

  if (existing && existing.expiresAt > new Date()) {
    return NextResponse.json({ attemptId: existing.id, resumed: true });
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + quiz.durationMins * 60 * 1000);

  const attempt = await prisma.attempt.create({
    data: {
      userId: user.id,
      quizId,
      status: AttemptStatus.IN_PROGRESS,
      startedAt: now,
      expiresAt,
      totalMarks: quiz.totalMarks,
    },
  });

  return NextResponse.json({ attemptId: attempt.id, resumed: false }, { status: 201 });
}
