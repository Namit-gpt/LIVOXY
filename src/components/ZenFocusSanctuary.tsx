import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  Check,
  CheckCircle2,
  Headphones,
  Pause,
  Play,
  Square,
  Wind,
  X,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {THEME_ATMOSPHERES, THEME_PRESET_LIST} from '../data/themeAtmospheres';
import {audioEngine} from '../engines/audioEngine';
import {AnimatedProgressRing} from './KineticPrimitives';
import {LivingThemeShader} from './LivingThemeShader';
import {AmbienceStudioPopover} from './AmbienceStudioPopover';
import {OdometerNumber} from './KineticChoreography';

/**
 * Full-Bleed Zen Focus Sanctuary with Living Theme WebGL2 Shader,
 * procedural generative soundscapes, real-time circular Audio Visualizer Ring,
 * and oversized Focus Timer + Priority Queue.
 */
export const ZenFocusSanctuary: React.FC = () => {
  const {
    data,
    preferences,
    updatePreferences,
    zenFocusOpen,
    setZenFocusOpen,
    startStudyTimer,
    togglePauseStudyTimer,
    completeStudyTimer,
    cancelStudyTimer,
    toggleTask,
  } = useLivoxy();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [calmPulse, setCalmPulse] = useState(false);
  const [audioDrawerOpen, setAudioDrawerOpen] = useState(false);
  const visualizerCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const atmosphere = THEME_ATMOSPHERES[preferences.preset];
  const timer = data.activeStudyTimer;

  useEffect(() => {
    if (!zenFocusOpen || !timer?.isRunning) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [zenFocusOpen, timer?.isRunning]);

  // Real-time Circular Audio Visualizer Ring driven by Web Audio AnalyserNode
  useEffect(() => {
    if (!zenFocusOpen || !preferences.soundscapeEnabled || preferences.minimalAppearance) return;
    const canvas = visualizerCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bands = new Float32Array(28);
    let rafId = 0;

    const renderRing = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const hasAudio = audioEngine.sampleVisualizerBands(bands);
      const cx = w / 2;
      const cy = h / 2;
      const baseR = w * 0.415;
      const count = 36;

      ctx.save();
      const accentHex = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
      ctx.strokeStyle = accentHex || 'rgba(255, 255, 255, 0.52)';
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';

      const t = performance.now() * 0.0016;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
        const raw = hasAudio ? bands[i % bands.length] : 0;
        const gentleWave = Math.sin(t + i * 0.45) * 0.14 + 0.18;
        const amp = Math.min(1, raw * 1.15 + gentleWave * 0.4);
        const len = 4 + amp * 20;

        const x1 = cx + Math.cos(angle) * baseR;
        const y1 = cy + Math.sin(angle) * baseR;
        const x2 = cx + Math.cos(angle) * (baseR + len);
        const y2 = cy + Math.sin(angle) * (baseR + len);

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();

      rafId = window.requestAnimationFrame(renderRing);
    };

    rafId = window.requestAnimationFrame(renderRing);
    return () => window.cancelAnimationFrame(rafId);
  }, [zenFocusOpen, preferences.soundscapeEnabled, preferences.minimalAppearance]);

  const openTasks = useMemo(() => data.tasks.filter((t) => !t.completed), [data.tasks]);
  const topTask = openTasks[0] ?? null;

  const timerStats = useMemo(() => {
    if (!timer) {
      return {progress: 0, remainingLabel: '25:00', targetLabel: 'Select duration'};
    }
    const elapsed =
      timer.accumulatedSeconds +
      (timer.isRunning ? Math.max(0, Math.floor((nowMs - timer.startedAt) / 1000)) : 0);
    const total = Math.max(60, timer.targetMinutes * 60);
    const remaining = Math.max(0, total - elapsed);
    const mins = String(Math.floor(remaining / 60)).padStart(2, '0');
    const secs = String(remaining % 60).padStart(2, '0');
    return {
      progress: Math.min(1, elapsed / total),
      remainingLabel: `${mins}:${secs}`,
      targetLabel: timer.subjectName,
    };
  }, [nowMs, timer]);

  const startSession = (minutes: number) => {
    const firstSubject = data.studySubjects[0];
    audioEngine.playTap();
    startStudyTimer(
      firstSubject?.id ?? 'general_focus',
      minutes,
      firstSubject?.name ?? 'Deep Focus',
    );
    setNowMs(Date.now());
  };

  return (
    <AnimatePresence>
      {zenFocusOpen && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.24}}
          className="fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto text-white"
          style={{backgroundColor: '#05060a'}}
        >
          {/* Full-bleed High-Res Theme Artwork + Living WebGL2 Shader Veil */}
          <div
            className="pointer-events-none fixed inset-0"
            style={{backgroundImage: atmosphere.fallbackGradient}}
          >
            <img
              src={atmosphere.heroImage}
              alt={atmosphere.heroAlt}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-58"
            />
            <LivingThemeShader
              preset={preferences.preset}
              backdropMood={preferences.backdropMood}
              themeMode="dark"
              minimal={preferences.minimalAppearance}
              intensity={0.85}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'var(--hero-scrim, linear-gradient(180deg, rgba(6,10,20,0.72) 0%, rgba(6,10,20,0.52) 55%, rgba(6,10,20,0.84) 100%))',
              }}
            />
          </div>

          {/* Top Bar (Clean rgba translucent pills—no backdrop-blur over active WebGL) */}
          <div className="relative z-10 flex items-center justify-between gap-2 px-4 py-4 sm:px-10 sm:py-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="font-display text-base font-bold tracking-tight">LIVOXY</span>
              <span className="text-white/40">·</span>
              <span className="truncate text-xs text-white/75">Zen Focus · {atmosphere.name}</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden items-center gap-1 rounded-xl border border-white/15 bg-black/42 p-1 sm:flex">
                {THEME_PRESET_LIST.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => updatePreferences({preset: t.id})}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      preferences.preset === t.id
                        ? 'bg-white text-slate-950'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setAudioDrawerOpen((v) => !v)}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
                  preferences.soundscapeEnabled || audioDrawerOpen
                    ? 'border-white/40 bg-white/20 text-white'
                    : 'border-white/15 bg-black/42 text-white/85 hover:text-white'
                }`}
              >
                <Headphones className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Ambience</span>
              </button>

              <button
                type="button"
                onClick={() => setCalmPulse((p) => !p)}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
                  calmPulse
                    ? 'border-white/40 bg-white/20 text-white'
                    : 'border-white/15 bg-black/42 text-white/85 hover:text-white'
                }`}
              >
                <Wind className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Breath</span>
              </button>

              <button
                type="button"
                onClick={() => setZenFocusOpen(false)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/20 bg-black/48 px-3.5 text-xs font-semibold text-white hover:bg-white/15"
              >
                <X className="h-4 w-4" />
                Exit
              </button>
            </div>
          </div>

          {/* Centerpiece Focus Stage */}
          <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col items-center px-6 py-4 text-center">
            {calmPulse && (
              <motion.div
                animate={{scale: [0.92, 1.18, 0.92], opacity: [0.22, 0.5, 0.22]}}
                transition={{duration: 8, repeat: Infinity, ease: 'easeInOut'}}
                className="pointer-events-none absolute top-1/2 left-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/30 bg-white/10"
              />
            )}

            <div className="relative flex flex-col items-center">
              <div className="relative flex items-center justify-center rounded-full border border-white/15 bg-black/42 p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]">
                {/* Real-time Circular Audio Visualizer Ring */}
                {preferences.soundscapeEnabled && !preferences.minimalAppearance && (
                  <canvas
                    ref={visualizerCanvasRef}
                    width={310}
                    height={310}
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-1/2 h-[310px] w-[310px] -translate-x-1/2 -translate-y-1/2"
                  />
                )}

                <AnimatedProgressRing
                  progress={timerStats.progress}
                  size={212}
                  strokeWidth={8}
                  label=""
                  sublabel=""
                  lightText
                />
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <OdometerNumber
                    value={timerStats.remainingLabel}
                    formatLocale={false}
                    className="text-4xl font-bold tracking-tight text-white"
                  />
                  <span className="mt-1 max-w-[150px] truncate text-xs text-white/75">
                    {timerStats.targetLabel}
                  </span>
                </div>
              </div>

              {timer ? (
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={togglePauseStudyTimer}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-fg)] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] transition-opacity hover:opacity-95"
                  >
                    {timer.isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    {timer.isRunning ? 'Pause' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playChime();
                      completeStudyTimer();
                    }}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/14 px-4 text-sm font-medium text-white hover:bg-white/22"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Finish Session
                  </button>
                  <button
                    type="button"
                    onClick={cancelStudyTimer}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/15 bg-black/42 px-3.5 text-xs font-medium text-white/80 hover:text-white"
                  >
                    <Square className="h-3.5 w-3.5" />
                    Stop
                  </button>
                </div>
              ) : (
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                  {[15, 25, 45, 60].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => startSession(mins)}
                      className="min-h-11 rounded-xl border border-white/20 bg-[rgba(255,255,255,0.12)] px-4 font-mono-tabular text-sm font-semibold text-white hover:bg-white hover:text-slate-950 transition-colors"
                    >
                      {mins} min
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Collapsible Independent Ambience Studio Drawer */}
            <AnimatePresence>
              {audioDrawerOpen && (
                <motion.div
                  initial={{opacity: 0, y: 10}}
                  animate={{opacity: 1, y: 0}}
                  exit={{opacity: 0, y: 10}}
                  className="mt-5 w-full text-left"
                >
                  <AmbienceStudioPopover
                    variant="zen"
                    onClose={() => setAudioDrawerOpen(false)}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Active Priority Task Card */}
            <div className="mt-6 w-full rounded-2xl border border-white/15 bg-black/48 p-5 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
              <p className="text-xs font-medium text-white/65">Current Priority</p>
              {topTask ? (
                <div className="mt-2 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="font-display truncate text-lg font-semibold text-white">
                      {topTask.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-white/70">
                      {topTask.category} · {topTask.estimatedMinutes} min · {openTasks.length - 1} up next
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => toggleTask(topTask.id, {x: e.clientX, y: e.clientY})}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-white px-4 text-xs font-semibold text-slate-950 hover:bg-white/90"
                  >
                    <Check className="h-4 w-4" />
                    Complete
                  </button>
                </div>
              ) : (
                <p className="mt-2 text-sm text-white/80">
                  All tasks complete. Take a quiet breath and enjoy your time.
                </p>
              )}
            </div>
          </div>

          <div className="relative z-10 pb-5 text-center text-xs text-white/55">
            Press <span className="font-mono-tabular text-white/80">Esc</span> anytime to return to your workspace
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
