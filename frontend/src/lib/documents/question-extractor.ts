import pdfParse from "pdf-parse";
import { Difficulty, Medium, QuestionCategory, QuestionType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { normalizeQuestionHash } from "@/lib/ai/question-generator";
import { getPrivateObjectBuffer } from "@/lib/storage/private-storage";
import { convertBaminiToUnicode } from "@/lib/documents/tamil-font";

interface ParsedSectionQuestion {
  category: QuestionCategory;
  type: QuestionType;
  marks: number;
  pageNumber: number;
  questionText: string;
  options: string[] | null;
  correctAnswer: string;
  explanation: string;
  markingPoints: string[];
}

interface PdfPageStyleMeta {
  boldRuns: string[];
  bannerText: string;
}

function normalizeForMatch(s: string): string {
  return s
    .replace(/[\s.)(,_.\-:;"'`\u0BCD]/g, "")
    .replace(/ஆ/g, "ஆ")
    .toLowerCase();
}

function extractOptionLetter(optionText: string): string | null {
  const m = optionText.trim().match(/^([அஆஇஈ])/);
  return m ? m[1]! : null;
}

function matchBoldOption(
  options: string[],
  boldRuns: string[],
  questionIndexOnPage: number
): string | null {
  // Strategy 1: Exact normalized text/prefix match of bold runs against each option
  for (const rawRun of boldRuns) {
    const cleanRun = rawRun.replace(/\s+/g, " ").trim();
    if (!/^[அஆஇஈ]\s*\)/.test(cleanRun)) continue;
    const runNorm = normalizeForMatch(cleanRun);
    if (runNorm.length < 3) continue;

    // First prefer letter + body prefix match
    const runLetter = extractOptionLetter(cleanRun);
    for (const opt of options) {
      const optNorm = normalizeForMatch(opt);
      const optLetter = extractOptionLetter(opt);
      if (runLetter && optLetter === runLetter) {
        const minLen = Math.min(runNorm.length, optNorm.length, 6);
        if (
          optNorm.startsWith(runNorm.slice(0, minLen)) ||
          runNorm.startsWith(optNorm.slice(0, minLen))
        ) {
          return opt;
        }
      }
    }
  }

  // Strategy 2: Filter bold runs that start with option labels (அ)/ஆ)/இ)/ஈ)) and align by question order
  const boldOptionLabels = boldRuns
    .map((r) => r.trim())
    .filter((r) => /^[அஆஇஈ]\s*\)/.test(r));

  const candidate = boldOptionLabels[questionIndexOnPage];
  if (candidate) {
    const letter = extractOptionLetter(candidate);
    const byLetter = options.find((o) => extractOptionLetter(o) === letter);
    if (byLetter) return byLetter;
  }

  return null;
}

export async function extractPdfStyleMetadata(
  buffer: Buffer
): Promise<Map<number, PdfPageStyleMeta>> {
  const metaMap = new Map<number, PdfPageStyleMeta>();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const PDFJS = require("pdf-parse/lib/pdf.js/v1.10.100/build/pdf.js") as {
    OPS: Record<string, number>;
  };
  const revOps: Record<number, string> = {};
  for (const [k, v] of Object.entries(PDFJS.OPS)) {
    revOps[v] = k;
  }

  const origWarn = console.warn;
  try {
    console.warn = () => {};
    await pdfParse(buffer, {
      pagerender: async (pageData: {
        pageIndex: number;
        getOperatorList: () => Promise<{
          fnArray: number[];
          argsArray: unknown[][];
        }>;
      }) => {
        const pageNum = pageData.pageIndex + 1;
        const opList = await pageData.getOperatorList();
        let lw = 0;
        let trMode = 0;
        let fillColor = 0;
        const stack: Array<{ lw: number; tr: number; fill: number }> = [];
        const boldRuns: string[] = [];
        const bannerRuns: string[] = [];

        for (let i = 0; i < opList.fnArray.length; i++) {
          const opName = revOps[opList.fnArray[i]!];
          const args = opList.argsArray[i] ?? [];
          if (opName === "save") {
            stack.push({ lw, tr: trMode, fill: fillColor });
          } else if (opName === "restore") {
            const prev = stack.pop();
            if (prev) {
              lw = prev.lw;
              trMode = prev.tr;
              fillColor = prev.fill;
            }
          } else if (opName === "setLineWidth") {
            lw = Number(args[0]) || 0;
          } else if (opName === "setTextRenderingMode") {
            trMode = Number(args[0]) || 0;
          } else if (opName === "setFillRGBColor") {
            fillColor = Number(args[0]) || 0;
          } else if (opName === "showText") {
            const glyphs = (args[0] as Array<{ unicode?: string }> | undefined) ?? [];
            const txt = glyphs.map((g) => (g?.unicode ? g.unicode : "")).join("");
            if (!txt.trim()) continue;
            if (fillColor === 255 && trMode === 2) {
              bannerRuns.push(txt);
            }
            if (trMode === 2 && lw > 0.15) {
              boldRuns.push(txt);
            }
          }
        }

        // Convert runs and merge any split option label like "அ)." followed by "மேலாளர்"
        const rawConverted = boldRuns
          .map((r) => convertBaminiToUnicode(r).replace(/\s+/g, " ").trim())
          .filter(Boolean);

        const mergedBold: string[] = [];
        for (let idx = 0; idx < rawConverted.length; idx++) {
          const cur = rawConverted[idx]!;
          if (/^[அஆஇஈ]\s*\)\.?$/.test(cur) && rawConverted[idx + 1]) {
            mergedBold.push(`${cur} ${rawConverted[idx + 1]!}`);
            idx++;
          } else {
            mergedBold.push(cur);
          }
        }

        const rawBanner = bannerRuns.join("").replace(/\s+/g, " ").trim();
        const bannerText = convertBaminiToUnicode(rawBanner);

        metaMap.set(pageNum, { boldRuns: mergedBold, bannerText });
        return "";
      },
    });
  } catch {
    // Non-fatal fallback if operator list fails on a PDF
  } finally {
    console.warn = origWarn;
  }

  return metaMap;
}

