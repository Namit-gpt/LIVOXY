import {computeLevelFromTotalXp, todayIsoDate} from './progressionEngine';
import type {AppPreferences, LivoxyAccountData, RouteId} from '../types/livoxy';

export type LivoxyDomainKey = 'tasks' | 'habits' | 'fitness' | 'health';

export interface DomainMetricPoint {
  key: LivoxyDomainKey;
  domain: string;
  score: number;
  fullMark: number;
  route: RouteId;
  color: string;
  headline: string;
  detail: string;
  summary: string;
}

export interface DailyInsightRequestPayload {
  userName: string;
  timeOfDay: 'morning' | 'afternoon' | 'evening';
  date: string;
  overallBalancePct: number;
  level: number;
  dailyXpEarned: number;
  dailyXpCap: number;
  studyMinutesToday: number;
  activeGoalsCount: number;
  domains: {
    tasks: {
      score: number;
      completedToday: number;
      openDueTodayOrOverdue: number;
      overdueCount: number;
      totalOpen: number;
      executionXp: number;
      nextPriorityTitle?: string;
    };
    habits: {
      score: number;
      completedToday: number;
      totalHabits: number;
      bestActiveStreak: number;
      disciplineXp: number;
      streakSavers: number;
    };
    fitness: {
      score: number;
      workoutsLast7d: number;
      weeklyTarget: number;
      weeklyVolumeKg: number;
      personalRecordsCount: number;
      workoutInProgress: boolean;
      vitalityXp: number;
    };
    health: {
      score: number;
      todayHydrationMl: number;
      hydrationTargetMl: number;
      todayMoodLabel?: string;
      todayMoodEnergy?: number;
      latestMoodLabel?: string;
    };
  };
}

export interface DomainStatsSnapshot {
  metrics: DomainMetricPoint[];
  overallBalancePct: number;
  strongest: DomainMetricPoint;
  needsFocus: DomainMetricPoint;
  fingerprint: string;
  buildInsightPayload: (userName: string, now?: Date) => DailyInsightRequestPayload;
}

