"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, RotateCw } from "lucide-react";

interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  intervalDays: number;
  subject: { name: string };
}

interface MistakeItem {
  id: string;
  prompt: string;
  wrongAnswer: string | null;
  correctNote: string;
  resolved: boolean;
  subject: { name: string };
}

interface BookmarkItem {
  id: string;
  question: {
    id: string;
    questionText: string;
    correctAnswer: string;
    marks: number;
    subject: { name: string };
  };
}

export default function LearningToolsPage() {
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [subjects, setSubjects] = useState<Array<{ id: string; name: string }>>([]);
  const [flippedId, setFlippedId] = useState<string | null>(null);

  const [subjectId, setSubjectId] = useState("");
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");

  async function loadAll() {
    const [fRes, mRes, bRes, sRes] = await Promise.all([
      fetch("/api/flashcards"),
      fetch("/api/mistakes"),
      fetch("/api/bookmarks"),
      fetch("/api/subjects"),
    ]);
    const [fData, mData, bData, sData] = await Promise.all([
      fRes.json(),
      mRes.json(),
      bRes.json(),
      sRes.json(),
    ]);
    setFlashcards(fData.flashcards ?? []);
    setMistakes(mData.mistakes ?? []);
    setBookmarks(bData.bookmarks ?? []);
    const subs = sData.subjects ?? [];
    setSubjects(subs);
    if (!subjectId && subs[0]) setSubjectId(subs[0].id);
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createCard(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/flashcards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subjectId, front, back }),
    });
    setFront("");
    setBack("");
    await loadAll();
  }

  async function reviewCard(id: string, quality: number) {
    await fetch(`/api/flashcards/${id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quality }),
    });
    setFlippedId(null);
    await loadAll();
  }

  async function toggleMistake(id: string, resolved: boolean) {
    await fetch("/api/mistakes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, resolved }),
    });
    await loadAll();
  }

  return (
    <AppShell
      title="Flashcards, Mistake Notebook & Saved Questions"
      subtitle="Spaced repetition (SM-2) and targeted error revision"
    >
      <div className="space-y-8">
        {/* Flashcards */}
        <section className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Create Flashcard</CardTitle>
              <CardDescription>Supports formulas, definitions, dates, and Tamil vocabulary</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={createCard} className="grid gap-3 sm:grid-cols-4">
                <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
                <Input
                  required
                  placeholder="Front (Question / Formula)"
                  value={front}
                  onChange={(e) => setFront(e.target.value)}
                />
                <Input
                  required
                  placeholder="Back (Answer / Meaning)"
                  value={back}
                  onChange={(e) => setBack(e.target.value)}
                />
                <Button type="submit">Add Flashcard</Button>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {flashcards.map((c) => {
              const flipped = flippedId === c.id;
              return (
                <Card key={c.id}>
                  <CardContent className="space-y-3 p-5">
                    <div className="flex items-center justify-between">
                      <Badge variant="outline">{c.subject.name}</Badge>
                      <span className="text-xs text-[var(--muted-foreground)]">
                        Interval: {c.intervalDays}d
                      </span>
                    </div>
                    <p className="min-h-[64px] font-medium tamil-text">
                      {flipped ? c.back : c.front}
                    </p>
                    {!flipped ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full gap-1.5"
                        onClick={() => setFlippedId(c.id)}
                      >
                        <RotateCw className="h-3.5 w-3.5" /> Flip Answer
                      </Button>
                    ) : (
                      <div className="flex gap-2">
                        <Button size="sm" variant="destructive" className="flex-1" onClick={() => reviewCard(c.id, 1)}>
                          Again
                        </Button>
                        <Button size="sm" variant="outline" className="flex-1" onClick={() => reviewCard(c.id, 3)}>
                          Good
                        </Button>
                        <Button size="sm" className="flex-1" onClick={() => reviewCard(c.id, 5)}>
                          Easy
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Mistake Notebook */}
        <section className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Mistake Notebook</CardTitle>
              <CardDescription>Automatically populated from incorrect exam answers</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {mistakes.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">No mistakes logged yet.</p>
              ) : (
                mistakes.map((m) => (
                  <div key={m.id} className="rounded-lg border border-[var(--border)] p-3 text-sm space-y-1">
                    <div className="flex items-center justify-between">
                      <Badge variant="outline">{m.subject.name}</Badge>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => toggleMistake(m.id, !m.resolved)}
                        className="gap-1"
                      >
                        <CheckCircle2 className={`h-4 w-4 ${m.resolved ? "text-emerald-500" : ""}`} />
                        {m.resolved ? "Resolved" : "Mark Resolved"}
                      </Button>
                    </div>
                    <p className="font-medium tamil-text">{m.prompt}</p>
                    <p className="text-xs text-rose-600">Your answer: {m.wrongAnswer}</p>
                    <p className="text-xs text-emerald-600 dark:text-emerald-400">
                      Correct: {m.correctNote}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Saved Questions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {bookmarks.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">No bookmarked questions yet.</p>
              ) : (
                bookmarks.map((b) => (
                  <div key={b.id} className="rounded-lg border border-[var(--border)] p-3 text-sm space-y-1">
                    <div className="flex items-center justify-between">
                      <Badge variant="outline">{b.question.subject.name}</Badge>
                      <Badge>{b.question.marks} Mark(s)</Badge>
                    </div>
                    <p className="font-medium tamil-text">{b.question.questionText}</p>
                    <p className="text-xs text-[var(--muted-foreground)] tamil-text">
                      {b.question.correctAnswer}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
