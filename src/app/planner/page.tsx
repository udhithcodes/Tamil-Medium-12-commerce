"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Trash2, Play, Square, Plus } from "lucide-react";

interface TaskItem {
  id: string;
  title: string;
  dueDate: string;
  plannedMins: number;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "SKIPPED";
  subject: { name: string } | null;
}

interface SessionItem {
  id: string;
  durationSecs: number;
  startedAt: string;
  subject: { name: string } | null;
}

export default function PlannerPage() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [subjects, setSubjects] = useState<Array<{ id: string; name: string }>>([]);
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [plannedMins, setPlannedMins] = useState(45);

  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSecs, setElapsedSecs] = useState(0);

  async function loadAll() {
    const [pRes, sRes] = await Promise.all([
      fetch("/api/planner/tasks"),
      fetch("/api/subjects"),
    ]);
    const pData = await pRes.json();
    const sData = await sRes.json();
    setTasks(pData.tasks ?? []);
    setSessions(pData.sessions ?? []);
    const subs = sData.subjects ?? [];
    setSubjects(subs);
    if (!subjectId && subs[0]) setSubjectId(subs[0].id);
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => setElapsedSecs((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/planner/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, subjectId: subjectId || null, dueDate, plannedMins }),
    });
    setTitle("");
    await loadAll();
  }

  async function toggleComplete(task: TaskItem) {
    const nextStatus = task.status === "COMPLETED" ? "PENDING" : "COMPLETED";
    await fetch(`/api/planner/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    await loadAll();
  }

  async function deleteTask(id: string) {
    await fetch(`/api/planner/tasks/${id}`, { method: "DELETE" });
    await loadAll();
  }

  async function stopAndSaveSession() {
    setTimerRunning(false);
    const secs = Math.max(60, elapsedSecs);
    await fetch("/api/planner/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subjectId: subjectId || null, durationSecs: secs }),
    });
    setElapsedSecs(0);
    await loadAll();
  }

  return (
    <AppShell
      title="Study Planner & Time Tracker"
      subtitle="Plan daily & weekly revision tasks and track focused study sessions"
    >
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Add Study Task</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={createTask} className="grid gap-3 sm:grid-cols-4">
                <Input
                  required
                  className="sm:col-span-2"
                  placeholder="e.g. Revise Accountancy Ch 3 Ledger"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
                <Input
                  type="number"
                  min={5}
                  max={480}
                  value={plannedMins}
                  onChange={(e) => setPlannedMins(Number(e.target.value))}
                />
                <Button type="submit" className="gap-1.5 sm:col-span-3">
                  <Plus className="h-4 w-4" /> Add Task
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Focus Study Timer</CardTitle>
              <CardDescription>Logs directly to your daily goal & streak</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="font-mono text-3xl font-bold">
                {String(Math.floor(elapsedSecs / 60)).padStart(2, "0")}:
                {String(elapsedSecs % 60).padStart(2, "0")}
              </div>
              <div className="flex gap-2">
                {!timerRunning ? (
                  <Button onClick={() => setTimerRunning(true)} className="flex-1 gap-1.5">
                    <Play className="h-4 w-4" /> Start
                  </Button>
                ) : (
                  <Button onClick={stopAndSaveSession} variant="destructive" className="flex-1 gap-1.5">
                    <Square className="h-4 w-4" /> Stop & Save
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Scheduled Study Tasks</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {tasks.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">No tasks yet.</p>
              ) : (
                tasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-lg border border-[var(--border)] p-3 text-sm"
                  >
                    <button
                      type="button"
                      onClick={() => toggleComplete(t)}
                      className="flex items-center gap-3 text-left cursor-pointer"
                    >
                      <CheckCircle2
                        className={`h-5 w-5 shrink-0 ${
                          t.status === "COMPLETED"
                            ? "text-emerald-500"
                            : "text-[var(--muted-foreground)]"
                        }`}
                      />
                      <div>
                        <p className={t.status === "COMPLETED" ? "line-through opacity-60 font-medium" : "font-medium"}>
                          {t.title}
                        </p>
                        <p className="text-xs text-[var(--muted-foreground)]">
                          {t.subject?.name ?? "General"} · {t.dueDate.slice(0, 10)} · {t.plannedMins}m
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTask(t.id)}
                      className="text-rose-500 hover:opacity-80 cursor-pointer"
                      aria-label="Delete task"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Study Sessions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {sessions.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">No study sessions logged yet.</p>
              ) : (
                sessions.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg border border-[var(--border)] p-3 text-sm"
                  >
                    <div>
                      <p className="font-medium">{s.subject?.name ?? "General Study"}</p>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        {new Date(s.startedAt).toLocaleString()}
                      </p>
                    </div>
                    <Badge>{Math.round(s.durationSecs / 60)} mins</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
