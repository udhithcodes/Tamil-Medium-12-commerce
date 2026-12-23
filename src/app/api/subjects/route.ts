import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Medium, SubjectEngineType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser, isConsentBlocked } from "@/lib/auth/session";

const createSubjectSchema = z.object({
  name: z.string().trim().min(2).max(80),
  nameTamil: z.string().trim().max(80).optional(),
  medium: z.nativeEnum(Medium).default(Medium.ENGLISH),
  engineType: z.nativeEnum(SubjectEngineType).default(SubjectEngineType.GENERAL),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#2563eb"),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const selectedIds = user.profile?.selectedSubjectIds ?? [];

  const subjects = await prisma.subject.findMany({
    where: {
      deletedAt: null,
      OR: [
        { userId: user.id },
        ...(selectedIds.length > 0 ? [{ id: { in: selectedIds } }] : [{ isCustom: false }]),
      ],
    },
    orderBy: [{ isCustom: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    include: {
      units: {
        where: { deletedAt: null },
        orderBy: { unitNumber: "asc" },
        include: {
          chapters: {
            where: { deletedAt: null },
            orderBy: { chapterNumber: "asc" },
            include: {
              topics: {
                where: { deletedAt: null },
                orderBy: { sortOrder: "asc" },
              },
            },
          },
        },
      },
    },
  });

  return NextResponse.json({ subjects });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (isConsentBlocked(user)) {
    return NextResponse.json(
      { error: "Parental consent is required before creating custom subjects." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createSubjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid subject data" },
      { status: 400 }
    );
  }

  const code = `CUSTOM_${parsed.data.name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .slice(0, 24)}_${Date.now()}`;

  const subject = await prisma.subject.create({
    data: {
      userId: user.id,
      code,
      name: parsed.data.name,
      nameTamil: parsed.data.nameTamil ?? null,
      medium: parsed.data.medium,
      engineType: parsed.data.engineType,
      color: parsed.data.color,
      isCustom: true,
    },
  });

  return NextResponse.json({ subject }, { status: 201 });
}
