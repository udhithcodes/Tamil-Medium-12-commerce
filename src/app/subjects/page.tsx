"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, ArrowRight } from "lucide-react";

interface UnitItem {
  id: string;
  unitNumber: number;
  title: string;
  titleTamil: string | null;
  chapters: Array<{ id: string; title: string }>;
}

interface SubjectItem {
  id: string;
  name: string;
  nameTamil: string | null;
  medium: string;
  engineType: string;
  isCustom: boolean;
  color: string;
  units: UnitItem[];
}

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [nameTamil, setNameTamil] = useState("");
  const [medium, setMedium] = useState("ENGLISH");
  const [engineType, setEngineType] = useState("GENERAL");
  const [error, setError] = useState<string | null>(null);

  async function loadSubjects() {
    setLoading(true);
    const res = await fetch("/api/subjects");
    const data = await res.json();
    setSubjects(data.subjects ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void loadSubjects();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, nameTamil: nameTamil || undefined, medium, engineType }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not create subject");
      return;
    }
    setName("");
    setNameTamil("");
    await loadSubjects();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/subjects/${id}`, { method: "DELETE" });
    await loadSubjects();
  }

  return (
    <AppShell
      title="Subjects & Units"
      subtitle="Browse your syllabus units or create custom study subjects"
    >
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Add Custom Subject</CardTitle>
            <CardDescription>
              Add any extra subject, competitive exam paper, or college course.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && <p className="mb-3 text-sm text-rose-600">{error}</p>}
            <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-5">
              <Input
                required
                placeholder="Subject name (e.g. Economics)"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input
                placeholder="Tamil name (optional)"
                value={nameTamil}
                onChange={(e) => setNameTamil(e.target.value)}
              />
              <Select value={medium} onChange={(e) => setMedium(e.target.value)}>
                <option value="ENGLISH">English</option>
                <option value="TAMIL">Tamil</option>
                <option value="BILINGUAL">Bilingual</option>
              </Select>
              <Select value={engineType} onChange={(e) => setEngineType(e.target.value)}>
                <option value="GENERAL">General Engine</option>
                <option value="COMMERCE">Commerce Engine</option>
                <option value="ACCOUNTANCY">Accountancy Engine</option>
                <option value="MATHEMATICS">Mathematics Engine</option>
                <option value="HISTORY">History Engine</option>
                <option value="TAMIL">Tamil Engine</option>
                <option value="ENGLISH">English Engine</option>
              </Select>
              <Button type="submit" className="gap-1.5">
                <Plus className="h-4 w-4" /> Add Subject
              </Button>
            </form>
          </CardContent>
        </Card>

        {loading ? (
          <p className="text-sm text-[var(--muted-foreground)]">Loading subjects...</p>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {subjects.map((subj) => (
              <Card key={subj.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: subj.color }}
                        />
                        {subj.name}
                      </CardTitle>
                      {subj.nameTamil && (
                        <p className="text-xs text-[var(--muted-foreground)] tamil-text">
                          {subj.nameTamil}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{subj.medium}</Badge>
                      {subj.isCustom && (
                        <button
                          type="button"
                          onClick={() => handleDelete(subj.id)}
                          className="text-rose-500 hover:opacity-80 cursor-pointer"
                          aria-label="Delete custom subject"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {subj.units.length === 0 ? (
                    <p className="text-xs text-[var(--muted-foreground)]">
                      No units yet — upload a PDF for this subject to auto-detect units and chapters.
                    </p>
                  ) : (
                    subj.units.map((u) => (
                      <Link
                        key={u.id}
                        href={`/units/${u.id}`}
                        className="flex items-center justify-between rounded-lg border border-[var(--border)] p-3 text-sm hover:bg-[var(--muted)]/50"
                      >
                        <div>
                          <div className="font-medium">{u.title}</div>
                          {u.titleTamil && (
                            <div className="text-xs text-[var(--muted-foreground)] tamil-text">
                              {u.titleTamil}
                            </div>
                          )}
                          <div className="mt-1 text-xs text-[var(--muted-foreground)]">
                            {u.chapters.length} chapter(s)
                          </div>
                        </div>
                        <ArrowRight className="h-4 w-4 text-[var(--muted-foreground)]" />
                      </Link>
                    ))
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
