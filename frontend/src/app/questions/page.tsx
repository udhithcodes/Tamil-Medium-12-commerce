"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Bookmark, Flag, Printer, Wrench, Layers, CheckCircle2 } from "lucide-react";

interface SubjectOption {
  id: string;
  name: string;
  engineType: string;
  units: Array<{
    id: string;
    title: string;
    chapters: Array<{ id: string; chapterNumber: number; title: string }>;
  }>;
}

interface DocumentOption {
  id: string;
  title: string;
  status: string;
}

interface QuestionItem {
  id: string;
  marks: number;
  category: string;
  type: string;
  difficulty: string;
  language: string;
  questionText: string;
  options: string[] | null;
  correctAnswer: string;
  explanation: string;
  markingPoints: string[];
  importanceNote: string | null;
  subject: { id: string; name: string };
  chapter?: {
    id: string;
    chapterNumber: number;
    title: string;
    startPage: number | null;
    endPage: number | null;
  } | null;
  sources: Array<{ pageNumber: number | null; document: { id: string; title: string } }>;
}

const CATEGORY_TABS = [
  { key: "ALL", label: "All Questions" },
  { key: "ONE_MARK", label: "1-Mark MCQs" },
  { key: "TWO_MARK", label: "2-Mark Short" },
  { key: "THREE_MARK", label: "3-Mark Structured" },
  { key: "FIVE_MARK", label: "5-Mark Long" },
] as const;

