import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion, useMotionValue, useTransform} from 'motion/react';
import {CalendarClock, Check} from 'lucide-react';

// ==================== 1. ROLLING ODOMETER NUMBER ====================

interface OdometerNumberProps {
  value: number | string;
  suffix?: string;
  prefix?: string;
  className?: string;
  formatLocale?: boolean;
}

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * Mechanical vertical-rolling tabular digit ticker.
 * Numbers glide smoothly digit-by-digit without layout jitter.
 */
export const OdometerNumber: React.FC<OdometerNumberProps> = ({
  value,
  suffix = '',
  prefix = '',
  className = '',
  formatLocale = true,
}) => {
  const formatted =
    typeof value === 'number'
      ? formatLocale
        ? Math.round(value).toLocaleString()
        : String(value)
      : value;

  const chars = formatted.split('');

  return (
    <span
      className={`inline-flex items-baseline font-mono-tabular ${className}`}
      aria-label={`${prefix}${formatted}${suffix}`}
    >
      {prefix && <span>{prefix}</span>}
      {chars.map((char, idx) => {
        const digit = Number(char);
        const isDigit = char >= '0' && char <= '9';
        if (!isDigit) {
          return (
            <span key={`sep-${idx}-${char}`} aria-hidden="true">
              {char}
            </span>
          );
        }
        return (
          <span
            key={`col-${chars.length - idx}`}
            aria-hidden="true"
            className="relative inline-block h-[1.15em] w-[0.62em] overflow-hidden align-bottom"
          >
            <motion.span
              animate={{y: `${-digit * 10}%`}}
              transition={{type: 'spring', stiffness: 280, damping: 28, mass: 0.7}}
              className="absolute top-0 left-0 flex w-full flex-col leading-[1.15em]"
            >
              {DIGITS.map((d) => (
                <span key={d} className="block h-[1.15em] text-center">
                  {d}
                </span>
              ))}
            </motion.span>
          </span>
        );
      })}
      {suffix && <span>{suffix}</span>}
    </span>
  );
};

// ==================== 2. ANIMATED SVG CHECKMARK ====================

interface AnimatedCheckmarkProps {
  checked: boolean;
  className?: string;
}

/**
 * Tactile SVG checkmark that draws its stroke smoothly when toggled.
 */
export const AnimatedCheckmark: React.FC<AnimatedCheckmarkProps> = ({
  checked,
  className = 'h-3.5 w-3.5',
}) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <motion.path
      d="M3.2 8.4L6.5 11.7L13 4.6"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      initial={false}
      animate={{
        pathLength: checked ? 1 : 0,
        opacity: checked ? 1 : 0,
      }}
      transition={{duration: 0.22, ease: [0.16, 1, 0.3, 1]}}
    />
  </svg>
);

// ==================== 3. GLOBAL KINETIC BURST & +XP RIBBON BUS ====================

export interface KineticBurstEvent {
  id: string;
  x: number;
  y: number;
  xp?: number;
  coins?: number;
  label?: string;
}

type BurstListener = (ev: KineticBurstEvent) => void;
const burstListeners = new Set<BurstListener>();

