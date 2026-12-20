import React, {useEffect, useMemo, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  ArrowUpRight,
  BookOpen,
  Droplets,
  Dumbbell,
  Maximize2,
  Pause,
  Play,
  SlidersHorizontal,
  VolumeX,
  X,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {resolveSoundscapeId, SOUNDSCAPE_META} from '../engines/audioEngine';
import {getFocusModePreset, getMotionProfileSpec} from '../engines/themeEngine';

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Dynamic Island / One UI Now Bar:
 * Centered floating Liquid Glass capsule that morphs smoothly between compact status
 * and expanded quick controls for active Study Focus timers, Workouts, Focus Modes, and Soundscapes.
 */
export const LiveSessionDock: React.FC = () => {
  const {
    data,
    preferences,
    activeRoute,
    setActiveRoute,
    setZenFocusOpen,
    setControlCenterOpen,
    togglePauseStudyTimer,
    toggleSoundscape,
    applyFocusMode,
    logHydration,
    pushToast,
  } = useLivoxy();
  const [now, setNow] = useState(Date.now());
  const [expanded, setExpanded] = useState(false);

  const activeFocusMode = getFocusModePreset(preferences.focusMode);
  const motionSpec = useMemo(
    () => getMotionProfileSpec(preferences.motionProfile),
    [preferences.motionProfile],
  );

  const showStudy = Boolean(data.activeStudyTimer && activeRoute !== 'study');
  const showWorkout = Boolean(data.activeWorkout && activeRoute !== 'fitness');
  const showFocusMode = Boolean(activeFocusMode);
  const showSoundscape = Boolean(preferences.soundscapeEnabled);

  const hasAnyLive = showStudy || showWorkout || showFocusMode || showSoundscape;

  useEffect(() => {
    if (!showStudy && !showWorkout) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [showStudy, showWorkout]);

  const studyElapsed = data.activeStudyTimer
    ? data.activeStudyTimer.accumulatedSeconds +
      (data.activeStudyTimer.isRunning ? Math.floor((now - data.activeStudyTimer.startedAt) / 1000) : 0)
    : 0;
  const studyTargetSec = data.activeStudyTimer ? Math.max(1, data.activeStudyTimer.targetMinutes * 60) : 1;
  const studyProgress = Math.min(1, studyElapsed / studyTargetSec);

  const workoutElapsed = data.activeWorkout
    ? Math.floor((now - data.activeWorkout.startedAt) / 1000)
    : 0;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[74px] z-30 flex justify-center px-4 md:bottom-5">
      <AnimatePresence>
        {hasAnyLive && (
          <motion.div
            layout
            initial={{opacity: 0, y: 18, scale: 0.9}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: 18, scale: 0.9}}
            transition={motionSpec.spring}
            className="livoxy-glass-float pointer-events-auto w-auto max-w-[min(94vw,420px)] overflow-hidden rounded-[26px]"
          >
            {/* Compact Dynamic Island / Now Bar Capsule */}
            <div className="flex items-center gap-2.5 px-3.5 py-2">
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
                className="flex min-w-0 items-center gap-2.5 text-left"
              >
                {showStudy && data.activeStudyTimer ? (
                  <>
                    <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)]">
                      <svg className="absolute inset-0 h-8 w-8 -rotate-90" viewBox="0 0 32 32">
                        <circle
                          cx="16"
                          cy="16"
                          r="13"
                          fill="none"
                          stroke="var(--border-hairline)"
                          strokeWidth="2.5"
                        />
                        <circle
                          cx="16"
                          cy="16"
                          r="13"
                          fill="none"
                          stroke="var(--accent)"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeDasharray={2 * Math.PI * 13}
                          strokeDashoffset={2 * Math.PI * 13 * (1 - studyProgress)}
                        />
                      </svg>
                      <BookOpen className="h-3.5 w-3.5 text-[var(--accent)]" />
                    </span>
                    <div className="min-w-0 pr-1">
                      <p className="max-w-[140px] truncate text-xs font-semibold text-[var(--text-primary)]">
                        {data.activeStudyTimer.subjectName}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                        {formatSeconds(studyElapsed)} / {data.activeStudyTimer.targetMinutes}:00
                      </p>
                    </div>
                  </>
                ) : showWorkout && data.activeWorkout ? (
                  <>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                      <Dumbbell className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 pr-1">
                      <p className="max-w-[140px] truncate text-xs font-semibold text-[var(--text-primary)]">
                        {data.activeWorkout.title}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                        Workout · {formatSeconds(workoutElapsed)}
                      </p>
                    </div>
                  </>
                ) : showFocusMode && activeFocusMode ? (
                  <>
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                      style={{backgroundColor: activeFocusMode.accentHex}}
                    >
                      {showSoundscape ? (
                        <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
                          <span className="livoxy-eq-bar h-3 w-[2px] rounded-full bg-white" />
                          <span
                            className="livoxy-eq-bar h-2 w-[2px] rounded-full bg-white"
                            style={{animationDelay: '0.2s'}}
                          />
                          <span
                            className="livoxy-eq-bar h-2.5 w-[2px] rounded-full bg-white"
                            style={{animationDelay: '0.4s'}}
                          />
                        </span>
                      ) : (
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0 pr-1">
                      <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {activeFocusMode.name}
                      </p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">
                        {showSoundscape
                          ? SOUNDSCAPE_META[resolveSoundscapeId(preferences.soundscapeId, preferences.preset)].title
                          : 'Focus Mode active'}
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                      <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
                        <span className="livoxy-eq-bar h-3 w-[2px] rounded-full bg-current" />
                        <span
                          className="livoxy-eq-bar h-2 w-[2px] rounded-full bg-current"
                          style={{animationDelay: '0.18s'}}
                        />
                        <span
                          className="livoxy-eq-bar h-2.5 w-[2px] rounded-full bg-current"
                          style={{animationDelay: '0.36s'}}
                        />
                      </span>
                    </span>
                    <div className="min-w-0 pr-1">
                      <p className="max-w-[140px] truncate text-xs font-semibold text-[var(--text-primary)]">
                        {SOUNDSCAPE_META[resolveSoundscapeId(preferences.soundscapeId, preferences.preset)].title}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">Ambience playing</p>
                    </div>
                  </>
                )}
              </button>

              <div className="flex shrink-0 items-center gap-1.5">
                {showStudy && data.activeStudyTimer && (
                  <button
                    type="button"
                    onClick={togglePauseStudyTimer}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                    aria-label={data.activeStudyTimer.isRunning ? 'Pause timer' : 'Resume timer'}
                  >
                    {data.activeStudyTimer.isRunning ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}

                {showSoundscape && (
                  <button
                    type="button"
                    onClick={toggleSoundscape}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                    aria-label="Mute soundscape"
                  >
                    <VolumeX className="h-3.5 w-3.5" />
                  </button>
                )}

                {showFocusMode && !showStudy && !showWorkout ? (
                  <button
                    type="button"
                    onClick={() => applyFocusMode('none')}
                    className="flex h-8 items-center gap-1 rounded-full bg-[var(--accent)] px-3 text-[11px] font-semibold text-[var(--accent-fg)] transition-opacity hover:opacity-90"
                    aria-label="Exit Focus Mode"
                  >
                    <X className="h-3 w-3" />
                    <span>Exit</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      showWorkout ? setActiveRoute('fitness') : setZenFocusOpen(true)
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] transition-opacity hover:opacity-90"
                    aria-label={showWorkout ? 'Return to workout' : 'Open Zen Focus'}
                  >
                    {showWorkout ? (
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Expanded Now Bar Live Activity Controls */}
            <AnimatePresence>
              {expanded && (
                <motion.div
                  initial={{height: 0, opacity: 0}}
                  animate={{height: 'auto', opacity: 1}}
                  exit={{height: 0, opacity: 0}}
                  transition={{duration: 0.18}}
                  className="border-t border-[var(--border-hairline)] px-3.5 py-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    {showStudy && (
                      <button
                        type="button"
                        onClick={() => {
                          setExpanded(false);
                          setActiveRoute('study');
                        }}
                        className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                      >
                        Study Studio
                      </button>
                    )}
                    {showWorkout && (
                      <button
                        type="button"
                        onClick={() => {
                          setExpanded(false);
                          setActiveRoute('fitness');
                        }}
                        className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                      >
                        Workout Player
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        logHydration(250);
                        pushToast({title: '+250 ml water logged', tone: 'success'});
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                    >
                      <Droplets className="h-3 w-3 text-[var(--accent)]" />
                      +250 ml
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExpanded(false);
                        setControlCenterOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                    >
                      <SlidersHorizontal className="h-3 w-3" />
                      Controls
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExpanded(false);
                        setZenFocusOpen(true);
                      }}
                      className="rounded-full bg-[var(--accent-soft)] px-3 py-1.5 font-semibold text-[var(--accent)]"
                    >
                      Zen
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