function cleanOfficialBannerTitle(bannerText: string): string | null {
  const m = bannerText.match(
    /(?:பாடம்|அலகு|அத்தியாயம்)\s*[-:.]?\s*(\d{1,2})\s*[-:.]?\s*(.+?)(?:I\.|1\.|II\.|அ\.|ஆ\.|சரியான|$)/
  );
  if (!m) return null;
  const num = m[1]!;
  let title = (m[2] ?? "").replace(/\s+/g, " ").trim();
  title = title.replace(/^[.\-: ]+/, "").trim();
  if (title.length < 3) return null;
  return `பாடம் ${num}: ${title}`;
}

function detectSectionCategory(line: string): QuestionCategory | null {
  const t = line.trim();
  if (/^(?:[I1lஅ]\s*[.)]\s*)?(?:சரியான\s+விடையை|choose\s+the\s+correct)/i.test(t)) {
    return QuestionCategory.ONE_MARK;
  }
  if (/^(?:(?:II|2|ஆ)\s*[.)]\s*)?(?:மிகக்?\s*)?(?:குறு\s*வினா|very\s+short\s+answer|two\s+mark|2\s*-?\s*mark)/i.test(t)) {
    return QuestionCategory.TWO_MARK;
  }
  if (/^(?:(?:III|3|இ)\s*[.)]\s*)?(?:சிறு\s*வினா|சுருக்கமான\s+விடை|short\s+answer|three\s+mark|3\s*-?\s*mark)/i.test(t)) {
    return QuestionCategory.THREE_MARK;
  }
  if (/^(?:(?:IV|4|ஈ)\s*[.)]\s*)?(?:பெரு\s*வினா|விரிவான\s+விடை|long\s+answer|descriptive|five\s+mark|5\s*-?\s*mark)/i.test(t)) {
    return QuestionCategory.FIVE_MARK;
  }
  return null;
}

function parseMcqBlock(
  rawBlock: string,
  pageNumber: number,
  boldRuns: string[],
  mcqIdxOnPage: number
): ParsedSectionQuestion | null {
  const normalized = rawBlock.replace(/\s+/g, " ").trim();
  if (normalized.length < 10) return null;

  const optSplit = normalized.split(/(?=(?:அ|ஆ|இ|ஈ)\s*\)\.?)/);
  if (optSplit.length < 3) return null;

  const qText = (optSplit[0] ?? "")
    .replace(/^\d+\s*[.)]\s*/, "")
    .trim();
  if (qText.length < 5) return null;

  const options = optSplit
    .slice(1)
    .map((o) => o.trim())
    .filter((o) => /^(?:அ|ஆ|இ|ஈ)\s*\)\.?/.test(o))
    .slice(0, 4);

  if (options.length < 2) return null;

  const detectedCorrect = matchBoldOption(options, boldRuns, mcqIdxOnPage);

  return {
    category: QuestionCategory.ONE_MARK,
    type: QuestionType.MCQ,
    marks: 1,
    pageNumber,
    questionText: qText,
    options,
    correctAnswer:
      detectedCorrect ?? "Verify from textbook / use AI Tutor to solve",
    explanation: detectedCorrect
      ? `Correct answer detected from bold/highlighted option in the PDF (Page ${pageNumber}).`
      : "Extracted from the uploaded chapter study material (1-mark MCQ section).",
    markingPoints: ["1 mark for the correct option"],
  };
}

