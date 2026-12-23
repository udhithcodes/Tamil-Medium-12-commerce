"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, BookOpen } from "lucide-react";

interface ChapterItem {
  id: string;
  chapterNumber: number;
  title: string;
  startPage: number | null;
  endPage: number | null;
}

interface UnitItem {
  id: string;
  unitNumber: number;
  title: string;
  titleTamil: string | null;
  chapters: ChapterItem[];
}

interface SubjectItem {
  id: string;
  name: string;
  nameTamil: string | null;
  medium: string;
  color: string;
  units: UnitItem[];
}

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/subjects")
      .then((r) => r.json())
      .then((data) => setSubjects(data.subjects ?? []))
      .finally(() => setLoading(false));
  }, []);

  const primarySubject = subjects[0];
  const units = primarySubject?.units ?? [];
  const totalChapters = units.reduce((sum, u) => sum + u.chapters.length, 0);

  return (
    <AppShell
      title="Commerce Units & Chapters"
      subtitle={`Tamil Nadu Class 12 Commerce (வணிகவியல்) · ${units.length} Units · ${totalChapters} Chapters`}
    >
      {loading ? (
        <p className="text-sm text-[var(--muted-foreground)]">Loading units & chapters...</p>
      ) : units.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-[var(--muted-foreground)]">
            No units found. Upload your Commerce PDF in PDF Library to get started.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {units.map((u) => (
            <Card key={u.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-emerald-600 shrink-0" />
                      {u.title}
                    </CardTitle>
                    {u.titleTamil && (
                      <CardDescription className="mt-1 tamil-text">
                        {u.titleTamil}
                      </CardDescription>
                    )}
                  </div>
                  <Badge variant="outline">{u.chapters.length} ch</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {u.chapters.map((ch) => (
                  <div
                    key={ch.id}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-[var(--border)] p-3 text-sm sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="font-medium tamil-text truncate">{ch.title}</p>
                      {ch.startPage && (
                        <p className="text-xs text-[var(--muted-foreground)]">
                          Pages {ch.startPage}–{ch.endPage ?? ch.startPage}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1 shrink-0">
                      <Link href={`/questions?chapterId=${ch.id}&category=ONE_MARK`}>
                        <Button size="sm" variant="outline">1M</Button>
                      </Link>
                      <Link href={`/questions?chapterId=${ch.id}&category=TWO_MARK`}>
                        <Button size="sm" variant="outline">2M</Button>
                      </Link>
                      <Link href={`/questions?chapterId=${ch.id}&category=THREE_MARK`}>
                        <Button size="sm" variant="outline">3M</Button>
                      </Link>
                      <Link href={`/questions?chapterId=${ch.id}&category=FIVE_MARK`}>
                        <Button size="sm" variant="outline">5M</Button>
                      </Link>
                    </div>
                  </div>
                ))}

                <div className="pt-1">
                  <Link href={`/units/${u.id}`}>
                    <Button size="sm" variant="ghost" className="w-full justify-between">
                      <span>Open Unit Exam & Checklist</span>
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
