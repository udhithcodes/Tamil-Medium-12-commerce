import pdfParse from "pdf-parse";
import { DocumentStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { logEvent } from "@/lib/logger";
import { getPrivateObjectBuffer } from "@/lib/storage/private-storage";
import {
  convertBaminiToUnicode,
  detectLanguage,
  detectLegacyTamilFont,
} from "@/lib/documents/tamil-font";
import { generateEmbeddings } from "@/lib/ai/provider";

export interface ExtractedPage {
  pageNumber: number;
  text: string;
  isScanned: boolean;
  usedOcr: boolean;
}

export function isValidPdfSignature(buffer: Buffer): boolean {
  if (buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
}

export function chunkPageText(
  text: string,
  maxChars = 1600,
  overlapChars = 200
): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];

  const chunks: string[] = [];
  let start = 0;
  while (start < cleaned.length) {
    const end = Math.min(start + maxChars, cleaned.length);
    chunks.push(cleaned.slice(start, end).trim());
    if (end >= cleaned.length) break;
    start = Math.max(0, end - overlapChars);
  }
  return chunks;
}

function cleanStudyNoise(text: string): string {
  return text
    .split(/\r?\n/)
    .filter((line) => {
      const t = line.trim();
      if (!t) return false;
      if (/^Prepared By:.*Page\s*\d+/i.test(t)) return false;
      if (/^www\.kalvikadal\.in$/i.test(t)) return false;
      if (/^\*{3,}$/.test(t)) return false;
      return true;
    })
    .join("\n")
    .trim();
}

function deriveChapterTitleFromBody(
  lines: string[],
  fallbackNum: number,
  skipRegex: RegExp
): string {
  const firstQuestionLine = lines.find(
    (l) => /^\s*1\.\s+/.test(l) && !skipRegex.test(l)
  );
  if (firstQuestionLine) {
    const stripped = firstQuestionLine
      .replace(/^\s*1\.\s+/, "")
      .replace(/[_.\-]{2,}/g, "...")
      .replace(/(\.\.\.)\s*இ/g, "$1,")
      .replace(/\s+/g, " ")
      .trim();
    if (stripped.length >= 6) {
      return stripped.length > 72 ? `${stripped.slice(0, 72).trim()}...` : stripped;
    }
  }
  return `Chapter ${fallbackNum}`;
}

export function detectChapterHeadings(
  pages: Array<{ pageNumber: number; text: string }>
): Array<{ chapterNumber: number; title: string; startPage: number; endPage: number }> {
  const explicitHeadingRegex =
    /^(?:chapter|unit|lesson|அலகு|இயல்|பாடம்|அத்தியாயம்)\s*[-:.]?\s*(\d+)\s*[-:.]?\s*(.{3,90})$/im;
  const studyGuideStartRegex =
    /^(?:[I1lஅஐ]\s*[.)]\s*)?(?:சரியான\s+விடையை|choose\s+the\s+correct)/i;

  const explicitDetected: Array<{
    chapterNumber: number;
    title: string;
    startPage: number;
    endPage: number;
  }> = [];

  for (const page of pages) {
    const lines = page.text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 12);
    for (const line of lines) {
      const match = line.match(explicitHeadingRegex);
      if (match) {
        const num = Number(match[1]) || explicitDetected.length + 1;
        const title = match[2]?.trim() || `Chapter ${num}`;
        if (explicitDetected.length > 0) {
          explicitDetected[explicitDetected.length - 1]!.endPage = Math.max(
            explicitDetected[explicitDetected.length - 1]!.startPage,
            page.pageNumber - 1
          );
        }
        explicitDetected.push({
          chapterNumber: num,
          title,
          startPage: page.pageNumber,
          endPage: page.pageNumber,
        });
        break;
      }
    }
  }

  if (explicitDetected.length > 0) {
    explicitDetected[explicitDetected.length - 1]!.endPage =
      pages[pages.length - 1]!.pageNumber;
    return explicitDetected;
  }

  // Fallback: detect study-guide chapter boundaries (top-of-page MCQ header)
  const guideDetected: Array<{
    chapterNumber: number;
    title: string;
    startPage: number;
    endPage: number;
  }> = [];

  for (const page of pages) {
    const lines = page.text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const topLines = lines.slice(0, 4);
    const isChapterStart = topLines.some((l) => studyGuideStartRegex.test(l));

    if (isChapterStart) {
      const num = guideDetected.length + 1;
      if (guideDetected.length > 0) {
        guideDetected[guideDetected.length - 1]!.endPage = Math.max(
          guideDetected[guideDetected.length - 1]!.startPage,
          page.pageNumber - 1
        );
      }
      guideDetected.push({
        chapterNumber: num,
        title: deriveChapterTitleFromBody(lines, num, studyGuideStartRegex),
        startPage: page.pageNumber,
        endPage: page.pageNumber,
      });
    }
  }

  if (guideDetected.length > 0) {
    guideDetected[guideDetected.length - 1]!.endPage =
      pages[pages.length - 1]!.pageNumber;
    return guideDetected;
  }

  if (pages.length > 0) {
    return [
      {
        chapterNumber: 1,
        title: "Extracted Material",
        startPage: 1,
        endPage: pages[pages.length - 1]!.pageNumber,
      },
    ];
  }

  return [];
}

