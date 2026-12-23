import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Medium, ConsentStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit";

const onboardingSchema = z.object({
  dateOfBirth: z.string().refine((v) => !Number.isNaN(Date.parse(v)), {
    message: "Valid date of birth is required",
  }),
  educationLevel: z.string().min(2).max(60),
  boardId: z.string().min(1),
  standardId: z.string().min(1),
  medium: z.nativeEnum(Medium),
  preferredExplanationLang: z.nativeEnum(Medium).optional(),
  selectedSubjectIds: z.array(z.string()).min(1, "Select at least one subject"),
  dailyStudyGoalMins: z.coerce.number().int().min(15).max(720),
  targetMarks: z.coerce.number().int().min(35).max(100).optional().nullable(),
  examDate: z.string().optional().nullable(),
  parentName: z.string().trim().min(2).max(80).optional(),
  parentEmail: z.string().trim().email().optional(),
});

export function calculateAge(dob: Date, now: Date = new Date()): number {
  let age = now.getFullYear() - dob.getFullYear();
  const monthDiff = now.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = onboardingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid onboarding data" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const dob = new Date(data.dateOfBirth);
  const age = calculateAge(dob);
  const isMinor = age < 18;

  if (isMinor && (!data.parentName || !data.parentEmail)) {
    return NextResponse.json(
      {
        error:
          "Students under 18 require parent/guardian name and email for verifiable parental consent.",
      },
      { status: 400 }
    );
  }

  const existingConsent = await prisma.parentalConsent.findUnique({
    where: { userId: user.id },
  });

  const isAlreadyVerifiedMinor =
    isMinor && existingConsent?.status === ConsentStatus.VERIFIED;

  const verificationToken = isMinor && !isAlreadyVerifiedMinor
    ? crypto.randomBytes(24).toString("hex")
    : existingConsent?.verificationToken ?? null;

  await prisma.$transaction(async (tx) => {
    await tx.studentProfile.upsert({
      where: { userId: user.id },
      update: {
        dateOfBirth: dob,
        isMinor,
        educationLevel: data.educationLevel,
        boardId: data.boardId,
        standardId: data.standardId,
        medium: data.medium,
        preferredExplanationLang: data.preferredExplanationLang ?? data.medium,
        selectedSubjectIds: data.selectedSubjectIds,
        dailyStudyGoalMins: data.dailyStudyGoalMins,
        targetMarks: data.targetMarks ?? null,
        examDate: data.examDate ? new Date(data.examDate) : null,
        onboardingCompleted: !isMinor || isAlreadyVerifiedMinor,
      },
      create: {
        userId: user.id,
        dateOfBirth: dob,
        isMinor,
        educationLevel: data.educationLevel,
        boardId: data.boardId,
        standardId: data.standardId,
        medium: data.medium,
        preferredExplanationLang: data.preferredExplanationLang ?? data.medium,
        selectedSubjectIds: data.selectedSubjectIds,
        dailyStudyGoalMins: data.dailyStudyGoalMins,
        targetMarks: data.targetMarks ?? null,
        examDate: data.examDate ? new Date(data.examDate) : null,
        onboardingCompleted: !isMinor || isAlreadyVerifiedMinor,
      },
    });

    if (isMinor) {
      await tx.parentalConsent.upsert({
        where: { userId: user.id },
        update: {
          parentName: data.parentName!,
          parentEmail: data.parentEmail!.toLowerCase(),
          status: isAlreadyVerifiedMinor
            ? ConsentStatus.VERIFIED
            : ConsentStatus.PENDING,
          verificationToken,
        },
        create: {
          userId: user.id,
          parentName: data.parentName!,
          parentEmail: data.parentEmail!.toLowerCase(),
          status: ConsentStatus.PENDING,
          verificationToken,
        },
      });
    } else {
      await tx.parentalConsent.upsert({
        where: { userId: user.id },
        update: { status: ConsentStatus.NOT_REQUIRED },
        create: {
          userId: user.id,
          parentName: "Self (Adult)",
          parentEmail: user.email,
          status: ConsentStatus.NOT_REQUIRED,
        },
      });
    }
  });

  await recordAuditLog({
    userId: user.id,
    action: "ONBOARDING_SAVED",
    resource: "StudentProfile",
    resourceId: user.id,
    metadata: { isMinor, medium: data.medium },
  });

  return NextResponse.json({
    ok: true,
    isMinor,
    consentRequired: isMinor && !isAlreadyVerifiedMinor,
    ...(process.env.NODE_ENV !== "production" && isMinor && !isAlreadyVerifiedMinor
      ? { devConsentToken: verificationToken }
      : {}),
  });
}
