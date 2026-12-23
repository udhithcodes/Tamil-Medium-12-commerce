import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  status: z.nativeEnum(TaskStatus).optional(),
  plannedMins: z.coerce.number().int().min(5).max(480).optional(),
  dueDate: z.string().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const existing = await prisma.studyTask.findFirst({
    where: { id, userId: user.id },
  });
  if (!existing) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = updateTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const task = await prisma.studyTask.update({
    where: { id },
    data: {
      ...(parsed.data.title ? { title: parsed.data.title } : {}),
      ...(parsed.data.plannedMins ? { plannedMins: parsed.data.plannedMins } : {}),
      ...(parsed.data.dueDate ? { dueDate: new Date(parsed.data.dueDate) } : {}),
      ...(parsed.data.status
        ? {
            status: parsed.data.status,
            completedAt:
              parsed.data.status === TaskStatus.COMPLETED ? new Date() : null,
          }
        : {}),
    },
  });

  return NextResponse.json({ task });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const existing = await prisma.studyTask.findFirst({
    where: { id, userId: user.id },
  });
  if (!existing) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  await prisma.studyTask.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
