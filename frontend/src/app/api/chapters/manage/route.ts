import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

const manageChapterSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("rename"),
    chapterId: z.string().min(1),
    title: z.string().trim().min(2).max(140),
  }),
  z.object({
    action: z.literal("merge"),
    sourceChapterId: z.string().min(1),
    targetChapterId: z.string().min(1),
  }),
  z.object({
    action: z.literal("split"),
    chapterId: z.string().min(1),
    splitAtPage: z.coerce.number().int().min(1),
    newTitle: z.string().trim().min(2).max(140),
  }),
  z.object({
    action: z.literal("reorder"),
    orderedChapterIds: z.array(z.string().min(1)).min(1),
  }),
]);

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = manageChapterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid chapter action" },
      { status: 400 }
    );
  }

  const data = parsed.data;

  if (data.action === "rename") {
    const ch = await prisma.chapter.findFirst({
      where: {
        id: data.chapterId,
        deletedAt: null,
        document: { userId: user.id },
      },
    });
    if (!ch) return NextResponse.json({ error: "Chapter not found" }, { status: 404 });

    const updated = await prisma.chapter.update({
      where: { id: ch.id },
      data: { title: data.title },
    });
    return NextResponse.json({ chapter: updated });
  }

  if (data.action === "merge") {
    if (data.sourceChapterId === data.targetChapterId) {
      return NextResponse.json({ error: "Cannot merge a chapter into itself" }, { status: 400 });
    }
    const [source, target] = await Promise.all([
      prisma.chapter.findFirst({
        where: { id: data.sourceChapterId, deletedAt: null, document: { userId: user.id } },
      }),
      prisma.chapter.findFirst({
        where: { id: data.targetChapterId, deletedAt: null, document: { userId: user.id } },
      }),
    ]);
    if (!source || !target) {
      return NextResponse.json({ error: "Chapters not found" }, { status: 404 });
    }

    await prisma.$transaction([
      prisma.documentChunk.updateMany({
        where: { chapterId: source.id },
        data: { chapterId: target.id },
      }),
      prisma.question.updateMany({
        where: { chapterId: source.id },
        data: { chapterId: target.id },
      }),
      prisma.chapter.update({
        where: { id: target.id },
        data: {
          startPage: Math.min(source.startPage ?? 1, target.startPage ?? 1),
          endPage: Math.max(source.endPage ?? 1, target.endPage ?? 1),
        },
      }),
      prisma.chapter.update({
        where: { id: source.id },
        data: { deletedAt: new Date() },
      }),
    ]);
    return NextResponse.json({ ok: true });
  }

  if (data.action === "split") {
    const ch = await prisma.chapter.findFirst({
      where: { id: data.chapterId, deletedAt: null, document: { userId: user.id } },
    });
    if (!ch) return NextResponse.json({ error: "Chapter not found" }, { status: 404 });

    const newChapter = await prisma.chapter.create({
      data: {
        unitId: ch.unitId,
        documentId: ch.documentId,
        chapterNumber: ch.chapterNumber + 1,
        title: data.newTitle,
        startPage: data.splitAtPage,
        endPage: ch.endPage,
      },
    });

    await prisma.$transaction([
      prisma.chapter.update({
        where: { id: ch.id },
        data: { endPage: Math.max(ch.startPage ?? 1, data.splitAtPage - 1) },
      }),
      prisma.documentChunk.updateMany({
        where: { chapterId: ch.id, pageNumber: { gte: data.splitAtPage } },
        data: { chapterId: newChapter.id },
      }),
    ]);

    return NextResponse.json({ chapter: newChapter }, { status: 201 });
  }

  // Reorder
  await prisma.$transaction(
    data.orderedChapterIds.map((id, idx) =>
      prisma.chapter.updateMany({
        where: { id, document: { userId: user.id } },
        data: { chapterNumber: idx + 1 },
      })
    )
  );
  return NextResponse.json({ ok: true });
}
