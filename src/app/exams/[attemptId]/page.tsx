"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea, Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Clock, Flag, CheckCircle2 } from "lucide-react";

interface ExamQuestion {
  id: string;
  sortOrder: number;
  marks: number;
  type: string;
  questionText: string;
  options: string[] | null;
  correctAnswer?: string;
  explanation?: string;
  markingPoints?: string[];
}

interface AttemptPayload {
  attempt: {
    id: string;
    status: "IN_PROGRESS" | "SUBMITTED" | "TIMED_OUT";
    expiresAt: string;
    objectiveScore: number;
    selfAssessedScore: number;
    totalMarks: number;
    markedForReview: string[];
    answers: Array<{
      questionId: string;
      answerText: string | null;
      isCorrect: boolean | null;
      marksAwarded: number;
      selfAssessedMarks: number | null;
    }>;
  };
  quiz: {
    title: string;
    subject: { name: string };
    questions: ExamQuestion[];
  };
}

export default function AttemptRoomPage() {
  const params = useParams<{ attemptId: string }>();
  const [data, setData] = useState<AttemptPayload | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [marked, setMarked] = useState<string[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  async function loadAttempt() {
    const res = await fetch(`/api/attempts/${params.attemptId}`);
    if (!res.ok) return;
    const json: AttemptPayload = await res.json();
    setData(json);
    const ansMap: Record<string, string> = {};
    for (const a of json.attempt.answers) {
      if (a.answerText) ansMap[a.questionId] = a.answerText;
    }
    setAnswers(ansMap);
    setMarked(json.attempt.markedForReview ?? []);
    const diff = Math.max(
      0,
      Math.floor((new Date(json.attempt.expiresAt).getTime() - Date.now()) / 1000)
    );
    setSecondsLeft(diff);
  }

  useEffect(() => {
    void loadAttempt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.attemptId]);

  useEffect(() => {
    if (!data || data.attempt.status !== "IN_PROGRESS") return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          void handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.attempt.status]);

  async function autosaveAnswer(questionId: string, answerText: string) {
    setAnswers((prev) => ({ ...prev, [questionId]: answerText }));
    await fetch(`/api/attempts/${params.attemptId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId, answerText }),
    });
  }

  async function toggleReview(questionId: string) {
    const next = marked.includes(questionId)
      ? marked.filter((m) => m !== questionId)
      : [...marked, questionId];
    setMarked(next);
    await fetch(`/api/attempts/${params.attemptId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId, markedForReview: next }),
    });
  }

  async function handleSubmit() {
    if (submitting) return;
    setSubmitting(true);
    await fetch(`/api/attempts/${params.attemptId}/submit`, { method: "POST" });
    await loadAttempt();
    setSubmitting(false);
  }

  async function handleSelfAssess(questionId: string, marks: number) {
    await fetch(`/api/attempts/${params.attemptId}/self-assess`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId, marks }),
    });
    await loadAttempt();
  }

  if (!data) {
    return (
      <AppShell title="Examination Room">
        <p className="text-sm text-[var(--muted-foreground)]">Loading examination...</p>
      </AppShell>
    );
  }

  const isSubmitted = data.attempt.status !== "IN_PROGRESS";
  const questions = data.quiz.questions;
  const activeQ = questions[currentIdx];

  if (isSubmitted) {
    const totalEarned =
      data.attempt.objectiveScore + data.attempt.selfAssessedScore;
    return (
      <AppShell
        title={`Result: ${data.quiz.title}`}
        subtitle={`${data.quiz.subject.name} · Status: ${data.attempt.status}`}
      >
        <div className="space-y-6">
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
              <div>
                <p className="text-sm text-[var(--muted-foreground)]">Total Score</p>
                <p className="text-3xl font-bold">
                  {totalEarned} / {data.attempt.totalMarks}
                </p>
              </div>
              <Badge variant="success" className="gap-1.5 px-3 py-1 text-sm">
                <CheckCircle2 className="h-4 w-4" /> Completed
              </Badge>
            </CardContent>
          </Card>

          {questions.map((q, idx) => {
            const ansRecord = data.attempt.answers.find((a) => a.questionId === q.id);
            const isDescriptive = !["MCQ", "TRUE_FALSE", "FILL_BLANK", "ONE_WORD"].includes(q.type);

            return (
              <Card key={q.id}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">
                      Q{idx + 1} · {q.marks} Mark(s)
                    </span>
                    {ansRecord?.isCorrect === true && <Badge variant="success">Correct</Badge>}
                    {ansRecord?.isCorrect === false && <Badge variant="danger">Incorrect</Badge>}
                    {isDescriptive && <Badge variant="outline">Self-Assessment</Badge>}
                  </div>
                  <p className="font-medium tamil-text">{q.questionText}</p>
                  <p className="text-sm">
                    <strong>Your Answer:</strong>{" "}
                    {ansRecord?.answerText || <em className="text-[var(--muted-foreground)]">Not answered</em>}
                  </p>
                  <div className="rounded-lg bg-[var(--muted)]/50 p-3 text-sm space-y-1 tamil-text">
                    <p>
                      <strong>Answer Key:</strong> {q.correctAnswer}
                    </p>
                    <p className="text-[var(--muted-foreground)]">
                      <strong>Explanation:</strong> {q.explanation}
                    </p>
                    {q.markingPoints && q.markingPoints.length > 0 && (
                      <ul className="list-disc pl-5 text-xs">
                        {q.markingPoints.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {isDescriptive && (
                    <div className="flex items-center gap-2 text-sm">
                      <span>Self-assessed marks (0–{q.marks}):</span>
                      <Input
                        type="number"
                        min={0}
                        max={q.marks}
                        defaultValue={ansRecord?.selfAssessedMarks ?? 0}
                        className="w-24"
                        onBlur={(e) => handleSelfAssess(q.id, Number(e.target.value))}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </AppShell>
    );
  }

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <AppShell
      title={data.quiz.title}
      subtitle={`${data.quiz.subject.name} · Autosave active`}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
          <div className="flex items-center gap-2 font-mono text-lg font-bold">
            <Clock className="h-5 w-5 text-[var(--primary)]" />
            <span>
              {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {questions.map((q, idx) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIdx(idx)}
                className={`h-8 w-8 rounded-md text-xs font-semibold cursor-pointer ${
                  idx === currentIdx
                    ? "bg-[var(--primary)] text-white"
                    : marked.includes(q.id)
                      ? "bg-amber-500/20 text-amber-700 dark:text-amber-400"
                      : answers[q.id]
                        ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-400"
                        : "bg-[var(--muted)]"
                }`}
              >
                {idx + 1}
              </button>
            ))}
          </div>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? "Submitting..." : "Submit Exam"}
          </Button>
        </div>

        {activeQ && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>
                  Question {currentIdx + 1} of {questions.length} ({activeQ.marks} Mark
                  {activeQ.marks > 1 ? "s" : ""})
                </CardTitle>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => toggleReview(activeQ.id)}
                  className="gap-1.5"
                >
                  <Flag className="h-4 w-4" />
                  {marked.includes(activeQ.id) ? "Marked for Review" : "Mark for Review"}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-base font-medium tamil-text">{activeQ.questionText}</p>

              {Array.isArray(activeQ.options) && activeQ.options.length > 0 ? (
                <div className="space-y-2">
                  {activeQ.options.map((opt) => (
                    <label
                      key={opt}
                      className={`flex items-center gap-3 rounded-lg border p-3 text-sm cursor-pointer ${
                        answers[activeQ.id] === opt
                          ? "border-[var(--primary)] bg-[var(--accent)]"
                          : "border-[var(--border)] hover:bg-[var(--muted)]/50"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`q-${activeQ.id}`}
                        checked={answers[activeQ.id] === opt}
                        onChange={() => void autosaveAnswer(activeQ.id, opt)}
                      />
                      <span className="tamil-text">{opt}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <Textarea
                  value={answers[activeQ.id] ?? ""}
                  onChange={(e) => void autosaveAnswer(activeQ.id, e.target.value)}
                  placeholder="Type your answer here..."
                />
              )}

              <div className="flex justify-between pt-2">
                <Button
                  variant="outline"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  disabled={currentIdx >= questions.length - 1}
                  onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                >
                  Next
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
