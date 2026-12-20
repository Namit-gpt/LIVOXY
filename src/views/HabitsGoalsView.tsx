import React, {useState} from 'react';
import {motion, Reorder} from 'motion/react';
import {Flame, GripVertical, Plus, SlidersHorizontal, Target, Trash2} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {todayIsoDate} from '../engines/progressionEngine';
import {LuminousSurface} from '../components/LuminousSurface';
import {
  AnimatedCheckmark,
  OdometerNumber,
  SwipeableActionRow,
} from '../components/KineticChoreography';
import type {HabitItem, TaskCategory} from '../types/livoxy';

function lastSevenIsoDates(): string[] {
  const arr: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    arr.push(`${y}-${m}-${day}`);
  }
  return arr;
}

export const HabitsView: React.FC = () => {
  const {data, addHabit, toggleHabitToday, deleteHabit, reorderHabits} = useLivoxy();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TaskCategory>('Life');
  const [frequency, setFrequency] = useState<HabitItem['frequency']>('daily');
  const [targetTime, setTargetTime] = useState('08:00');
  const [optionsOpen, setOptionsOpen] = useState(false);

  const today = todayIsoDate();
  const sevenDays = lastSevenIsoDates();
  const completedToday = data.habits.filter((h) => h.completedDates.includes(today)).length;
  const longestStreak = Math.max(0, ...data.habits.map((h) => h.bestStreak));

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addHabit({title, category, frequency, targetTime});
    setTitle('');
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="hidden sm:block">
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Habits & Streaks</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Build lasting daily rituals. Drag cards to arrange your morning-to-evening sequence.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)]">
          <span>
            Today:{' '}
            <strong className="font-mono-tabular text-[var(--text-primary)]">
              {completedToday}/{data.habits.length}
            </strong>
          </span>
          <span>·</span>
          <span>
            Best Streak:{' '}
            <strong className="font-mono-tabular text-[var(--text-primary)]">{longestStreak}d</strong>
          </span>
        </div>
      </div>

      <LuminousSurface as="div" className="!p-3 sm:!p-4">
        <form onSubmit={handleAdd} className="space-y-3">
          <div className="flex items-center gap-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Add a daily habit..."
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setOptionsOpen((v) => !v)}
              aria-expanded={optionsOpen}
              aria-label="Habit options"
              className={`inline-flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap sm:w-auto sm:px-3 ${
                optionsOpen
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">{frequency === 'daily' ? 'Daily' : frequency.replace('_', ' ')} · {targetTime}</span>
            </button>
            <button
              type="submit"
              aria-label="Add habit"
              className="flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] text-sm font-semibold text-[var(--accent-fg)] transition-opacity hover:opacity-95 whitespace-nowrap sm:w-auto sm:px-4"
            >
              <Plus className="h-[18px] w-[18px] sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Add</span>
            </button>
          </div>

          {optionsOpen && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3 text-xs">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                aria-label="Habit category"
                className="min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--text-primary)]"
              >
                {(['Life', 'Work', 'Study', 'Fitness', 'Personal'] as TaskCategory[]).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as HabitItem['frequency'])}
                aria-label="Habit frequency"
                className="min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--text-primary)]"
              >
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
                <option value="3x_week">3x / Week</option>
              </select>
              <input
                type="time"
                value={targetTime}
                onChange={(e) => setTargetTime(e.target.value)}
                aria-label="Habit target time"
                className="min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--text-primary)]"
              />
            </div>
          )}
        </form>
      </LuminousSurface>

      {data.habits.length === 0 ? (
        <LuminousSurface className="flex flex-col items-center px-6 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Flame className="h-6 w-6" />
          </span>
          <h2 className="mt-4 font-display text-lg font-semibold text-[var(--text-primary)]">
            Build your first daily ritual
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
            Small, steady habits compound faster than big resolutions. Add your own above or start with one tap.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {[
              {title: 'Morning sunlight walk', category: 'Life' as TaskCategory, targetTime: '07:30'},
              {title: 'Read 20 pages', category: 'Study' as TaskCategory, targetTime: '21:00'},
              {title: '10m mobility stretch', category: 'Fitness' as TaskCategory, targetTime: '08:00'},
              {title: 'Mindful breathing (5m)', category: 'Personal' as TaskCategory, targetTime: '13:00'},
            ].map((starter) => (
              <button
                key={starter.title}
                type="button"
                onClick={() =>
                  addHabit({
                    title: starter.title,
                    category: starter.category,
                    frequency: 'daily',
                    targetTime: starter.targetTime,
                  })
                }
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <Plus className="h-3.5 w-3.5" />
                {starter.title}
              </button>
            ))}
          </div>
        </LuminousSurface>
      ) : (
      <Reorder.Group
        axis="y"
        values={data.habits}
        onReorder={(ordered) => reorderHabits(ordered.map((h) => h.id))}
        className="space-y-3"
      >
        {data.habits.map((habit) => {
          const doneToday = habit.completedDates.includes(today);
          return (
            <Reorder.Item
              key={habit.id}
              value={habit}
              className="cursor-grab active:cursor-grabbing"
            >
              <SwipeableActionRow
                onSwipeComplete={!doneToday ? (coords) => toggleHabitToday(habit.id, coords) : undefined}
                completeLabel="Check in"
              >
                <LuminousSurface as="div" className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <GripVertical className="h-4 w-4 shrink-0 text-[var(--text-muted)]/60" />
                    <button
                      onClick={(e) => toggleHabitToday(habit.id, {x: e.clientX, y: e.clientY})}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <span className="flex h-11 w-10 shrink-0 items-center justify-center">
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-lg border transition-colors ${
                            doneToday
                              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                              : 'border-[var(--border-strong)] hover:border-[var(--accent)]'
                          }`}
                        >
                          <AnimatedCheckmark checked={doneToday} className="h-4 w-4" />
                        </span>
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-semibold ${
                            doneToday ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {habit.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                          {habit.category} · {habit.frequency.replace('_', ' ')} · {habit.targetTime || 'Anytime'}
                        </p>
                      </div>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="flex items-center gap-1.5">
                      {sevenDays.map((d) => {
                        const hit = habit.completedDates.includes(d);
                        return (
                          <span
                            key={d}
                            title={d}
                            className={`flex h-6 w-6 items-center justify-center rounded-md border font-mono-tabular text-[11px] ${
                              hit
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                            }`}
                          >
                            {d.slice(-2)}
                          </span>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-1.5 font-mono-tabular text-xs font-semibold text-[var(--text-primary)]">
                      <Flame className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <OdometerNumber value={habit.streak} suffix="d" />
                      <span className="font-normal text-[var(--text-muted)]">/ {habit.bestStreak}d</span>
                    </div>
                    <button
                      onClick={() => deleteHabit(habit.id)}
                      className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--danger)]"
                      aria-label="Delete habit"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </LuminousSurface>
              </SwipeableActionRow>
            </Reorder.Item>
          );
        })}
      </Reorder.Group>
      )}
    </div>
  );
};

