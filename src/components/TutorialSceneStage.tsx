import React from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Bot,
  Check,
  CheckSquare,
  Cloud,
  Coins,
  Compass,
  Droplets,
  Dumbbell,
  Flame,
  Headphones,
  HeartPulse,
  Laptop,
  Lock,
  Maximize2,
  Shield,
  Smartphone,
  Sparkles,
  Tablet,
  Target,
  WifiOff,
  Wind,
  Zap,
} from 'lucide-react';
import type {TutorialChapter} from '../data/tutorialChapters';
import {THEME_ATMOSPHERES, THEME_PRESET_LIST} from '../data/themeAtmospheres';
import {useLivoxy} from '../store/LivoxyContext';

interface TutorialSceneStageProps {
  chapter: TutorialChapter;
  chapterProgress: number; // 0..1
  isPlaying: boolean;
}

const SceneWrapper: React.FC<{
  children: React.ReactNode;
}> = ({children}) => (
  <div className="flex h-full w-full items-center justify-center px-3 py-3 sm:px-8 sm:py-5">{children}</div>
);

const WelcomeScene: React.FC<{progress: number}> = ({progress}) => {
  const activeDevice = progress < 0.35 ? 0 : progress < 0.68 ? 1 : 2;
  const devices = [
    {label: 'PC & Laptop', detail: 'Sidebar', Icon: Laptop},
    {label: 'Tablet', detail: 'Rail + drawer', Icon: Tablet},
    {label: 'Mobile', detail: 'Bottom bar', Icon: Smartphone},
  ];
  return (
    <SceneWrapper>
      <div className="w-full max-w-xl space-y-3 sm:space-y-5">
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {devices.map(({label, detail, Icon}, idx) => {
            const highlighted = activeDevice === idx;
            return (
              <motion.div
                key={label}
                animate={{
                  scale: highlighted ? 1.03 : 0.97,
                  opacity: highlighted ? 1 : 0.62,
                }}
                transition={{type: 'spring', stiffness: 280, damping: 24}}
                className={`rounded-xl border p-2.5 text-center sm:rounded-2xl sm:p-5 ${
                  highlighted
                    ? 'border-[var(--accent)] bg-white/14 shadow-lg'
                    : 'border-white/12 bg-white/6'
                }`}
              >
                <div
                  className={`mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl sm:mb-2.5 sm:h-12 sm:w-12 ${
                    highlighted
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'bg-white/10 text-white/75'
                  }`}
                >
                  <Icon className="h-4 w-4 sm:h-6 sm:w-6" />
                </div>
                <p className="text-[11px] font-semibold leading-tight text-white sm:text-sm">{label}</p>
                <p className="mt-0.5 text-[11px] leading-tight text-white/65 sm:text-xs">{detail}</p>
              </motion.div>
            );
          })}
        </div>

        <div className="mx-auto flex max-w-md items-center justify-center gap-4 rounded-xl border border-white/14 bg-black/35 px-4 py-2.5 text-xs text-white/85">
          <span className="font-medium text-white">Daily</span>
          <span className="text-white/35">·</span>
          <span className="font-medium text-white">Growth</span>
          <span className="text-white/35">·</span>
          <span className="font-medium text-white">Clarity</span>
          <span className="ml-auto hidden rounded border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono-tabular text-[11px] text-white/80 sm:inline">
            Ctrl+K
          </span>
        </div>
      </div>
    </SceneWrapper>
  );
};

