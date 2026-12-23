import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import {
  createSignedDownloadUrl,
  deletePrivateObject,
} from "@/lib/storage/private-storage";
import { recordAuditLog } from "@/lib/audit";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const document = await prisma.document.findFirst({
    where: { id, userId: user.id, deletedAt: null },
    include: {
      subject: true,
      unit: true,
      chapters: {
        where: { deletedAt: null },
        orderBy: { chapterNumber: "asc" },
        include: {
          _count: { select: { chunks: true } },
          chunks: {
            orderBy: [{ pageNumber: "asc" }, { chunkIndex: "asc" }],
            take: 10,
            select: {
              id: true,
              pageNumber: true,
              chunkIndex: true,
              tokenCount: true,
              content: true,
            },
          },
        },
      },
      pages: {
        orderBy: { pageNumber: "asc" },
        select: {
          id: true,
          pageNumber: true,
          isScanned: true,
          usedOcr: true,
          detectedLanguage: true,
          legacyFontDetected: true,
        },
      },
      _count: { select: { chunks: true } },
    },
  });

  if (!document) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const signedUrl = await createSignedDownloadUrl(document.id, document.storageKey, 300);

  return NextResponse.json({ document, signedUrl });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const document = await prisma.document.findFirst({
    where: { id, userId: user.id, deletedAt: null },
  });

  if (!document) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  // Delete private file & all derived pages, chunks, vectors, and chapters
  await deletePrivateObject(document.storageKey);

  await prisma.$transaction([
    prisma.questionSource.deleteMany({ where: { documentId: id } }),
    prisma.documentChunk.deleteMany({ where: { documentId: id } }),
    prisma.documentPage.deleteMany({ where: { documentId: id } }),
    prisma.chapter.updateMany({
      where: { documentId: id },
      data: { deletedAt: new Date() },
    }),
    prisma.document.update({
      where: { id },
      data: { deletedAt: new Date() },
    }),
  ]);

  await recordAuditLog({
    userId: user.id,
    action: "DOCUMENT_DELETE",
    resource: "Document",
    resourceId: id,
  });

  return NextResponse.json({ ok: true });
}