function QuestionsContent() {
  const searchParams = useSearchParams();

  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [documents, setDocuments] = useState<DocumentOption[]>([]);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({
    ALL: 0,
    ONE_MARK: 0,
    TWO_MARK: 0,
    THREE_MARK: 0,
    FIVE_MARK: 0,
  });

  // View filters
  const [activeTab, setActiveTab] = useState<string>(
    searchParams.get("category") ?? "ONE_MARK"
  );
  const [filterDocId, setFilterDocId] = useState<string>(
    searchParams.get("documentId") ?? ""
  );
  const [filterChapterId, setFilterChapterId] = useState<string>(
    searchParams.get("chapterId") ?? ""
  );
  const [groupByChapter, setGroupByChapter] = useState(true);
  const [availableChapters, setAvailableChapters] = useState<
    Array<{ id: string; chapterNumber: number; title: string; startPage: number | null; endPage: number | null }>
  >([]);

  // AI Generator state
  const [subjectId, setSubjectId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [category, setCategory] = useState("ONE_MARK");
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState("MEDIUM");
  const [outputLanguage, setOutputLanguage] = useState("TAMIL");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Subject-specific AI tool state
  const [toolMode, setToolMode] = useState("differences");
  const [toolPrompt, setToolPrompt] = useState("");
  const [toolResult, setToolResult] = useState<string | null>(null);
  const [toolLoading, setToolLoading] = useState(false);

  async function loadMeta() {
    const [sRes, dRes] = await Promise.all([
      fetch("/api/subjects"),
      fetch("/api/documents"),
    ]);
    const sData = await sRes.json();
    const dData = await dRes.json();
    const subs: SubjectOption[] = sData.subjects ?? [];
    setSubjects(subs);
    if (!subjectId && subs[0]) setSubjectId(subs[0].id);
    const docs: DocumentOption[] = dData.documents ?? [];
    setDocuments(docs);
    if (!filterDocId && docs[0]) {
      setFilterDocId(docs[0].id);
    }
  }

  async function loadChaptersForDoc(docId: string) {
    if (!docId) {
      setAvailableChapters([]);
      return;
    }
    const res = await fetch(`/api/documents/${docId}`);
    if (!res.ok) return;
    const data = await res.json();
    setAvailableChapters(data.document?.chapters ?? []);
  }

  async function loadQuestions() {
    const params = new URLSearchParams();
    params.set("limit", "500");
    if (filterDocId) params.set("documentId", filterDocId);
    if (filterChapterId) params.set("chapterId", filterChapterId);
    if (activeTab !== "ALL") params.set("category", activeTab);

    const res = await fetch(`/api/questions?${params.toString()}`);
    if (!res.ok) return;
    const data = await res.json();
    setQuestions(data.questions ?? []);
    if (data.counts) setCounts(data.counts);
  }

  useEffect(() => {
    void loadMeta();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void loadChaptersForDoc(filterDocId);
  }, [filterDocId]);

  useEffect(() => {
    void loadQuestions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, filterDocId, filterChapterId]);

  const activeSubject = subjects.find((s) => s.id === subjectId);

  const groupedQuestions = useMemo(() => {
    if (!groupByChapter) return [{ label: "", items: questions }];
    const map = new Map<string, { sort: number; items: QuestionItem[] }>();
    for (const q of questions) {
      const key = q.chapter
        ? `Chapter ${q.chapter.chapterNumber} (p.${q.chapter.startPage ?? "?"}–${q.chapter.endPage ?? "?"}): ${q.chapter.title}`
        : q.subject.name;
      const sort = q.chapter?.chapterNumber ?? 999;
      const existing = map.get(key) ?? { sort, items: [] };
      existing.items.push(q);
      map.set(key, existing);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[1].sort - b[1].sort)
      .map(([label, val]) => ({ label, items: val.items }));
  }, [questions, groupByChapter]);

  const exportUrl = useMemo(() => {
    const p = new URLSearchParams();
    if (filterDocId) p.set("documentId", filterDocId);
    if (filterChapterId) p.set("chapterId", filterChapterId);
    if (activeTab !== "ALL") p.set("category", activeTab);
    return `/api/questions/export?${p.toString()}`;
  }, [filterDocId, filterChapterId, activeTab]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setGenerating(true);
    try {
      const res = await fetch("/api/questions/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId,
          unitId: unitId || undefined,
          category,
          count,
          difficulty,
          outputLanguage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Generation failed");
        return;
      }
      setActiveTab(category);
      await loadQuestions();
    } catch {
      setError("Network error while generating questions");
    } finally {
      setGenerating(false);
    }
  }

  async function handleSubjectTool(e: React.FormEvent) {
    e.preventDefault();
    if (!subjectId || !toolPrompt.trim()) return;
    setToolLoading(true);
    setToolResult(null);
    try {
      const res = await fetch("/api/ai/subject-tool", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId,
          modeId: toolMode,
          topicPrompt: toolPrompt,
          outputLanguage,
        }),
      });
      const data = await res.json();
      setToolResult(res.ok ? data.content : `Error: ${data.error ?? "Failed"}`);
    } finally {
      setToolLoading(false);
    }
  }

  async function toggleBookmark(questionId: string) {
    await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId }),
    });
  }

  async function reportQuestion(questionId: string) {
    const reason = window.prompt("What is wrong with this question or answer?");
    if (!reason) return;
    await fetch(`/api/questions/${questionId}/report`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    alert("Thank you. Question flagged for review.");
  }

  return (
    <AppShell
      title="AI Question Bank & Subject Engines"
      subtitle="Browse 1-mark MCQs, 2-mark, 3-mark, and 5-mark questions separately by chapter"
    >
      <div className="space-y-6">
        {/* Separated Category Tabs + Document/Chapter Filters */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Question Bank by Mark Category & Chapter</CardTitle>
                <CardDescription>
                  Switch tabs to view all unit MCQs, 2-mark, 3-mark, and 5-mark questions separately.
                </CardDescription>
              </div>
              <a href={exportUrl} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Printer className="h-4 w-4" /> Export This View (PDF)
                </Button>
              </a>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {CATEGORY_TABS.map((tab) => {
                const isActive = activeTab === tab.key;
                const tabCount = counts[tab.key] ?? 0;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                        : "border-[var(--border)] bg-[var(--card)] hover:bg-[var(--muted)]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        isActive ? "bg-white/20 text-white" : "bg-[var(--muted)] text-[var(--foreground)]"
                      }`}
                    >
                      {tabCount}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-[var(--muted-foreground)]">
                  Document / Study Material
                </label>
                <Select
                  value={filterDocId}
                  onChange={(e) => {
                    setFilterDocId(e.target.value);
                    setFilterChapterId("");
                  }}
                >
                  <option value="">All Documents</option>
                  {documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-[var(--muted-foreground)]">
                  Chapter Filter
                </label>
                <Select
                  value={filterChapterId}
                  onChange={(e) => setFilterChapterId(e.target.value)}
                >
                  <option value="">All Chapters ({availableChapters.length})</option>
                  {availableChapters.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      Ch {ch.chapterNumber} (p.{ch.startPage ?? "?"}–{ch.endPage ?? "?"}): {ch.title}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="flex items-end">
                <Button
                  type="button"
                  variant={groupByChapter ? "primary" : "outline"}
                  className="w-full gap-2"
                  onClick={() => setGroupByChapter((v) => !v)}
                >
                  <Layers className="h-4 w-4" />
                  {groupByChapter ? "Grouped by Chapter" : "Flat List View"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Separated Question List */}
        <div className="space-y-6">
          {questions.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-[var(--muted-foreground)]">
                No questions found for this category/chapter yet. Go to{" "}
                <strong>PDF Library</strong> and click <strong>Extract Questions</strong>, or generate new ones below.
              </CardContent>
            </Card>
          ) : (
            groupedQuestions.map((group) => (
              <section key={group.label || "flat"} className="space-y-3">
                {group.label && (
                  <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
                    <h2 className="text-base font-bold text-[var(--primary)] tamil-text">
                      {group.label}
                    </h2>
                    <Badge variant="outline">{group.items.length} question(s)</Badge>
                  </div>
                )}

                <div className="space-y-3">
                  {group.items.map((q, idx) => (
                    <Card key={q.id}>
                      <CardContent className="space-y-3 p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-[var(--muted-foreground)]">
                              Q{idx + 1}
                            </span>
                            <Badge>{q.marks} Mark{q.marks > 1 ? "s" : ""}</Badge>
                            <Badge variant="outline">{q.type}</Badge>
                            <Badge variant="outline">{q.language}</Badge>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => toggleBookmark(q.id)}
                              aria-label="Bookmark question"
                            >
                              <Bookmark className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => reportQuestion(q.id)}
                              aria-label="Report wrong question"
                            >
                              <Flag className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>

                        <p className="font-semibold tamil-text">{q.questionText}</p>

                        {Array.isArray(q.options) && q.options.length > 0 && (
                          <ul className="grid gap-1.5 sm:grid-cols-2 text-sm">
                            {q.options.map((opt, oIdx) => {
                              const isCorrectOpt =
                                q.correctAnswer.trim() === opt.trim() ||
                                (q.correctAnswer.length > 3 &&
                                  opt.trim().startsWith(q.correctAnswer.trim().slice(0, 6)) &&
                                  /^[அஆஇஈ]\s*\)/.test(q.correctAnswer.trim()));
                              return (
                                <li
                                  key={oIdx}
                                  className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 tamil-text ${
                                    isCorrectOpt
                                      ? "border-emerald-500/60 bg-emerald-500/10 font-semibold text-emerald-800 dark:text-emerald-300"
                                      : "border-[var(--border)]"
                                  }`}
                                >
                                  <span>{opt}</span>
                                  {isCorrectOpt && (
                                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}

                        <div className="rounded-lg bg-[var(--muted)]/50 p-3 text-sm space-y-1 tamil-text">
                          <p className="whitespace-pre-wrap">
                            <strong>Answer:</strong> {q.correctAnswer}
                          </p>
                          <p className="text-xs text-[var(--muted-foreground)]">
                            {q.sources[0]
                              ? `Source: ${q.sources[0].document.title} (Page ${q.sources[0].pageNumber ?? "N/A"})`
                              : q.explanation}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>

        {/* AI Question Generator */}
        <Card>
          <CardHeader>
            <CardTitle>Generate More Questions with AI</CardTitle>
            <CardDescription>
              Importance is estimated from syllabus & uploaded material coverage (never guaranteed).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-600">
                {error}
              </div>
            )}
            <form onSubmit={handleGenerate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-[var(--muted-foreground)]">
                  Subject
                </label>
                <Select
                  value={subjectId}
                  onChange={(e) => {
                    setSubjectId(e.target.value);
                    setUnitId("");
                  }}
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-[var(--muted-foreground)]">
                  Unit
                </label>
                <Select value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                  <option value="">All Units</option>
                  {(activeSubject?.units ?? []).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-[var(--muted-foreground)]">
                  Mark Category
                </label>
                <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="ONE_MARK">1 Mark (MCQ / Objective)</option>
                  <option value="TWO_MARK">2 Marks (Short Answer)</option>
                  <option value="THREE_MARK">3 Marks (Structured)</option>
                  <option value="FIVE_MARK">5 Marks (Long / Numerical)</option>
                </Select>
              </div>
              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-[var(--muted-foreground)]">
                  Difficulty
                </label>
                <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                </Select>
              </div>
              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-[var(--muted-foreground)]">
                  Output Language
                </label>
                <Select value={outputLanguage} onChange={(e) => setOutputLanguage(e.target.value)}>
                  <option value="ENGLISH">English</option>
                  <option value="TAMIL">Tamil (தமிழ்)</option>
                  <option value="BILINGUAL">Bilingual</option>
                </Select>
              </div>
              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-[var(--muted-foreground)]">
                  Questions Count
                </label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min={1}
                    max={15}
                    value={count}
                    onChange={(e) => setCount(Number(e.target.value))}
                    className="w-20 shrink-0"
                  />
                  <Button type="submit" disabled={generating} className="flex-1 gap-1.5 whitespace-nowrap">
                    <Sparkles className="h-4 w-4" />
                    {generating ? "Generating..." : "Generate"}
                  </Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Subject-Specific AI Engine */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wrench className="h-5 w-5 text-[var(--primary)]" />
              Commerce AI Engine (வணிகவியல்)
            </CardTitle>
            <CardDescription>
              Specialized Class 12 Commerce workflows: tabular differences, management theories, definitions, and 5-mark structured answers.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSubjectTool} className="grid gap-3 sm:grid-cols-4">
              <Select value={toolMode} onChange={(e) => setToolMode(e.target.value)}>
                <option value="differences">Tabular Differences (வேறுபாடுகள்)</option>
                <option value="theories">Management Theories & Concepts</option>
                <option value="structured">5-Mark Structured Answer (பெருவினா)</option>
              </Select>
              <Input
                className="sm:col-span-2"
                placeholder="Enter topic, problem, or grammar query..."
                value={toolPrompt}
                onChange={(e) => setToolPrompt(e.target.value)}
              />
              <Button type="submit" disabled={toolLoading}>
                {toolLoading ? "Running..." : "Run Subject Engine"}
              </Button>
            </form>
            {toolResult && (
              <div className="whitespace-pre-wrap rounded-lg border border-[var(--border)] bg-[var(--muted)]/50 p-4 text-sm tamil-text">
                {toolResult}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

export default function QuestionsPage() {
  return (
    <Suspense fallback={<AppShell title="Questions"><p className="text-sm">Loading...</p></AppShell>}>
      <QuestionsContent />
    </Suspense>
  );
}
