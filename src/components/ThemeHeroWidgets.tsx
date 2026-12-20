import React, {useEffect, useMemo, useState} from 'react';
import {motion} from 'motion/react';
import {
  Command,
  Compass,
  Flame,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Wind,
  Zap,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {getSearchShortcutLabel} from '../hooks/useGlobalSearchShortcut';
import {generateDeterministicPlan} from '../engines/intelligenceEngine';
import {todayIsoDate} from '../engines/progressionEngine';

const BREATH_PHASES = [
  {label: 'Inhale', seconds: 4, scale: 1.22},
  {label: 'Hold', seconds: 4, scale: 1.22},
  {label: 'Exhale', seconds: 4, scale: 0.78},
  {label: 'Rest', seconds: 4, scale: 0.78},
] as const;

/**
 * Renders the unique signature interactive widget belonging to the currently active theme.
 * Designed to sit cleanly over the high-res hero scrim with high-contrast dark frosted glass.
 */
export const ThemeSignatureWidget: React.FC = () => {
  const {
    data,
    preferences,
    setActiveRoute,
    openAndFocusSearch,
    setZenFocusOpen,
    startStudyTimer,
    sendAiMessage,
  } = useLivoxy();

  const searchShortcutLabel = getSearchShortcutLabel();
  const today = todayIsoDate();

  // Still theme: interactive 4-4-4-4 box breathing timer
  const [breathingActive, setBreathingActive] = useState(false);
  const [breathTick, setBreathTick] = useState(0);

  useEffect(() => {
    if (!breathingActive || preferences.preset !== 'still') return;
    const id = window.setInterval(() => {
      setBreathTick((t) => (t + 1) % 16);
    }, 1000);
    return () => window.clearInterval(id);
  }, [breathingActive, preferences.preset]);

  const breathPhaseIndex = Math.floor(breathTick / 4);
  const breathPhase = BREATH_PHASES[breathPhaseIndex];
  const breathRemaining = 4 - (breathTick % 4);

  // Balance theme: live capacity balance metrics
  const planPreview = useMemo(
    () => generateDeterministicPlan(preferences.dailyCapacityMinutes, data.tasks),
    [preferences.dailyCapacityMinutes, data.tasks],
  );

  // Ascend theme: velocity & streak sprint stats
  const bestActiveStreak = useMemo(
    () => Math.max(0, ...data.habits.map((h) => h.streak)),
    [data.habits],
  );
  const dailyXpPct = Math.min(
    100,
    Math.round((data.progression.dailyXpEarned / Math.max(1, data.progression.dailyXpCap)) * 100),
  );
  const doneHabitsToday = useMemo(
    () => data.habits.filter((h) => h.completedDates.includes(today)).length,
    [data.habits, today],
  );

  // Noir theme: live study session countdown readout
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!data.activeStudyTimer || !data.activeStudyTimer.isRunning) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [data.activeStudyTimer]);

  const activeFocusRemaining = useMemo(() => {
    const t = data.activeStudyTimer;
    if (!t) return null;
    const elapsed =
      t.accumulatedSeconds + (t.isRunning ? Math.max(0, Math.floor((nowMs - t.startedAt) / 1000)) : 0);
    const left = Math.max(0, t.targetMinutes * 60 - elapsed);
    const m = String(Math.floor(left / 60)).padStart(2, '0');
    const s = String(left % 60).padStart(2, '0');
    return `${m}:${s}`;
  }, [data.activeStudyTimer, nowMs]);

  const launchPowerSprint = () => {
    const subject = data.studySubjects[0];
    if (subject) {
      startStudyTimer(subject.id, 25);
    }
    setZenFocusOpen(true);
  };

  // Still theme: track completed cycles cleanly
  const [breathCycles, setBreathCycles] = useState(0);
  useEffect(() => {
    if (!breathingActive || preferences.preset !== 'still') return;
    if (breathTick === 15) {
      setBreathCycles((c) => c + 1);
    }
  }, [breathTick, breathingActive, preferences.preset]);

  // ==================== 1. BALANCE: DUAL-ARC DAY BALANCE DIAL ====================
  if (preferences.preset === 'balance') {
    const workRatio = Math.min(
      1,
      Math.max(0, planPreview.allocatedMinutes / Math.max(1, planPreview.totalCapacityMinutes)),
    );
    const workPct = Math.round(workRatio * 100);
    const restPct = Math.max(0, 100 - workPct);
    const radius = 26;
    const circ = 2 * Math.PI * radius;
    const workLen = circ * workRatio;
    const restLen = Math.max(0, circ - workLen - 4);

    return (
      <div className="relative overflow-hidden rounded-2xl border border-sky-200/20 bg-slate-950/60 p-3.5 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_18px_38px_-14px_rgba(3,12,32,0.65)] backdrop-blur-2xl sm:p-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-sky-400/20 blur-2xl"
        />

        <div className="relative flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="h-3.5 w-3.5 text-sky-300" />
            <span className="text-xs font-semibold tracking-tight text-white/95">Day Balance</span>
          </div>
          <span className="font-mono-tabular text-[11px] text-sky-200/90">
            {planPreview.totalCapacityMinutes}m window
          </span>
        </div>

        <div className="relative mt-3 flex items-center gap-3.5">
          {/* Sculpted Radial Dual-Arc Gauge */}
          <div className="relative flex h-[64px] w-[64px] shrink-0 items-center justify-center">
            <svg width="64" height="64" viewBox="0 0 64 64" className="-rotate-90">
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="5"
              />
              {/* Protected rest arc */}
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke="rgba(52,211,153,0.85)"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={`${restLen} ${circ}`}
                strokeDashoffset={-(workLen + 2)}
              />
              {/* Active focus arc */}
              <motion.circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={circ}
                initial={false}
                animate={{strokeDashoffset: circ - workLen}}
                transition={{type: 'spring', stiffness: 120, damping: 20}}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono-tabular text-xs font-bold leading-none text-white">
                {workPct}%
              </span>
              <span className="mt-0.5 text-[8.5px] font-medium tracking-wide text-sky-200/80">
                focus
              </span>
            </div>
          </div>

          <div className="grid min-w-0 flex-1 grid-cols-1 gap-2">
            <div className="flex items-baseline justify-between gap-2 border-b border-white/10 pb-1.5">
              <span className="flex items-center gap-1.5 text-[11px] text-white/70">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                Planned Focus
              </span>
              <span className="font-mono-tabular text-sm font-bold text-white">
                {planPreview.allocatedMinutes}m
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[11px] text-white/70">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Protected Rest
              </span>
              <span className="font-mono-tabular text-sm font-bold text-emerald-300">
                {planPreview.bufferMinutes}m · {restPct}%
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveRoute('ai');
            void sendAiMessage('Replan my day with 90 minutes free');
          }}
          className="relative mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-sky-500/90 px-3 text-xs font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32)] transition-colors hover:bg-sky-400"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Smart Replan
        </button>
      </div>
    );
  }

  // ==================== 2. STILL: LOTUS RIPPLE 4-4-4-4 BREATHING ====================
  if (preferences.preset === 'still') {
    const phaseProgress = ((breathTick % 4) + 1) / 4;
    const ringRadius = 25;
    const ringCirc = 2 * Math.PI * ringRadius;
    const dashOffset = breathingActive ? ringCirc * (1 - phaseProgress) : ringCirc * 0.75;

    return (
      <div className="relative overflow-hidden rounded-2xl border border-teal-200/20 bg-teal-950/60 p-3.5 text-white shadow-[inset_0_1px_0_rgba(153,246,228,0.22),0_18px_38px_-14px_rgba(2,22,20,0.68)] backdrop-blur-2xl sm:p-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-teal-300/18 blur-2xl"
        />

        <div className="relative flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wind className="h-3.5 w-3.5 text-teal-300" />
            <span className="text-xs font-semibold text-white/95">Calm Breathing</span>
          </div>
          <span className="font-mono-tabular text-[11px] text-teal-200/85">
            {breathCycles > 0 ? `Cycle ${breathCycles + 1}` : '4 · 4 · 4 · 4s'}
          </span>
        </div>

        <div className="relative mt-3 flex items-center gap-3.5">
          {/* Concentric Water-Ripple Lotus Indicator */}
          <div className="relative flex h-[62px] w-[62px] shrink-0 items-center justify-center">
            <motion.div
              animate={{
                scale: breathingActive ? breathPhase.scale * 1.08 : 0.94,
                opacity: breathingActive ? 0.42 : 0.2,
              }}
              transition={{duration: 1.25, ease: 'easeInOut'}}
              className="absolute inset-0 rounded-full border border-teal-200/45 bg-teal-300/10"
            />
            <motion.div
              animate={{
                scale: breathingActive ? breathPhase.scale * 0.92 : 0.88,
                opacity: breathingActive ? 0.72 : 0.35,
              }}
              transition={{duration: 1.05, ease: 'easeInOut'}}
              className="absolute inset-2 rounded-full bg-teal-300/18"
            />
            <svg width="62" height="62" viewBox="0 0 62 62" className="relative -rotate-90">
              <circle
                cx="31"
                cy="31"
                r={ringRadius}
                fill="none"
                stroke="rgba(153,246,228,0.16)"
                strokeWidth="3"
              />
              <motion.circle
                cx="31"
                cy="31"
                r={ringRadius}
                fill="none"
                stroke="#5eead4"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                animate={{strokeDashoffset: dashOffset}}
                transition={{duration: 0.95, ease: 'linear'}}
              />
            </svg>
            <span className="absolute font-mono-tabular text-xs font-bold text-white">
              {breathingActive ? `${breathRemaining}s` : '4s'}
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <p className="font-display text-base font-semibold text-white">
              {breathingActive ? breathPhase.label : 'Ready to pause'}
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-teal-100/75">
              {breathingActive
                ? 'Settle your shoulders with each ripple.'
                : 'A calm 60-second reset between sessions.'}
            </p>
            {/* 4-phase cadence bar */}
            <div className="mt-2 flex items-center gap-1">
              {BREATH_PHASES.map((phase, idx) => (
                <div
                  key={phase.label}
                  className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                    breathingActive && idx === breathPhaseIndex
                      ? 'bg-teal-300'
                      : breathingActive && idx < breathPhaseIndex
                        ? 'bg-teal-300/45'
                        : 'bg-white/15'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="relative mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setBreathingActive((b) => !b)}
            className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-400/90 px-3 text-xs font-semibold text-teal-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] transition-colors hover:bg-teal-300"
          >
            {breathingActive ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {breathingActive ? 'Pause' : 'Start Cycle'}
          </button>
          {(breathingActive || breathTick > 0) && (
            <button
              type="button"
              onClick={() => {
                setBreathingActive(false);
                setBreathTick(0);
                setBreathCycles(0);
              }}
              aria-label="Reset breathing timer"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/12 text-white/85 transition-colors hover:bg-white/22"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // ==================== 3. ASCEND: SEGMENTED MOMENTUM SPRINT ====================
  if (preferences.preset === 'ascend') {
    const totalSegments = 12;
    const filledSegments = Math.max(1, Math.round((dailyXpPct / 100) * totalSegments));

    return (
      <div className="relative overflow-hidden rounded-2xl border border-amber-200/22 bg-amber-950/62 p-3.5 text-white shadow-[inset_0_1px_0_rgba(253,230,138,0.26),0_18px_38px_-14px_rgba(26,11,2,0.68)] backdrop-blur-2xl sm:p-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-amber-400/24 blur-2xl"
        />

        <div className="relative flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Zap className="h-3.5 w-3.5 text-amber-300" />
            <span className="text-xs font-semibold tracking-tight text-white/95">
              Momentum Sprint
            </span>
          </div>
          <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-medium text-amber-200">
            <Flame className="h-3.5 w-3.5" />
            {bestActiveStreak}d streak
          </span>
        </div>

        <div className="relative mt-2.5 flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] text-amber-100/70">Daily Energy Pace</p>
            <p className="font-mono-tabular text-2xl font-bold leading-none tracking-tight text-white">
              {dailyXpPct}%
            </p>
          </div>
          <p className="font-mono-tabular text-[11px] text-amber-200/90">
            {doneHabitsToday}/{data.habits.length} habits done
          </p>
        </div>

        {/* 12-Tick Precision Golden Velocity Meter */}
        <div className="relative mt-3 flex items-center gap-1">
          {Array.from({length: totalSegments}, (_, i) => {
            const active = i < filledSegments;
            const peak = active && i === filledSegments - 1;
            return (
              <motion.span
                key={i}
                initial={false}
                animate={{
                  scaleY: active ? (peak ? 1.15 : 1) : 0.72,
                  opacity: active ? 1 : 0.28,
                }}
                transition={{type: 'spring', stiffness: 260, damping: 22, delay: i * 0.015}}
                className={`h-2.5 flex-1 rounded-[3px] ${
                  active
                    ? 'bg-gradient-to-t from-amber-500 to-yellow-300 shadow-[0_0_8px_rgba(251,191,36,0.45)]'
                    : 'bg-white/25'
                }`}
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={launchPowerSprint}
          className="relative mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-3 text-xs font-semibold text-amber-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] transition-opacity hover:opacity-95"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          Launch 25m Power Sprint
        </button>
      </div>
    );
  }

  // ==================== 4. NOIR: SMOKED-TITANIUM DEEP-WORK DECK ====================
  return (
    <div className="relative overflow-hidden rounded-2xl border border-violet-200/20 bg-zinc-950/70 p-3.5 text-white shadow-[inset_0_1px_0_rgba(221,214,254,0.24),0_18px_38px_-14px_rgba(8,4,22,0.72)] backdrop-blur-2xl sm:p-4">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-violet-500/22 blur-2xl"
      />
      {/* Subtle architectural horizon arc */}
      <svg
        aria-hidden="true"
        viewBox="0 0 260 64"
        className="pointer-events-none absolute bottom-0 right-0 h-14 w-48 opacity-25"
        fill="none"
      >
        <path
          d="M10 62 Q130 6 250 62"
          stroke="url(#noirHorizon)"
          strokeWidth="1.2"
        />
        <path
          d="M42 62 Q130 22 218 62"
          stroke="url(#noirHorizon)"
          strokeWidth="0.9"
        />
        <defs>
          <linearGradient id="noirHorizon" x1="0" y1="0" x2="260" y2="0" gradientUnits="userSpaceOnUse">
            <stop stopColor="#8b5cf6" stopOpacity="0" />
            <stop offset="0.5" stopColor="#c4b5fd" stopOpacity="0.9" />
            <stop offset="1" stopColor="#8b5cf6" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>

      <div className="relative flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-tight text-white/95">Deep-Work Deck</span>
        <span className="font-mono-tabular text-[11px] font-medium text-violet-300">
          {activeFocusRemaining ? `Active · ${activeFocusRemaining}` : 'Ready'}
        </span>
      </div>

      <div className="relative mt-2.5 flex items-baseline justify-between gap-3">
        <p className="font-mono-tabular text-2xl font-bold leading-none tracking-tight text-white">
          {activeFocusRemaining || '25:00'}
        </p>
        <p className="truncate text-[11px] text-violet-200/75">
          {data.activeStudyTimer ? data.activeStudyTimer.subjectName : 'Next focus block'}
        </p>
      </div>

      <p className="relative mt-2 text-xs leading-relaxed text-white/70">
        {data.activeStudyTimer
          ? 'Step into full-screen Zen whenever you want zero distractions.'
          : 'Quiet obsidian studio primed for uninterrupted depth.'}
      </p>

      <div className="relative mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setZenFocusOpen(true)}
          className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-violet-500 px-3 text-xs font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] transition-colors hover:bg-violet-400"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          Zen Focus
        </button>
        <button
          type="button"
          onClick={openAndFocusSearch}
          aria-keyshortcuts="Meta+K Control+K"
          className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-medium text-white transition-colors hover:bg-white/20"
        >
          <Command className="h-3.5 w-3.5" />
          {searchShortcutLabel}
        </button>
      </div>
    </div>
  );
};