const DashboardScene: React.FC<{progress: number}> = ({progress}) => {
  const activeIdx = Math.min(THEME_PRESET_LIST.length - 1, Math.floor(progress * THEME_PRESET_LIST.length));
  return (
    <SceneWrapper>
      <div className="w-full max-w-xl rounded-2xl border border-white/18 bg-black/50 p-4 backdrop-blur-md sm:p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-full border-4 border-[var(--accent)] bg-black/35">
              <span className="font-mono-tabular text-sm font-bold text-white">84%</span>
              <span className="text-[10px] leading-none text-white/70">Pace</span>
            </div>
            <div>
              <p className="text-[11px] text-white/60">Today · Protected Balance</p>
              <p className="font-display text-lg font-bold text-white sm:text-xl">Good morning</p>
              <p className="text-[11px] text-emerald-300">100% rest buffer open</p>
            </div>
          </div>

          <div className="hidden rounded-xl border border-white/12 bg-white/8 px-3 py-2 text-right sm:block">
            <div className="flex items-center justify-end gap-1.5 text-[11px] text-white/75">
              <Headphones className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Ambience</span>
            </div>
            <p className="mt-0.5 text-[11px] text-white/55">Alpine Breeze</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-1.5 rounded-xl border border-white/12 bg-white/8 p-1">
          {THEME_PRESET_LIST.map((t, idx) => (
            <div
              key={t.id}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                idx === activeIdx ? 'bg-white text-slate-950' : 'text-white/75'
              }`}
            >
              <span className="h-2 w-2 rounded-full" style={{backgroundColor: t.swatchHex}} />
              <span>{t.name}</span>
            </div>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-white/12 bg-white/6 px-3 py-2 text-xs text-white/80">
            Morning Brief &amp; Evening Review
          </div>
          <div className="rounded-xl border border-white/12 bg-white/6 px-3 py-2 text-xs text-white/80">
            Customize: drag, resize &amp; hide
          </div>
        </div>
      </div>
    </SceneWrapper>
  );
};

const TasksScene: React.FC<{progress: number}> = ({progress}) => {
  const rows = [
    {title: 'Finalize sprint priorities', meta: 'Work · High · 30m', privateItem: false},
    {title: 'Review lecture notes', meta: 'Study · Medium · 45m', privateItem: false},
    {title: 'Personal journal check-in', meta: 'Life · Private', privateItem: true},
  ];
  const checkedCount = progress < 0.25 ? 0 : progress < 0.55 ? 1 : progress < 0.8 ? 2 : 2;
  return (
    <SceneWrapper>
      <div className="w-full max-w-lg rounded-2xl border border-white/16 bg-black/50 p-4 backdrop-blur-md sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-semibold text-white">
            <CheckSquare className="h-4 w-4 text-[var(--accent)]" /> Priority Tasks
          </span>
          <span className="text-[11px] text-white/60">List · Day Timeline</span>
        </div>
        <div className="space-y-2">
          {rows.map((r, idx) => {
            const done = idx < checkedCount;
            return (
              <motion.div
                key={r.title}
                animate={{x: done ? 6 : 0, opacity: done ? 0.65 : 1}}
                transition={{duration: 0.3}}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/8 px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                      done
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'border-white/35'
                    }`}
                  >
                    {done && <Check className="h-3 w-3" />}
                  </span>
                  <div>
                    <p
                      className={`text-xs font-medium sm:text-sm ${
                        done ? 'text-white/60 line-through' : 'text-white'
                      }`}
                    >
                      {r.title}
                    </p>
                    <p className="text-[11px] text-white/55">{r.meta}</p>
                  </div>
                </div>
                {r.privateItem && <Lock className="h-3.5 w-3.5 shrink-0 text-sky-300" />}
              </motion.div>
            );
          })}
        </div>
      </div>
    </SceneWrapper>
  );
};

