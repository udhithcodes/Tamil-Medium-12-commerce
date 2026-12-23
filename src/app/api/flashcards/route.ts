import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Medium } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

const createCardSchema = z.object({
  subjectId: z.string().min(1),
  unitId: z.string().optional().nullable(),
  front: z.string().trim().min(1).max(1000),
  back: z.string().trim().min(1).max(2000),
  language: z.nativeEnum(Medium).default(Medium.ENGLISH),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const flashcards = await prisma.flashcard.findMany({
    where: { userId: user.id },
    orderBy: { nextReviewAt: "asc" },
    include: {
      subject: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ flashcards });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = createCardSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid flashcard data" }, { status: 400 });
  }

  const card = await prisma.flashcard.create({
    data: {
      userId: user.id,
      subjectId: parsed.data.subjectId,
      unitId: parsed.data.unitId ?? null,
      front: parsed.data.front,
      back: parsed.data.back,
      language: parsed.data.language,
    },
  });

  return NextResponse.json({ flashcard: card }, { status: 201 });
}
