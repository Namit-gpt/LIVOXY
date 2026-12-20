import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion, useSpring, useTransform} from 'motion/react';
import {
  BookOpen,
  Bot,
  CheckSquare,
  Dumbbell,
  Home,
  Orbit,
  Sparkles,
  X,
} from 'lucide-react';
import type {QuadDomainXp, RouteId, ThemePreset} from '../types/livoxy';

/**
 * Smooth Rolling Tabular Counter (60fps spring-interpolated integer display)
 */
export const AnimatedCounter: React.FC<{
  value: number;
  suffix?: string;
  className?: string;
}> = ({value, suffix = '', className = ''}) => {
  const spring = useSpring(value, {stiffness: 180, damping: 26, mass: 0.8});
  const display = useTransform(spring, (latest) => `${Math.round(latest).toLocaleString()}${suffix}`);

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  return <motion.span className={`font-mono-tabular ${className}`}>{display}</motion.span>;
};

/**
 * Animated SVG Circular Progress Ring
 */
export const AnimatedProgressRing: React.FC<{
  progress: number; // 0..1
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  lightText?: boolean;
}> = ({progress, size = 112, strokeWidth = 8, label, sublabel, lightText = false}) => {
  const clamped = Math.min(1, Math.max(0, progress));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{width: size, height: size}}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={lightText ? 'rgba(255,255,255,0.18)' : 'var(--border-hairline)'}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={lightText ? '#ffffff' : 'var(--accent)'}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{strokeDashoffset: circumference}}
          animate={{strokeDashoffset: circumference * (1 - clamped)}}
          transition={{type: 'spring', stiffness: 110, damping: 20}}
        />
      </svg>
      {(label || sublabel) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
          {label && (
            <span
              className={`font-mono-tabular font-semibold leading-tight ${
                size >= 160 ? 'text-3xl' : 'text-base'
              } ${lightText ? 'text-white' : 'text-[var(--text-primary)]'}`}
            >
              {label}
            </span>
          )}
          {sublabel && (
            <span
              className={`mt-0.5 max-w-[88%] leading-tight whitespace-nowrap ${
                size < 100 ? 'text-[9.5px] tracking-tight' : 'text-[11px]'
              } ${lightText ? 'text-white/75' : 'text-[var(--text-muted)]'}`}
            >
              {sublabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Animated Morphing Quad-Domain Radar Chart (Execution, Discipline, Intellect, Vitality)
 */
export const QuadDomainRadarChart: React.FC<{domains: QuadDomainXp; size?: number}> = ({
  domains,
  size = 210,
}) => {
  const maxVal = Math.max(800, domains.execution, domains.discipline, domains.intellect, domains.vitality);
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.34;

  const axes = [
    {key: 'execution', label: 'Execution', value: domains.execution, angle: -Math.PI / 2},
    {key: 'discipline', label: 'Discipline', value: domains.discipline, angle: 0},
    {key: 'intellect', label: 'Intellect', value: domains.intellect, angle: Math.PI / 2},
    {key: 'vitality', label: 'Vitality', value: domains.vitality, angle: Math.PI},
  ];

  const pointFor = (ratio: number, angle: number) => ({
    x: cx + Math.cos(angle) * maxR * ratio,
    y: cy + Math.sin(angle) * maxR * ratio,
  });

  const polygonPoints = axes
    .map((a) => {
      const ratio = Math.max(0.18, Math.min(1, a.value / maxVal));
      const p = pointFor(ratio, a.angle);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
        {[0.33, 0.66, 1].map((ring) => (
          <polygon
            key={ring}
            points={axes
              .map((a) => {
                const p = pointFor(ring, a.angle);
                return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
              })
              .join(' ')}
            fill="none"
            stroke="var(--border-hairline)"
            strokeWidth={1}
          />
        ))}
        {axes.map((a) => {
          const end = pointFor(1, a.angle);
          return (
            <line
              key={a.key}
              x1={cx}
              y1={cy}
              x2={end.x}
              y2={end.y}
              stroke="var(--border-hairline)"
              strokeWidth={1}
            />
          );
        })}

        <motion.polygon
          initial={{opacity: 0, scale: 0.85}}
          animate={{opacity: 1, scale: 1, points: polygonPoints}}
          transition={{type: 'spring', stiffness: 120, damping: 18}}
          fill="var(--accent-soft)"
          stroke="var(--accent)"
          strokeWidth={2}
          strokeLinejoin="round"
        />

        {axes.map((a) => {
          const ratio = Math.max(0.18, Math.min(1, a.value / maxVal));
          const dot = pointFor(ratio, a.angle);
          const lbl = pointFor(1.26, a.angle);
          return (
            <g key={a.key}>
              <motion.circle
                cx={dot.x}
                cy={dot.y}
                r={4}
                fill="var(--accent)"
                stroke="var(--bg-surface-solid)"
                strokeWidth={2}
              />
              <text
                x={lbl.x}
                y={lbl.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-[var(--text-secondary)] text-[11px] font-medium"
              >
                {a.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

/**
 * Per-Theme GPU-Accelerated Ambient Kinetic Geometry (Compositor-Only transform/opacity).
 * Automatically suppressed in Minimal Appearance Mode and prefers-reduced-motion.
 */
export const AmbientKineticBackdrop: React.FC<{minimal: boolean; preset?: ThemePreset}> = ({
  minimal,
  preset = 'balance',
}) => {
  if (minimal) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div
        className="livoxy-ambient-a absolute -top-28 right-[10%] h-96 w-96 rounded-full blur-3xl"
        style={{background: 'radial-gradient(circle, var(--ambient-1) 0%, transparent 72%)'}}
      />
      <div
        className="livoxy-ambient-b absolute bottom-[-12%] left-[14%] h-[28rem] w-[28rem] rounded-full blur-3xl"
        style={{background: 'radial-gradient(circle, var(--ambient-2) 0%, transparent 72%)'}}
      />

      {/* Balance: subtle crystalline orbital refraction rings */}
      {preset === 'balance' && (
        <div className="livoxy-orbit-ring absolute -top-40 right-[-6%] h-[34rem] w-[34rem] rounded-full border border-[var(--accent)]/10">
          <div className="absolute inset-12 rounded-full border border-[var(--accent)]/8" />
        </div>
      )}

      {/* Still: gentle concentric water ripples */}
      {preset === 'still' && (
        <div className="absolute bottom-[-14%] right-[8%] h-[32rem] w-[32rem]">
          <div className="livoxy-ripple-ring absolute inset-0 rounded-full border border-[var(--accent)]/14" />
          <div
            className="livoxy-ripple-ring absolute inset-16 rounded-full border border-[var(--accent)]/10"
            style={{animationDelay: '3s'}}
          />
        </div>
      )}

      {/* Ascend: warm diagonal golden sunbeam sweep */}
      {preset === 'ascend' && (
        <div
          className="livoxy-sun-beam absolute -top-24 left-[22%] h-[38rem] w-72 blur-3xl"
          style={{
            background:
              'linear-gradient(180deg, var(--ambient-1) 0%, var(--ambient-2) 60%, transparent 100%)',
          }}
        />
      )}

      {/* Noir: subtle architectural perspective grid sheen */}
      {preset === 'noir' && (
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(to right, var(--accent) 1px, transparent 1px), linear-gradient(to bottom, var(--accent) 1px, transparent 1px)',
            backgroundSize: '64px 64px',
            maskImage: 'radial-gradient(circle at 75% 20%, black 0%, transparent 65%)',
            WebkitMaskImage: 'radial-gradient(circle at 75% 20%, black 0%, transparent 65%)',
          }}
        />
      )}
    </div>
  );
};

/**
 * Level-Up Celebration Sheet with lightweight animated burst particles
 */
export const LevelUpCelebrationModal: React.FC<{
  level: number | null;
  prestigeRank: string;
  onClose: () => void;
}> = ({level, prestigeRank, onClose}) => {
  const particles = Array.from({length: 14}, (_, i) => {
    const angle = (i / 14) * Math.PI * 2;
    return {
      id: i,
      x: Math.cos(angle) * (68 + (i % 3) * 20),
      y: Math.sin(angle) * (68 + (i % 3) * 20),
    };
  });

  return (
    <AnimatePresence>
      {level !== null && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            initial={{opacity: 0, scale: 0.9, y: 16}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={{opacity: 0, scale: 0.92, y: 12}}
            transition={{type: 'spring', stiffness: 320, damping: 24}}
            className="livoxy-surface relative w-full max-w-sm overflow-hidden rounded-2xl p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              {particles.map((p) => (
                <motion.span
                  key={p.id}
                  initial={{x: 0, y: 0, scale: 1, opacity: 1}}
                  animate={{x: p.x, y: p.y, scale: 0, opacity: 0}}
                  transition={{duration: 0.9, ease: [0.16, 1, 0.3, 1]}}
                  className="pointer-events-none absolute h-2 w-2 rounded-full bg-[var(--accent)]"
                />
              ))}
              <Sparkles className="h-8 w-8" />
            </div>
            <p className="text-xs font-medium text-[var(--accent)]">Milestone Unlocked</p>
            <h3 className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
              Level {level} Reached
            </h3>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Rank: <strong className="text-[var(--text-primary)]">{prestigeRank}</strong> · +50 bonus coins added.
            </p>
            <button
              onClick={onClose}
              className="mt-5 w-full rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] transition-opacity hover:opacity-95"
            >
              Continue
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/**
 * Livoxy Orbit — Spring-Fanned Radial Navigation Wheel (>=44x44px hit targets)
 */
export const LivoxyOrbit: React.FC<{
  activeRoute: RouteId;
  onNavigate: (route: RouteId) => void;
}> = ({activeRoute, onNavigate}) => {
  const [open, setOpen] = useState(false);

  const nodes: Array<{id: RouteId; label: string; icon: React.ComponentType<{className?: string}>}> = [
    {id: 'home', label: 'Home', icon: Home},
    {id: 'tasks', label: 'Tasks', icon: CheckSquare},
    {id: 'ai', label: 'Assistant', icon: Bot},
    {id: 'study', label: 'Study', icon: BookOpen},
    {id: 'fitness', label: 'Fitness', icon: Dumbbell},
  ];

  const radius = 92;

  return (
    <div className="fixed bottom-20 right-4 z-40 md:bottom-6 md:right-6">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            className="fixed inset-0 z-30 bg-black/20 backdrop-blur-[1px]"
            onClick={() => setOpen(false)}
          />
        )}
      </AnimatePresence>

      <div className="relative z-40">
        {nodes.map((node, index) => {
          const Icon = node.icon;
          const angle = Math.PI + (Math.PI / 2) * (index / (nodes.length - 1));
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          const isActive = activeRoute === node.id;

          return (
            <AnimatePresence key={node.id}>
              {open && (
                <motion.button
                  initial={{x: 0, y: 0, scale: 0.4, opacity: 0}}
                  animate={{x, y, scale: 1, opacity: 1}}
                  exit={{x: 0, y: 0, scale: 0.4, opacity: 0}}
                  transition={{
                    type: 'spring',
                    stiffness: 420,
                    damping: 26,
                    delay: index * 0.025,
                  }}
                  onClick={() => {
                    onNavigate(node.id);
                    setOpen(false);
                  }}
                  title={node.label}
                  aria-label={node.label}
                  className={`absolute bottom-0 right-0 flex h-12 w-12 items-center justify-center rounded-full border shadow-lg transition-colors ${
                    isActive
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </motion.button>
              )}
            </AnimatePresence>
          );
        })}

        <motion.button
          whileTap={{scale: 0.92}}
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? 'Close Orbit launcher' : 'Open Orbit launcher'}
          title="Orbit Quick Launcher"
          className="relative flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] shadow-lg"
          style={{boxShadow: 'var(--shadow-float)'}}
        >
          <motion.span animate={{rotate: open ? 135 : 0}} transition={{duration: 0.2}}>
            {open ? <X className="h-5 w-5" /> : <Orbit className="h-5 w-5" />}
          </motion.span>
        </motion.button>
      </div>
    </div>
  );
};
