"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Bookmark, Flag, Printer, Wrench } from "lucide-react";

interface SubjectOption {
  id: string;
  name: string;
  engineType: string;
  units: Array<{ id: string; title: string }>;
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
  subject: { name: string };
  sources: Array<{ pageNumber: number | null; document: { title: string } }>;
}

export default function QuestionsPage() {
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [category, setCategory] = useState("ONE_MARK");
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState("MEDIUM");
  const [outputLanguage, setOutputLanguage] = useState("ENGLISH");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Subject-specific AI tool state
  const [toolMode, setToolMode] = useState("grammar");
  const [toolPrompt, setToolPrompt] = useState("");
  const [toolResult, setToolResult] = useState<string | null>(null);
  const [toolLoading, setToolLoading] = useState(false);

  async function loadData() {
    const [sRes, qRes] = await Promise.all([
      fetch("/api/subjects"),
      fetch("/api/questions"),
    ]);
    const sData = await sRes.json();
    const qData = await qRes.json();
    const subs: SubjectOption[] = sData.subjects ?? [];
    setSubjects(subs);
    if (!subjectId && subs[0]) setSubjectId(subs[0].id);
    setQuestions(qData.questions ?? []);
  }

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeSubject = subjects.find((s) => s.id === subjectId);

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
      await loadData();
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
      if (!res.ok) {
        setToolResult(`Error: ${data.error ?? "Failed"}`);
      } else {
        setToolResult(data.content);
      }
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
      subtitle="Generate 1, 2, 3 & 5-mark questions grounded in your PDFs with source page references"
    >
      <div className="space-y-6">
        {/* Question Generator */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Generate Important Questions</CardTitle>
                <CardDescription>
                  Importance is estimated from syllabus & uploaded material coverage (never guaranteed).
                </CardDescription>
              </div>
              <a
                href={`/api/questions/export${subjectId ? `?subjectId=${subjectId}` : ""}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Printer className="h-4 w-4" /> Export PDF (Tamil Ready)
                </Button>
              </a>
            </div>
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
              Subject-Specific AI Engine ({activeSubject?.engineType ?? "GENERAL"})
            </CardTitle>
            <CardDescription>
              Run specialized workflows: Accountancy journals/ledgers, Maths formulas/steps, Tamil/English grammar, Commerce differences, History timelines.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSubjectTool} className="grid gap-3 sm:grid-cols-4">
              <Select value={toolMode} onChange={(e) => setToolMode(e.target.value)}>
                <option value="grammar">Grammar / Rules</option>
                <option value="formula">Formulas & Concepts</option>
                <option value="journal">Accountancy Journal / Ledger</option>
                <option value="differences">Tabular Differences</option>
                <option value="timeline">History Timeline</option>
                <option value="step_by_step">Step-by-Step Solution</option>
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

        {/* Question Bank List */}
        <div className="space-y-4">
          {questions.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-[var(--muted-foreground)]">
                No questions generated yet. Use the generator above to build your question bank.
              </CardContent>
            </Card>
          ) : (
            questions.map((q) => (
              <Card key={q.id}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>{q.marks} Mark{q.marks > 1 ? "s" : ""}</Badge>
                      <Badge variant="outline">{q.subject.name}</Badge>
                      <Badge variant="outline">{q.type}</Badge>
                      <Badge variant="outline">{q.language}</Badge>
                    </div>
                    <div className="flex items-center gap-2">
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
                      {q.options.map((opt, idx) => (
                        <li key={idx} className="rounded-md border border-[var(--border)] px-3 py-1.5 tamil-text">
                          {opt}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="rounded-lg bg-[var(--muted)]/50 p-3 text-sm space-y-1 tamil-text">
                    <p>
                      <strong>Answer:</strong> {q.correctAnswer}
                    </p>
                    <p className="text-[var(--muted-foreground)]">
                      <strong>Explanation:</strong> {q.explanation}
                    </p>
                    {q.markingPoints.length > 0 && (
                      <ul className="list-disc pl-5 text-xs text-[var(--muted-foreground)]">
                        {q.markingPoints.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted-foreground)]">
                    <span>
                      {q.sources[0]
                        ? `Source: ${q.sources[0].document.title} (Page ${q.sources[0].pageNumber ?? "N/A"})`
                        : "Source: Syllabus Practice"}
                    </span>
                    {q.importanceNote && <span>{q.importanceNote}</span>}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
