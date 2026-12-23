import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Medium } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser, isConsentBlocked } from "@/lib/auth/session";
import { retrieveRelevantChunks } from "@/lib/ai/rag";
import {
  AiConfigurationError,
  generateAiText,
  wrapUntrustedDocumentText,
} from "@/lib/ai/provider";

const chatSchema = z.object({
  conversationId: z.string().optional(),
  subjectId: z.string().optional().nullable(),
  message: z.string().trim().min(2).max(2000),
  explanationLanguage: z.nativeEnum(Medium).default(Medium.ENGLISH),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const conversations = await prisma.tutorConversation.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    take: 20,
    include: {
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  return NextResponse.json({ conversations });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (isConsentBlocked(user)) {
    return NextResponse.json({ error: "Parental consent required" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = chatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid message is required" }, { status: 400 });
  }

  const { message, explanationLanguage, subjectId } = parsed.data;

  let conversation = parsed.data.conversationId
    ? await prisma.tutorConversation.findFirst({
        where: { id: parsed.data.conversationId, userId: user.id },
      })
    : null;

  if (!conversation) {
    conversation = await prisma.tutorConversation.create({
      data: {
        userId: user.id,
        subjectId: subjectId ?? null,
        title: message.slice(0, 60),
      },
    });
  }

  await prisma.tutorMessage.create({
    data: {
      conversationId: conversation.id,
      role: "user",
      content: message,
    },
  });

  const chunks = await retrieveRelevantChunks({
    userId: user.id,
    subjectId: subjectId ?? undefined,
    query: message,
    limit: 6,
  });

  const hasSources = chunks.length > 0;
  const systemPrompt = [
    "You are AI Study Companion's personal academic tutor.",
    `Respond in ${explanationLanguage}.`,
    hasSources
      ? "Prioritize the retrieved student study material below and cite document title and page number."
      : "No matching uploaded PDF content was found. Answer using general academic knowledge and start your response with '[General Knowledge — Not from your uploaded PDFs]'.",
  ].join("\n");

  const userPrompt = hasSources
    ? `Student Question: ${message}\n\n${wrapUntrustedDocumentText(
        chunks
          .map((c) => `[${c.documentTitle} | Page ${c.pageNumber}]\n${c.content}`)
          .join("\n\n")
      )}`
    : `Student Question: ${message}`;

  try {
    const result = await generateAiText(systemPrompt, userPrompt);

    const sourcesPayload = chunks.map((c) => ({
      documentId: c.documentId,
      documentTitle: c.documentTitle,
      pageNumber: c.pageNumber,
    }));

    const assistantMessage = await prisma.tutorMessage.create({
      data: {
        conversationId: conversation.id,
        role: "assistant",
        content: result.text,
        sources: sourcesPayload,
        isGeneralKnowledge: !hasSources,
      },
    });

    await prisma.aiUsage.create({
      data: {
        userId: user.id,
        operation: "TUTOR_CHAT",
        provider: result.provider,
        model: result.model,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
      },
    });

    return NextResponse.json({
      conversationId: conversation.id,
      message: assistantMessage,
    });
  } catch (err) {
    if (err instanceof AiConfigurationError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    return NextResponse.json({ error: "Tutor response failed" }, { status: 500 });
  }
}
