import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser, isConsentBlocked } from "@/lib/auth/session";

const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(500).optional(),
  subjectId: z.string().optional().nullable(),
  unitId: z.string().optional().nullable(),
  chapterId: z.string().optional().nullable(),
  dueDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), {
    message: "Valid due date is required",
  }),
  plannedMins: z.coerce.number().int().min(5).max(480).default(45),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [tasks, sessions] = await Promise.all([
    prisma.studyTask.findMany({
      where: { userId: user.id },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      include: {
        subject: { select: { id: true, name: true, color: true } },
        unit: { select: { id: true, title: true } },
      },
    }),
    prisma.studySession.findMany({
      where: { userId: user.id },
      orderBy: { startedAt: "desc" },
      take: 25,
      include: {
        subject: { select: { id: true, name: true } },
      },
    }),
  ]);

  return NextResponse.json({ tasks, sessions });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (isConsentBlocked(user)) {
    return NextResponse.json({ error: "Parental consent required" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid task payload" },
      { status: 400 }
    );
  }

  const task = await prisma.studyTask.create({
    data: {
      userId: user.id,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      subjectId: parsed.data.subjectId ?? null,
      unitId: parsed.data.unitId ?? null,
      chapterId: parsed.data.chapterId ?? null,
      dueDate: new Date(parsed.data.dueDate),
      plannedMins: parsed.data.plannedMins,
    },
  });

  return NextResponse.json({ task }, { status: 201 });
}
