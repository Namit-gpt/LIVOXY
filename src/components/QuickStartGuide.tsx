import React, {useState} from 'react';
import {
  CheckCircle2,
  Headphones,
  Plus,
  Sparkles,
  Wind,
  X,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {todayIsoDate} from '../engines/progressionEngine';

interface QuickStartGuideProps {
  onOpenAmbience: () => void;
}

/**
 * Calm, compact inline 3-step onboarding strip for clean blank-slate workspaces.
 * Avoids duplicating theme switchers or squeezing narrow tablet columns.
 */
export const QuickStartGuide: React.FC<QuickStartGuideProps> = ({onOpenAmbience}) => {
  const {
    data,
    preferences,
    updatePreferences,
    addTask,
    setActiveRoute,
    setZenFocusOpen,
  } = useLivoxy();
  const [firstTaskTitle, setFirstTaskTitle] = useState('');

  if (preferences.onboardingDismissed) return null;

  const step1Done = Boolean(preferences.onboardingVibePicked);
  const step2Done = data.tasks.length > 0 || data.habits.length > 0 || data.goals.length > 0;
  const step3Done = data.studySessions.length > 0 || data.aiMessages.length > 1;
  const completedCount = [step1Done, step2Done, step3Done].filter(Boolean).length;

  const handleQuickAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = firstTaskTitle.trim();
    if (!trimmed) return;
    addTask({
      title: trimmed,
      category: 'Personal',
      priority: 'high',
      dueDate: todayIsoDate(),
      estimatedMinutes: 30,
    });
    setFirstTaskTitle('');
  };

  return (
    <section
      aria-label="Quick start checklist"
      className="livoxy-surface px-3.5 py-3 sm:px-5 sm:py-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <h2 className="truncate text-sm font-semibold text-[var(--text-primary)]">
            Get started
          </h2>
          <span className="shrink-0 font-mono-tabular text-xs text-[var(--text-muted)]">
            {completedCount}/3 ready
          </span>
        </div>

        <button
          type="button"
          onClick={() => updatePreferences({onboardingDismissed: true})}
          aria-label="Dismiss quick start guide"
          className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          <span className="hidden sm:inline">Dismiss</span>
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-1 divide-y divide-[var(--border-hairline)] sm:mt-2.5 lg:grid-cols-3 lg:divide-x lg:divide-y-0">
        {/* Step 1: Customize Ambience */}
        <div className="flex items-center justify-between gap-3 py-2 first:pt-0 lg:flex-col lg:items-start lg:justify-between lg:py-0 lg:pr-5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-xs font-medium text-[var(--text-primary)]">
              1. Atmosphere
            </span>
            {step1Done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />}
          </div>
          <button
            type="button"
            onClick={() => {
              updatePreferences({onboardingVibePicked: true});
              onOpenAmbience();
            }}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] whitespace-nowrap lg:h-9 lg:px-3"
          >
            <Headphones className="h-3.5 w-3.5" />
            Ambience
          </button>
        </div>

        {/* Step 2: Add First Priority Inline */}
        <div className="flex flex-col gap-1.5 py-2 sm:gap-2 sm:py-2.5 lg:justify-between lg:px-5 lg:py-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-primary)]">
              2. First priority
            </span>
            {step2Done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />}
          </div>
          <form onSubmit={handleQuickAddTask} className="flex items-center gap-1.5">
            <input
              type="text"
              value={firstTaskTitle}
              onChange={(e) => setFirstTaskTitle(e.target.value)}
              placeholder="e.g., Plan my week"
              className="h-8 min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none lg:h-9"
            />
            <button
              type="submit"
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-fg)] transition-opacity hover:opacity-95 whitespace-nowrap lg:h-9"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </form>
        </div>

        {/* Step 3: Focus or Assistant */}
        <div className="flex items-center justify-between gap-3 pt-2.5 lg:flex-col lg:items-start lg:justify-between lg:pl-5 lg:pt-0">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-xs font-medium text-[var(--text-primary)]">
              3. Start flowing
            </span>
            {step3Done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZenFocusOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] whitespace-nowrap lg:h-9 lg:px-3"
            >
              <Wind className="h-3.5 w-3.5 text-[var(--accent)]" />
              Focus
            </button>
            <button
              type="button"
              onClick={() => setActiveRoute('ai')}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-[var(--accent-soft)] px-2.5 text-xs font-medium text-[var(--accent)] transition-opacity hover:opacity-90 whitespace-nowrap lg:h-9 lg:px-3"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Assistant
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
