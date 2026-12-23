import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Medium, SubjectEngineType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser, isConsentBlocked } from "@/lib/auth/session";
import { getSubjectEngine } from "@/lib/ai/subject-engines";
import { retrieveRelevantChunks } from "@/lib/ai/rag";
import {
  AiConfigurationError,
  generateAiText,
  wrapUntrustedDocumentText,
} from "@/lib/ai/provider";

const toolSchema = z.object({
  subjectId: z.string().min(1),
  modeId: z.string().min(1),
  topicPrompt: z.string().trim().min(2).max(1000),
  outputLanguage: z.nativeEnum(Medium).default(Medium.ENGLISH),
});

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (isConsentBlocked(user)) {
    return NextResponse.json(
      { error: "Parental consent must be verified first." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = toolSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid subject tool input" }, { status: 400 });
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

  const engine = getSubjectEngine(subject.engineType as SubjectEngineType);
  const mode = engine.modes.find((m) => m.id === parsed.data.modeId) ?? engine.modes[0]!;

  const chunks = await retrieveRelevantChunks({
    userId: user.id,
    subjectId: subject.id,
    query: parsed.data.topicPrompt,
    limit: 6,
  });

  const contextText =
    chunks.length > 0
      ? wrapUntrustedDocumentText(
          chunks
            .map((c) => `[${c.documentTitle} p.${c.pageNumber}] ${c.content}`)
            .join("\n\n")
        )
      : "No uploaded PDF chunks matched; provide general syllabus guidance and label it clearly.";

  const systemPrompt = `${engine.systemGuidance}\nMode: ${mode.label} (${mode.promptHint})\nOutput language: ${parsed.data.outputLanguage}.\nDistinguish clearly between uploaded source support and general syllabus knowledge.`;
  const userPrompt = `Student request: ${parsed.data.topicPrompt}\n\nRetrieved Study Context:\n${contextText}`;

  try {
    const result = await generateAiText(systemPrompt, userPrompt);
    await prisma.aiUsage.create({
      data: {
        userId: user.id,
        operation: `SUBJECT_TOOL_${engine.engineType}`,
        provider: result.provider,
        model: result.model,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
      },
    });

    return NextResponse.json({
      content: result.text,
      engineLabel: engine.label,
      modeLabel: mode.label,
      sources: chunks.map((c) => ({
        documentId: c.documentId,
        documentTitle: c.documentTitle,
        pageNumber: c.pageNumber,
      })),
    });
  } catch (err) {
    if (err instanceof AiConfigurationError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    return NextResponse.json({ error: "Subject engine failed" }, { status: 500 });
  }
}
