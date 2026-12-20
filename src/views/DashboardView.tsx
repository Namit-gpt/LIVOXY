import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, LayoutGroup, motion, Reorder} from 'motion/react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Columns2,
  Droplets,
  Dumbbell,
  Eye,
  EyeOff,
  Flame,
  GripVertical,
  Headphones,
  Maximize2,
  Moon,
  Plus,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Star,
  Sun,
  Target,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {computeLevelFromTotalXp, todayIsoDate} from '../engines/progressionEngine';
import {generateDeterministicPlan} from '../engines/intelligenceEngine';
import {DEFAULT_DASHBOARD_LAYOUT} from '../data/seedData';
import {THEME_ATMOSPHERES, THEME_PRESET_LIST} from '../data/themeAtmospheres';
import {getFocusModePreset} from '../engines/themeEngine';
import {audioEngine, resolveSoundscapeId, SOUNDSCAPE_META} from '../engines/audioEngine';
import type {DashboardWidgetConfig, DashboardWidgetId} from '../types/livoxy';
import {AnimatedProgressRing} from '../components/KineticPrimitives';
import {LuminousSurface} from '../components/LuminousSurface';
import {ThemeSignatureWidget} from '../components/ThemeHeroWidgets';
import {ActivityHeatmap} from '../components/ActivityHeatmap';
import {LivingThemeShader} from '../components/LivingThemeShader';
import {AmbienceStudioPopover} from '../components/AmbienceStudioPopover';
import {QuickStartGuide} from '../components/QuickStartGuide';
import {
  AnimatedCheckmark,
  OdometerNumber,
  SwipeableActionRow,
} from '../components/KineticChoreography';
import {DomainRadarChart} from '../components/DomainRadarChart';
import {DailyInsightCard} from '../components/DailyInsightCard';
import {DayTimelineCanvas} from '../components/DayTimelineCanvas';