export const GoalsView: React.FC = () => {
  const {data, addGoal, toggleMilestone, addMilestone, deleteGoal} = useLivoxy();
  const [showComposer, setShowComposer] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TaskCategory>('Goals');
  const [targetDate, setTargetDate] = useState(todayIsoDate());
  const [milestonesRaw, setMilestonesRaw] = useState('');
  const [inlineMilestone, setInlineMilestone] = useState<Record<string, string>>({});

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addGoal({
      title,
      description,
      category,
      targetDate,
      milestones: milestonesRaw
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setTitle('');
    setDescription('');
    setMilestonesRaw('');
    setShowComposer(false);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between gap-3 sm:items-end">
        <div>
          <h1 className="hidden text-2xl font-bold text-[var(--text-primary)] sm:block">
            Goals & Milestones
          </h1>
          <p className="mt-1 hidden text-sm text-[var(--text-secondary)] sm:block">
            Break long-term ambitions into clear milestones and watch your progress compound.
          </p>
          <p className="text-xs font-medium text-[var(--text-muted)] sm:hidden">
            {data.goals.length} {data.goals.length === 1 ? 'goal' : 'goals'} tracked
          </p>
        </div>
        <button
          onClick={() => setShowComposer((s) => !s)}
          className="flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-fg)] sm:px-4 sm:py-2.5 sm:text-sm whitespace-nowrap"
        >
          <Plus className="h-4 w-4" /> New Goal
        </button>
      </div>

      {showComposer && (
        <LuminousSurface as="div">
          <form onSubmit={handleCreateGoal} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Goal title..."
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] sm:col-span-2"
              />
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Success definition..."
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] sm:col-span-2"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              >
                {(['Goals', 'Work', 'Study', 'Fitness', 'Personal', 'Life'] as TaskCategory[]).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={3}
              value={milestonesRaw}
              onChange={(e) => setMilestonesRaw(e.target.value)}
              placeholder={'Milestones (one per line)\nDraft specification\nShip beta build'}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowComposer(false)}
                className="rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)]"
              >
                Create Goal
              </button>
            </div>
          </form>
        </LuminousSurface>
      )}

      {data.goals.length === 0 && !showComposer ? (
        <LuminousSurface className="flex flex-col items-center px-6 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Target className="h-6 w-6" />
          </span>
          <h2 className="mt-4 font-display text-lg font-semibold text-[var(--text-primary)]">
            Set a meaningful direction
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
            Turn big ambitions into calm, trackable milestones. Create your own goal or pick a starter blueprint.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {[
              {
                title: 'Deep Work Mastery',
                description: 'Protect 90 minutes of distraction-free focus every morning.',
                category: 'Work' as TaskCategory,
                milestones: ['Audit notification distractions', 'Complete 5 deep-work mornings', 'Track 20 focused hours'],
              },
              {
                title: 'Build Daily Fitness',
                description: 'Establish a sustainable strength and mobility rhythm.',
                category: 'Fitness' as TaskCategory,
                milestones: ['Set up a 3-day workout split', 'Finish first 2 weeks consistently', 'Log a personal record'],
              },
              {
                title: 'Ship a Personal Project',
                description: 'Take one creative idea from sketch to finished release.',
                category: 'Goals' as TaskCategory,
                milestones: ['Write one-page scope', 'Build working prototype', 'Share finished version'],
              },
            ].map((starter) => (
              <button
                key={starter.title}
                type="button"
                onClick={() =>
                  addGoal({
                    title: starter.title,
                    description: starter.description,
                    category: starter.category,
                    targetDate: todayIsoDate(),
                    milestones: starter.milestones,
                  })
                }
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <Plus className="h-3.5 w-3.5" />
                {starter.title}
              </button>
            ))}
          </div>
        </LuminousSurface>
      ) : (
      <div className="space-y-4">
        {data.goals.map((goal) => {
          const done = goal.milestones.filter((m) => m.completed).length;
          const total = Math.max(1, goal.milestones.length);
          const pct = Math.round((done / total) * 100);
          return (
            <LuminousSurface key={goal.id}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-[var(--text-muted)]">
                    {goal.category} · Target {goal.targetDate} ·{' '}
                    <span className={goal.status === 'completed' ? 'font-semibold text-[var(--success)]' : ''}>
                      {goal.status}
                    </span>
                  </p>
                  <h2 className="mt-1 flex items-center gap-2 text-lg font-semibold text-[var(--text-primary)]">
                    <Target className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                    {goal.title}
                  </h2>
                  {goal.description && (
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">{goal.description}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-mono-tabular text-sm font-bold text-[var(--text-primary)]">
                    {pct}%
                  </span>
                  <button
                    onClick={() => deleteGoal(goal.id)}
                    className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--danger)]"
                    aria-label="Delete goal"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <motion.div
                  initial={{width: 0}}
                  animate={{width: `${pct}%`}}
                  transition={{type: 'spring', stiffness: 120, damping: 20}}
                  className="h-full rounded-full bg-[var(--accent)]"
                />
              </div>

              <div className="mt-4 divide-y divide-[var(--border-hairline)]">
                {goal.milestones.map((ms) => (
                  <button
                    key={ms.id}
                    onClick={() => toggleMilestone(goal.id, ms.id)}
                    className="-mx-2 flex min-h-[44px] w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-[var(--bg-subtle)]/50"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        ms.completed
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                          : 'border-[var(--border-strong)]'
                      }`}
                    >
                      <AnimatedCheckmark checked={ms.completed} />
                    </span>
                    <span
                      className={`text-sm ${
                        ms.completed
                          ? 'text-[var(--text-muted)] line-through'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {ms.title}
                    </span>
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = inlineMilestone[goal.id] ?? '';
                  if (!val.trim()) return;
                  addMilestone(goal.id, val);
                  setInlineMilestone((prev) => ({...prev, [goal.id]: ''}));
                }}
                className="mt-3 flex items-center gap-2 border-t border-[var(--border-hairline)] pt-3"
              >
                <input
                  value={inlineMilestone[goal.id] ?? ''}
                  onChange={(e) =>
                    setInlineMilestone((prev) => ({...prev, [goal.id]: e.target.value}))
                  }
                  placeholder="Add milestone..."
                  className="flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl border border-[var(--border-hairline)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  Add
                </button>
              </form>
            </LuminousSurface>
          );
        })}
      </div>
      )}
    </div>
  );
};
