import { NextRequest, NextResponse } from "next/server";
import { QuestionCategory } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const CATEGORY_LABELS: Record<string, string> = {
  ONE_MARK: "1-Mark MCQs (சரியான விடையை தேர்ந்தெடு)",
  TWO_MARK: "2-Mark Questions (குறுவினாக்கள்)",
  THREE_MARK: "3-Mark Questions (சிறுவினாக்கள்)",
  FIVE_MARK: "5-Mark Questions (பெருவினாக்கள்)",
};

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const subjectId = req.nextUrl.searchParams.get("subjectId");
  const documentId = req.nextUrl.searchParams.get("documentId");
  const chapterId = req.nextUrl.searchParams.get("chapterId");
  const category = req.nextUrl.searchParams.get("category") as QuestionCategory | null;

  const questions = await prisma.question.findMany({
    where: {
      userId: user.id,
      deletedAt: null,
      ...(subjectId ? { subjectId } : {}),
      ...(chapterId ? { chapterId } : {}),
      ...(category ? { category } : {}),
      ...(documentId ? { sources: { some: { documentId } } } : {}),
    },
    orderBy: [{ chapter: { chapterNumber: "asc" } }, { marks: "asc" }, { createdAt: "asc" }],
    take: 500,
    include: {
      subject: { select: { name: true, nameTamil: true } },
      chapter: { select: { chapterNumber: true, title: true } },
      sources: { include: { document: { select: { title: true } } } },
    },
  });

  // Group cleanly by chapter
  const groups = new Map<string, typeof questions>();
  for (const q of questions) {
    const label = q.chapter
      ? `Chapter ${q.chapter.chapterNumber}: ${q.chapter.title}`
      : q.subject.name;
    const list = groups.get(label) ?? [];
    list.push(q);
    groups.set(label, list);
  }

  const sectionsHtml = Array.from(groups.entries())
    .map(([groupTitle, list]) => {
      const itemsHtml = list
        .map((q, idx) => {
          const optsHtml =
            Array.isArray(q.options) && q.options.length > 0
              ? `<div class="opts">${(q.options as string[]).map((o) => `<div>${escapeHtml(o)}</div>`).join("")}</div>`
              : "";
          const sourceInfo = q.sources[0]
            ? `Source: ${escapeHtml(q.sources[0].document.title)} (Page ${q.sources[0].pageNumber ?? "N/A"})`
            : "Source: Syllabus Practice";
          return `
            <article class="q-card">
              <div class="q-meta">Q${idx + 1} · ${q.marks} Mark(s) · ${escapeHtml(q.type)}</div>
              <h3>${escapeHtml(q.questionText)}</h3>
              ${optsHtml}
              <p class="ans"><strong>Answer:</strong> ${escapeHtml(q.correctAnswer).replaceAll("\n", "<br/>")}</p>
              <div class="q-src">${sourceInfo}</div>
            </article>
          `;
        })
        .join("\n");
      return `<section><h2>${escapeHtml(groupTitle)} (${list.length})</h2>${itemsHtml}</section>`;
    })
    .join("\n");

  const headingLabel = category ? CATEGORY_LABELS[category] ?? category : "All Questions (1, 2, 3 & 5 Marks)";

  const html = `<!doctype html>
<html lang="ta">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(headingLabel)} — AI Study Companion</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;600;700&display=swap" />
  <style>
    body { font-family: 'Plus Jakarta Sans', 'Noto Sans Tamil', sans-serif; color: #0f172a; max-width: 820px; margin: 32px auto; padding: 0 20px; line-height: 1.65; }
    header { border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 24px; }
    h2 { margin-top: 28px; color: #1e40af; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; font-size: 16px; }
    .q-card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 16px; margin-bottom: 12px; page-break-inside: avoid; }
    .q-meta { font-size: 11px; font-weight: 700; color: #2563eb; margin-bottom: 4px; }
    .opts { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 8px 0; font-size: 13px; }
    .ans { font-size: 13px; margin: 6px 0; }
    .q-src { font-size: 11px; color: #64748b; margin-top: 6px; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(headingLabel)}</h1>
    <p>Student: ${escapeHtml(user.name)} · Total: ${questions.length} questions · Exported ${new Date().toLocaleDateString()}</p>
    <button class="no-print" onclick="window.print()">Print / Save as PDF</button>
  </header>
  ${sectionsHtml || "<p>No questions found for this selection.</p>"}
</body>
</html>`;

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
