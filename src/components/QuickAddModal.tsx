import React, {useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {X} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {todayIsoDate} from '../engines/progressionEngine';
import type {MoodEntry, PrivacyLevel, TaskCategory, TaskPriority} from '../types/livoxy';

type CaptureTab = 'task' | 'habit' | 'goal' | 'hydration' | 'mood';

export const QuickAddModal: React.FC = () => {
  const {quickAddOpen, setQuickAddOpen, addTask, addHabit, addGoal, logHydration, logMood} =
    useLivoxy();

  const [tab, setTab] = useState<CaptureTab>('task');

  // Task state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCategory, setTaskCategory] = useState<TaskCategory>('Work');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('high');
  const [taskDue, setTaskDue] = useState(todayIsoDate());
  const [taskMinutes, setTaskMinutes] = useState(30);
  const [taskPrivacy, setTaskPrivacy] = useState<PrivacyLevel>('standard');

  // Habit state
  const [habitTitle, setHabitTitle] = useState('');
  const [habitCategory, setHabitCategory] = useState<TaskCategory>('Life');
  const [habitTime, setHabitTime] = useState('08:00');

  // Goal state
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDesc, setGoalDesc] = useState('');
  const [goalMilestones, setGoalMilestones] = useState('');

  // Hydration state
  const [waterMl, setWaterMl] = useState(350);

  // Mood state
  const [moodScore, setMoodScore] = useState<MoodEntry['score']>(4);
  const [moodEnergy, setMoodEnergy] = useState(7);
  const [moodNote, setMoodNote] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === 'task') {
      if (!taskTitle.trim()) return;
      addTask({
        title: taskTitle,
        category: taskCategory,
        priority: taskPriority,
        dueDate: taskDue,
        estimatedMinutes: taskMinutes,
        privacyLevel: taskPrivacy,
      });
      setTaskTitle('');
    } else if (tab === 'habit') {
      if (!habitTitle.trim()) return;
      addHabit({
        title: habitTitle,
        category: habitCategory,
        frequency: 'daily',
        targetTime: habitTime,
      });
      setHabitTitle('');
    } else if (tab === 'goal') {
      if (!goalTitle.trim()) return;
      addGoal({
        title: goalTitle,
        description: goalDesc,
        category: 'Goals',
        targetDate: todayIsoDate(),
        milestones: goalMilestones
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setGoalTitle('');
      setGoalDesc('');
      setGoalMilestones('');
    } else if (tab === 'hydration') {
      logHydration(waterMl);
    } else if (tab === 'mood') {
      logMood(moodScore, moodEnergy, moodNote, 'privateSensitive');
      setMoodNote('');
    }
    setQuickAddOpen(false);
  };

  const tabs: Array<{id: CaptureTab; label: string}> = [
    {id: 'task', label: 'Task'},
    {id: 'habit', label: 'Habit'},
    {id: 'goal', label: 'Goal'},
    {id: 'hydration', label: 'Water'},
    {id: 'mood', label: 'Mood'},
  ];

  return (
    <AnimatePresence>
      {quickAddOpen && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => setQuickAddOpen(false)}
        >
          <motion.div
            initial={{opacity: 0, scale: 0.96, y: 12}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={{opacity: 0, scale: 0.96, y: 12}}
            transition={{type: 'spring', stiffness: 380, damping: 30}}
            className="livoxy-glass-float w-full max-w-lg rounded-[28px] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">Quick Capture</h2>
              <button
                onClick={() => setQuickAddOpen(false)}
                className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                aria-label="Close Quick Add"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex items-center gap-1 rounded-xl bg-[var(--bg-subtle)] p-1">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`relative flex-1 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    tab === t.id
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab === t.id && (
                    <motion.span
                      layoutId="quickAddTabBg"
                      transition={{type: 'spring', stiffness: 420, damping: 32}}
                      className="absolute inset-0 rounded-lg bg-[var(--bg-surface)] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{t.label}</span>
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {tab === 'task' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                      Task Title
                    </label>
                    <input
                      autoFocus
                      required
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      placeholder="e.g., Finalize quarterly product roadmap"
                      className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        Category
                      </label>
                      <select
                        value={taskCategory}
                        onChange={(e) => setTaskCategory(e.target.value as TaskCategory)}
                        className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
                      >
                        {(['Work', 'Study', 'Fitness', 'Personal', 'Life', 'Goals'] as TaskCategory[]).map(
                          (c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        Priority
                      </label>
                      <select
                        value={taskPriority}
                        onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                        className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
                      >
                        <option value="urgent">Urgent</option>
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        Due Date
                      </label>
                      <input
                        type="date"
                        value={taskDue}
                        onChange={(e) => setTaskDue(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        Est. Min
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={240}
                        value={taskMinutes}
                        onChange={(e) => setTaskMinutes(Number(e.target.value))}
                        className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] font-mono-tabular"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        Privacy
                      </label>
                      <select
                        value={taskPrivacy}
                        onChange={(e) => setTaskPrivacy(e.target.value as PrivacyLevel)}
                        className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2 text-sm text-[var(--text-primary)]"
                      >
                        <option value="standard">Standard</option>
                        <option value="privateSensitive">Private</option>
                        <option value="neverAi">Strictly Private</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              {tab === 'habit' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                      Daily Habit
                    </label>
                    <input
                      autoFocus
                      required
                      value={habitTitle}
                      onChange={(e) => setHabitTitle(e.target.value)}
                      placeholder="e.g., 15 minutes technical reading before sleep"
                      className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        Category
                      </label>
                      <select
                        value={habitCategory}
                        onChange={(e) => setHabitCategory(e.target.value as TaskCategory)}
                        className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
                      >
                        {(['Life', 'Work', 'Study', 'Fitness', 'Personal'] as TaskCategory[]).map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        Target Time
                      </label>
                      <input
                        type="time"
                        value={habitTime}
                        onChange={(e) => setHabitTime(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                </>
              )}

              {tab === 'goal' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                      Goal Title
                    </label>
                    <input
                      autoFocus
                      required
                      value={goalTitle}
                      onChange={(e) => setGoalTitle(e.target.value)}
                      placeholder="e.g., Run a sub-22 minute 5K"
                      className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                      Outcome Description
                    </label>
                    <input
                      value={goalDesc}
                      onChange={(e) => setGoalDesc(e.target.value)}
                      placeholder="Why this matters and how success is measured"
                      className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                      Milestones (one per line)
                    </label>
                    <textarea
                      rows={3}
                      value={goalMilestones}
                      onChange={(e) => setGoalMilestones(e.target.value)}
                      placeholder={'Run 3x/week for 4 weeks\nComplete 5K time trial under 24m'}
                      className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
                    />
                  </div>
                </>
              )}

              {tab === 'hydration' && (
                <div className="space-y-3">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Select a quick pour or enter exact milliliters.
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {[250, 350, 500, 750].map((ml) => (
                      <button
                        key={ml}
                        type="button"
                        onClick={() => setWaterMl(ml)}
                        className={`rounded-xl border px-3 py-2.5 text-sm font-mono-tabular font-medium transition-colors ${
                          waterMl === ml
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                        }`}
                      >
                        +{ml} ml
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={50}
                    max={2000}
                    value={waterMl}
                    onChange={(e) => setWaterMl(Number(e.target.value))}
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm font-mono-tabular text-[var(--text-primary)]"
                  />
                </div>
              )}

              {tab === 'mood' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-5 gap-2">
                    {([1, 2, 3, 4, 5] as MoodEntry['score'][]).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setMoodScore(s)}
                        className={`rounded-xl border py-2.5 text-xs font-medium transition-colors ${
                          moodScore === s
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                        }`}
                      >
                        {s}/5
                      </button>
                    ))}
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                      <span>Energy Level</span>
                      <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                        {moodEnergy}/10
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={moodEnergy}
                      onChange={(e) => setMoodEnergy(Number(e.target.value))}
                      className="mt-1.5 w-full accent-[var(--accent)]"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={moodNote}
                    onChange={(e) => setMoodNote(e.target.value)}
                    placeholder="Private reflection — stays securely on your device"
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setQuickAddOpen(false)}
                  className="rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:opacity-95 transition-opacity"
                >
                  Save Entry
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
