import { NextRequest, NextResponse } from "next/server";
import { QuestionCategory, Medium, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") ?? 1));
  const limit = Math.min(500, Math.max(1, Number(req.nextUrl.searchParams.get("limit") ?? 100)));
  const subjectId = req.nextUrl.searchParams.get("subjectId");
  const unitId = req.nextUrl.searchParams.get("unitId");
  const chapterId = req.nextUrl.searchParams.get("chapterId");
  const documentId = req.nextUrl.searchParams.get("documentId");
  const category = req.nextUrl.searchParams.get("category") as QuestionCategory | null;
  const language = req.nextUrl.searchParams.get("language") as Medium | null;

  const baseWhere: Prisma.QuestionWhereInput = {
    userId: user.id,
    deletedAt: null,
    ...(subjectId ? { subjectId } : {}),
    ...(unitId ? { unitId } : {}),
    ...(chapterId ? { chapterId } : {}),
    ...(language ? { language } : {}),
    ...(documentId ? { sources: { some: { documentId } } } : {}),
  };

  const where: Prisma.QuestionWhereInput = {
    ...baseWhere,
    ...(category ? { category } : {}),
  };

  const [questions, total, groupedCounts] = await Promise.all([
    prisma.question.findMany({
      where,
      orderBy: [{ chapter: { chapterNumber: "asc" } }, { marks: "asc" }, { createdAt: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        subject: { select: { id: true, name: true, nameTamil: true } },
        unit: { select: { id: true, title: true } },
        chapter: { select: { id: true, chapterNumber: true, title: true, startPage: true, endPage: true } },
        sources: {
          include: {
            document: { select: { id: true, title: true } },
          },
        },
      },
    }),
    prisma.question.count({ where }),
    prisma.question.groupBy({
      by: ["category"],
      where: baseWhere,
      _count: { _all: true },
    }),
  ]);

  const counts: Record<string, number> = {
    ALL: 0,
    ONE_MARK: 0,
    TWO_MARK: 0,
    THREE_MARK: 0,
    FIVE_MARK: 0,
  };
  for (const row of groupedCounts) {
    counts[row.category] = row._count._all;
    counts.ALL = (counts.ALL ?? 0) + row._count._all;
  }

  return NextResponse.json({
    questions,
    counts,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}
