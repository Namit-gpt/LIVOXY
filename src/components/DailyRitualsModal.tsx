import React, {useMemo, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  ArrowRight,
  Check,
  Droplets,
  Flame,
  Maximize2,
  Moon,
  Star,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {todayIsoDate} from '../engines/progressionEngine';
import {THEME_PRESET_LIST} from '../data/themeAtmospheres';
import {
  audioEngine,
  resolveSoundscapeId,
  SOUNDSCAPE_META,
  THEME_DEFAULT_SOUNDSCAPE,
} from '../engines/audioEngine';
import type {MoodEntry} from '../types/livoxy';
import {OdometerNumber} from './KineticChoreography';

/**
 * Guided Morning Brief (3-step kickoff) & Evening Wind-Down (3-step recap & clean slate).
 * Launched intentionally by the user—never an unsolicited arrival popup.
 */
export const DailyRitualsModal: React.FC = () => {
  const {
    data,
    preferences,
    updatePreferences,
    ritualModal,
    setRitualModal,
    toggleSoundscape,
    pinPriorityTasks,
    logHydration,
    logMood,
    rolloverUnfinishedTasks,
    setZenFocusOpen,
    pushToast,
  } = useLivoxy();

  const today = todayIsoDate();
  const [step, setStep] = useState(0);
  const [selectedPriorityIds, setSelectedPriorityIds] = useState<string[]>(() =>
    data.tasks
      .filter((t) => !t.completed && t.pinnedDate === today)
      .slice(0, 3)
      .map((t) => t.id),
  );
  const [hydrationKickoff, setHydrationKickoff] = useState(true);

  // Evening reflection state
  const [moodScore, setMoodScore] = useState<MoodEntry['score']>(4);
  const [moodEnergy, setMoodEnergy] = useState(7);
  const [reflectionNote, setReflectionNote] = useState('');
  const [rolledOver, setRolledOver] = useState(false);

  const openTasks = useMemo(() => data.tasks.filter((t) => !t.completed), [data.tasks]);
  const completedTodayCount = useMemo(
    () => data.tasks.filter((t) => t.completed && t.completedAt?.startsWith(today)).length,
    [data.tasks, today],
  );
  const habitsDoneToday = useMemo(
    () => data.habits.filter((h) => h.completedDates.includes(today)).length,
    [data.habits, today],
  );
  const unfinishedTodayCount = useMemo(
    () => data.tasks.filter((t) => !t.completed && t.dueDate <= today).length,
    [data.tasks, today],
  );

  const closeModal = () => {
    setRitualModal(null);
    window.setTimeout(() => {
      setStep(0);
      setRolledOver(false);
    }, 220);
  };

  const togglePriority = (id: string) => {
    audioEngine.playTap();
    setSelectedPriorityIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const finishMorningBrief = (launchFocus: boolean) => {
    if (selectedPriorityIds.length > 0) {
      pinPriorityTasks(selectedPriorityIds);
    }
    if (hydrationKickoff) {
      logHydration(350);
    }
    updatePreferences({lastMorningBriefDate: today});
    audioEngine.playChime();
    pushToast({
      title: 'Morning Brief complete',
      detail: `${selectedPriorityIds.length || 'Your'} priorities locked in for today.`,
      tone: 'success',
    });
    closeModal();
    if (launchFocus) {
      setZenFocusOpen(true);
    }
  };

  const finishEveningWindDown = () => {
    if (reflectionNote.trim() || moodScore) {
      logMood(
        moodScore,
        moodEnergy,
        reflectionNote.trim() || 'Evening wind-down reflection',
        'privateSensitive',
      );
    }
    updatePreferences({lastEveningReviewDate: today});
    audioEngine.playChime();
    pushToast({
      title: 'Evening Wind-Down saved',
      detail: 'Rest well—your workspace is ready for tomorrow.',
      tone: 'success',
    });
    setReflectionNote('');
    closeModal();
  };

  const isMorning = ritualModal === 'morning';

  return (
    <AnimatePresence>
      {ritualModal && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={closeModal}
        >
          <motion.div
            initial={{opacity: 0, scale: 0.96, y: 14}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={{opacity: 0, scale: 0.96, y: 14}}
            transition={{type: 'spring', stiffness: 360, damping: 30}}
            className="livoxy-glass-float w-full max-w-xl overflow-hidden rounded-[28px] p-6 sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                  {isMorning ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                  {isMorning ? 'Morning Brief' : 'Evening Wind-Down'} · Step {step + 1} of 3
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-[var(--text-primary)]">
                  {isMorning
                    ? step === 0
                      ? 'Choose today’s atmosphere'
                      : step === 1
                        ? 'Lock your top 3 priorities'
                        : 'Commit & begin with clarity'
                    : step === 0
                      ? 'Today’s wins & momentum'
                      : step === 1
                        ? 'Private reflection check-in'
                        : 'Prepare a clean slate for tomorrow'}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl p-2 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                aria-label="Close ritual"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Step Progress Rail */}
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className={`h-1 rounded-full transition-colors ${
                    i <= step ? 'bg-[var(--accent)]' : 'bg-[var(--bg-subtle)]'
                  }`}
                />
              ))}
            </div>

            {/* Step Body */}
            <div className="mt-6 min-h-[240px]">
              <AnimatePresence mode="wait">
                {isMorning && step === 0 && (
                  <motion.div
                    key="m-0"
                    initial={{opacity: 0, x: 12}}
                    animate={{opacity: 1, x: 0}}
                    exit={{opacity: 0, x: -12}}
                    transition={{duration: 0.18}}
                    className="space-y-4"
                  >
                    <div className="grid grid-cols-2 gap-3">
                      {THEME_PRESET_LIST.map((preset) => {
                        const active = preferences.preset === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => updatePreferences({preset: preset.id})}
                            className={`overflow-hidden rounded-2xl border text-left transition-all ${
                              active
                                ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
                                : 'border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <div
                              className="relative h-20 w-full overflow-hidden"
                              style={{backgroundImage: preset.fallbackGradient}}
                            >
                              <img
                                src={preset.heroImage}
                                alt={preset.heroAlt}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                              <span className="absolute bottom-2 left-3 font-display text-sm font-semibold text-white">
                                {preset.name}
                              </span>
                            </div>
                            <p className="px-3 py-2 text-[11px] text-[var(--text-secondary)]">
                              {SOUNDSCAPE_META[THEME_DEFAULT_SOUNDSCAPE[preset.id]].title}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between rounded-2xl bg-[var(--bg-subtle)] px-4 py-3">
                      <div>
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          Ambient Soundscape ·{' '}
                          {
                            SOUNDSCAPE_META[
                              resolveSoundscapeId(preferences.soundscapeId, preferences.preset)
                            ].title
                          }
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {
                            SOUNDSCAPE_META[
                              resolveSoundscapeId(preferences.soundscapeId, preferences.preset)
                            ].subtitle
                          }
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={toggleSoundscape}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                          preferences.soundscapeEnabled
                            ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                            : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                        }`}
                      >
                        {preferences.soundscapeEnabled ? (
                          <>
                            <Volume2 className="h-3.5 w-3.5" /> Playing
                          </>
                        ) : (
                          <>
                            <VolumeX className="h-3.5 w-3.5" /> Preview
                          </>
                        )}
                      </button>
                    </div>
                  </motion.div>
                )}

                {isMorning && step === 1 && (
                  <motion.div
                    key="m-1"
                    initial={{opacity: 0, x: 12}}
                    animate={{opacity: 1, x: 0}}
                    exit={{opacity: 0, x: -12}}
                    transition={{duration: 0.18}}
                    className="space-y-2.5"
                  >
                    <p className="text-xs text-[var(--text-secondary)]">
                      Selected{' '}
                      <strong className="font-mono-tabular text-[var(--accent)]">
                        {selectedPriorityIds.length}/3
                      </strong>{' '}
                      focal priorities to pin at the top of your day.
                    </p>
                    <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                      {openTasks.length === 0 ? (
                        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-5 text-center text-xs text-[var(--text-muted)]">
                          No open tasks yet. You can add priorities right from your Dashboard anytime.
                        </div>
                      ) : (
                        openTasks.slice(0, 8).map((task) => {
                          const selected = selectedPriorityIds.includes(task.id);
                          return (
                            <button
                              key={task.id}
                              type="button"
                              onClick={() => togglePriority(task.id)}
                              className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                                selected
                                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                                  : 'border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                                  {task.title}
                                </p>
                                <p className="text-xs text-[var(--text-muted)]">
                                  {task.category} · {task.estimatedMinutes}m
                                </p>
                              </div>
                              <Star
                                className={`h-4 w-4 shrink-0 ${
                                  selected
                                    ? 'fill-[var(--accent)] text-[var(--accent)]'
                                    : 'text-[var(--text-muted)]'
                                }`}
                              />
                            </button>
                          );
                        })
                      )}
                    </div>
                  </motion.div>
                )}

                {isMorning && step === 2 && (
                  <motion.div
                    key="m-2"
                    initial={{opacity: 0, x: 12}}
                    animate={{opacity: 1, x: 0}}
                    exit={{opacity: 0, x: -12}}
                    transition={{duration: 0.18}}
                    className="space-y-4"
                  >
                    <button
                      type="button"
                      onClick={() => setHydrationKickoff((v) => !v)}
                      className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left transition-colors ${
                        hydrationKickoff
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-hairline)]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Droplets className="h-5 w-5 text-[var(--accent)]" />
                        <div>
                          <p className="text-sm font-semibold text-[var(--text-primary)]">
                            Log morning hydration (+350 ml)
                          </p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            Starts your Vitality pacing right away
                          </p>
                        </div>
                      </div>
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                          hydrationKickoff
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                            : 'border-[var(--border-strong)]'
                        }`}
                      >
                        {hydrationKickoff && <Check className="h-3.5 w-3.5" />}
                      </span>
                    </button>

                    <div className="rounded-2xl bg-[var(--bg-subtle)] p-4 text-xs text-[var(--text-secondary)]">
                      <p className="font-semibold text-[var(--text-primary)]">Ready for takeoff</p>
                      <p className="mt-1">
                        {selectedPriorityIds.length > 0
                          ? `${selectedPriorityIds.length} pinned priorities will lead your Dashboard and Zen Focus queue.`
                          : 'Your open priority queue is ready whenever you start focusing.'}
                      </p>
                    </div>
                  </motion.div>
                )}

                {!isMorning && step === 0 && (
                  <motion.div
                    key="e-0"
                    initial={{opacity: 0, x: 12}}
                    animate={{opacity: 1, x: 0}}
                    exit={{opacity: 0, x: -12}}
                    transition={{duration: 0.18}}
                    className="space-y-4"
                  >
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-2xl bg-[var(--bg-subtle)] p-4 text-center">
                        <p className="text-xs text-[var(--text-muted)]">Tasks Done</p>
                        <OdometerNumber
                          value={completedTodayCount}
                          className="mt-1 text-2xl font-bold text-[var(--text-primary)]"
                        />
                      </div>
                      <div className="rounded-2xl bg-[var(--bg-subtle)] p-4 text-center">
                        <p className="text-xs text-[var(--text-muted)]">Habits Kept</p>
                        <OdometerNumber
                          value={habitsDoneToday}
                          className="mt-1 text-2xl font-bold text-[var(--accent)]"
                        />
                      </div>
                      <div className="rounded-2xl bg-[var(--bg-subtle)] p-4 text-center">
                        <p className="text-xs text-[var(--text-muted)]">XP Earned</p>
                        <OdometerNumber
                          value={data.progression.dailyXpEarned}
                          className="mt-1 text-2xl font-bold text-[var(--success)]"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-hairline)] p-4 text-xs text-[var(--text-secondary)]">
                      <Flame className="h-5 w-5 shrink-0 text-[var(--accent)]" />
                      <p>
                        Longest active streak:{' '}
                        <strong className="font-mono-tabular text-[var(--text-primary)]">
                          {Math.max(0, ...data.habits.map((h) => h.streak))} days
                        </strong>{' '}
                        · Coins in vault:{' '}
                        <strong className="font-mono-tabular text-[var(--text-primary)]">
                          {data.economy.coins}
                        </strong>
                      </p>
                    </div>
                  </motion.div>
                )}

                {!isMorning && step === 1 && (
                  <motion.div
                    key="e-1"
                    initial={{opacity: 0, x: 12}}
                    animate={{opacity: 1, x: 0}}
                    exit={{opacity: 0, x: -12}}
                    transition={{duration: 0.18}}
                    className="space-y-4"
                  >
                    <div>
                      <p className="text-xs font-medium text-[var(--text-secondary)]">
                        How did today feel?
                      </p>
                      <div className="mt-2 grid grid-cols-5 gap-2">
                        {([1, 2, 3, 4, 5] as MoodEntry['score'][]).map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setMoodScore(s)}
                            className={`rounded-xl border py-2.5 font-mono-tabular text-xs font-semibold transition-colors ${
                              moodScore === s
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                                : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {s}/5
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                        <span>Evening Energy</span>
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
                      rows={3}
                      value={reflectionNote}
                      onChange={(e) => setReflectionNote(e.target.value)}
                      placeholder="One win or quiet lesson from today (stays private on this device)..."
                      className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
                    />
                  </motion.div>
                )}

                {!isMorning && step === 2 && (
                  <motion.div
                    key="e-2"
                    initial={{opacity: 0, x: 12}}
                    animate={{opacity: 1, x: 0}}
                    exit={{opacity: 0, x: -12}}
                    transition={{duration: 0.18}}
                    className="space-y-4"
                  >
                    <div className="rounded-2xl bg-[var(--bg-subtle)] p-5">
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {unfinishedTodayCount > 0 && !rolledOver
                          ? `${unfinishedTodayCount} unfinished task${unfinishedTodayCount > 1 ? 's' : ''} left for today`
                          : 'Tomorrow is cleanly organized'}
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        {unfinishedTodayCount > 0 && !rolledOver
                          ? 'Move remaining open items gently to tomorrow so you can close today with zero clutter.'
                          : 'You have zero overdue carryover waiting tonight.'}
                      </p>

                      {unfinishedTodayCount > 0 && !rolledOver && (
                        <button
                          type="button"
                          onClick={() => {
                            rolloverUnfinishedTasks();
                            setRolledOver(true);
                          }}
                          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)]"
                        >
                          Move {unfinishedTodayCount} to Tomorrow
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Footer Actions */}
            <div className="mt-6 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
              {step > 0 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  className="rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Back
                </button>
              ) : (
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Skip for now
                </button>
              )}

              {step < 2 ? (
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playTap();
                    setStep((s) => Math.min(2, s + 1));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-fg)]"
                >
                  Continue <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : isMorning ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => finishMorningBrief(false)}
                    className="rounded-xl border border-[var(--border-hairline)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                  >
                    Enter Workspace
                  </button>
                  <button
                    type="button"
                    onClick={() => finishMorningBrief(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-fg)]"
                  >
                    <Maximize2 className="h-3.5 w-3.5" /> Launch Zen Focus
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={finishEveningWindDown}
                  className="rounded-xl bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-fg)]"
                >
                  Close Day Calmly
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