function getGreetingForHour(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function tomorrowIsoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

const WIDGET_LABELS: Record<Exclude<DashboardWidgetId, 'insights'>, string> = {
  tasks: 'Priority Tasks',
  radar: '4-Domain Radar',
  daily_insight: 'Daily Insight',
  habits: 'Daily Habits',
  timeline: 'Day Timeline',
  goals: 'Goals',
  overview: 'Daily Overview',
  heatmap: 'Activity Heatmap',
};

function widgetLabel(id: DashboardWidgetId): string {
  if (id === 'insights') return 'Assistant';
  return WIDGET_LABELS[id];
}

export const DashboardView: React.FC = () => {
  const {
    data,
    preferences,
    effectiveThemeMode,
    updatePreferences,
    applyFocusMode,
    toggleSoundscape,
    activeAccount,
    setActiveRoute,
    setZenFocusOpen,
    setControlCenterOpen,
    setRitualModal,
    setTasksViewMode,
    toggleHabitToday,
    useStreakSaver,
    toggleTask,
    rescheduleTask,
    addTask,
    reorderTasks,
    logHydration,
  } = useLivoxy();

  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [widgetsDrawerOpen, setWidgetsDrawerOpen] = useState(false);
  const [editLayoutMode, setEditLayoutMode] = useState(false);
  const [ambienceOpen, setAmbienceOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const heroArtRef = useRef<HTMLDivElement | null>(null);
  const bentoGridRef = useRef<HTMLDivElement | null>(null);

  // Direct 2D Bento Grid Drag-and-Drop State
  const [draggingWidgetId, setDraggingWidgetId] = useState<DashboardWidgetId | null>(null);
  const [dragOffset, setDragOffset] = useState<{x: number; y: number}>({x: 0, y: 0});
  const dragMetaRef = useRef<{
    id: DashboardWidgetId;
    anchorClientX: number;
    anchorClientY: number;
    lastSwapAt: number;
  } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const atmosphere = THEME_ATMOSPHERES[preferences.preset];
  const activeFocusMode = getFocusModePreset(preferences.focusMode);
  const resolvedSoundscape = resolveSoundscapeId(preferences.soundscapeId, preferences.preset);
  const activeSoundMeta = SOUNDSCAPE_META[resolvedSoundscape];
  const today = todayIsoDate();
  const tomorrow = tomorrowIsoDate();
  const levelInfo = useMemo(
    () => computeLevelFromTotalXp(data.progression.totalXp),
    [data.progression.totalXp],
  );

  const activeGoals = useMemo(
    () => data.goals.filter((g) => g.status === 'active'),
    [data.goals],
  );
  const openTasks = useMemo(
    () => data.tasks.filter((t) => !t.completed),
    [data.tasks],
  );
  const completedTodayTasks = useMemo(
    () => data.tasks.filter((t) => t.completed && t.completedAt?.startsWith(today)).length,
    [data.tasks, today],
  );
  const completedHabitsToday = useMemo(
    () => data.habits.filter((h) => h.completedDates.includes(today)).length,
    [data.habits, today],
  );
  const todayHydrationMl = useMemo(
    () => data.hydrationLogs.filter((h) => h.date === today).reduce((s, h) => s + h.amountMl, 0),
    [data.hydrationLogs, today],
  );
  const todayStudyMinutes = useMemo(
    () =>
      data.studySessions
        .filter((s) => s.completedAt.startsWith(today))
        .reduce((sum, s) => sum + s.durationMinutes, 0),
    [data.studySessions, today],
  );
  const latestMood = data.moodEntries[0];

  const capacityPreview = useMemo(
    () => generateDeterministicPlan(preferences.dailyCapacityMinutes, data.tasks),
    [preferences.dailyCapacityMinutes, data.tasks],
  );

  const xpBoostRemainingHours = useMemo(() => {
    const until = data.economy.xpBoostUntil;
    if (!until) return 0;
    const diffMs = Date.parse(until) - now.getTime();
    return diffMs > 0 ? Math.max(1, Math.ceil(diffMs / 3600000)) : 0;
  }, [data.economy.xpBoostUntil, now]);

  const restDayActiveToday = data.economy.restDayPassDate === today;

  const momentumRatio = useMemo(() => {
    const taskTotal = openTasks.length + completedTodayTasks;
    const taskScore = taskTotal > 0 ? completedTodayTasks / taskTotal : 1;
    const habitScore = data.habits.length > 0 ? completedHabitsToday / data.habits.length : 1;
    const waterScore = Math.min(1, todayHydrationMl / Math.max(1, preferences.hydrationTargetMl));
    return Math.min(1, taskScore * 0.4 + habitScore * 0.4 + waterScore * 0.2);
  }, [
    completedHabitsToday,
    completedTodayTasks,
    data.habits.length,
    openTasks.length,
    preferences.hydrationTargetMl,
    todayHydrationMl,
  ]);

  const layout: DashboardWidgetConfig[] = useMemo(() => {
    const raw =
      preferences.dashboardLayout && preferences.dashboardLayout.length > 0
        ? preferences.dashboardLayout
        : DEFAULT_DASHBOARD_LAYOUT;
    return raw.filter((w) => w.id !== 'insights');
  }, [preferences.dashboardLayout]);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const updateLayout = useCallback(
    (next: DashboardWidgetConfig[]) => {
      updatePreferences({dashboardLayout: next});
    },
    [updatePreferences],
  );

  const toggleWidgetVisible = useCallback(
    (id: DashboardWidgetId) => {
      updateLayout(layoutRef.current.map((w) => (w.id === id ? {...w, visible: !w.visible} : w)));
    },
    [updateLayout],
  );

  const toggleWidgetSpan = useCallback(
    (id: DashboardWidgetId) => {
      audioEngine.playTap();
      updateLayout(
        layoutRef.current.map((w) =>
          w.id === id ? {...w, span: w.span === 'wide' ? 'standard' : 'wide'} : w,
        ),
      );
    },
    [updateLayout],
  );

  const shiftWidgetByDelta = useCallback(
    (id: DashboardWidgetId, delta: -1 | 1) => {
      const current = layoutRef.current;
      const visibleIds = current.filter((w) => w.visible).map((w) => w.id);
      const visIdx = visibleIds.indexOf(id);
      const nextVisIdx = visIdx + delta;
      if (visIdx < 0 || nextVisIdx < 0 || nextVisIdx >= visibleIds.length) return;
      const targetId = visibleIds[nextVisIdx];
      const fromIdx = current.findIndex((w) => w.id === id);
      const toIdx = current.findIndex((w) => w.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return;
      const next = [...current];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      audioEngine.playTap();
      updateLayout(next);
    },
    [updateLayout],
  );

  const startBentoCardDrag = useCallback(
    (id: DashboardWidgetId, e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      e.stopPropagation();

      dragMetaRef.current = {
        id,
        anchorClientX: e.clientX,
        anchorClientY: e.clientY,
        lastSwapAt: 0,
      };
      setDraggingWidgetId(id);
      setDragOffset({x: 0, y: 0});
      audioEngine.playTap();

      const handlePointerMove = (ev: PointerEvent) => {
        const meta = dragMetaRef.current;
        if (!meta) return;

        setDragOffset({
          x: ev.clientX - meta.anchorClientX,
          y: ev.clientY - meta.anchorClientY,
        });

        const nowMs = Date.now();
        if (nowMs - meta.lastSwapAt < 150) return;

        const gridEl = bentoGridRef.current;
        if (!gridEl) return;

        const cards = Array.from(gridEl.querySelectorAll<HTMLElement>('[data-bento-id]'));
        let targetId: DashboardWidgetId | null = null;

        for (const el of cards) {
          const cardId = el.dataset.bentoId as DashboardWidgetId | undefined;
          if (!cardId || cardId === meta.id) continue;
          const rect = el.getBoundingClientRect();
          if (
            ev.clientX >= rect.left &&
            ev.clientX <= rect.right &&
            ev.clientY >= rect.top &&
            ev.clientY <= rect.bottom
          ) {
            targetId = cardId;
            break;
          }
        }

        if (targetId) {
          const current = layoutRef.current;
          const fromIdx = current.findIndex((w) => w.id === meta.id);
          const toIdx = current.findIndex((w) => w.id === targetId);
          if (fromIdx !== -1 && toIdx !== -1 && fromIdx !== toIdx) {
            const next = [...current];
            const [moved] = next.splice(fromIdx, 1);
            next.splice(toIdx, 0, moved);
            meta.lastSwapAt = nowMs;
            // Re-anchor smoothly so the floating card stays tracked near the pointer after layout shift
            meta.anchorClientX = ev.clientX;
            meta.anchorClientY = ev.clientY;
            setDragOffset({x: 0, y: 0});
            audioEngine.playTap();
            updateLayout(next);
          }
        }
      };

      const finishDrag = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', finishDrag);
        window.removeEventListener('pointercancel', finishDrag);
        dragMetaRef.current = null;
        setDraggingWidgetId(null);
        setDragOffset({x: 0, y: 0});
      };

      window.addEventListener('pointermove', handlePointerMove, {passive: true});
      window.addEventListener('pointerup', finishDrag);
      window.addEventListener('pointercancel', finishDrag);
    },
    [updateLayout],
  );

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (preferences.minimalAppearance || e.pointerType !== 'mouse' || !heroArtRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    heroArtRef.current.style.transform = `translate3d(${(-nx * 14).toFixed(1)}px, ${(-ny * 10).toFixed(
      1,
    )}px, 0) scale(1.045)`;
  };

  const handleHeroPointerLeave = () => {
    if (!heroArtRef.current) return;
    heroArtRef.current.style.transform = 'translate3d(0px, 0px, 0) scale(1.02)';
  };

  const handleInlineAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTaskTitle.trim()) return;
    addTask({
      title: quickTaskTitle,
      category: 'Work',
      priority: 'medium',
      dueDate: today,
      estimatedMinutes: 25,
    });
    setQuickTaskTitle('');
  };

  const handleDashboardTaskReorder = (reorderedSlice: typeof openTasks) => {
    const sliceIds = reorderedSlice.map((t) => t.id);
    const restOpenIds = openTasks.slice(5).map((t) => t.id);
    const completedIds = data.tasks.filter((t) => t.completed).map((t) => t.id);
    reorderTasks([...sliceIds, ...restOpenIds, ...completedIds]);
  };

  const formattedTime = now.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
  const formattedDate = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  const isEvening = now.getHours() >= 17;

  const renderWidget = (cfg: DashboardWidgetConfig) => {
    switch (cfg.id) {
      case 'tasks':
        return (
          <LuminousSurface tilt className="h-full">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">Priority Tasks</h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Swipe right to complete · Drag to reprioritize
                </p>
              </div>
              <button
                onClick={() => setActiveRoute('tasks')}
                className="flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
              >
                Open board ({openTasks.length}) <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <form onSubmit={handleInlineAddTask} className="mt-3 flex items-center gap-2">
              <input
                value={quickTaskTitle}
                onChange={(e) => setQuickTaskTitle(e.target.value)}
                placeholder="Add a priority task..."
                className="min-h-10 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
              <button
                type="submit"
                className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-fg)] hover:opacity-95 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </form>

            {openTasks.length === 0 ? (
              <div className="py-7 text-center">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {data.tasks.length === 0 ? 'Your day is a clean slate' : 'All caught up for now'}
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {data.tasks.length === 0
                    ? 'Add your first priority above to start building momentum.'
                    : 'Every task on your list is complete. Enjoy your rest time.'}
                </p>
              </div>
            ) : (
              <Reorder.Group
                axis="y"
                values={openTasks.slice(0, 5)}
                onReorder={handleDashboardTaskReorder}
                className="mt-3 divide-y divide-[var(--border-hairline)]"
              >
                {openTasks.slice(0, 5).map((task) => {
                  const isOverdue = task.dueDate < today;
                  const isPinned = task.pinnedDate === today;
                  return (
                    <Reorder.Item
                      key={task.id}
                      value={task}
                      className="cursor-grab active:cursor-grabbing"
                    >
                      <SwipeableActionRow
                        onSwipeComplete={(coords) => toggleTask(task.id, coords)}
                        onSwipeDefer={() => rescheduleTask(task.id, tomorrow)}
                      >
                        <div className="flex min-h-[48px] items-center justify-between gap-2 py-2">
                          <div className="flex min-w-0 flex-1 items-center gap-1">
                            <GripVertical className="h-4 w-4 shrink-0 text-[var(--text-muted)]/60" />
                            <button
                              type="button"
                              onClick={(e) => toggleTask(task.id, {x: e.clientX, y: e.clientY})}
                              className="flex min-w-0 flex-1 items-center gap-2 text-left"
                            >
                              <span className="flex h-11 w-10 shrink-0 items-center justify-center">
                                <span className="flex h-5 w-5 items-center justify-center rounded-md border border-[var(--border-strong)] hover:border-[var(--accent)] transition-colors">
                                  <AnimatedCheckmark checked={task.completed} />
                                </span>
                              </span>
                              <span className="min-w-0">
                                <span className="flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]">
                                  {isPinned && (
                                    <Star className="h-3.5 w-3.5 shrink-0 fill-[var(--accent)] text-[var(--accent)]" />
                                  )}
                                  <span className="truncate">{task.title}</span>
                                </span>
                                <span className="block text-xs text-[var(--text-muted)]">
                                  {task.category} · {task.priority} ·{' '}
                                  <span className="font-mono-tabular">{task.estimatedMinutes}m</span>
                                  {task.privacyLevel !== 'standard' && ' · Private'}
                                </span>
                              </span>
                            </button>
                          </div>
                          <span
                            className={`shrink-0 font-mono-tabular text-xs ${
                              isOverdue
                                ? 'font-semibold text-[var(--danger)]'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {isOverdue ? 'Overdue' : task.dueDate === today ? 'Today' : task.dueDate}
                          </span>
                        </div>
                      </SwipeableActionRow>
                    </Reorder.Item>
                  );
                })}
              </Reorder.Group>
            )}
          </LuminousSurface>
        );

      case 'radar':
        return <DomainRadarChart compact />;

      case 'daily_insight':
        return <DailyInsightCard />;

      case 'habits':
        return (
          <LuminousSurface tilt className="h-full">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Flame className="h-4 w-4 text-[var(--accent)]" />
                <div>
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">Daily Habits</h2>
                  {data.economy.streakSavers > 0 && (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {data.economy.streakSavers} Streak Saver shield{data.economy.streakSavers > 1 ? 's' : ''} ready
                    </p>
                  )}
                </div>
              </div>
              <button
                onClick={() => setActiveRoute('habits')}
                className="flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
              >
                Manage habits <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {data.habits.length === 0 ? (
              <div className="py-7 text-center">
                <p className="text-sm font-medium text-[var(--text-primary)]">No daily habits yet</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Start small with one steady routine like reading, walking, or stretching.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveRoute('habits')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--accent)] hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" /> Add first habit
                </button>
              </div>
            ) : (
            <div className="mt-3 divide-y divide-[var(--border-hairline)]">
              {data.habits.slice(0, 5).map((habit) => {
                const doneToday = habit.completedDates.includes(today);
                return (
                  <SwipeableActionRow
                    key={habit.id}
                    onSwipeComplete={!doneToday ? (coords) => toggleHabitToday(habit.id, coords) : undefined}
                    completeLabel="Check in"
                  >
                    <div className="-mx-1.5 flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl px-1.5 py-2 transition-colors hover:bg-[var(--bg-subtle)]/70">
                      <motion.button
                        whileTap={{scale: 0.99}}
                        type="button"
                        onClick={(e) => toggleHabitToday(habit.id, {x: e.clientX, y: e.clientY})}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <span className="flex h-11 w-10 shrink-0 items-center justify-center">
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-md border transition-colors ${
                              doneToday
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                                : 'border-[var(--border-strong)] bg-transparent'
                            }`}
                          >
                            <AnimatedCheckmark checked={doneToday} />
                          </span>
                        </span>
                        <span className="min-w-0">
                          <span
                            className={`block truncate text-sm font-medium ${
                              doneToday
                                ? 'text-[var(--text-muted)] line-through'
                                : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {habit.title}
                          </span>
                          <span className="block text-xs text-[var(--text-muted)]">
                            {habit.category} · {habit.targetTime || 'Daily'}
                          </span>
                        </span>
                      </motion.button>
                      <div className="flex shrink-0 items-center gap-2 pr-1">
                        {!doneToday && data.economy.streakSavers > 0 && (
                          <button
                            type="button"
                            onClick={() => useStreakSaver(habit.id)}
                            title="Protect today's streak using 1 Streak Saver shield"
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                          >
                            <Shield className="h-3 w-3" />
                            <span>Shield</span>
                          </button>
                        )}
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">
                          <OdometerNumber value={habit.streak} suffix="d" />
                        </span>
                      </div>
                    </div>
                  </SwipeableActionRow>
                );
              })}
            </div>
            )}
          </LuminousSurface>
        );

      case 'timeline':
        return (
          <DayTimelineCanvas
            compact
            onOpenFull={() => {
              setTasksViewMode('timeline');
              setActiveRoute('tasks');
            }}
          />
        );

      case 'goals':
        return (
          <LuminousSurface tilt className="h-full">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Target className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="text-base font-semibold text-[var(--text-primary)]">Goals</h2>
              </div>
              <button
                onClick={() => setActiveRoute('goals')}
                className="flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
              >
                All goals <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {activeGoals.length === 0 ? (
              <div className="py-7 text-center">
                <p className="text-sm font-medium text-[var(--text-primary)]">No active goals yet</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Break a meaningful milestone into simple steps you can track over time.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveRoute('goals')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--accent)] hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" /> Create a goal
                </button>
              </div>
            ) : (
            <div className="mt-4 divide-y divide-[var(--border-hairline)]">
              {activeGoals.slice(0, 3).map((goal) => {
                const done = goal.milestones.filter((m) => m.completed).length;
                const total = Math.max(1, goal.milestones.length);
                const pct = Math.round((done / total) * 100);
                return (
                  <div key={goal.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-3">
                      <button
                        onClick={() => setActiveRoute('goals')}
                        className="truncate text-left text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
                      >
                        {goal.title}
                      </button>
                      <span className="shrink-0 font-mono-tabular text-xs font-semibold text-[var(--text-secondary)]">
                        {done}/{total} · {pct}%
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <motion.div
                        initial={{width: 0}}
                        animate={{width: `${pct}%`}}
                        transition={{type: 'spring', stiffness: 120, damping: 20}}
                        className="h-full rounded-full bg-[var(--accent)]"
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                      {goal.category} · Target {goal.targetDate}
                    </p>
                  </div>
                );
              })}
            </div>
            )}
          </LuminousSurface>
        );

      case 'overview':
        return (
          <LuminousSurface tilt className="h-full">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">Daily Overview</h2>
              <button
                onClick={() => setActiveRoute('economy')}
                className="flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
              >
                Rewards & XP <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-4 flex items-center gap-5">
              <AnimatedProgressRing
                progress={todayHydrationMl / Math.max(1, preferences.hydrationTargetMl)}
                size={96}
                strokeWidth={7}
                label={`${Math.round((todayHydrationMl / Math.max(1, preferences.hydrationTargetMl)) * 100)}%`}
                sublabel="Water"
              />
              <div className="flex-1 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <Droplets className="h-3.5 w-3.5 text-[var(--accent)]" /> Hydration
                  </span>
                  <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                    <OdometerNumber value={todayHydrationMl} /> / {preferences.hydrationTargetMl} ml
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <BookOpen className="h-3.5 w-3.5 text-[var(--accent)]" /> Study Today
                  </span>
                  <OdometerNumber
                    value={todayStudyMinutes}
                    suffix=" min"
                    className="font-semibold text-[var(--text-primary)]"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <Dumbbell className="h-3.5 w-3.5 text-[var(--accent)]" /> Next Workout
                  </span>
                  <button
                    onClick={() => setActiveRoute('fitness')}
                    className="font-medium text-[var(--accent)] hover:underline"
                  >
                    {data.fitnessProgram.length > 0 ? `Day ${data.currentProgramDay}` : 'Set up plan'}
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">Level & Coins</span>
                  <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                    Lv {levelInfo.level} · <OdometerNumber value={data.economy.coins} />c
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">Mood</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {latestMood ? `${latestMood.label} · ${latestMood.energy}/10` : 'Not logged'}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <button
                onClick={() => logHydration(250)}
                className="min-h-10 flex-1 rounded-xl border border-[var(--border-hairline)] py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
              >
                +250 ml Water
              </button>
              <button
                onClick={() => setActiveRoute('health')}
                className="min-h-10 flex-1 rounded-xl border border-[var(--border-hairline)] py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
              >
                Mood Check-In
              </button>
            </div>
          </LuminousSurface>
        );

      case 'heatmap':
        return <ActivityHeatmap />;

      default:
        return null;
    }
  };

  const visibleWidgets = layout.filter((w) => w.visible);

  return (
    <div className="mx-auto max-w-[1360px] space-y-4 sm:space-y-5">
      {/* ==================== SLEEK COMMAND HERO ==================== */}
      <section
        onPointerMove={handleHeroPointerMove}
        onPointerLeave={handleHeroPointerLeave}
        className="relative overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)]"
        style={{
          backgroundImage: atmosphere.fallbackGradient,
          boxShadow: 'var(--shadow-card)',
        }}
      >
        {/* Crossfading High-Res Theme Artwork with Multi-Plane 3D Parallax */}
        {!preferences.minimalAppearance && (
          <div
            ref={heroArtRef}
            className="pointer-events-none absolute inset-0 transition-transform duration-300 ease-out will-change-transform"
            style={{transform: 'translate3d(0px, 0px, 0) scale(1.02)'}}
          >
            <AnimatePresence mode="wait">
              <motion.img
                key={atmosphere.id}
                src={atmosphere.heroImage}
                alt={atmosphere.heroAlt}
                referrerPolicy="no-referrer"
                initial={{opacity: 0, scale: 1.04}}
                animate={{opacity: 1, scale: 1}}
                exit={{opacity: 0}}
                transition={{duration: 0.45, ease: [0.16, 1, 0.3, 1]}}
                className="h-full w-full object-cover"
              />
            </AnimatePresence>
          </div>
        )}

        {/* Living Per-Theme or Independent Visual Mood WebGL2 Shader Veil */}
        <LivingThemeShader
          preset={preferences.preset}
          backdropMood={preferences.backdropMood}
          themeMode={effectiveThemeMode}
          minimal={preferences.minimalAppearance}
          intensity={0.78}
        />

        {/* Per-Theme Measured Contrast Scrim guaranteeing >= 4.5:1 legibility while revealing right-side architecture */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'var(--hero-scrim, linear-gradient(108deg, rgba(6, 10, 20, 0.86) 0%, rgba(6, 10, 20, 0.48) 55%, rgba(6, 10, 20, 0.72) 100%))',
          }}
        />

        <div className="relative z-10 p-4 sm:p-5">
          <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-12 lg:gap-6">
            {/* Left Identity, Crisp Clock & Momentum Ring */}
            <div className="flex items-center gap-4 lg:col-span-7">
              <div className="hidden shrink-0 rounded-full border border-white/15 bg-black/35 p-1.5 sm:block">
                <AnimatedProgressRing
                  progress={momentumRatio}
                  size={88}
                  strokeWidth={6}
                  label={`${Math.round(momentumRatio * 100)}%`}
                  sublabel="Momentum"
                  lightText
                />
              </div>

              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-white/75">
                  <span>{formattedDate}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeAccount.displayName}</span>
                  <span aria-hidden="true" className="hidden sm:inline">·</span>
                  <span className="hidden items-center gap-1 text-white/95 sm:inline-flex">
                    {data.economy.equippedBadge && <Award className="h-3.5 w-3.5 text-amber-300" />}
                    {data.economy.equippedTitle || levelInfo.prestigeRank}
                  </span>
                </p>

                <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                  <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl [text-wrap:balance]">
                    {getGreetingForHour(now.getHours())}
                  </h1>
                  <span className="font-mono-tabular text-sm font-medium text-white/80 sm:text-base">
                    {formattedTime}
                  </span>
                </div>

                <p className="mt-1 text-xs leading-relaxed text-white/80 sm:text-sm">
                  <span className="font-mono-tabular font-semibold text-white">
                    {completedTodayTasks}/{openTasks.length + completedTodayTasks}
                  </span>{' '}
                  tasks ·{' '}
                  <span className="font-mono-tabular font-semibold text-white">
                    {completedHabitsToday}/{data.habits.length}
                  </span>{' '}
                  habits ·{' '}
                  <span className="font-mono-tabular font-semibold text-emerald-300">
                    {Math.round(capacityPreview.reserveRatio * 100)}%
                  </span>{' '}
                  rest buffer open
                  <span className="sm:hidden">
                    {' '}· <span className="font-mono-tabular text-white">{Math.round(momentumRatio * 100)}%</span> pace
                  </span>
                </p>

                {(xpBoostRemainingHours > 0 || restDayActiveToday || activeFocusMode) && (
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-amber-200">
                    {activeFocusMode && (
                      <button
                        type="button"
                        onClick={() => applyFocusMode('none')}
                        className="inline-flex items-center gap-1.5 text-sky-200 hover:underline"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        {activeFocusMode.name} active · Exit
                      </button>
                    )}
                    {xpBoostRemainingHours > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Zap className="h-3.5 w-3.5" />
                        2× XP Booster ({xpBoostRemainingHours}h left)
                      </span>
                    )}
                    {restDayActiveToday && (
                      <span className="inline-flex items-center gap-1 text-emerald-200">
                        <Shield className="h-3.5 w-3.5" />
                        Rest Day Pass active
                      </span>
                    )}
                  </p>
                )}
              </div>
            </div>

            {/* Right Per-Theme Signature Interactive Widget (tablet & desktop) */}
            <div className="hidden sm:block lg:col-span-5">
              <ThemeSignatureWidget />
            </div>
          </div>

          {/* Responsive Atmosphere Dock: calm 1-row controls on mobile, full theme switcher on tablet/desktop */}
          <div className="mt-3 flex flex-col gap-2.5 border-t border-white/14 pt-3 sm:mt-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2.5">
            <div className="flex flex-col gap-2.5 sm:min-w-0 sm:flex-row sm:items-center sm:gap-2">
              {/* All 4 Theme Swatches — desktop/tablet inline dock (Control Center handles themes on mobile) */}
              <div className="hidden grid-cols-4 items-center gap-1 rounded-xl border border-white/15 bg-black/38 p-1 sm:flex sm:shrink-0">
                {THEME_PRESET_LIST.map((preset) => {
                  const active = preferences.preset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => updatePreferences({preset: preset.id})}
                      className={`relative flex h-8 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap sm:px-2.5 ${
                        active ? 'text-slate-950' : 'text-white/80 hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="hero-theme-dock-active"
                          transition={{type: 'spring', stiffness: 420, damping: 32}}
                          className="absolute inset-0 rounded-lg bg-white shadow-xs"
                        />
                      )}
                      <span
                        className="relative z-10 h-2 w-2 shrink-0 rounded-full ring-1 ring-black/15"
                        style={{backgroundColor: preset.swatchHex}}
                      />
                      <span className="relative z-10">{preset.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Action Controls — aligned on desktop/tablet, shown in clean row on mobile */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleSoundscape}
                  title={`Soundscape: ${activeSoundMeta.title}`}
                  aria-label={preferences.soundscapeEnabled ? 'Mute ambient soundscape' : 'Play ambient soundscape'}
                  className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition-colors whitespace-nowrap sm:h-10 sm:px-3 ${
                    preferences.soundscapeEnabled
                      ? 'border-white/40 bg-white/22 text-white'
                      : 'border-white/15 bg-black/38 text-white/85 hover:bg-white/15'
                  }`}
                >
                  {preferences.soundscapeEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden xl:inline">{activeSoundMeta.title}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAmbienceOpen((v) => !v)}
                  aria-expanded={ambienceOpen}
                  title="Ambience studio"
                  className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition-colors whitespace-nowrap sm:h-10 sm:px-3 ${
                    ambienceOpen
                      ? 'border-white/50 bg-white text-slate-950'
                      : 'border-white/15 bg-black/38 text-white hover:bg-white/16'
                  }`}
                >
                  <Headphones className="h-3.5 w-3.5" />
                  <span className="sm:hidden lg:inline">Ambience</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRitualModal(isEvening ? 'evening' : 'morning')}
                  title={isEvening ? 'Evening Review' : 'Morning Brief'}
                  aria-label={isEvening ? 'Evening Review' : 'Morning Brief'}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-black/38 px-2.5 text-xs font-medium text-white transition-colors hover:bg-white/16 whitespace-nowrap sm:h-10 sm:px-3"
                >
                  {isEvening ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                  <span className="sm:hidden">{isEvening ? 'Review' : 'Brief'}</span>
                  <span className="hidden lg:inline">{isEvening ? 'Evening Review' : 'Morning Brief'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setControlCenterOpen(true)}
                  title="Appearance, Glass & Focus Modes"
                  aria-label="Open Appearance Controls"
                  className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-black/38 text-white transition-colors hover:bg-white/16 md:inline-flex"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </button>

                {/* Mobile Zen Focus stays right-aligned on the same action row */}
                <button
                  type="button"
                  onClick={() => setZenFocusOpen(true)}
                  className="ml-auto inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-white px-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-white/90 whitespace-nowrap sm:hidden"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Focus</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setZenFocusOpen(true)}
              className="hidden h-10 shrink-0 items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-white/90 whitespace-nowrap sm:inline-flex"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Zen Focus</span>
            </button>
          </div>
        </div>
      </section>

      {/* Independent Ambience Studio Popover Drawer (unclipped below Hero) */}
      <AnimatePresence>
        {ambienceOpen && (
          <motion.div
            initial={{opacity: 0, y: -8}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -8}}
            transition={{duration: 0.18}}
            className="flex justify-end"
          >
            <AmbienceStudioPopover variant="popover" onClose={() => setAmbienceOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Warm Inline 3-Step Quick-Start Onboarding Card */}
      <QuickStartGuide onOpenAmbience={() => setAmbienceOpen(true)} />

      {/* ==================== CALM BENTO TOOLBAR ==================== */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <span className="font-medium text-[var(--text-secondary)]">
            Today&apos;s workspace
          </span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setActiveRoute('tutorial')}
            className="font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
          >
            <span className="sm:hidden">Tour</span>
            <span className="hidden sm:inline">Guided Tour</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !editLayoutMode;
              setEditLayoutMode(next);
              setWidgetsDrawerOpen(next);
            }}
            aria-pressed={editLayoutMode}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              editLayoutMode
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{editLayoutMode ? 'Done' : 'Customize'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Widgets Visibility & Reset Tray */}
      <AnimatePresence>
        {widgetsDrawerOpen && (
          <motion.div
            initial={{opacity: 0, height: 0}}
            animate={{opacity: 1, height: 'auto'}}
            exit={{opacity: 0, height: 0}}
            className="overflow-hidden"
          >
            <LuminousSurface className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Customize Dashboard ({visibleWidgets.length}/{layout.length} visible)
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Drag card handles below to reorder, toggle widths, or show and hide modules.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playTap();
                    updateLayout(DEFAULT_DASHBOARD_LAYOUT);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset Default
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {layout.map((cfg) => (
                  <div
                    key={cfg.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2"
                  >
                    <span className="truncate text-xs font-medium text-[var(--text-primary)]">
                      {widgetLabel(cfg.id)}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleWidgetSpan(cfg.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:border-[var(--accent)]"
                        title="Toggle Half vs Wide span"
                      >
                        <Columns2 className="h-3 w-3" />
                        {cfg.span === 'wide' ? 'Wide' : 'Half'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWidgetVisible(cfg.id)}
                        className={`rounded-lg border p-1.5 transition-colors ${
                          cfg.visible
                            ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                        }`}
                        aria-label={`Toggle ${widgetLabel(cfg.id)} visibility`}
                      >
                        {cfg.visible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </LuminousSurface>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== ALIGNED 2-COLUMN RESPONSIVE BENTO GRID ==================== */}
      <LayoutGroup id="livoxy-bento-grid">
        <div ref={bentoGridRef} className="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-12">
          {visibleWidgets.map((cfg) => {
            const isDragging = draggingWidgetId === cfg.id;
            return (
              <motion.div
                key={cfg.id}
                data-bento-id={cfg.id}
                layout
                animate={{
                  x: isDragging ? dragOffset.x : 0,
                  y: isDragging ? dragOffset.y : 0,
                  scale: isDragging ? 1.02 : 1,
                }}
                transition={
                  isDragging
                    ? {x: {duration: 0}, y: {duration: 0}, scale: {type: 'spring', stiffness: 420, damping: 28}}
                    : {type: 'spring', stiffness: 340, damping: 30}
                }
                className={`group/bento relative flex flex-col ${
                  cfg.span === 'wide' ? 'xl:col-span-12' : 'xl:col-span-6'
                } ${isDragging ? 'z-40 pointer-events-none select-none' : 'z-10'}`}
              >
                {/* Show tactile drag/resize/hide bars strictly in Customize mode for calm default alignment */}
                {editLayoutMode && (
                  <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
                    <button
                      type="button"
                      onPointerDown={(e) => startBentoCardDrag(cfg.id, e)}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                          e.preventDefault();
                          shiftWidgetByDelta(cfg.id, -1);
                        } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                          e.preventDefault();
                          shiftWidgetByDelta(cfg.id, 1);
                        }
                      }}
                      title={`Drag ${widgetLabel(cfg.id)} to reorder (or use Arrow keys)`}
                      aria-label={`Drag ${widgetLabel(cfg.id)} widget to reorder`}
                      className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--accent)] cursor-grab active:cursor-grabbing touch-none select-none"
                    >
                      <GripVertical className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>{widgetLabel(cfg.id)}</span>
                    </button>

                    <div className="pointer-events-auto flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleWidgetSpan(cfg.id)}
                        title={cfg.span === 'wide' ? 'Switch to half width' : 'Expand to full width'}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                      >
                        <Columns2 className="h-3 w-3" />
                        <span>{cfg.span === 'wide' ? 'Wide' : 'Half'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWidgetVisible(cfg.id)}
                        title={`Hide ${widgetLabel(cfg.id)}`}
                        aria-label={`Hide ${widgetLabel(cfg.id)}`}
                        className="rounded-lg bg-[var(--bg-subtle)] p-1 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                      >
                        <EyeOff className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Live Widget Surface with uniform baseline alignment */}
                <div
                  className={`flex-1 rounded-2xl transition-shadow ${
                    isDragging
                      ? 'ring-2 ring-[var(--accent)] shadow-2xl'
                      : editLayoutMode
                        ? 'ring-1 ring-dashed ring-[var(--accent-border)]'
                        : ''
                  }`}
                >
                  {renderWidget(cfg)}
                </div>
              </motion.div>
            );
          })}
        </div>
      </LayoutGroup>
    </div>
  );
};
