import { prisma } from "@/lib/db";
import { generateEmbeddings } from "@/lib/ai/provider";

export interface RetrievedChunk {
  id: string;
  documentId: string;
  documentTitle: string;
  pageNumber: number;
  content: string;
}

export async function retrieveRelevantChunks(params: {
  userId: string;
  subjectId?: string;
  documentId?: string;
  unitId?: string;
  chapterId?: string;
  query: string;
  limit?: number;
}): Promise<RetrievedChunk[]> {
  const limit = params.limit ?? 8;

  // Attempt pgvector semantic retrieval first when possible
  try {
    const [queryVec] = await generateEmbeddings([params.query]);
    if (queryVec && queryVec.length === 1536) {
      const vectorLiteral = `[${queryVec.join(",")}]`;
      const rows = await prisma.$queryRawUnsafe<
        Array<{
          id: string;
          documentId: string;
          documentTitle: string;
          pageNumber: number;
          content: string;
        }>
      >(
        `
        SELECT c.id, c."documentId", d.title as "documentTitle", c."pageNumber", c.content
        FROM "DocumentChunk" c
        INNER JOIN "Document" d ON d.id = c."documentId"
        WHERE d."userId" = $1
          AND d."deletedAt" IS NULL
          AND c.embedding IS NOT NULL
          ${params.documentId ? `AND d.id = $3` : ""}
        ORDER BY c.embedding <=> $2::vector
        LIMIT ${limit}
        `,
        ...(params.documentId
          ? [params.userId, vectorLiteral, params.documentId]
          : [params.userId, vectorLiteral])
      );
      if (rows.length > 0) return rows;
    }
  } catch {
    // Fall back to lexical/filtered retrieval
  }

  const chunks = await prisma.documentChunk.findMany({
    where: {
      document: {
        userId: params.userId,
        deletedAt: null,
        ...(params.subjectId ? { subjectId: params.subjectId } : {}),
        ...(params.documentId ? { id: params.documentId } : {}),
        ...(params.unitId ? { unitId: params.unitId } : {}),
      },
      ...(params.chapterId ? { chapterId: params.chapterId } : {}),
    },
    take: 40,
    orderBy: [{ pageNumber: "asc" }, { chunkIndex: "asc" }],
    include: {
      document: { select: { title: true } },
    },
  });

  const terms = params.query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 2);

  const scored = chunks
    .map((c) => {
      const lower = c.content.toLowerCase();
      const score = terms.reduce(
        (acc, term) => acc + (lower.includes(term) ? 1 : 0),
        0
      );
      return { chunk: c, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map(({ chunk }) => ({
    id: chunk.id,
    documentId: chunk.documentId,
    documentTitle: chunk.document.title,
    pageNumber: chunk.pageNumber,
    content: chunk.content,
  }));
}
