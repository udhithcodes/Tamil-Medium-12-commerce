"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ShieldAlert, CheckCircle2 } from "lucide-react";

interface CurriculumSubject {
  id: string;
  name: string;
  nameTamil: string | null;
  medium: string;
}

interface CurriculumItem {
  id: string;
  medium: string;
  subjects: CurriculumSubject[];
}

interface StandardItem {
  id: string;
  code: string;
  name: string;
  curricula: CurriculumItem[];
}

interface BoardItem {
  id: string;
  code: string;
  name: string;
  standards: StandardItem[];
}

export default function OnboardingPage() {
  const router = useRouter();
  const [boards, setBoards] = useState<BoardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dateOfBirth, setDateOfBirth] = useState("2009-06-15");
  const [educationLevel, setEducationLevel] = useState("HIGHER_SECONDARY");
  const [boardId, setBoardId] = useState("");
  const [standardId, setStandardId] = useState("");
  const [medium, setMedium] = useState<"ENGLISH" | "TAMIL" | "BILINGUAL">("ENGLISH");
  const [preferredExplanationLang, setPreferredExplanationLang] = useState<"ENGLISH" | "TAMIL" | "BILINGUAL">("ENGLISH");
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [dailyStudyGoalMins, setDailyStudyGoalMins] = useState(120);
  const [targetMarks, setTargetMarks] = useState(90);
  const [examDate, setExamDate] = useState("2027-03-03");
  const [parentName, setParentName] = useState("");
  const [parentEmail, setParentEmail] = useState("");

  const [consentPending, setConsentPending] = useState<{
    devToken?: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/curriculum")
      .then((r) => r.json())
      .then((data) => {
        const loadedBoards: BoardItem[] = data.boards ?? [];
        setBoards(loadedBoards);
        const tn = loadedBoards.find((b) => b.code === "TN_STATE_BOARD") ?? loadedBoards[0];
        if (tn) {
          setBoardId(tn.id);
          const c12 = tn.standards.find((s) => s.code === "CLASS_12") ?? tn.standards[0];
          if (c12) {
            setStandardId(c12.id);
          }
        }
      })
      .catch(() => setError("Failed to load curriculum options"))
      .finally(() => setLoading(false));
  }, []);

  const isMinor = useMemo(() => {
    if (!dateOfBirth) return false;
    const dob = new Date(dateOfBirth);
    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    const m = now.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
    return age < 18;
  }, [dateOfBirth]);

  const activeBoard = boards.find((b) => b.id === boardId);
  const activeStandard = activeBoard?.standards.find((s) => s.id === standardId);
  const availableSubjects = useMemo(() => {
    if (!activeStandard) return [];
    const matching = activeStandard.curricula.filter(
      (c) => medium === "BILINGUAL" || c.medium === medium
    );
    return matching.flatMap((c) => c.subjects);
  }, [activeStandard, medium]);

  function toggleSubject(id: string) {
    setSelectedSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dateOfBirth,
          educationLevel,
          boardId,
          standardId,
          medium,
          preferredExplanationLang,
          selectedSubjectIds,
          dailyStudyGoalMins,
          targetMarks,
          examDate,
          ...(isMinor ? { parentName, parentEmail } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to save onboarding");
        return;
      }
      if (data.consentRequired) {
        setConsentPending({ devToken: data.devConsentToken });
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error saving onboarding");
    } finally {
      setSaving(false);
    }
  }

  async function verifyConsentNow(token: string) {
    const res = await fetch("/api/consent/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, action: "VERIFY" }),
    });
    if (res.ok) {
      router.push("/dashboard");
      router.refresh();
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <div className="flex flex-1 items-center justify-center text-sm text-[var(--muted-foreground)]">
          Loading curriculum options...
        </div>
      </div>
    );
  }

  if (consentPending) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="mx-auto flex w-full max-w-xl flex-1 items-center px-4 py-12">
          <Card className="w-full">
            <CardHeader>
              <div className="flex items-center gap-2 text-amber-600">
                <ShieldAlert className="h-6 w-6" />
                <CardTitle>Parental Consent Verification Required</CardTitle>
              </div>
              <CardDescription>
                Because you are under 18, we require verifiable parental consent before processing your study materials or enabling AI features.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p>
                A consent verification request has been prepared for{" "}
                <strong>{parentEmail}</strong>. No behavioural tracking or ads are enabled on your account.
              </p>
              {consentPending.devToken && (
                <div className="rounded-lg border border-[var(--border)] bg-[var(--muted)] p-4 space-y-3">
                  <p className="text-xs font-medium text-[var(--muted-foreground)]">
                    Development / QA Consent Verification:
                  </p>
                  <Button
                    type="button"
                    onClick={() => verifyConsentNow(consentPending.devToken!)}
                    className="w-full gap-2"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Parent: Verify & Approve Account
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Personalize Your Study Companion</CardTitle>
            <CardDescription>
              Configure your board, medium, subjects, and exam targets.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-600">
                {error}
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">Date of Birth</label>
                  <Input
                    type="date"
                    required
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium">Education Level</label>
                  <Select
                    value={educationLevel}
                    onChange={(e) => setEducationLevel(e.target.value)}
                  >
                    <option value="HIGHER_SECONDARY">Higher Secondary (Class 11–12)</option>
                    <option value="SECONDARY">Secondary (Class 9–10)</option>
                    <option value="COLLEGE">College / Undergraduate</option>
                    <option value="COMPETITIVE">Competitive Exams</option>
                  </Select>
                </div>
              </div>

              {isMinor && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-amber-700 dark:text-amber-400">
                    <ShieldAlert className="h-4 w-4" />
                    <span>Under-18 Privacy Protection: Parental Consent Details</span>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium">Parent / Guardian Name</label>
                      <Input
                        required={isMinor}
                        value={parentName}
                        onChange={(e) => setParentName(e.target.value)}
                        placeholder="Parent full name"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Parent / Guardian Email</label>
                      <Input
                        type="email"
                        required={isMinor}
                        value={parentEmail}
                        onChange={(e) => setParentEmail(e.target.value)}
                        placeholder="parent@example.com"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">Educational Board</label>
                  <Select
                    value={boardId}
                    onChange={(e) => {
                      const nextBoard = boards.find((b) => b.id === e.target.value);
                      setBoardId(e.target.value);
                      setStandardId(nextBoard?.standards[0]?.id ?? "");
                      setSelectedSubjectIds([]);
                    }}
                  >
                    {boards.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium">Standard / Class</label>
                  <Select
                    value={standardId}
                    onChange={(e) => {
                      setStandardId(e.target.value);
                      setSelectedSubjectIds([]);
                    }}
                  >
                    {(activeBoard?.standards ?? []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">Study Medium</label>
                  <Select
                    value={medium}
                    onChange={(e) => {
                      setMedium(e.target.value as "ENGLISH" | "TAMIL" | "BILINGUAL");
                      setSelectedSubjectIds([]);
                    }}
                  >
                    <option value="ENGLISH">English Medium</option>
                    <option value="TAMIL">Tamil Medium (தமிழ் வழி)</option>
                    <option value="BILINGUAL">Bilingual (English + தமிழ்)</option>
                  </Select>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Preferred Explanation Language
                  </label>
                  <Select
                    value={preferredExplanationLang}
                    onChange={(e) =>
                      setPreferredExplanationLang(
                        e.target.value as "ENGLISH" | "TAMIL" | "BILINGUAL"
                      )
                    }
                  >
                    <option value="ENGLISH">English</option>
                    <option value="TAMIL">Tamil (தமிழ்)</option>
                    <option value="BILINGUAL">Bilingual</option>
                  </Select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Select Your Subjects ({selectedSubjectIds.length} selected)
                </label>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {availableSubjects.map((subj) => {
                    const selected = selectedSubjectIds.includes(subj.id);
                    return (
                      <button
                        type="button"
                        key={subj.id}
                        onClick={() => toggleSubject(subj.id)}
                        className={`flex items-center justify-between rounded-lg border p-3 text-left text-sm transition-colors cursor-pointer ${
                          selected
                            ? "border-[var(--primary)] bg-[var(--accent)] text-[var(--accent-foreground)]"
                            : "border-[var(--border)] hover:bg-[var(--muted)]"
                        }`}
                      >
                        <div>
                          <div className="font-medium">{subj.name}</div>
                          {subj.nameTamil && (
                            <div className="text-xs opacity-80 tamil-text">{subj.nameTamil}</div>
                          )}
                        </div>
                        <Badge variant={selected ? "default" : "outline"}>{subj.medium}</Badge>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Daily Study Goal (mins)
                  </label>
                  <Input
                    type="number"
                    min={15}
                    max={720}
                    value={dailyStudyGoalMins}
                    onChange={(e) => setDailyStudyGoalMins(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium">Target Marks (%)</label>
                  <Input
                    type="number"
                    min={35}
                    max={100}
                    value={targetMarks}
                    onChange={(e) => setTargetMarks(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium">Public Exam Date</label>
                  <Input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                  />
                </div>
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={saving}>
                {saving ? "Saving Profile..." : "Complete Setup & Open Dashboard"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
