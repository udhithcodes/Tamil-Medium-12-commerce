import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { clearSessionCookie, getSessionUser } from "@/lib/auth/session";
import { deletePrivateObject } from "@/lib/storage/private-storage";
import { recordAuditLog } from "@/lib/audit";

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const docs = await prisma.document.findMany({
    where: { userId: user.id },
    select: { storageKey: true },
  });

  for (const d of docs) {
    await deletePrivateObject(d.storageKey);
  }

  await recordAuditLog({
    userId: user.id,
    action: "ACCOUNT_DELETED",
    resource: "User",
    resourceId: user.id,
  });

  await prisma.user.delete({ where: { id: user.id } });

  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
