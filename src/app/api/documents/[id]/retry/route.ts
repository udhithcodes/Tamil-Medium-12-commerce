import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { enqueueDocumentProcessing } from "@/lib/queue/document-queue";

export async function POST(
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

  await prisma.document.update({
    where: { id },
    data: {
      status: "QUEUED",
      errorMessage: null,
      retryCount: { increment: 1 },
    },
  });

  await enqueueDocumentProcessing(id);
  return NextResponse.json({ ok: true });
}
