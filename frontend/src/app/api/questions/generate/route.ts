import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Difficulty, Medium, QuestionCategory, QuestionType } from "@prisma/client";
import { getSessionUser, isConsentBlocked } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import { checkRateLimit } from "@/lib/rate-limit";
import { AiConfigurationError } from "@/lib/ai/provider";
import { generateAndSaveQuestions } from "@/lib/ai/question-generator";

const generateSchema = z.object({
  subjectId: z.string().min(1),
  documentId: z.string().optional(),
  unitId: z.string().optional(),
  chapterId: z.string().optional(),
  category: z.nativeEnum(QuestionCategory),
  questionType: z.nativeEnum(QuestionType).optional(),
  count: z.coerce.number().int().min(1).max(15).default(5),
  difficulty: z.nativeEnum(Difficulty).default(Difficulty.MEDIUM),
  outputLanguage: z.nativeEnum(Medium).default(Medium.ENGLISH),
});

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (isConsentBlocked(user)) {
    return NextResponse.json(
      { error: "Parental consent must be verified before using AI features." },
      { status: 403 }
    );
  }

  const env = getEnv();
  const rl = checkRateLimit(
    `ai-gen:${user.id}`,
    env.DAILY_AI_GENERATION_LIMIT,
    24 * 60 * 60 * 1000
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Daily AI generation limit reached." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = generateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid generation parameters" },
      { status: 400 }
    );
  }

  try {
    const questions = await generateAndSaveQuestions({
      userId: user.id,
      ...parsed.data,
    });
    return NextResponse.json({ questions }, { status: 201 });
  } catch (err) {
    if (err instanceof AiConfigurationError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate questions" },
      { status: 500 }
    );
  }
}
