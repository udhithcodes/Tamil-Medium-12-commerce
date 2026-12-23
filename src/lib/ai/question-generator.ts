import crypto from "crypto";
import { z } from "zod";
import {
  Difficulty,
  Medium,
  QuestionCategory,
  QuestionType,
  SubjectEngineType,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  generateAiJson,
  wrapUntrustedDocumentText,
} from "@/lib/ai/provider";
import { retrieveRelevantChunks } from "@/lib/ai/rag";
import { getSubjectEngine } from "@/lib/ai/subject-engines";

export const CATEGORY_MARKS: Record<QuestionCategory, number> = {
  ONE_MARK: 1,
  TWO_MARK: 2,
  THREE_MARK: 3,
  FIVE_MARK: 5,
};

const generatedQuestionItemSchema = z.object({
  questionText: z.string().min(5),
  type: z.nativeEnum(QuestionType),
  options: z.array(z.string()).optional().nullable(),
  correctAnswer: z.string().min(1),
  explanation: z.string().min(5),
  markingPoints: z.array(z.string()).default([]),
  keywords: z.array(z.string()).default([]),
  example: z.string().optional().nullable(),
  sourcePageNumber: z.number().int().positive().optional().nullable(),
  importanceNote: z.string().optional().nullable(),
});

const generatedBatchSchema = z.object({
  questions: z.array(generatedQuestionItemSchema).min(1),
});

