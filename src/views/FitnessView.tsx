import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Minus,
  Play,
  Plus,
  Timer,
  X,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {AnimatedProgressRing} from '../components/KineticPrimitives';
import {LuminousSurface} from '../components/LuminousSurface';

function formatSecs(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export const FitnessView: React.FC = () => {
  const {
    data,
    startWorkoutDay,
    setWorkoutExerciseIndex,
    logWorkoutSet,
    clearWorkoutRest,
    completeWorkout,
    abandonWorkout,
    loadStarterFitnessSplit,
  } = useLivoxy();

  const [now, setNow] = useState(Date.now());
  const [weightKg, setWeightKg] = useState(24);
  const [reps, setReps] = useState(10);
  const [rpe, setRpe] = useState(8);
  const [showAbandonConfirm, setShowAbandonConfirm] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(false);

  const aw = data.activeWorkout;
  const currentEx = aw ? aw.exercises[aw.currentExerciseIndex] : null;

  useEffect(() => {
    if (!aw) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [aw]);

  useEffect(() => {
    if (currentEx) {
      setWeightKg(currentEx.suggestedWeightKg);
      setReps(currentEx.targetReps);
      setRpe(8);
    }
  }, [currentEx?.id]);

  // ==================== ACTIVE WORKOUT PLAYER (UX-P1-2 Certified Pattern) ====================
  if (aw && currentEx) {
    const loggedForEx = aw.loggedSets[currentEx.id] ?? [];
    const elapsedSecs = Math.floor((now - aw.startedAt) / 1000);
    const restRemaining = aw.restEndsAt ? Math.max(0, Math.ceil((aw.restEndsAt - now) / 1000)) : 0;
    const totalLoggedSets = Object.values(aw.loggedSets).flat().length;

    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium text-[var(--accent)]">
              Active Workout Player · Exercise {aw.currentExerciseIndex + 1} of {aw.exercises.length}
            </p>
            <h1 className="mt-0.5 text-2xl font-bold text-[var(--text-primary)]">{aw.title}</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
              {formatSecs(elapsedSecs)}
            </span>
            <button
              onClick={() => setShowAbandonConfirm(true)}
              className="rounded-xl border border-[var(--border-hairline)] px-3.5 py-2 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--danger)] hover:text-[var(--danger)]"
            >
              Cancel Workout
            </button>
            <button
              onClick={() => setShowCompleteModal(true)}
              className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)]"
            >
              Finish ({totalLoggedSets} sets)
            </button>
          </div>
        </div>

        {/* Rest Countdown Banner when active */}
        <AnimatePresence>
          {restRemaining > 0 && (
            <motion.div
              initial={{opacity: 0, y: -8}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0, y: -8}}
              className="livoxy-surface flex items-center justify-between gap-4 rounded-2xl p-4 border-[var(--accent-border)]"
            >
              <div className="flex items-center gap-3">
                <AnimatedProgressRing
                  progress={restRemaining / Math.max(1, currentEx.restSeconds)}
                  size={52}
                  strokeWidth={5}
                  label={`${restRemaining}s`}
                />
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">Rest Recovery Timer</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Target rest: {currentEx.restSeconds}s between working sets
                  </p>
                </div>
              </div>
              <button
                onClick={clearWorkoutRest}
                className="rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Skip Rest
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active Exercise Card */}
        <motion.section
          key={currentEx.id}
          initial={{opacity: 0, x: 18}}
          animate={{opacity: 1, x: 0}}
          transition={{duration: 0.2}}
          className="livoxy-surface rounded-2xl p-6 space-y-6"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs text-[var(--text-muted)]">{currentEx.muscleGroup}</p>
              <h2 className="mt-1 text-xl font-bold text-[var(--text-primary)]">{currentEx.name}</h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Target: <span className="font-mono-tabular font-semibold">{currentEx.targetSets} sets × {currentEx.targetReps} reps</span> · Rest{' '}
                <span className="font-mono-tabular">{currentEx.restSeconds}s</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={aw.currentExerciseIndex === 0}
                onClick={() => setWorkoutExerciseIndex(aw.currentExerciseIndex - 1)}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[var(--text-primary)] disabled:opacity-35"
                aria-label="Previous exercise"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                disabled={aw.currentExerciseIndex === aw.exercises.length - 1}
                onClick={() => setWorkoutExerciseIndex(aw.currentExerciseIndex + 1)}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[var(--text-primary)] disabled:opacity-35"
                aria-label="Next exercise"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Tactile Weight, Reps, and RPE Controls */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-[var(--bg-subtle)] p-4">
              <p className="text-xs text-[var(--text-muted)]">Weight (kg)</p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <button
                  onClick={() => setWeightKg((w) => Math.max(0, w - 2.5))}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                  aria-label="Decrease weight"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="font-mono-tabular text-xl font-bold text-[var(--text-primary)]">
                  {weightKg}
                </span>
                <button
                  onClick={() => setWeightKg((w) => w + 2.5)}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                  aria-label="Increase weight"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-[var(--bg-subtle)] p-4">
              <p className="text-xs text-[var(--text-muted)]">Reps</p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <button
                  onClick={() => setReps((r) => Math.max(1, r - 1))}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                  aria-label="Decrease reps"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="font-mono-tabular text-xl font-bold text-[var(--text-primary)]">
                  {reps}
                </span>
                <button
                  onClick={() => setReps((r) => r + 1)}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                  aria-label="Increase reps"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-[var(--bg-subtle)] p-4">
              <p className="text-xs text-[var(--text-muted)]">Effort (RPE)</p>
              <div className="mt-2 flex items-center justify-between gap-1">
                {[6, 7, 8, 9, 10].map((level) => (
                  <button
                    key={level}
                    onClick={() => setRpe(level)}
                    className={`h-10 flex-1 rounded-lg font-mono-tabular text-xs font-semibold transition-colors ${
                      rpe === level
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-hairline)]'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            onClick={() => logWorkoutSet(currentEx.id, weightKg, reps, rpe)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-3 text-sm font-semibold text-[var(--accent-fg)] hover:opacity-95"
          >
            <Check className="h-4 w-4" /> Log Set #{loggedForEx.length + 1} & Start Rest
          </button>

          {/* Logged Sets Table */}
          {loggedForEx.length > 0 && (
            <div className="pt-2 border-t border-[var(--border-hairline)]">
              <p className="text-xs font-semibold text-[var(--text-secondary)] mb-2">
                Logged Sets ({loggedForEx.length}/{currentEx.targetSets})
              </p>
              <div className="divide-y divide-[var(--border-hairline)] text-sm">
                {loggedForEx.map((s) => (
                  <div key={s.setNumber} className="flex items-center justify-between py-2">
                    <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                      Set {s.setNumber}
                    </span>
                    <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                      {s.weightKg} kg × {s.reps} reps
                    </span>
                    <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                      RPE {s.rpe} {s.isPr ? '· New PR' : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.section>

        {/* Abandon Confirmation Modal (UX-P1-2) */}
        <AnimatePresence>
          {showAbandonConfirm && (
            <motion.div
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
              onClick={() => setShowAbandonConfirm(false)}
            >
              <motion.div
                initial={{scale: 0.95, opacity: 0}}
                animate={{scale: 1, opacity: 1}}
                exit={{scale: 0.95, opacity: 0}}
                className="livoxy-glass-float w-full max-w-sm rounded-[26px] p-6"
                onClick={(e) => e.stopPropagation()}
              >
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">Abandon Workout?</h3>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  Your active session will be finalized as abandoned and no Vitality XP will be awarded.
                </p>
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    onClick={() => setShowAbandonConfirm(false)}
                    className="rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-sm font-medium text-[var(--text-primary)]"
                  >
                    Keep Training
                  </button>
                  <button
                    onClick={() => {
                      setShowAbandonConfirm(false);
                      abandonWorkout();
                    }}
                    className="rounded-xl bg-[var(--danger)] px-4 py-2 text-sm font-semibold text-white"
                  >
                    Abandon
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Finish & Feedback Modal */}
        <AnimatePresence>
          {showCompleteModal && (
            <motion.div
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
              onClick={() => setShowCompleteModal(false)}
            >
              <motion.div
                initial={{scale: 0.95, opacity: 0}}
                animate={{scale: 1, opacity: 1}}
                exit={{scale: 0.95, opacity: 0}}
                className="livoxy-glass-float w-full max-w-sm rounded-[26px] p-6"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                    Rate Session Effort
                  </h3>
                  <button onClick={() => setShowCompleteModal(false)} className="p-1 text-[var(--text-muted)]">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Adaptive Double Progression adjusts next week’s load based on your feedback.
                </p>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {(['easy', 'optimal', 'hard'] as const).map((fb) => (
                    <button
                      key={fb}
                      onClick={() => {
                        setShowCompleteModal(false);
                        completeWorkout(fb);
                      }}
                      className="rounded-xl border border-[var(--border-hairline)] py-3 text-sm font-semibold capitalize text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      {fb}
                    </button>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // ==================== FITNESS PROGRAM DASHBOARD ====================
  const totalVolume = data.completedWorkouts.reduce((sum, w) => sum + w.totalVolumeKg, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Adaptive Fitness</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            30-day strength program with live RPE set logging, automatic PR tracking, and Vitality XP.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)]">
          <span>
            Sessions: <strong className="font-mono-tabular text-[var(--text-primary)]">{data.completedWorkouts.length}</strong>
          </span>
          <span>·</span>
          <span>
            Volume: <strong className="font-mono-tabular text-[var(--text-primary)]">{totalVolume.toLocaleString()} kg</strong>
          </span>
        </div>
      </div>

      {/* Program Split Cards */}
      {data.fitnessProgram.length === 0 ? (
        <LuminousSurface as="section" className="py-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Dumbbell className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-lg font-semibold text-[var(--text-primary)]">
            No workout plan set up yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
            Your training log starts completely clean. Add our ready-to-go 3-day balanced strength split anytime to begin logging sets, rest timers, and personal records.
          </p>
          <button
            type="button"
            onClick={() => loadStarterFitnessSplit()}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-fg)] transition-opacity hover:opacity-95"
          >
            <Plus className="h-4 w-4" /> Add Starter 3-Day Split
          </button>
        </LuminousSurface>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {data.fitnessProgram.map((day) => {
            const isNext = day.dayNumber === data.currentProgramDay;
            return (
              <LuminousSurface
                as="section"
                key={day.dayNumber}
                className={`flex flex-col justify-between gap-4 ${
                  isNext ? 'ring-1 ring-[var(--accent)]/60' : ''
                }`}
              >
                <div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Day {day.dayNumber} · {day.estimatedMinutes} min {isNext ? '· Recommended Next' : ''}
                  </p>
                  <h2 className="mt-1 text-base font-semibold text-[var(--text-primary)]">{day.title}</h2>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{day.focus}</p>

                  <ul className="mt-4 space-y-1.5 text-xs text-[var(--text-secondary)]">
                    {day.exercises.map((ex) => (
                      <li key={ex.id} className="flex items-center justify-between">
                        <span className="truncate pr-2">{ex.name}</span>
                        <span className="font-mono-tabular text-[var(--text-muted)] shrink-0">
                          {ex.targetSets}×{ex.targetReps}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  onClick={() => startWorkoutDay(day.dayNumber)}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-colors ${
                    isNext
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                  }`}
                >
                  <Play className="h-4 w-4" /> Start Workout
                </button>
              </LuminousSurface>
            );
          })}
        </div>
      )}

      {/* PR Ledger & Workout History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <LuminousSurface as="section">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
            <Award className="h-4 w-4 text-[var(--accent)]" /> Personal Records (Est. 1RM)
          </h2>
          {data.personalRecords.length === 0 ? (
            <div className="rounded-xl bg-[var(--bg-subtle)]/55 mt-3 px-4 py-6 text-center text-xs text-[var(--text-muted)]">
              Log your first working sets to track estimated 1RM milestones automatically.
            </div>
          ) : (
            <div className="mt-3 divide-y divide-[var(--border-hairline)]">
              {data.personalRecords.map((pr) => (
                <div key={pr.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-[var(--text-primary)]">{pr.exerciseName}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {pr.weightKg} kg × {pr.reps} reps · {new Date(pr.achievedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="font-mono-tabular font-semibold text-[var(--accent)]">
                    {pr.estimated1RmKg} kg
                  </span>
                </div>
              ))}
            </div>
          )}
        </LuminousSurface>

        <LuminousSurface as="section">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
            <Timer className="h-4 w-4 text-[var(--accent)]" /> Recent Completed Sessions
          </h2>
          {data.completedWorkouts.length === 0 ? (
            <div className="rounded-xl bg-[var(--bg-subtle)]/55 mt-3 px-4 py-6 text-center text-xs text-[var(--text-muted)]">
              Completed workouts and total volume lifted will appear here.
            </div>
          ) : (
            <div className="mt-3 divide-y divide-[var(--border-hairline)]">
              {data.completedWorkouts.map((w) => (
                <div key={w.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-[var(--text-primary)] flex items-center gap-2">
                      <Dumbbell className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                      {w.title}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {w.totalWorkingSets} sets · {Math.round(w.durationSeconds / 60)}m · feedback: {w.feedback}
                    </p>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)]">
                    {w.totalVolumeKg.toLocaleString()} kg
                  </span>
                </div>
              ))}
            </div>
          )}
        </LuminousSurface>
      </div>
    </div>
  );
};