function getTimeOfDay(hour: number): 'morning' | 'afternoon' | 'evening' {
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

export function computeDomainStats(
  data: LivoxyAccountData,
  preferences: Pick<AppPreferences, 'hydrationTargetMl'>,
  today: string = todayIsoDate(),
): DomainStatsSnapshot {
  // 1. Tasks Progress (0-100)
  const completedTodayTasks = data.tasks.filter(
    (t) => t.completed && t.completedAt?.startsWith(today),
  ).length;
  const openTasks = data.tasks.filter((t) => !t.completed);
  const openDueTodayOrOverdue = openTasks.filter((t) => t.dueDate <= today).length;
  const overdueCount = openTasks.filter((t) => t.dueDate < today).length;
  const totalCompletedTasks = data.tasks.filter((t) => t.completed).length;
  const totalTasks = data.tasks.length;
  const todayScopeTotal = completedTodayTasks + openDueTodayOrOverdue;

  let tasksScore = 0;
  if (todayScopeTotal > 0) {
    tasksScore = Math.round((completedTodayTasks / todayScopeTotal) * 100);
  } else if (totalTasks > 0) {
    tasksScore = Math.round((totalCompletedTasks / totalTasks) * 100);
  }

  const tasksHeadline =
    todayScopeTotal > 0
      ? `${completedTodayTasks}/${todayScopeTotal} due today`
      : totalTasks > 0
        ? `${totalCompletedTasks}/${totalTasks} completed`
        : 'No tasks yet';
  const tasksDetail = `${data.progression.domains.execution.toLocaleString()} Execution XP`;

  // Pick a privacy-safe next priority task title (never leak privateSensitive / neverAi)
  const safeNextTask = openTasks.find((t) => t.privacyLevel === 'standard');

  // 2. Habits Progress (0-100)
  const totalHabits = data.habits.length;
  const completedHabitsToday = data.habits.filter((h) =>
    h.completedDates.includes(today),
  ).length;
  const bestActiveStreak = data.habits.reduce((max, h) => Math.max(max, h.streak), 0);

  let habitsScore = 0;
  if (totalHabits > 0) {
    const todayRatio = completedHabitsToday / totalHabits;
    const streakRatio = Math.min(1, bestActiveStreak / 7);
    habitsScore =
      completedHabitsToday === totalHabits
        ? 100
        : Math.round(todayRatio * 80 + streakRatio * 20);
  }

  const habitsHeadline =
    totalHabits > 0
      ? `${completedHabitsToday}/${totalHabits} checked today`
      : 'No habits tracked';
  const habitsDetail =
    bestActiveStreak > 0
      ? `Best active streak: ${bestActiveStreak}d`
      : `${data.progression.domains.discipline.toLocaleString()} Discipline XP`;

  // 3. Fitness Progress (0-100)
  const sevenDaysAgoMs = Date.now() - 7 * 86400000;
  const workoutsLast7d = data.completedWorkouts.filter(
    (w) => Date.parse(w.completedAt) >= sevenDaysAgoMs,
  );
  const weeklyTarget = Math.max(3, Math.min(5, data.fitnessProgram.length || 3));
  const activeBonus = data.activeWorkout ? 15 : 0;
  const fitnessScore = Math.min(
    100,
    Math.round((workoutsLast7d.length / weeklyTarget) * 100) + activeBonus,
  );
  const weeklyVolumeKg = workoutsLast7d.reduce((sum, w) => sum + w.totalVolumeKg, 0);

  const fitnessHeadline = `${workoutsLast7d.length}/${weeklyTarget} workouts (7d)`;
  const fitnessDetail =
    weeklyVolumeKg > 0
      ? `${weeklyVolumeKg.toLocaleString()} kg lifted · ${data.personalRecords.length} PRs`
      : data.activeWorkout
        ? 'Workout in progress'
        : `${data.personalRecords.length} PRs tracked`;

  // 4. Health Progress (0-100)
  const todayHydrationMl = data.hydrationLogs
    .filter((h) => h.date === today)
    .reduce((sum, h) => sum + h.amountMl, 0);
  const hydrationTarget = Math.max(500, preferences.hydrationTargetMl);
  const hydrationRatio = Math.min(1, todayHydrationMl / hydrationTarget);

  const todayMood = data.moodEntries.find((m) => m.date === today);
  const latestMood = data.moodEntries[0];
  const moodComponent = todayMood
    ? 0.25 + (todayMood.score / 5) * 0.1
    : latestMood
      ? 0.15
      : 0;
  const healthScore = Math.min(100, Math.round(hydrationRatio * 65 + moodComponent * 100));

  const healthHeadline = `${todayHydrationMl.toLocaleString()} / ${hydrationTarget.toLocaleString()} ml`;
  const healthDetail = todayMood
    ? `Mood: ${todayMood.label} (${todayMood.energy}/10 energy)`
    : latestMood
      ? `Last mood: ${latestMood.label}`
      : 'Log water & mood in Health';

  const metrics: DomainMetricPoint[] = [
    {
      key: 'tasks',
      domain: 'Tasks',
      score: tasksScore,
      fullMark: 100,
      route: 'tasks',
      color: '#3B82F6',
      headline: tasksHeadline,
      detail: tasksDetail,
      summary: 'Daily priorities & focus',
    },
    {
      key: 'habits',
      domain: 'Habits',
      score: habitsScore,
      fullMark: 100,
      route: 'habits',
      color: '#10B981',
      headline: habitsHeadline,
      detail: habitsDetail,
      summary: 'Check-ins & streaks',
    },
    {
      key: 'fitness',
      domain: 'Fitness',
      score: fitnessScore,
      fullMark: 100,
      route: 'fitness',
      color: '#F59E0B',
      headline: fitnessHeadline,
      detail: fitnessDetail,
      summary: 'Training, volume & PRs',
    },
    {
      key: 'health',
      domain: 'Health',
      score: healthScore,
      fullMark: 100,
      route: 'health',
      color: '#8B5CF6',
      headline: healthHeadline,
      detail: healthDetail,
      summary: 'Water & wellbeing',
    },
  ];

  const overallBalancePct = Math.round(
    metrics.reduce((sum, m) => sum + m.score, 0) / metrics.length,
  );

  const sortedDesc = [...metrics].sort((a, b) => b.score - a.score);
  const strongest = sortedDesc[0];
  const needsFocus = sortedDesc[sortedDesc.length - 1];

  const studyMinutesToday = data.studySessions
    .filter((s) => s.completedAt.startsWith(today))
    .reduce((sum, s) => sum + s.durationMinutes, 0);
  const activeGoalsCount = data.goals.filter((g) => g.status === 'active').length;
  const levelInfo = computeLevelFromTotalXp(data.progression.totalXp);

  // Coarse fingerprint so minor non-domain changes don't trigger unnecessary AI calls
  const fingerprint = [
    today,
    tasksScore,
    completedTodayTasks,
    openDueTodayOrOverdue,
    habitsScore,
    completedHabitsToday,
    fitnessScore,
    workoutsLast7d.length,
    healthScore,
    Math.floor(todayHydrationMl / 250),
    todayMood?.label ?? 'none',
  ].join('|');

  const buildInsightPayload = (
    userName: string,
    now: Date = new Date(),
  ): DailyInsightRequestPayload => ({
    userName: userName.trim().slice(0, 60) || 'Member',
    timeOfDay: getTimeOfDay(now.getHours()),
    date: today,
    overallBalancePct,
    level: levelInfo.level,
    dailyXpEarned: data.progression.dailyXpEarned,
    dailyXpCap: data.progression.dailyXpCap,
    studyMinutesToday,
    activeGoalsCount,
    domains: {
      tasks: {
        score: tasksScore,
        completedToday: completedTodayTasks,
        openDueTodayOrOverdue,
        overdueCount,
        totalOpen: openTasks.length,
        executionXp: data.progression.domains.execution,
        nextPriorityTitle: safeNextTask?.title.slice(0, 100),
      },
      habits: {
        score: habitsScore,
        completedToday: completedHabitsToday,
        totalHabits,
        bestActiveStreak,
        disciplineXp: data.progression.domains.discipline,
        streakSavers: data.economy.streakSavers,
      },
      fitness: {
        score: fitnessScore,
        workoutsLast7d: workoutsLast7d.length,
        weeklyTarget,
        weeklyVolumeKg: Math.round(weeklyVolumeKg),
        personalRecordsCount: data.personalRecords.length,
        workoutInProgress: Boolean(data.activeWorkout),
        vitalityXp: data.progression.domains.vitality,
      },
      health: {
        score: healthScore,
        todayHydrationMl,
        hydrationTargetMl: hydrationTarget,
        todayMoodLabel: todayMood && todayMood.privacyLevel !== 'neverAi' ? todayMood.label : undefined,
        todayMoodEnergy: todayMood && todayMood.privacyLevel !== 'neverAi' ? todayMood.energy : undefined,
        latestMoodLabel:
          latestMood && latestMood.privacyLevel !== 'neverAi' ? latestMood.label : undefined,
      },
    },
  });

  return {
    metrics,
    overallBalancePct,
    strongest,
    needsFocus,
    fingerprint,
    buildInsightPayload,
  };
}