function parseDescriptiveBlock(
  category: QuestionCategory,
  lines: string[],
  pageNumber: number
): ParsedSectionQuestion | null {
  if (lines.length === 0) return null;
  const firstLine = (lines[0] ?? "").replace(/^\d+\s*[.)]\s*/, "").trim();
  if (firstLine.length < 5) return null;

  let questionText = firstLine;
  let answerStartIdx = 1;

  if (
    !questionText.includes("?") &&
    lines[1] &&
    !/^[•\-*]/.test(lines[1].trim()) &&
    lines[1].includes("?")
  ) {
    questionText = `${questionText} ${lines[1].trim()}`;
    answerStartIdx = 2;
  }

  const answerLines = lines
    .slice(answerStartIdx)
    .map((l) => l.replace(/^[•\-*▪▫→⇒]+\s*/, "").trim())
    .filter((l) => l.length > 1);

  const marks =
    category === QuestionCategory.TWO_MARK
      ? 2
      : category === QuestionCategory.THREE_MARK
        ? 3
        : 5;

  const type =
    category === QuestionCategory.TWO_MARK
      ? QuestionType.SHORT_ANSWER
      : category === QuestionCategory.THREE_MARK
        ? QuestionType.STRUCTURED
        : QuestionType.DESCRIPTIVE;

  const correctAnswer =
    answerLines.length > 0
      ? `• ${answerLines.join("\n• ")}`
      : "Refer to the uploaded textbook page for the full answer.";

  return {
    category,
    type,
    marks,
    pageNumber,
    questionText: questionText.trim(),
    options: null,
    correctAnswer,
    explanation: `Extracted from your uploaded PDF (${marks}-mark section, page ${pageNumber}).`,
    markingPoints: answerLines.slice(0, 6),
  };
}

export function parseQuestionsFromPages(
  pages: Array<{ pageNumber: number; text: string }>,
  styleMap?: Map<number, PdfPageStyleMeta>
): ParsedSectionQuestion[] {
  const results: ParsedSectionQuestion[] = [];
  let currentCategory: QuestionCategory | null = null;
  let currentBlockLines: string[] = [];
  let currentBlockPage = pages[0]?.pageNumber ?? 1;
  const mcqCountPerPage = new Map<number, number>();

  const flush = () => {
    if (!currentCategory || currentBlockLines.length === 0) {
      currentBlockLines = [];
      return;
    }
    if (currentCategory === QuestionCategory.ONE_MARK) {
      const idxOnPage = mcqCountPerPage.get(currentBlockPage) ?? 0;
      const boldRuns = styleMap?.get(currentBlockPage)?.boldRuns ?? [];
      const parsed = parseMcqBlock(
        currentBlockLines.join(" "),
        currentBlockPage,
        boldRuns,
        idxOnPage
      );
      if (parsed) {
        results.push(parsed);
        mcqCountPerPage.set(currentBlockPage, idxOnPage + 1);
      }
    } else {
      const parsed = parseDescriptiveBlock(
        currentCategory,
        currentBlockLines,
        currentBlockPage
      );
      if (parsed) {
        results.push(parsed);
      }
    }
    currentBlockLines = [];
  };

  for (const page of pages) {
    const rawLines = page.text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of rawLines) {
      const detectedHeader = detectSectionCategory(line);
      if (detectedHeader) {
        flush();
        currentCategory = detectedHeader;
        continue;
      }

      if (!currentCategory) continue;

      if (/^\d{1,2}\s*[.)]\s+/.test(line) && !/^(?:அ|ஆ|இ|ஈ)\s*\)/.test(line)) {
        flush();
        currentBlockPage = page.pageNumber;
        currentBlockLines.push(line);
      } else if (currentBlockLines.length > 0) {
        currentBlockLines.push(line);
      }
    }
  }

  flush();
  return results;
}

export interface ExtractDocumentQuestionsResult {
  inserted: number;
  updatedAnswers: number;
  updatedChapterTitles: number;
  boldAnswersMatched: number;
  skippedDuplicates: number;
  byCategory: Record<QuestionCategory, number>;
}

