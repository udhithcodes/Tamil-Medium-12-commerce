import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { UnitStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: unitId } = await context.params;
  const unit = await prisma.unit.findFirst({
    where: { id: unitId, deletedAt: null },
    include: {
      subject: true,
      chapters: {
        where: { deletedAt: null },
        orderBy: { chapterNumber: "asc" },
      },
      documents: {
        where: { userId: user.id, deletedAt: null },
        orderBy: { createdAt: "desc" },
      },
      questions: {
        where: { userId: user.id, deletedAt: null },
        orderBy: [{ marks: "asc" }, { createdAt: "desc" }],
      },
      quizzes: {
        where: { userId: user.id, deletedAt: null },
        orderBy: { createdAt: "desc" },
        include: {
          attempts: {
            where: { userId: user.id },
            orderBy: { startedAt: "desc" },
            take: 3,
          },
        },
      },
      unitProgress: {
        where: { userId: user.id },
        take: 1,
      },
    },
  });

  if (!unit) {
    return NextResponse.json({ error: "Unit not found" }, { status: 404 });
  }

  return NextResponse.json({
    unit,
    progress: unit.unitProgress[0] ?? {
      status: UnitStatus.NOT_STARTED,
      masteryPercentage: 0,
      questionsAnswered: 0,
      questionsCorrect: 0,
      revisionChecklist: [
        { label: "Read chapter notes / PDF", done: false },
        { label: "Practice 1-mark & 2-mark questions", done: false },
        { label: "Review 3-mark & 5-mark answers", done: false },
        { label: "Complete Unit Examination", done: false },
      ],
    },
  });
}

const updateProgressSchema = z.object({
  status: z.nativeEnum(UnitStatus).optional(),
  revisionChecklist: z
    .array(z.object({ label: z.string(), done: z.boolean() }))
    .optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: unitId } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = updateProgressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid progress payload" }, { status: 400 });
  }

  const progress = await prisma.unitProgress.upsert({
    where: { userId_unitId: { userId: user.id, unitId } },
    update: {
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
      ...(parsed.data.revisionChecklist
        ? { revisionChecklist: parsed.data.revisionChecklist }
        : {}),
      lastStudiedAt: new Date(),
    },
    create: {
      userId: user.id,
      unitId,
      status: parsed.data.status ?? UnitStatus.IN_PROGRESS,
      revisionChecklist: parsed.data.revisionChecklist ?? [],
      lastStudiedAt: new Date(),
    },
  });

  return NextResponse.json({ progress });
}
