"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Play, PlusCircle, Trash2, Zap } from "lucide-react";

interface ChapterOption {
  id: string;
  chapterNumber: number;
  title: string;
}

interface UnitOption {
  id: string;
  unitNumber: number;
  title: string;
  titleTamil: string | null;
  chapters: ChapterOption[];
}

interface QuizItem {
  id: string;
  title: string;
  durationMins: number;
  totalMarks: number;
  isUnitExam: boolean;
  subject: { name: string };
  unit?: { title: string } | null;
  _count: { questions: number; attempts: number };
  attempts: Array<{
    id: string;
    status: string;
    objectiveScore: number;
    selfAssessedScore: number;
    totalMarks: number;
  }>;
}

export default function ExamsPage() {
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [units, setUnits] = useState<UnitOption[]>([]);

  // Custom exam builder state
  const [unitId, setUnitId] = useState("");
  const [chapterId, setChapterId] = useState("");
  const [category, setCategory] = useState("");
  const [title, setTitle] = useState("Commerce Practice Test");
  const [durationMins, setDurationMins] = useState(20);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  async function loadAll() {
    const [qRes, sRes] = await Promise.all([fetch("/api/quizzes"), fetch("/api/subjects")]);
    const qData = await qRes.json();
    const sData = await sRes.json();
    setQuizzes(qData.quizzes ?? []);
    const primary = sData.subjects?.[0];
    if (primary) {
      setSubjectId(primary.id);
      setUnits(primary.units ?? []);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  const activeUnit = units.find((u) => u.id === unitId);
  const chapterOptions = activeUnit
    ? activeUnit.chapters
    : units.flatMap((u) => u.chapters);

  async function handleCreateQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!subjectId) return;
    setError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId,
          unitId: unitId || undefined,
          chapterId: chapterId || undefined,
          category: category || undefined,
          title,
          durationMins,
          isUnitExam: Boolean(unitId && !chapterId),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to create exam");
        return;
      }
      await loadAll();
    } finally {
      setCreating(false);
    }
  }

  async function quickLaunchUnitExam(
    unit: UnitOption,
    mode: "MCQ" | "TWO_MARK" | "FULL"
  ) {
    if (!subjectId) return;
    setError(null);
    const res = await fetch("/api/quizzes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjectId,
        unitId: unit.id,
        category:
          mode === "MCQ"
            ? "ONE_MARK"
            : mode === "TWO_MARK"
              ? "TWO_MARK"
              : undefined,
        title:
          mode === "MCQ"
            ? `${unit.title} — 1-Mark MCQs`
            : mode === "TWO_MARK"
              ? `${unit.title} — 2-Mark Flashcard Test`
              : `${unit.title} — Full Unit Exam`,
        durationMins: mode === "MCQ" ? 15 : mode === "TWO_MARK" ? 20 : 45,
        isUnitExam: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not create unit exam");
      return;
    }
    await startQuiz(data.quiz.id);
  }

  async function startQuiz(quizId: string) {
    const res = await fetch(`/api/quizzes/${quizId}/start`, { method: "POST" });
    const data = await res.json();
    if (data.attemptId) {
      router.push(`/exams/${data.attemptId}`);
    }
  }

  async function deleteQuiz(quizId: string) {
    await fetch(`/api/quizzes/${quizId}`, { method: "DELETE" });
    await loadAll();
  }

  return (
    <AppShell
      title="Commerce Unit Exams & Timed Quizzes"
      subtitle="Practice unit-by-unit MCQs or full timed Commerce examinations"
    >
      <div className="space-y-6">
        {error && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-600">
            {error}
          </div>
        )}

        {/* Custom Exam Builder */}
        <Card>
          <CardHeader>
            <CardTitle>Create Custom Examination</CardTitle>
            <CardDescription>
              Pick any Commerce unit, chapter, or mark category (1-Mark MCQs, 2M, 3M, 5M, or Mixed).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateQuiz} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-[var(--muted-foreground)]">
                  Unit
                </label>
                <Select
                  value={unitId}
                  onChange={(e) => {
                    setUnitId(e.target.value);
                    setChapterId("");
                  }}
                >
                  <option value="">All 10 Units</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.title}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-[var(--muted-foreground)]">
                  Chapter
                </label>
                <Select value={chapterId} onChange={(e) => setChapterId(e.target.value)}>
                  <option value="">All Chapters</option>
                  {chapterOptions.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.title}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-[var(--muted-foreground)]">
                  Question Type
                </label>
                <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">Mixed (1/2/3/5 Marks)</option>
                  <option value="ONE_MARK">1-Mark MCQs Only</option>
                  <option value="TWO_MARK">2-Mark Short Only</option>
                  <option value="THREE_MARK">3-Mark Structured Only</option>
                  <option value="FIVE_MARK">5-Mark Long Only</option>
                </Select>
              </div>

              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-[var(--muted-foreground)]">
                  Exam Title
                </label>
                <Input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Exam title"
                />
              </div>

              <div className="min-w-0">
                <label className="mb-1 block text-xs font-medium text-[var(--muted-foreground)]">
                  Duration (mins)
                </label>
                <Input
                  type="number"
                  min={5}
                  max={180}
                  value={durationMins}
                  onChange={(e) => setDurationMins(Number(e.target.value))}
                />
              </div>

              <div className="flex items-end">
                <Button type="submit" disabled={creating} className="w-full gap-1.5">
                  <PlusCircle className="h-4 w-4" />
                  {creating ? "Creating..." : "Create Exam"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Quick Launch Unit Exams (All 10 Units) */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-500" />
              Quick Start — All 10 Commerce Units
            </CardTitle>
            <CardDescription>
              Launch a timed 1-Mark MCQ quiz or a full unit exam in one click.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {units.map((u) => (
              <div
                key={u.id}
                className="flex flex-col justify-between gap-2 rounded-lg border border-[var(--border)] p-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{u.title}</p>
                  {u.titleTamil && (
                    <p className="text-xs text-[var(--muted-foreground)] tamil-text truncate">
                      {u.titleTamil}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => quickLaunchUnitExam(u, "MCQ")}
                  >
                    1M MCQs
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => quickLaunchUnitExam(u, "TWO_MARK")}
                  >
                    2M Flashcards
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => quickLaunchUnitExam(u, "FULL")}
                  >
                    Full Test
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Saved Exams & History */}
        <section className="space-y-3">
          <h2 className="text-base font-bold">Your Created Exams & History</h2>
          {quizzes.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-[var(--muted-foreground)]">
                No saved exams yet. Use Quick Start or Create Custom Examination above.
              </CardContent>
            </Card>
          ) : (
            quizzes.map((q) => (
              <Card key={q.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{q.title}</span>
                      {q.isUnitExam && <Badge>Unit Exam</Badge>}
                    </div>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {q._count.questions} questions · {q.totalMarks} marks · {q.durationMins} mins
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {q.attempts[0] && q.attempts[0].status !== "IN_PROGRESS" && (
                      <Link href={`/exams/${q.attempts[0].id}`}>
                        <Button size="sm" variant="outline">
                          Last Result ({q.attempts[0].objectiveScore + q.attempts[0].selfAssessedScore}/{q.attempts[0].totalMarks})
                        </Button>
                      </Link>
                    )}
                    <Button size="sm" onClick={() => startQuiz(q.id)} className="gap-1.5">
                      <Play className="h-4 w-4" /> Start / Resume
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteQuiz(q.id)}
                      aria-label="Delete exam"
                    >
                      <Trash2 className="h-4 w-4 text-rose-500" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </section>
      </div>
    </AppShell>
  );
}
