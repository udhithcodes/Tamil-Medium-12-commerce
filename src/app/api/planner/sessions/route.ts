import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

const sessionSchema = z.object({
  subjectId: z.string().optional().nullable(),
  durationSecs: z.coerce.number().int().min(60).max(28800),
  notes: z.string().trim().max(300).optional(),
});

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = sessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid study session" }, { status: 400 });
  }

  const now = new Date();
  const startedAt = new Date(now.getTime() - parsed.data.durationSecs * 1000);

  const session = await prisma.studySession.create({
    data: {
      userId: user.id,
      subjectId: parsed.data.subjectId ?? null,
      startedAt,
      endedAt: now,
      durationSecs: parsed.data.durationSecs,
      notes: parsed.data.notes ?? null,
    },
  });

  return NextResponse.json({ session }, { status: 201 });
}
