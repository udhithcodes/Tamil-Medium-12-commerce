import { AttemptStatus, TaskStatus, UnitStatus } from "@prisma/client";
import { prisma } from "@/lib/db";

export async function getStudentAnalytics(userId: string) {
  const [
    profile,
    tasks,
    sessions,
    attempts,
    unitProgress,
    mistakes,
    documentsCount,
    questionsCount,
  ] = await Promise.all([
    prisma.studentProfile.findUnique({ where: { userId } }),
    prisma.studyTask.findMany({
      where: { userId },
      orderBy: { dueDate: "asc" },
      include: { subject: { select: { id: true, name: true, color: true } } },
    }),
    prisma.studySession.findMany({
      where: { userId },
      orderBy: { startedAt: "desc" },
      take: 60,
      include: { subject: { select: { id: true, name: true } } },
    }),
    prisma.attempt.findMany({
      where: {
        userId,
        status: { in: [AttemptStatus.SUBMITTED, AttemptStatus.TIMED_OUT] },
      },
      orderBy: { submittedAt: "desc" },
      take: 30,
      include: {
        quiz: {
          include: {
            subject: { select: { id: true, name: true, color: true } },
            unit: { select: { id: true, title: true } },
          },
        },
      },
    }),
    prisma.unitProgress.findMany({
      where: { userId },
      include: {
        unit: {
          include: {
            subject: { select: { id: true, name: true, color: true } },
          },
        },
      },
    }),
    prisma.mistakeEntry.findMany({
      where: { userId, resolved: false },
      include: { subject: { select: { id: true, name: true } } },
    }),
    prisma.document.count({ where: { userId, deletedAt: null } }),
    prisma.question.count({ where: { userId, deletedAt: null } }),
  ]);

  // Calculate study streak (consecutive days ending today or yesterday)
  const activeDates = new Set<string>();
  for (const s of sessions) {
    activeDates.add(s.startedAt.toISOString().slice(0, 10));
  }
  for (const t of tasks) {
    if (t.status === TaskStatus.COMPLETED && t.completedAt) {
      activeDates.add(t.completedAt.toISOString().slice(0, 10));
    }
  }

  let streakDays = 0;
  const cursor = new Date();
  for (let i = 0; i < 365; i++) {
    const key = cursor.toISOString().slice(0, 10);
    if (activeDates.has(key)) {
      streakDays++;
      cursor.setDate(cursor.getDate() - 1);
    } else if (i === 0) {
      // Allow streak to still count if student hasn't logged today yet but studied yesterday
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  // Overall accuracy across submitted attempts
  const totalAttemptMarks = attempts.reduce((s, a) => s + a.totalMarks, 0);
  const totalEarnedMarks = attempts.reduce(
    (s, a) => s + a.objectiveScore + a.selfAssessedScore,
    0
  );
  const overallAccuracy =
    totalAttemptMarks > 0
      ? Math.round((totalEarnedMarks / totalAttemptMarks) * 100)
      : 0;

  // Unit completion stats
  const completedUnits = unitProgress.filter(
    (u) => u.status === UnitStatus.COMPLETED
  ).length;
  const avgUnitMastery =
    unitProgress.length > 0
      ? Math.round(
          unitProgress.reduce((s, u) => s + u.masteryPercentage, 0) /
            unitProgress.length
        )
      : 0;

  const overallPreparationPct =
    unitProgress.length > 0 || attempts.length > 0
      ? Math.round((avgUnitMastery + overallAccuracy) / (unitProgress.length > 0 && attempts.length > 0 ? 2 : 1))
      : 0;

  // Subject-wise aggregation
  const subjectStatsMap = new Map<
    string,
    { subjectId: string; name: string; color: string; earned: number; total: number; attempts: number }
  >();
  for (const a of attempts) {
    const subj = a.quiz.subject;
    const prev = subjectStatsMap.get(subj.id) ?? {
      subjectId: subj.id,
      name: subj.name,
      color: subj.color,
      earned: 0,
      total: 0,
      attempts: 0,
    };
    prev.earned += a.objectiveScore + a.selfAssessedScore;
    prev.total += a.totalMarks;
    prev.attempts += 1;
    subjectStatsMap.set(subj.id, prev);
  }

  const subjectPerformance = Array.from(subjectStatsMap.values()).map((s) => ({
    ...s,
    accuracy: s.total > 0 ? Math.round((s.earned / s.total) * 100) : 0,
  }));

  // Weak topics & explainable revision recommendations
  const weakTopics = unitProgress
    .filter(
      (u) =>
        u.status === UnitStatus.NEEDS_REVISION ||
        (u.questionsAnswered > 0 && u.masteryPercentage < 60)
    )
    .map((u) => ({
      unitId: u.unitId,
      unitTitle: u.unit.title,
      subjectName: u.unit.subject.name,
      masteryPercentage: u.masteryPercentage,
      reason: `Accuracy is ${u.masteryPercentage}% (${u.questionsCorrect}/${u.questionsAnswered} correct). Recommended for revision.`,
    }));

  // Today's study tasks
  const todayStr = new Date().toISOString().slice(0, 10);
  const todaysTasks = tasks.filter(
    (t) => t.dueDate.toISOString().slice(0, 10) === todayStr
  );

  const todayStudyMinutes = Math.round(
    sessions
      .filter((s) => s.startedAt.toISOString().slice(0, 10) === todayStr)
      .reduce((sum, s) => sum + s.durationSecs, 0) / 60
  );

  const daysUntilExam = profile?.examDate
    ? Math.max(
        0,
        Math.ceil(
          (profile.examDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
        )
      )
    : null;

  const recommendedNextActivity =
    documentsCount === 0
      ? { title: "Upload your first chapter PDF", href: "/documents" }
      : questionsCount === 0
        ? { title: "Generate 1, 2, 3 & 5-mark questions", href: "/questions" }
        : weakTopics[0]
          ? {
              title: `Revise ${weakTopics[0].unitTitle} (${weakTopics[0].masteryPercentage}% mastery)`,
              href: `/units/${weakTopics[0].unitId}`,
            }
          : todaysTasks.find((t) => t.status !== TaskStatus.COMPLETED)
            ? { title: `Complete task: ${todaysTasks.find((t) => t.status !== TaskStatus.COMPLETED)!.title}`, href: "/planner" }
            : { title: "Take a timed unit examination", href: "/exams" };

  return {
    overallPreparationPct,
    overallAccuracy,
    streakDays,
    daysUntilExam,
    dailyGoalMins: profile?.dailyStudyGoalMins ?? 120,
    todayStudyMinutes,
    documentsCount,
    questionsCount,
    completedUnits,
    totalTrackedUnits: unitProgress.length,
    unresolvedMistakesCount: mistakes.length,
    subjectPerformance,
    weakTopics,
    todaysTasks,
    recentAttempts: attempts.slice(0, 5),
    recommendedNextActivity,
  };
}