export async function extractQuestionsFromDocument(
  documentId: string,
  userId: string
): Promise<ExtractDocumentQuestionsResult> {
  const doc = await prisma.document.findFirst({
    where: { id: documentId, userId, deletedAt: null },
    include: {
      pages: { orderBy: { pageNumber: "asc" } },
      chapters: { where: { deletedAt: null }, orderBy: { chapterNumber: "asc" } },
    },
  });

  if (!doc) {
    throw new Error("Document not found");
  }

  // Extract bold/line-width styling & banner titles straight from the original PDF
  let styleMap = new Map<number, PdfPageStyleMeta>();
  try {
    const buffer = await getPrivateObjectBuffer(doc.storageKey);
    styleMap = await extractPdfStyleMetadata(buffer);
  } catch {
    // Non-fatal fallback
  }

  const existingByHash = new Map(
    (
      await prisma.question.findMany({
        where: { userId, subjectId: doc.subjectId, deletedAt: null },
        select: { id: true, contentHash: true, correctAnswer: true },
      })
    ).map((q) => [q.contentHash, q])
  );

  const byCategory: Record<QuestionCategory, number> = {
    ONE_MARK: 0,
    TWO_MARK: 0,
    THREE_MARK: 0,
    FIVE_MARK: 0,
  };

  let inserted = 0;
  let updatedAnswers = 0;
  let updatedChapterTitles = 0;
  let boldAnswersMatched = 0;
  let skippedDuplicates = 0;

  const language: Medium =
    doc.detectedLanguage === "TAMIL"
      ? Medium.TAMIL
      : doc.detectedLanguage === "BILINGUAL"
        ? Medium.BILINGUAL
        : Medium.ENGLISH;

  for (const ch of doc.chapters) {
    const startP = ch.startPage ?? 1;
    const endP = ch.endPage ?? doc.pageCount;

    // Upgrade chapter title from official PDF blue banner if found on startPage
    const banner = styleMap.get(startP)?.bannerText ?? "";
    const officialTitle = cleanOfficialBannerTitle(banner);
    if (officialTitle && officialTitle !== ch.title) {
      await prisma.chapter.update({
        where: { id: ch.id },
        data: { title: officialTitle },
      });
      updatedChapterTitles++;
    }

    const chapterPages = doc.pages
      .filter((p) => p.pageNumber >= startP && p.pageNumber <= endP)
      .map((p) => ({ pageNumber: p.pageNumber, text: p.cleanedText }));

    const parsed = parseQuestionsFromPages(chapterPages, styleMap);
    for (const item of parsed) {
      if (
        item.category === QuestionCategory.ONE_MARK &&
        /^[அஆஇஈ]\s*\)/.test(item.correctAnswer)
      ) {
        boldAnswersMatched++;
      }

      const hash = normalizeQuestionHash(
        `${ch.chapterNumber}:${item.category}:${item.questionText}`
      );
      const existing = existingByHash.get(hash);

      if (existing) {
        // Update MCQ correct answer if we now detected the bold answer from the PDF
        if (
          item.category === QuestionCategory.ONE_MARK &&
          /^[அஆஇஈ]\s*\)/.test(item.correctAnswer) &&
          existing.correctAnswer !== item.correctAnswer
        ) {
          await prisma.question.update({
            where: { id: existing.id },
            data: {
              correctAnswer: item.correctAnswer,
              explanation: item.explanation,
            },
          });
          updatedAnswers++;
        } else {
          skippedDuplicates++;
        }
        continue;
      }

      const created = await prisma.question.create({
        data: {
          userId,
          subjectId: doc.subjectId,
          unitId: ch.unitId,
          chapterId: ch.id,
          category: item.category,
          type: item.type,
          marks: item.marks,
          difficulty: Difficulty.MEDIUM,
          language,
          questionText: item.questionText,
          options: item.options ?? undefined,
          correctAnswer: item.correctAnswer,
          explanation: item.explanation,
          markingPoints: item.markingPoints,
          keywords: [`Chapter ${ch.chapterNumber}`, `${item.marks}-mark`],
          importanceNote: `Extracted from Chapter ${ch.chapterNumber} (Page ${item.pageNumber})`,
          isGeneralKnowledge: false,
          contentHash: hash,
          sources: {
            create: {
              documentId: doc.id,
              pageNumber: item.pageNumber,
              excerpt: item.questionText.slice(0, 200),
            },
          },
        },
      });
      existingByHash.set(hash, {
        id: created.id,
        contentHash: hash,
        correctAnswer: item.correctAnswer,
      });

      byCategory[item.category] += 1;
      inserted += 1;
    }
  }

  return {
    inserted,
    updatedAnswers,
    updatedChapterTitles,
    boldAnswersMatched,
    skippedDuplicates,
    byCategory,
  };
}