export function normalizeQuestionHash(text: string): string {
  const normalized = text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .trim();
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

export interface GenerateQuestionsInput {
  userId: string;
  subjectId: string;
  documentId?: string;
  unitId?: string;
  chapterId?: string;
  category: QuestionCategory;
  questionType?: QuestionType;
  count: number;
  difficulty: Difficulty;
  outputLanguage: Medium;
}

export async function generateAndSaveQuestions(input: GenerateQuestionsInput) {
  const subject = await prisma.subject.findFirst({
    where: {
      id: input.subjectId,
      deletedAt: null,
      OR: [{ userId: input.userId }, { isCustom: false }],
    },
  });
  if (!subject) {
    throw new Error("Subject not found");
  }

  const engine = getSubjectEngine(subject.engineType as SubjectEngineType);
  const marks = CATEGORY_MARKS[input.category];

  const chunks = await retrieveRelevantChunks({
    userId: input.userId,
    subjectId: input.subjectId,
    documentId: input.documentId,
    unitId: input.unitId,
    chapterId: input.chapterId,
    query: `${subject.name} ${input.category} ${input.difficulty}`,
    limit: 8,
  });

  const hasSourceMaterial = chunks.length > 0;
  const sourceContext = hasSourceMaterial
    ? wrapUntrustedDocumentText(
        chunks
          .map(
            (c) =>
              `[Document: ${c.documentTitle} | Page ${c.pageNumber}]\n${c.content}`
          )
          .join("\n\n")
      )
    : "No uploaded PDF chunks found for this filter. Generate syllabus-aligned practice questions and mark importanceNote as general syllabus practice.";

  const defaultType: QuestionType =
    input.questionType ??
    (marks === 1
      ? QuestionType.MCQ
      : marks === 2
        ? QuestionType.SHORT_ANSWER
        : marks === 3
          ? QuestionType.STRUCTURED
          : QuestionType.DESCRIPTIVE);

  const systemPrompt = [
    engine.systemGuidance,
    `Generate ${input.count} exam questions for ${subject.name} (${marks} marks each, difficulty: ${input.difficulty}, output language: ${input.outputLanguage}).`,
    `Preferred question type: ${defaultType}.`,
    "For MCQ, provide exactly 4 options in the options array.",
    "Never claim questions are guaranteed to appear in public exams. Describe importance only as an estimate based on syllabus and source coverage.",
    "Return JSON strictly matching: { \"questions\": [ { \"questionText\": string, \"type\": string, \"options\": string[] | null, \"correctAnswer\": string, \"explanation\": string, \"markingPoints\": string[], \"keywords\": string[], \"example\": string | null, \"sourcePageNumber\": number | null, \"importanceNote\": string } ] }",
  ].join("\n");

  const userPrompt = `Source Study Material:\n${sourceContext}\n\nGenerate ${input.count} unique ${marks}-mark ${defaultType} questions in ${input.outputLanguage}.`;

  const result = await generateAiJson(
    systemPrompt,
    userPrompt,
    generatedBatchSchema,
    () => ({
      questions: Array.from({ length: input.count }, (_, idx) => ({
        questionText:
          input.outputLanguage === "TAMIL"
            ? `${subject.nameTamil ?? subject.name} (${marks} மதிப்பெண்): மாதிரி வினா ${idx + 1}?`
            : `${subject.name} (${marks}-Mark ${defaultType}): Practice question ${idx + 1} from syllabus`,
        type: defaultType,
        options:
          defaultType === QuestionType.MCQ
            ? ["Option A", "Option B", "Option C", "Option D"]
            : null,
        correctAnswer:
          defaultType === QuestionType.MCQ
            ? "Option A"
            : `Key ${marks}-mark answer covering core concepts.`,
        explanation:
          "Estimated important concept based on uploaded study material and syllabus coverage.",
        markingPoints:
          marks >= 2
            ? ["Definition / Core concept (1 mark)", "Key points & example"]
            : ["1 mark for exact answer"],
        keywords: [subject.name, `${marks}-mark`],
        example: null,
        sourcePageNumber: chunks[0]?.pageNumber ?? null,
        importanceNote:
          "Estimated importance based on syllabus coverage and uploaded material (not an exam guarantee).",
      })),
    })
  );

  // Duplicate detection against existing user questions for this subject
  const existingHashes = new Set(
    (
      await prisma.question.findMany({
        where: { userId: input.userId, subjectId: input.subjectId, deletedAt: null },
        select: { contentHash: true },
      })
    ).map((q) => q.contentHash)
  );

  const savedQuestions = [];
  for (const item of result.data.questions) {
    const contentHash = normalizeQuestionHash(item.questionText);
    if (existingHashes.has(contentHash)) {
      continue;
    }
    existingHashes.add(contentHash);

    const matchedChunk =
      chunks.find((c) => c.pageNumber === item.sourcePageNumber) ?? chunks[0];

    const created = await prisma.question.create({
      data: {
        userId: input.userId,
        subjectId: input.subjectId,
        unitId: input.unitId ?? null,
        chapterId: input.chapterId ?? null,
        category: input.category,
        type: item.type,
        marks,
        difficulty: input.difficulty,
        language: input.outputLanguage,
        questionText: item.questionText,
        options: item.options ?? undefined,
        correctAnswer: item.correctAnswer,
        explanation: item.explanation,
        markingPoints: item.markingPoints,
        keywords: item.keywords,
        example: item.example ?? null,
        importanceNote:
          item.importanceNote ??
          "Estimated importance based on syllabus and source coverage.",
        isGeneralKnowledge: !hasSourceMaterial,
        contentHash,
        ...(matchedChunk
          ? {
              sources: {
                create: {
                  documentId: matchedChunk.documentId,
                  chunkId: matchedChunk.id,
                  pageNumber: item.sourcePageNumber ?? matchedChunk.pageNumber,
                  excerpt: matchedChunk.content.slice(0, 240),
                },
              },
            }
          : {}),
      },
      include: {
        sources: {
          include: {
            document: { select: { id: true, title: true } },
          },
        },
      },
    });

    savedQuestions.push(created);
  }

  await prisma.aiUsage.create({
    data: {
      userId: input.userId,
      operation: "GENERATE_QUESTIONS",
      provider: result.provider,
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
    },
  });

  return savedQuestions;
}
