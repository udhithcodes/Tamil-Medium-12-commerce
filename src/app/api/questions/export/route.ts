import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const subjectId = req.nextUrl.searchParams.get("subjectId");
  const questions = await prisma.question.findMany({
    where: {
      userId: user.id,
      deletedAt: null,
      ...(subjectId ? { subjectId } : {}),
    },
    orderBy: [{ marks: "asc" }, { createdAt: "desc" }],
    take: 100,
    include: {
      subject: { select: { name: true, nameTamil: true } },
      sources: { include: { document: { select: { title: true } } } },
    },
  });

  const rowsHtml = questions
    .map((q, idx) => {
      const sourceInfo = q.sources[0]
        ? `Source: ${escapeHtml(q.sources[0].document.title)} (Page ${q.sources[0].pageNumber ?? "N/A"})`
        : "Source: Syllabus Practice";
      const points =
        q.markingPoints.length > 0
          ? `<ul>${q.markingPoints.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>`
          : "";
      return `
        <article class="q-card">
          <div class="q-meta">Q${idx + 1} · ${escapeHtml(q.subject.name)} · ${q.marks} Mark(s) · ${escapeHtml(q.type)}</div>
          <h3>${escapeHtml(q.questionText)}</h3>
          <p><strong>Answer:</strong> ${escapeHtml(q.correctAnswer)}</p>
          <p><strong>Explanation:</strong> ${escapeHtml(q.explanation)}</p>
          ${points}
          <div class="q-src">${sourceInfo}</div>
        </article>
      `;
    })
    .join("\n");

  const html = `<!doctype html>
<html lang="ta">
<head>
  <meta charset="utf-8" />
  <title>AI Study Companion — Question Bank Export</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;600;700&display=swap" />
  <style>
    body { font-family: 'Plus Jakarta Sans', 'Noto Sans Tamil', sans-serif; color: #0f172a; max-width: 820px; margin: 32px auto; padding: 0 20px; line-height: 1.65; }
    header { border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 24px; }
    .q-card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px 16px; margin-bottom: 16px; page-break-inside: avoid; }
    .q-meta { font-size: 12px; font-weight: 700; color: #2563eb; margin-bottom: 6px; }
    .q-src { font-size: 11px; color: #64748b; margin-top: 8px; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <header>
    <h1>AI Study Companion — Question Bank</h1>
    <p>Student: ${escapeHtml(user.name)} · Exported ${new Date().toLocaleDateString()}</p>
    <button class="no-print" onclick="window.print()">Print / Save as PDF</button>
  </header>
  ${rowsHtml || "<p>No questions found for export.</p>"}
</body>
</html>`;

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
    },
  });
}
