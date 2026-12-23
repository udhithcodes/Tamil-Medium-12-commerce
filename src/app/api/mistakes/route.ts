import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const mistakes = await prisma.mistakeEntry.findMany({
    where: { userId: user.id },
    orderBy: [{ resolved: "asc" }, { createdAt: "desc" }],
    include: {
      subject: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ mistakes });
}

const resolveSchema = z.object({
  id: z.string().min(1),
  resolved: z.boolean(),
});

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = resolveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const updated = await prisma.mistakeEntry.updateMany({
    where: { id: parsed.data.id, userId: user.id },
    data: { resolved: parsed.data.resolved },
  });

  return NextResponse.json({ ok: updated.count > 0 });
}
