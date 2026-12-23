"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Clock,
  Flag,
  CheckCircle2,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Layers,
  ListChecks,
} from "lucide-react";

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

function isDescriptiveType(type: string) {
  return !["MCQ", "TRUE_FALSE", "FILL_BLANK", "ONE_WORD"].includes(type);
}

export default function AttemptRoomPage() {
  const params = useParams<{ attemptId: string }>();
  const [data, setData] = useState<AttemptPayload | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [marked, setMarked] = useState<string[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Flashcard oral-test state (for 2M / 3M / 5M review & self-check)
  const [resultView, setResultView] = useState<"FLASHCARD" | "CHECKLIST">("FLASHCARD");
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [savingCheckId, setSavingCheckId] = useState<string | null>(null);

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

  // If this exam is purely descriptive (e.g. 2-Mark Flashcard Test), auto-submit right away?
  // No — let user flip straight into Flashcard Oral-Test Mode via one obvious button!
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
    setCurrentIdx(0);
    setSubmitting(false);
  }

  async function toggleCorrectCheckbox(q: ExamQuestion, checked: boolean) {
    setSavingCheckId(q.id);
    const marks = checked ? q.marks : 0;
    try {
      await fetch(`/api/attempts/${params.attemptId}/self-assess`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: q.id, marks }),
      });
      await loadAttempt();
    } finally {
      setSavingCheckId(null);
    }
  }

  function toggleReveal(qId: string) {
    setRevealedIds((prev) => ({ ...prev, [qId]: !prev[qId] }));
  }

  if (!data) {
    return (
      <AppShell title="Examination Room">
        <p className="text-sm text-[var(--muted-foreground)]">Loading examination...</p>
      </AppShell>
    );
  }

  const questions = data.quiz.questions;
  const activeQ = questions[currentIdx];
  const isSubmitted = data.attempt.status !== "IN_PROGRESS";
  const allDescriptive =
    questions.length > 0 && questions.every((q) => isDescriptiveType(q.type));

  // If pure 2M/3M/5M oral flashcard test and still IN_PROGRESS, give a clean 1-click launch screen
  if (!isSubmitted && allDescriptive) {
    return (
      <AppShell
        title={data.quiz.title}
        subtitle={`${questions.length} Flashcards · Oral Test & Checkbox Grading`}
      >
        <Card className="mx-auto max-w-xl">
          <CardHeader className="text-center">
            <CardTitle className="text-xl">Ready for Flashcard Oral Test?</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-center text-sm text-[var(--muted-foreground)]">
            <p>
              Each question will appear one card at a time. Let akka answer out loud, tap{" "}
              <strong>Reveal Answer</strong> to check, then tick the{" "}
              <strong>Correct Answer checkbox</strong>!
            </p>
            <Button size="lg" onClick={handleSubmit} disabled={submitting} className="w-full gap-2">
              <Layers className="h-5 w-5" />
              {submitting ? "Opening Flashcards..." : `Start ${questions.length} Flashcard Test`}
            </Button>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  // POST-SUBMIT: Flashcard Oral-Test & Checkbox Mode (great for 2M/3M/5M & reviewing MCQs!)
  if (isSubmitted) {
    const totalEarned =
      data.attempt.objectiveScore + data.attempt.selfAssessedScore;
    const correctCount = questions.filter((q) => {
      const a = data.attempt.answers.find((ans) => ans.questionId === q.id);
      if (isDescriptiveType(q.type)) return (a?.selfAssessedMarks ?? 0) >= q.marks;
      return a?.isCorrect === true;
    }).length;

    return (
      <AppShell
        title={data.quiz.title}
        subtitle={`Score: ${totalEarned} / ${data.attempt.totalMarks} marks · ${correctCount}/${questions.length} correct`}
      >
        <div className="space-y-6">
          {/* Score & View Mode Toggle */}
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <p className="text-xs text-[var(--muted-foreground)]">Total Score</p>
                <p className="text-3xl font-bold">
                  {totalEarned} / {data.attempt.totalMarks}{" "}
                  <span className="text-base font-medium text-[var(--muted-foreground)]">
                    ({correctCount}/{questions.length} correct)
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={resultView === "FLASHCARD" ? "primary" : "outline"}
                  onClick={() => setResultView("FLASHCARD")}
                  className="gap-1.5"
                >
                  <Layers className="h-4 w-4" /> Flashcard Mode
                </Button>
                <Button
                  size="sm"
                  variant={resultView === "CHECKLIST" ? "primary" : "outline"}
                  onClick={() => setResultView("CHECKLIST")}
                  className="gap-1.5"
                >
                  <ListChecks className="h-4 w-4" /> Checklist View
                </Button>
              </div>
            </CardContent>
          </Card>

          {resultView === "FLASHCARD" && activeQ && (
            <div className="mx-auto max-w-2xl space-y-4">
              {/* Progress dots */}
              <div className="flex flex-wrap justify-center gap-1.5">
                {questions.map((q, idx) => {
                  const a = data.attempt.answers.find((ans) => ans.questionId === q.id);
                  const isOk = isDescriptiveType(q.type)
                    ? (a?.selfAssessedMarks ?? 0) >= q.marks
                    : a?.isCorrect === true;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`h-8 w-8 rounded-md text-xs font-semibold cursor-pointer ${
                        idx === currentIdx
                          ? "bg-[var(--primary)] text-white"
                          : isOk
                            ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                            : "bg-[var(--muted)]"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              {/* Big Flashcard */}
              <Card className="border-2 border-[var(--border)]">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <Badge>{activeQ.marks} Mark{activeQ.marks > 1 ? "s" : ""}</Badge>
                    <span className="text-xs font-medium text-[var(--muted-foreground)]">
                      Card {currentIdx + 1} of {questions.length}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="min-h-[120px] flex items-center justify-center rounded-xl bg-[var(--muted)]/40 p-6 text-center">
                    <p className="text-xl font-bold leading-relaxed tamil-text">
                      {activeQ.questionText}
                    </p>
                  </div>

                  {/* Reveal Answer Toggle */}
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full gap-2"
                    onClick={() => toggleReveal(activeQ.id)}
                  >
                    {revealedIds[activeQ.id] ? (
                      <>
                        <EyeOff className="h-4 w-4" /> Hide Answer
                      </>
                    ) : (
                      <>
                        <Eye className="h-4 w-4" /> Reveal Answer
                      </>
                    )}
                  </Button>

                  {revealedIds[activeQ.id] && (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm space-y-2 tamil-text">
                      <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Correct Answer:
                      </p>
                      <p className="whitespace-pre-wrap leading-relaxed">
                        {activeQ.correctAnswer}
                      </p>
                    </div>
                  )}

                  {/* Big Checkbox to Mark Correct */}
                  {isDescriptiveType(activeQ.type) ? (() => {
                    const ansRec = data.attempt.answers.find((a) => a.questionId === activeQ.id);
                    const checked = (ansRec?.selfAssessedMarks ?? 0) >= activeQ.marks;
                    return (
                      <label
                        className={`flex items-center justify-between gap-3 rounded-xl border-2 p-4 cursor-pointer transition-colors ${
                          checked
                            ? "border-emerald-500 bg-emerald-500/10"
                            : "border-[var(--border)] hover:bg-[var(--muted)]/50"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            className="h-5 w-5 accent-emerald-600 cursor-pointer"
                            checked={checked}
                            disabled={savingCheckId === activeQ.id}
                            onChange={(e) => void toggleCorrectCheckbox(activeQ, e.target.checked)}
                          />
                          <div>
                            <p className="font-semibold text-sm">
                              {checked ? "Marked Correct!" : "Akka answered correctly?"}
                            </p>
                            <p className="text-xs text-[var(--muted-foreground)]">
                              Tick to award +{activeQ.marks} mark{activeQ.marks > 1 ? "s" : ""}
                            </p>
                          </div>
                        </div>
                        {checked && <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />}
                      </label>
                    );
                  })() : (() => {
                    const ansRec = data.attempt.answers.find((a) => a.questionId === activeQ.id);
                    return (
                      <div className="flex items-center justify-between rounded-lg border border-[var(--border)] p-3 text-sm">
                        <span>Your Answer: <strong>{ansRec?.answerText || "—"}</strong></span>
                        <Badge variant={ansRec?.isCorrect ? "success" : "danger"}>
                          {ansRec?.isCorrect ? "Correct" : "Incorrect"}
                        </Badge>
                      </div>
                    );
                  })()}

                  {/* Prev / Next */}
                  <div className="flex justify-between pt-2">
                    <Button
                      variant="outline"
                      disabled={currentIdx === 0}
                      onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                      className="gap-1.5"
                    >
                      <ChevronLeft className="h-4 w-4" /> Previous
                    </Button>
                    <Button
                      disabled={currentIdx >= questions.length - 1}
                      onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                      className="gap-1.5"
                    >
                      Next Card <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {resultView === "CHECKLIST" && (
            <div className="space-y-3">
              {questions.map((q, idx) => {
                const ansRecord = data.attempt.answers.find((a) => a.questionId === q.id);
                const descriptive = isDescriptiveType(q.type);
                const checked = descriptive
                  ? (ansRecord?.selfAssessedMarks ?? 0) >= q.marks
                  : ansRecord?.isCorrect === true;

                return (
                  <Card
                    key={q.id}
                    className={checked ? "border-emerald-500/50 bg-emerald-500/5" : ""}
                  >
                    <CardContent className="space-y-3 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <label className="flex flex-1 items-start gap-3 cursor-pointer">
                          {descriptive && (
                            <input
                              type="checkbox"
                              className="mt-1 h-5 w-5 accent-emerald-600 cursor-pointer shrink-0"
                              checked={checked}
                              disabled={savingCheckId === q.id}
                              onChange={(e) => void toggleCorrectCheckbox(q, e.target.checked)}
                            />
                          )}
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-[var(--muted-foreground)]">
                                Q{idx + 1}
                              </span>
                              <Badge>{q.marks} Mark(s)</Badge>
                              {checked && <Badge variant="success">Correct</Badge>}
                              {!descriptive && !checked && <Badge variant="danger">Incorrect</Badge>}
                            </div>
                            <p className="font-semibold tamil-text">{q.questionText}</p>
                          </div>
                        </label>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => toggleReveal(q.id)}
                          aria-label="Toggle answer"
                        >
                          {revealedIds[q.id] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>

                      {(!descriptive || revealedIds[q.id]) && (
                        <div className="rounded-lg bg-[var(--muted)]/50 p-3 text-sm space-y-1 tamil-text">
                          <p className="whitespace-pre-wrap">
                            <strong>Answer:</strong> {q.correctAnswer}
                          </p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </AppShell>
    );
  }

  // Standard timed exam view (for 1-Mark MCQs & Mixed tests)
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <AppShell
      title={data.quiz.title}
      subtitle={`${data.quiz.subject.name} · ${questions.length} Questions · Autosave active`}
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
                  placeholder="Optional written notes — or submit and grade orally with Flashcards & Checkboxes..."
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
