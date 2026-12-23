import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

const createUnitSchema = z.object({
  subjectId: z.string().min(1),
  unitNumber: z.coerce.number().int().min(1).max(100),
  title: z.string().trim().min(2).max(120),
  titleTamil: z.string().trim().max(120).optional(),
});

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = createUnitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid unit data" }, { status: 400 });
  }

  const subject = await prisma.subject.findFirst({
    where: {
      id: parsed.data.subjectId,
      deletedAt: null,
      OR: [{ userId: user.id }, { isCustom: false }],
    },
  });
  if (!subject) {
    return NextResponse.json({ error: "Subject not found" }, { status: 404 });
  }

  const unit = await prisma.unit.create({
    data: {
      subjectId: subject.id,
      unitNumber: parsed.data.unitNumber,
      title: parsed.data.title,
      titleTamil: parsed.data.titleTamil ?? null,
    },
  });

  return NextResponse.json({ unit }, { status: 201 });
}