async function extractWithPythonService(
  buffer: Buffer,
  fileName: string
): Promise<ExtractedPage[] | null> {
  const env = getEnv();
  const baseUrl = env.PDF_SERVICE_URL.trim().replace(/\/$/, "");
  if (!baseUrl) return null;

  try {
    const formData = new FormData();
    formData.append(
      "file",
      new Blob([new Uint8Array(buffer)], { type: "application/pdf" }),
      fileName
    );
    const res = await fetch(`${baseUrl}/extract`, {
      method: "POST",
      body: formData,
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { pages?: ExtractedPage[] };
    if (!data.pages || data.pages.length === 0) return null;
    return data.pages;
  } catch {
    return null;
  }
}

async function extractWithNodePdfParse(buffer: Buffer): Promise<ExtractedPage[]> {
  const renderedPages: string[] = [];

  await pdfParse(buffer, {
    pagerender: async (pageData: {
      getTextContent: (opts: {
        normalizeWhitespace: boolean;
        disableCombineTextItems: boolean;
      }) => Promise<{ items: Array<{ str: string; transform: number[] }> }>;
    }) => {
      const tc = await pageData.getTextContent({
        normalizeWhitespace: false,
        disableCombineTextItems: false,
      });
      let lastY: number | null = null;
      let text = "";
      for (const item of tc.items) {
        const y = item.transform[5] ?? 0;
        if (lastY === null || Math.abs(y - lastY) < 2) {
          text += item.str;
        } else {
          text += "\n" + item.str;
        }
        lastY = y;
      }
      renderedPages.push(text);
      return text + "\f";
    },
  });

  if (renderedPages.length === 0) {
    return [{ pageNumber: 1, text: "", isScanned: true, usedOcr: false }];
  }

  return renderedPages.map((text, idx) => ({
    pageNumber: idx + 1,
    text,
    isScanned: text.trim().length < 40,
    usedOcr: false,
  }));
}

export async function processDocumentPipeline(documentId: string): Promise<void> {
  const doc = await prisma.document.findFirst({
    where: { id: documentId, deletedAt: null },
  });
  if (!doc) return;

  try {
    await prisma.document.update({
      where: { id: documentId },
      data: { status: DocumentStatus.EXTRACTING, errorMessage: null },
    });

    const buffer = await getPrivateObjectBuffer(doc.storageKey);
    if (!isValidPdfSignature(buffer)) {
      throw new Error("Invalid PDF file signature.");
    }

    let pages = await extractWithPythonService(buffer, doc.originalFileName);
    if (!pages) {
      pages = await extractWithNodePdfParse(buffer);
    }

    const env = getEnv();
    if (pages.length > env.MAX_PDF_PAGES) {
      throw new Error(
        `Document exceeds maximum allowed pages (${pages.length} > ${env.MAX_PDF_PAGES}).`
      );
    }

    // Detect legacy Tamil (Bamini) font across the document and decode to Unicode Tamil
    let hasLegacyTamilFont = false;
    let ocrPagesCount = 0;

    const processedPages = pages.map((p) => {
      if (p.usedOcr) ocrPagesCount++;
      const legacy = detectLegacyTamilFont(p.text);
      if (legacy) hasLegacyTamilFont = true;
      const convertedRaw = legacy ? convertBaminiToUnicode(p.text) : p.text;
      const cleaned = cleanStudyNoise(convertedRaw);
      return {
        pageNumber: p.pageNumber,
        rawText: p.text,
        cleanedText: cleaned,
        isScanned: p.isScanned,
        usedOcr: p.usedOcr,
        legacyFontDetected: legacy,
        detectedLanguage: detectLanguage(cleaned),
      };
    });

    const combinedText = processedPages.map((p) => p.cleanedText).join("\n");
    const detectedLanguage = detectLanguage(combinedText);

    await prisma.documentChunk.deleteMany({ where: { documentId } });
    await prisma.documentPage.deleteMany({ where: { documentId } });
    await prisma.chapter.deleteMany({ where: { documentId } });

    for (const p of processedPages) {
      await prisma.documentPage.create({
        data: {
          documentId,
          pageNumber: p.pageNumber,
          rawText: p.rawText,
          cleanedText: p.cleanedText,
          isScanned: p.isScanned,
          usedOcr: p.usedOcr,
          detectedLanguage: p.detectedLanguage,
          legacyFontDetected: p.legacyFontDetected,
        },
      });
    }

    await prisma.document.update({
      where: { id: documentId },
      data: { status: DocumentStatus.CHUNKING },
    });

    let unitId = doc.unitId;
    if (!unitId) {
      const existingUnit = await prisma.unit.findFirst({
        where: { subjectId: doc.subjectId, deletedAt: null },
        orderBy: { unitNumber: "asc" },
      });
      if (existingUnit) {
        unitId = existingUnit.id;
      } else {
        const createdUnit = await prisma.unit.create({
          data: {
            subjectId: doc.subjectId,
            unitNumber: 1,
            title: "Unit 1",
          },
        });
        unitId = createdUnit.id;
      }
    }

    const detectedChapters = detectChapterHeadings(
      processedPages.map((p) => ({ pageNumber: p.pageNumber, text: p.cleanedText }))
    );

    const createdChapters: Array<{ id: string; startPage: number; endPage: number }> = [];
    for (const ch of detectedChapters) {
      const created = await prisma.chapter.create({
        data: {
          unitId,
          documentId,
          chapterNumber: ch.chapterNumber,
          title: ch.title,
          startPage: ch.startPage,
          endPage: ch.endPage,
        },
      });
      createdChapters.push({
        id: created.id,
        startPage: ch.startPage,
        endPage: ch.endPage,
      });
    }

    const chunkRecords: Array<{
      documentId: string;
      chapterId: string | null;
      pageNumber: number;
      chunkIndex: number;
      content: string;
      tokenCount: number;
    }> = [];

    let chunkIdx = 0;
    for (const p of processedPages) {
      const matchingChapter = createdChapters.find(
        (c) => p.pageNumber >= c.startPage && p.pageNumber <= c.endPage
      );
      const pieces = chunkPageText(p.cleanedText);
      for (const piece of pieces) {
        chunkRecords.push({
          documentId,
          chapterId: matchingChapter?.id ?? createdChapters[0]?.id ?? null,
          pageNumber: p.pageNumber,
          chunkIndex: chunkIdx++,
          content: piece,
          tokenCount: Math.ceil(piece.length / 4),
        });
      }
    }

    await prisma.document.update({
      where: { id: documentId },
      data: { status: DocumentStatus.EMBEDDING },
    });

    const embeddings = await generateEmbeddings(
      chunkRecords.map((c) => c.content)
    ).catch(() => [] as number[][]);

    for (let i = 0; i < chunkRecords.length; i++) {
      const rec = chunkRecords[i]!;
      const createdChunk = await prisma.documentChunk.create({
        data: {
          documentId: rec.documentId,
          chapterId: rec.chapterId,
          pageNumber: rec.pageNumber,
          chunkIndex: rec.chunkIndex,
          content: rec.content,
          tokenCount: rec.tokenCount,
          embeddingModel: embeddings[i] ? env.AI_EMBEDDING_MODEL : null,
        },
      });

      const vec = embeddings[i];
      if (vec && vec.length === 1536) {
        const vectorLiteral = `[${vec.join(",")}]`;
        await prisma
          .$executeRawUnsafe(
            `UPDATE "DocumentChunk" SET embedding = $1::vector WHERE id = $2`,
            vectorLiteral,
            createdChunk.id
          )
          .catch(() => {});
      }
    }

    await prisma.document.update({
      where: { id: documentId },
      data: {
        status: DocumentStatus.READY,
        unitId,
        pageCount: processedPages.length,
        detectedLanguage,
        hasLegacyTamilFont,
        ocrPagesCount,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Document processing failed";
    logEvent("error", "Document processing pipeline failed", {
      documentId,
      error: message,
    });
    await prisma.document.update({
      where: { id: documentId },
      data: {
        status: DocumentStatus.FAILED,
        errorMessage: message,
      },
    });
  }
}