export function triggerKineticBurst(input: {
  x?: number;
  y?: number;
  xp?: number;
  coins?: number;
  label?: string;
}): void {
  const defaultX = typeof window !== 'undefined' ? window.innerWidth * 0.5 : 400;
  const defaultY = typeof window !== 'undefined' ? window.innerHeight * 0.42 : 300;
  const ev: KineticBurstEvent = {
    id: `burst_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    x: typeof input.x === 'number' && input.x > 0 ? input.x : defaultX,
    y: typeof input.y === 'number' && input.y > 0 ? input.y : defaultY,
    xp: input.xp,
    coins: input.coins,
    label: input.label,
  };
  burstListeners.forEach((fn) => fn(ev));
}

const PARTICLE_ANGLES = [0, 32, 68, 108, 146, 184, 222, 260, 298, 332];

export const KineticBurstOverlay: React.FC<{minimal?: boolean}> = ({minimal = false}) => {
  const [bursts, setBursts] = useState<KineticBurstEvent[]>([]);

  useEffect(() => {
    const listener: BurstListener = (ev) => {
      setBursts((prev) => [...prev.slice(-4), ev]);
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== ev.id));
      }, 1150);
    };
    burstListeners.add(listener);
    return () => {
      burstListeners.delete(listener);
    };
  }, []);

  if (minimal) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" aria-hidden="true">
      <AnimatePresence>
        {bursts.map((b) => (
          <div
            key={b.id}
            style={{left: b.x, top: b.y}}
            className="fixed -translate-x-1/2 -translate-y-1/2"
          >
            {/* Refined directional micro-particles */}
            {PARTICLE_ANGLES.map((deg, idx) => {
              const rad = (deg * Math.PI) / 180;
              const dist = 28 + (idx % 3) * 14;
              const tx = Math.cos(rad) * dist;
              const ty = Math.sin(rad) * dist - 6;
              return (
                <motion.span
                  key={deg}
                  initial={{x: 0, y: 0, scale: 0.9, opacity: 0.95}}
                  animate={{x: tx, y: ty, scale: 0, opacity: 0}}
                  transition={{duration: 0.56, ease: [0.16, 1, 0.3, 1]}}
                  className="absolute h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: idx % 2 === 0 ? 'var(--accent)' : 'var(--success)',
                  }}
                />
              );
            })}

            {/* Floating +XP / +Coins kinetic ribbon */}
            {(b.xp || b.coins || b.label) && (
              <motion.div
                initial={{y: 4, opacity: 0, scale: 0.88}}
                animate={{y: -38, opacity: [0, 1, 1, 0], scale: 1}}
                transition={{duration: 1.05, ease: [0.16, 1, 0.3, 1]}}
                className="flex items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--bg-surface)] px-3 py-1 font-mono-tabular text-xs font-semibold text-[var(--accent)] shadow-md whitespace-nowrap"
              >
                {b.label && <span>{b.label}</span>}
                {b.xp ? <span>+{b.xp} XP</span> : null}
                {b.coins ? <span className="text-[var(--text-primary)]">+{b.coins} coins</span> : null}
              </motion.div>
            )}
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
};

// ==================== 4. SWIPE-TO-COMPLETE / SWIPE-TO-DEFER ROW ====================

interface SwipeableActionRowProps {
  onSwipeComplete?: (coords: {x: number; y: number}) => void;
  onSwipeDefer?: () => void;
  completeLabel?: string;
  deferLabel?: string;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Horizontal spring swipe gesture container for tasks and habits.
 * Swipe right (> 80px) completes; swipe left (< -80px) defers to tomorrow.
 * Uses directional lock so vertical scrolling and reorder drags remain conflict-free.
 */
export const SwipeableActionRow: React.FC<SwipeableActionRowProps> = ({
  onSwipeComplete,
  onSwipeDefer,
  completeLabel = 'Complete',
  deferLabel = 'Tomorrow',
  disabled = false,
  className = '',
  children,
}) => {
  const x = useMotionValue(0);
  const completeOpacity = useTransform(x, [16, 76], [0, 1]);
  const deferOpacity = useTransform(x, [-76, -16], [1, 0]);

  if (disabled || (!onSwipeComplete && !onSwipeDefer)) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div className={`relative overflow-hidden rounded-xl ${className}`}>
      {/* Right-swipe complete backdrop */}
      {onSwipeComplete && (
        <motion.div
          style={{opacity: completeOpacity}}
          className="pointer-events-none absolute inset-0 flex items-center justify-start bg-[var(--success)]/15 px-4 text-xs font-semibold text-[var(--success)]"
        >
          <span className="flex items-center gap-1.5">
            <Check className="h-4 w-4" />
            {completeLabel}
          </span>
        </motion.div>
      )}

      {/* Left-swipe defer backdrop */}
      {onSwipeDefer && (
        <motion.div
          style={{opacity: deferOpacity}}
          className="pointer-events-none absolute inset-0 flex items-center justify-end bg-[var(--warning)]/15 px-4 text-xs font-semibold text-[var(--warning)]"
        >
          <span className="flex items-center gap-1.5">
            {deferLabel}
            <CalendarClock className="h-4 w-4" />
          </span>
        </motion.div>
      )}

      <motion.div
        drag="x"
        dragDirectionLock
        dragSnapToOrigin
        dragElastic={0.28}
        dragConstraints={{
          left: onSwipeDefer ? -120 : 0,
          right: onSwipeComplete ? 120 : 0,
        }}
        style={{x}}
        onDragEnd={(event, info) => {
          if (info.offset.x > 78 && onSwipeComplete) {
            const clientX =
              'clientX' in event ? (event as MouseEvent).clientX : window.innerWidth * 0.5;
            const clientY =
              'clientY' in event ? (event as MouseEvent).clientY : window.innerHeight * 0.45;
            onSwipeComplete({x: clientX, y: clientY});
          } else if (info.offset.x < -78 && onSwipeDefer) {
            onSwipeDefer();
          }
        }}
        className="relative z-10 bg-transparent"
      >
        {children}
      </motion.div>
    </div>
  );
};
