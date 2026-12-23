import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ConsentStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { recordAuditLog } from "@/lib/audit";

const verifySchema = z.object({
  token: z.string().min(10),
  action: z.enum(["VERIFY", "REJECT"]).default("VERIFY"),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid verification token is required" }, { status: 400 });
  }

  const consent = await prisma.parentalConsent.findUnique({
    where: { verificationToken: parsed.data.token },
  });

  if (!consent) {
    return NextResponse.json({ error: "Invalid or expired consent token" }, { status: 404 });
  }

  const nextStatus =
    parsed.data.action === "VERIFY"
      ? ConsentStatus.VERIFIED
      : ConsentStatus.REJECTED;

  await prisma.$transaction([
    prisma.parentalConsent.update({
      where: { id: consent.id },
      data: {
        status: nextStatus,
        verifiedAt: parsed.data.action === "VERIFY" ? new Date() : null,
      },
    }),
    prisma.studentProfile.update({
      where: { userId: consent.userId },
      data: {
        onboardingCompleted: parsed.data.action === "VERIFY",
      },
    }),
  ]);

  await recordAuditLog({
    userId: consent.userId,
    action: `PARENTAL_CONSENT_${nextStatus}`,
    resource: "ParentalConsent",
    resourceId: consent.id,
  });

  return NextResponse.json({ ok: true, status: nextStatus });
}