const HabitsScene: React.FC<{progress: number}> = ({progress}) => {
  const shieldActive = progress > 0.55;
  return (
    <SceneWrapper>
      <div className="w-full max-w-lg rounded-2xl border border-white/16 bg-emerald-950/55 p-4 backdrop-blur-md sm:p-5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-semibold text-white">
            <Flame className="h-4 w-4 text-emerald-300" /> Daily Habits
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-white/12 px-2 py-1 text-[11px] font-medium text-emerald-200">
            <Shield className="h-3 w-3" /> 2 Shields Ready
          </span>
        </div>

        <div className="mt-4 space-y-2.5">
          {[
            {name: 'Morning Walk', streak: '14d', checked: true},
            {name: 'Read 20 Pages', streak: '9d', checked: progress > 0.3},
            {name: 'Evening Stretch', streak: '6d', checked: false, shield: shieldActive},
          ].map((h) => (
            <div
              key={h.name}
              className="flex items-center justify-between rounded-xl border border-white/12 bg-white/8 px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-md ${
                    h.checked
                      ? 'bg-emerald-400 text-emerald-950'
                      : 'border border-white/35 bg-transparent'
                  }`}
                >
                  {h.checked && <Check className="h-3 w-3" />}
                </span>
                <span className="text-xs font-medium text-white sm:text-sm">{h.name}</span>
              </div>
              <div className="flex items-center gap-2">
                {h.shield && (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-400/20 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                    <Shield className="h-2.5 w-2.5" /> Protected
                  </span>
                )}
                <span className="font-mono-tabular text-xs font-semibold text-white/85">
                  {h.streak}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </SceneWrapper>
  );
};

const GoalsScene: React.FC<{progress: number}> = ({progress}) => {
  const pct = Math.round(35 + progress * 55);
  return (
    <SceneWrapper>
      <div className="w-full max-w-lg rounded-2xl border border-white/16 bg-black/50 p-5 backdrop-blur-md">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-semibold text-white">
            <Target className="h-4 w-4 text-teal-300" /> Finish Certification Track
          </span>
          <span className="font-mono-tabular text-sm font-bold text-teal-300">{pct}%</span>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/15">
          <motion.div
            animate={{width: `${pct}%`}}
            transition={{duration: 0.4}}
            className="h-full rounded-full bg-teal-400"
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {[
            {step: 'Outline study modules', done: true},
            {step: 'Complete core labs', done: progress > 0.2},
            {step: 'Pass practice exam', done: progress > 0.55},
            {step: 'Final review session', done: progress > 0.85},
          ].map((m) => (
            <div
              key={m.step}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/6 px-3 py-2 text-xs text-white/85"
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded ${
                  m.done ? 'bg-teal-400 text-teal-950' : 'border border-white/30'
                }`}
              >
                {m.done && <Check className="h-2.5 w-2.5" />}
              </span>
              <span className={m.done ? 'text-white' : 'text-white/65'}>{m.step}</span>
            </div>
          ))}
        </div>
      </div>
    </SceneWrapper>
  );
};

const StudyScene: React.FC<{progress: number}> = ({progress}) => {
  const secsLeft = Math.max(120, Math.round(1500 - progress * 240));
  const mm = String(Math.floor(secsLeft / 60)).padStart(2, '0');
  const ss = String(secsLeft % 60).padStart(2, '0');
  return (
    <SceneWrapper>
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="relative flex h-32 w-32 items-center justify-center rounded-full border-4 border-white/15 bg-black/45 sm:h-36 sm:w-36">
          <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 120 120">
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray="339"
              strokeDashoffset={339 * (1 - Math.min(1, 0.35 + progress * 0.55))}
            />
          </svg>
          <div>
            <p className="font-mono-tabular text-2xl font-bold text-white sm:text-3xl">
              {mm}:{ss}
            </p>
            <p className="text-[11px] text-white/75">Deep Study</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-white/80">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3 py-1.5">
            <BookOpen className="h-3.5 w-3.5 text-[var(--accent)]" /> Live Session Dock
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3 py-1.5">
            <Maximize2 className="h-3.5 w-3.5 text-[var(--accent)]" /> Zen Focus
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3 py-1.5">
            <Wind className="h-3.5 w-3.5 text-[var(--accent)]" /> Ambient Audio
          </span>
        </div>
      </div>
    </SceneWrapper>
  );
};

