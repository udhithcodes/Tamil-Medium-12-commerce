import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import {
  getPrivateObjectBuffer,
  verifyLocalDownloadToken,
} from "@/lib/storage/private-storage";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const exp = req.nextUrl.searchParams.get("exp");
  const sig = req.nextUrl.searchParams.get("sig");

  if (!verifyLocalDownloadToken(id, exp, sig)) {
    return NextResponse.json({ error: "Invalid or expired download link" }, { status: 403 });
  }

  const doc = await prisma.document.findFirst({
    where: { id, userId: user.id, deletedAt: null },
  });
  if (!doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const buffer = await getPrivateObjectBuffer(doc.storageKey);
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${encodeURIComponent(doc.originalFileName)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
