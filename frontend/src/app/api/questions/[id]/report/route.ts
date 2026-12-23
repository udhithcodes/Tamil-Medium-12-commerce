import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

const reportSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please provide a reason (3+ chars)" }, { status: 400 });
  }

  const existing = await prisma.question.findFirst({
    where: { id, userId: user.id, deletedAt: null },
  });
  if (!existing) {
    return NextResponse.json({ error: "Question not found" }, { status: 404 });
  }

  const updated = await prisma.question.update({
    where: { id },
    data: {
      reportedWrong: true,
      reportReason: parsed.data.reason,
    },
  });

  return NextResponse.json({ question: updated });
}
