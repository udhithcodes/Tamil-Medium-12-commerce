import { NextRequest, NextResponse } from "next/server";
import { QuestionCategory, Medium } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") ?? 1));
  const limit = Math.min(50, Math.max(1, Number(req.nextUrl.searchParams.get("limit") ?? 20)));
  const subjectId = req.nextUrl.searchParams.get("subjectId");
  const unitId = req.nextUrl.searchParams.get("unitId");
  const category = req.nextUrl.searchParams.get("category") as QuestionCategory | null;
  const language = req.nextUrl.searchParams.get("language") as Medium | null;

  const where = {
    userId: user.id,
    deletedAt: null,
    ...(subjectId ? { subjectId } : {}),
    ...(unitId ? { unitId } : {}),
    ...(category ? { category } : {}),
    ...(language ? { language } : {}),
  };

  const [questions, total] = await Promise.all([
    prisma.question.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        subject: { select: { id: true, name: true, nameTamil: true } },
        unit: { select: { id: true, title: true } },
        sources: {
          include: {
            document: { select: { id: true, title: true } },
          },
        },
      },
    }),
    prisma.question.count({ where }),
  ]);

  return NextResponse.json({
    questions,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}
