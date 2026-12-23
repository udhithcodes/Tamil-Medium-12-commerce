import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

const updateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  nameTamil: z.string().trim().max(80).optional().nullable(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const existing = await prisma.subject.findFirst({
    where: { id, userId: user.id, isCustom: true, deletedAt: null },
  });
  if (!existing) {
    return NextResponse.json({ error: "Custom subject not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const subject = await prisma.subject.update({
    where: { id },
    data: parsed.data,
  });

  return NextResponse.json({ subject });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const existing = await prisma.subject.findFirst({
    where: { id, userId: user.id, isCustom: true, deletedAt: null },
  });
  if (!existing) {
    return NextResponse.json({ error: "Custom subject not found" }, { status: 404 });
  }

  await prisma.subject.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  return NextResponse.json({ ok: true });
}
