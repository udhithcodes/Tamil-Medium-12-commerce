import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AttemptStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

const selfAssessSchema = z.object({
  questionId: z.string().min(1),
  marks: z.coerce.number().min(0).max(10),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const attempt = await prisma.attempt.findFirst({
    where: { id, userId: user.id },
  });
  if (!attempt || attempt.status === AttemptStatus.IN_PROGRESS) {
    return NextResponse.json(
      { error: "Self-assessment is only available after submission." },
      { status: 400 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = selfAssessSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid self-assessment marks" }, { status: 400 });
  }

  await prisma.attemptAnswer.upsert({
    where: {
      attemptId_questionId: {
        attemptId: id,
        questionId: parsed.data.questionId,
      },
    },
    update: { selfAssessedMarks: parsed.data.marks },
    create: {
      attemptId: id,
      questionId: parsed.data.questionId,
      selfAssessedMarks: parsed.data.marks,
    },
  });

  const allAnswers = await prisma.attemptAnswer.findMany({
    where: { attemptId: id },
  });
  const selfAssessedScore = allAnswers.reduce(
    (sum, a) => sum + (a.selfAssessedMarks ?? 0),
    0
  );

  await prisma.attempt.update({
    where: { id },
    data: { selfAssessedScore },
  });

  return NextResponse.json({ ok: true, selfAssessedScore });
}
