"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Play, PlusCircle } from "lucide-react";

interface QuizItem {
  id: string;
  title: string;
  durationMins: number;
  totalMarks: number;
  isUnitExam: boolean;
  subject: { name: string };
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
  const [subjects, setSubjects] = useState<Array<{ id: string; name: string }>>([]);
  const [subjectId, setSubjectId] = useState("");
  const [title, setTitle] = useState("Unit Practice Test");
  const [durationMins, setDurationMins] = useState(20);
  const [questionCount, setQuestionCount] = useState(5);
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    const [qRes, sRes] = await Promise.all([fetch("/api/quizzes"), fetch("/api/subjects")]);
    const qData = await qRes.json();
    const sData = await sRes.json();
    setQuizzes(qData.quizzes ?? []);
    const subs = sData.subjects ?? [];
    setSubjects(subs);
    if (!subjectId && subs[0]) setSubjectId(subs[0].id);
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateQuiz(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/quizzes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subjectId, title, durationMins, questionCount }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Failed to create quiz");
      return;
    }
    await loadAll();
  }

  async function startQuiz(quizId: string) {
    const res = await fetch(`/api/quizzes/${quizId}/start`, { method: "POST" });
    const data = await res.json();
    if (data.attemptId) {
      router.push(`/exams/${data.attemptId}`);
    }
  }

  return (
    <AppShell
      title="Unit Exams & Timed Quizzes"
      subtitle="Server-timed examinations with autosave, mark-for-review, and detailed reports"
    >
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Create New Examination</CardTitle>
            <CardDescription>
              Build a timed test from your generated question bank.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <div className="mb-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-600">
                {error}
              </div>
            )}
            <form onSubmit={handleCreateQuiz} className="grid gap-3 sm:grid-cols-5">
              <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Exam title"
              />
              <Input
                type="number"
                min={5}
                max={180}
                value={durationMins}
                onChange={(e) => setDurationMins(Number(e.target.value))}
                placeholder="Minutes"
              />
              <Input
                type="number"
                min={1}
                max={50}
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                placeholder="Questions"
              />
              <Button type="submit" className="gap-1.5">
                <PlusCircle className="h-4 w-4" /> Create Exam
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="grid gap-4">
          {quizzes.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-[var(--muted-foreground)]">
                No exams created yet. Generate questions first, then create an exam above.
              </CardContent>
            </Card>
          ) : (
            quizzes.map((q) => (
              <Card key={q.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{q.title}</span>
                      {q.isUnitExam && <Badge>Unit Exam</Badge>}
                    </div>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {q.subject.name} · {q._count.questions} questions · {q.totalMarks} marks · {q.durationMins} mins
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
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
