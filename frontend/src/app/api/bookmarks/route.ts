import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const bookmarks = await prisma.bookmark.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      question: {
        include: {
          subject: { select: { id: true, name: true } },
        },
      },
    },
  });

  return NextResponse.json({ bookmarks });
}

const toggleSchema = z.object({
  questionId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Question ID required" }, { status: 400 });
  }

  const existing = await prisma.bookmark.findUnique({
    where: {
      userId_questionId: {
        userId: user.id,
        questionId: parsed.data.questionId,
      },
    },
  });

  if (existing) {
    await prisma.bookmark.delete({ where: { id: existing.id } });
    return NextResponse.json({ bookmarked: false });
  }

  await prisma.bookmark.create({
    data: {
      userId: user.id,
      questionId: parsed.data.questionId,
    },
  });
  return NextResponse.json({ bookmarked: true });
}
