"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Flame,
  Target,
  Calendar,
  BookOpen,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileUp,
  ClipboardList,
} from "lucide-react";

interface DashboardData {
  user: {
    name: string;
    email: string;
    consentBlocked: boolean;
    profile: {
      onboardingCompleted: boolean;
      medium: string;
      targetMarks: number | null;
    } | null;
  };
  analytics: {
    overallPreparationPct: number;
    overallAccuracy: number;
    streakDays: number;
    daysUntilExam: number | null;
    dailyGoalMins: number;
    todayStudyMinutes: number;
    documentsCount: number;
    questionsCount: number;
    completedUnits: number;
    totalTrackedUnits: number;
    unresolvedMistakesCount: number;
    subjectPerformance: Array<{
      subjectId: string;
      name: string;
      color: string;
      accuracy: number;
      attempts: number;
    }>;
    weakTopics: Array<{
      unitId: string;
      unitTitle: string;
      subjectName: string;
      masteryPercentage: number;
      reason: string;
    }>;
    todaysTasks: Array<{
      id: string;
      title: string;
      plannedMins: number;
      status: string;
    }>;
    recentAttempts: Array<{
      id: string;
      objectiveScore: number;
      selfAssessedScore: number;
      totalMarks: number;
      submittedAt: string;
      quiz: { title: string; subject: { name: string } };
    }>;
    recommendedNextActivity: { title: string; href: string };
  };
}

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard")
      .then(async (res) => {
        if (res.status === 401) {
          router.push("/login");
          return null;
        }
        return res.json();
      })
      .then((json) => {
        if (!json) return;
        if (!json.user?.profile) {
          router.push("/onboarding");
          return;
        }
        setData(json);
      })
      .finally(() => setLoading(false));
  }, [router]);

  if (loading || !data) {
    return (
      <AppShell title="Dashboard">
        <div className="text-sm text-[var(--muted-foreground)]">
          Loading your study analytics...
        </div>
      </AppShell>
    );
  }

  const { user, analytics } = data;

  return (
    <AppShell
      title={`Welcome back, ${user.name}`}
      subtitle={`Medium: ${user.profile?.medium ?? "ENGLISH"} · Goal: ${analytics.dailyGoalMins} mins/day`}
    >
      <div className="space-y-6">
        {user.consentBlocked && (
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3 text-sm">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
              <span>
                <strong>Parental Consent Pending:</strong> Under-18 accounts require verified parental consent before uploading PDFs or running AI tools.
              </span>
            </div>
            <Link href="/consent/verify">
              <Button size="sm" variant="outline">Verify Consent</Button>
            </Link>
          </div>
        )}

        {/* Top KPI Row */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Overall Preparation</CardDescription>
              <CardTitle className="text-3xl font-bold">{analytics.overallPreparationPct}%</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-[var(--muted-foreground)]">
              Accuracy: {analytics.overallAccuracy}% · {analytics.completedUnits}/{analytics.totalTrackedUnits} units mastered
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Today&apos;s Study Goal</CardDescription>
              <CardTitle className="flex items-center gap-2 text-3xl font-bold">
                <Target className="h-6 w-6 text-[var(--primary)]" />
                {analytics.todayStudyMinutes} / {analytics.dailyGoalMins}m
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-[var(--muted-foreground)]">
              {analytics.todaysTasks.length} scheduled tasks today
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Study Streak</CardDescription>
              <CardTitle className="flex items-center gap-2 text-3xl font-bold">
                <Flame className="h-6 w-6 text-amber-500" />
                {analytics.streakDays} day{analytics.streakDays === 1 ? "" : "s"}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-[var(--muted-foreground)]">
              {analytics.questionsCount} questions · {analytics.documentsCount} PDFs
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Upcoming Exam Countdown</CardDescription>
              <CardTitle className="flex items-center gap-2 text-3xl font-bold">
                <Calendar className="h-6 w-6 text-emerald-500" />
                {analytics.daysUntilExam !== null ? `${analytics.daysUntilExam}d` : "Not set"}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-[var(--muted-foreground)]">
              {user.profile?.targetMarks ? `Target: ${user.profile.targetMarks}%` : "Set exam date in Settings"}
            </CardContent>
          </Card>
        </div>

        {/* Recommended Next Activity + Quick Actions */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Recommended Next Activity</CardTitle>
              <CardDescription>Based on your real study history and mastery scores</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)]">
                  <BookOpen className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-semibold">{analytics.recommendedNextActivity.title}</p>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Unresolved mistakes in notebook: {analytics.unresolvedMistakesCount}
                  </p>
                </div>
              </div>
              <Link href={analytics.recommendedNextActivity.href}>
                <Button className="gap-2">
                  Continue <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <Link href="/documents">
                <Button variant="outline" className="w-full justify-start gap-2">
                  <FileUp className="h-4 w-4" /> Quick PDF Upload
                </Button>
              </Link>
              <Link href="/exams">
                <Button variant="outline" className="w-full justify-start gap-2">
                  <ClipboardList className="h-4 w-4" /> Quick Unit Quiz
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>

        {/* Subject Performance + Weak Topics */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Subject-Wise Performance</CardTitle>
              <CardDescription>Calculated from submitted quizzes and unit exams</CardDescription>
            </CardHeader>
            <CardContent>
              {analytics.subjectPerformance.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">
                  No quiz attempts recorded yet. Take a unit quiz to see your subject accuracy.
                </p>
              ) : (
                <div className="space-y-4">
                  {analytics.subjectPerformance.map((s) => (
                    <div key={s.subjectId} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">{s.name}</span>
                        <span className="font-semibold">{s.accuracy}% ({s.attempts} attempts)</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--muted)]">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${s.accuracy}%`, backgroundColor: s.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Weak Topics & Revision Alerts</CardTitle>
              <CardDescription>Units below 60% mastery or marked for revision</CardDescription>
            </CardHeader>
            <CardContent>
              {analytics.weakTopics.length === 0 ? (
                <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>No weak topics flagged yet. Keep practicing consistently!</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {analytics.weakTopics.map((w) => (
                    <div
                      key={w.unitId}
                      className="flex items-center justify-between rounded-lg border border-[var(--border)] p-3"
                    >
                      <div>
                        <p className="text-sm font-medium">{w.unitTitle}</p>
                        <p className="text-xs text-[var(--muted-foreground)]">{w.reason}</p>
                      </div>
                      <Link href={`/units/${w.unitId}`}>
                        <Button size="sm" variant="outline">Revise</Button>
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recent Quiz Results & Today's Tasks */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Recent Quiz Results</CardTitle>
            </CardHeader>
            <CardContent>
              {analytics.recentAttempts.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">
                  No completed examinations yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {analytics.recentAttempts.map((a) => (
                    <Link
                      key={a.id}
                      href={`/exams/${a.id}`}
                      className="flex items-center justify-between rounded-lg border border-[var(--border)] p-3 hover:bg-[var(--muted)]/50"
                    >
                      <div>
                        <p className="text-sm font-medium">{a.quiz.title}</p>
                        <p className="text-xs text-[var(--muted-foreground)]">{a.quiz.subject.name}</p>
                      </div>
                      <Badge>
                        {a.objectiveScore + a.selfAssessedScore} / {a.totalMarks}
                      </Badge>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Today&apos;s Study Tasks</CardTitle>
            </CardHeader>
            <CardContent>
              {analytics.todaysTasks.length === 0 ? (
                <div className="space-y-2 text-sm text-[var(--muted-foreground)]">
                  <p>No tasks scheduled for today.</p>
                  <Link href="/planner">
                    <Button size="sm" variant="outline">Add Study Task</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-2">
                  {analytics.todaysTasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-lg border border-[var(--border)] p-3 text-sm"
                    >
                      <span>{t.title}</span>
                      <Badge variant={t.status === "COMPLETED" ? "success" : "outline"}>
                        {t.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