const FitnessScene: React.FC<{progress: number}> = ({progress}) => {
  const bars = [42, 65, 55, 82, 74, 95];
  return (
    <SceneWrapper>
      <div className="w-full max-w-lg rounded-2xl border border-white/16 bg-amber-950/50 p-4 backdrop-blur-md sm:p-5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-semibold text-white">
            <Dumbbell className="h-4 w-4 text-amber-300" /> Weekly Strength Volume
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400/20 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
            <Award className="h-3 w-3" /> New PR Tracked
          </span>
        </div>
        <div className="mt-5 flex h-24 items-end gap-2.5 px-1 sm:h-28">
          {bars.map((h, i) => (
            <motion.div
              key={i}
              initial={{height: '12%'}}
              animate={{height: `${Math.min(100, h * (0.65 + progress * 0.4))}%`}}
              transition={{duration: 0.4}}
              className={`flex-1 rounded-t-lg ${
                i === bars.length - 1 ? 'bg-amber-400' : 'bg-white/22'
              }`}
            />
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between text-[11px] text-white/70">
          <span>Sets, reps &amp; weights logged live</span>
          <span className="font-mono-tabular text-amber-200">+Vitality XP</span>
        </div>
      </div>
    </SceneWrapper>
  );
};

const HealthScene: React.FC<{progress: number}> = ({progress}) => {
  const ml = Math.round(750 + progress * 1250);
  const pct = Math.min(100, Math.round((ml / 2500) * 100));
  return (
    <SceneWrapper>
      <div className="grid w-full max-w-lg grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/16 bg-black/50 p-4 backdrop-blur-md">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Droplets className="h-4 w-4 text-sky-300" /> Hydration
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-bold text-white">{ml} ml</p>
          <p className="text-[11px] text-white/60">of 2,500 ml daily goal</p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-sky-400 transition-all" style={{width: `${pct}%`}} />
          </div>
        </div>
        <div className="rounded-2xl border border-white/16 bg-black/50 p-4 backdrop-blur-md">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <HeartPulse className="h-4 w-4 text-pink-300" /> Mood &amp; Energy
          </div>
          <p className="mt-2 text-2xl font-bold text-white">Steady</p>
          <p className="text-[11px] text-white/60">Energy 8/10 · Logged in 10s</p>
          <p className="mt-3 text-[11px] text-pink-200">Pace work around how you feel</p>
        </div>
      </div>
    </SceneWrapper>
  );
};

const RewardsScene: React.FC<{progress: number}> = ({progress}) => {
  const perks = [
    {label: 'Streak Saver', cost: '120c', Icon: Shield},
    {label: '2× XP Booster', cost: '150c', Icon: Zap},
    {label: 'Rest Day Pass', cost: '90c', Icon: Compass},
  ];
  const active = Math.min(2, Math.floor(progress * 3));
  return (
    <SceneWrapper>
      <div className="w-full max-w-xl space-y-3.5">
        <div className="flex items-center justify-center gap-3 text-xs font-medium text-white/85">
          <span className="text-sky-300">Tasks</span>
          <span className="text-white/35">·</span>
          <span className="text-emerald-300">Habits</span>
          <span className="text-white/35">·</span>
          <span className="text-amber-300">Fitness</span>
          <span className="text-white/35">·</span>
          <span className="text-violet-300">Health</span>
        </div>
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          {perks.map(({label, cost, Icon}, i) => (
            <motion.div
              key={label}
              animate={{scale: active === i ? 1.04 : 0.96, opacity: active === i ? 1 : 0.72}}
              className={`rounded-2xl border p-3 text-center sm:p-4 ${
                active === i
                  ? 'border-[var(--accent)] bg-black/62'
                  : 'border-white/14 bg-black/42'
              }`}
            >
              <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/25 text-violet-200">
                <Icon className="h-4 w-4" />
              </div>
              <p className="text-[11px] font-semibold text-white sm:text-xs">{label}</p>
              <p className="mt-1 inline-flex items-center gap-1 font-mono-tabular text-[11px] text-amber-300">
                <Coins className="h-3 w-3" /> {cost}
              </p>
            </motion.div>
          ))}
        </div>
        <p className="text-center text-[11px] text-white/70">
          100% earned in-app · Zero real-money purchases
        </p>
      </div>
    </SceneWrapper>
  );
};

const AssistantScene: React.FC = () => (
  <SceneWrapper>
    <div className="w-full max-w-xl space-y-3">
      <div className="rounded-2xl border border-white/16 bg-black/50 p-4 backdrop-blur-md">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Bot className="h-4 w-4 text-[var(--accent)]" /> Confirmation-Gated Assistant
        </div>
        <p className="mt-1.5 text-xs text-white/75">
          &ldquo;I can shift two afternoon tasks to tomorrow so your rest buffer stays above 20%. Apply this plan?&rdquo;
        </p>
        <div className="mt-3 flex items-center gap-2">
          <span className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent-fg)]">
            Confirm
          </span>
          <span className="rounded-lg border border-white/18 px-3 py-1.5 text-[11px] text-white/75">
            Keep as is
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-xs text-white/80 sm:grid-cols-4">
        {[
          {label: 'Analytics', Icon: BarChart3},
          {label: 'Activity', Icon: Activity},
          {label: 'Offline-first', Icon: WifiOff},
          {label: 'Cloud Sync', Icon: Cloud},
        ].map(({label, Icon}) => (
          <div
            key={label}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-black/40 py-2"
          >
            <Icon className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span className="text-[11px] font-medium">{label}</span>
          </div>
        ))}
      </div>
    </div>
  </SceneWrapper>
);

export const TutorialSceneStage: React.FC<TutorialSceneStageProps> = ({
  chapter,
  chapterProgress,
  isPlaying,
}) => {
  const {preferences} = useLivoxy();
  const atmosphere = THEME_ATMOSPHERES[preferences.preset];

  const renderScene = () => {
    switch (chapter.id) {
      case 'welcome':
        return <WelcomeScene progress={chapterProgress} />;
      case 'dashboard':
        return <DashboardScene progress={chapterProgress} />;
      case 'tasks':
        return <TasksScene progress={chapterProgress} />;
      case 'habits':
        return <HabitsScene progress={chapterProgress} />;
      case 'goals':
        return <GoalsScene progress={chapterProgress} />;
      case 'study':
        return <StudyScene progress={chapterProgress} />;
      case 'fitness':
        return <FitnessScene progress={chapterProgress} />;
      case 'health':
        return <HealthScene progress={chapterProgress} />;
      case 'rewards':
        return <RewardsScene progress={chapterProgress} />;
      case 'assistant':
      default:
        return <AssistantScene />;
    }
  };

  return (
    <div
      className="relative flex min-h-[250px] w-full flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] sm:aspect-video"
      style={{
        backgroundImage: atmosphere.fallbackGradient,
      }}
    >
      {!preferences.minimalAppearance && (
        <img
          src={atmosphere.heroImage}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'var(--hero-scrim, linear-gradient(145deg, rgba(6,10,20,0.82) 0%, rgba(6,10,20,0.58) 55%, rgba(6,10,20,0.80) 100%))',
        }}
      />
      {/* Top chapter header in normal flow so it never overlaps mobile cards */}
      <div className="relative z-10 flex shrink-0 items-center justify-between px-4 pt-3 pb-1 sm:px-5 sm:pt-4">
        <div className="flex items-center gap-2">
          <span
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--accent)] font-mono-tabular text-[11px] font-bold text-[var(--accent-fg)]"
          >
            {chapter.index}
          </span>
          <span className="text-xs font-medium text-white/85">{chapter.shortTitle}</span>
        </div>

        {/* Subtle audio level indicator while narrating */}
        <div className="flex h-5 items-end gap-0.5" aria-hidden="true">
          {[0.4, 0.9, 0.6, 1, 0.5].map((base, idx) => (
            <motion.span
              key={idx}
              animate={
                isPlaying
                  ? {scaleY: [base * 0.4, base, base * 0.35, base * 0.85]}
                  : {scaleY: 0.25}
              }
              transition={
                isPlaying
                  ? {
                      duration: 0.7 + idx * 0.11,
                      repeat: Infinity,
                      repeatType: 'reverse',
                      ease: 'easeInOut',
                    }
                  : {duration: 0.2}
              }
              style={{originY: 1}}
              className="h-4 w-0.5 rounded-full bg-white/80"
            />
          ))}
        </div>
      </div>

      {/* Animated scene transition */}
      <AnimatePresence mode="wait">
        <motion.div
          key={chapter.id}
          initial={{opacity: 0, y: 12, scale: 0.985}}
          animate={{opacity: 1, y: 0, scale: 1}}
          exit={{opacity: 0, y: -10, scale: 0.985}}
          transition={{duration: 0.32, ease: [0.16, 1, 0.3, 1]}}
          className="flex flex-1 items-center justify-center"
        >
          {renderScene()}
        </motion.div>
      </AnimatePresence>

      {/* Bottom brand mark */}
      <div className="pointer-events-none absolute bottom-2.5 right-3.5 hidden items-center gap-1.5 text-[11px] font-semibold tracking-wider text-white/40 sm:flex">
        <Sparkles className="h-3 w-3" />
        LIVOXY GUIDE
      </div>
    </div>
  );
};
