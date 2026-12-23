"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckSquare, Square, PlayCircle } from "lucide-react";

interface UnitHubData {
  unit: {
    id: string;
    title: string;
    titleTamil: string | null;
    subject: { id: string; name: string };
    chapters: Array<{ id: string; chapterNumber: number; title: string }>;
    documents: Array<{ id: string; title: string; status: string }>;
    questions: Array<{ id: string; marks: number; questionText: string; category: string }>;
    quizzes: Array<{ id: string; title: string; durationMins: number; totalMarks: number }>;
  };
  progress: {
    status: string;
    masteryPercentage: number;
    questionsAnswered: number;
    questionsCorrect: number;
    revisionChecklist: Array<{ label: string; done: boolean }>;
  };
}

export default function UnitHubPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [hub, setHub] = useState<UnitHubData | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadHub() {
    const res = await fetch(`/api/units/${params.id}/hub`);
    if (res.ok) {
      setHub(await res.json());
    }
    setLoading(false);
  }

  useEffect(() => {
    void loadHub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function toggleChecklist(index: number) {
    if (!hub) return;
    const nextChecklist = hub.progress.revisionChecklist.map((item, idx) =>
      idx === index ? { ...item, done: !item.done } : item
    );
    await fetch(`/api/units/${params.id}/hub`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ revisionChecklist: nextChecklist }),
    });
    setHub({
      ...hub,
      progress: { ...hub.progress, revisionChecklist: nextChecklist },
    });
  }

  async function createAndStartUnitExam() {
    if (!hub) return;
    const createRes = await fetch("/api/quizzes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjectId: hub.unit.subject.id,
        unitId: hub.unit.id,
        title: `${hub.unit.title} — Unit Exam`,
        durationMins: 30,
        isUnitExam: true,
        questionCount: 10,
      }),
    });
    const created = await createRes.json();
    if (!createRes.ok) {
      alert(created.error ?? "Generate questions for this unit first.");
      return;
    }
    const startRes = await fetch(`/api/quizzes/${created.quiz.id}/start`, {
      method: "POST",
    });
    const started = await startRes.json();
    if (started.attemptId) {
      router.push(`/exams/${started.attemptId}`);
    }
  }

  if (loading || !hub) {
    return (
      <AppShell title="Unit Hub">
        <p className="text-sm text-[var(--muted-foreground)]">Loading unit details...</p>
      </AppShell>
    );
  }

  const countsByMarks = [1, 2, 3, 5].map((m) => ({
    marks: m,
    count: hub.unit.questions.filter((q) => q.marks === m).length,
  }));

  return (
    <AppShell
      title={hub.unit.title}
      subtitle={`${hub.unit.subject.name} · Mastery: ${hub.progress.masteryPercentage}% (${hub.progress.status})`}
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-4">
          {countsByMarks.map((c) => (
            <Card key={c.marks}>
              <CardHeader className="pb-2">
                <CardDescription>{c.marks}-Mark Practice</CardDescription>
                <CardTitle className="text-2xl">{c.count} Questions</CardTitle>
              </CardHeader>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Unit Examination & Practice</CardTitle>
              <CardDescription>
                Test your mastery of this unit with timed server-validated scoring.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-3">
                <Button onClick={createAndStartUnitExam} className="gap-2">
                  <PlayCircle className="h-4 w-4" /> Start Unit Examination
                </Button>
                <Link href="/questions">
                  <Button variant="outline">Generate More Questions</Button>
                </Link>
              </div>
              <p className="text-xs text-[var(--muted-foreground)]">
                Answered: {hub.progress.questionsAnswered} · Correct: {hub.progress.questionsCorrect}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Revision Checklist</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {(hub.progress.revisionChecklist ?? []).map((item, idx) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => toggleChecklist(idx)}
                  className="flex w-full items-center gap-3 rounded-lg border border-[var(--border)] p-3 text-left text-sm hover:bg-[var(--muted)]/50 cursor-pointer"
                >
                  {item.done ? (
                    <CheckSquare className="h-4 w-4 text-emerald-500 shrink-0" />
                  ) : (
                    <Square className="h-4 w-4 text-[var(--muted-foreground)] shrink-0" />
                  )}
                  <span className={item.done ? "line-through opacity-70" : ""}>
                    {item.label}
                  </span>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Chapters & Materials</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {hub.unit.chapters.map((ch) => (
              <div
                key={ch.id}
                className="flex items-center justify-between rounded-lg border border-[var(--border)] p-3 text-sm"
              >
                <span>
                  Chapter {ch.chapterNumber}: {ch.title}
                </span>
                <Badge variant="outline">Syllabus</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
