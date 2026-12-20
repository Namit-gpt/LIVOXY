import React, {useId, useMemo, useState} from 'react';
import {motion} from 'motion/react';
import {Activity, Droplets, Flame, Layers, TrendingUp} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import type {ServerAnalyticsSummary} from '../types/livoxy';
import {LuminousSurface} from './LuminousSurface';

interface DayPoint {
  date: string;
  label: string;
  xp: number;
  tasks: number;
  studyMinutes: number;
}

function isoDateDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

function shortDayLabel(iso: string): string {
  const parts = iso.split('-').map(Number);
  const d = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
  return d.toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
}

function buildSmoothPath(points: Array<{x: number; y: number}>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/**
 * Distinctive Smooth Bezier Momentum Spline & Area Chart
 * Supports 7-day & 14-day/30-day scrub inspection with live crosshair tooltip.
 */
export const MomentumSplineChart: React.FC<{
  serverSummary?: ServerAnalyticsSummary | null;
}> = ({serverSummary}) => {
  const {data} = useLivoxy();
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(14);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const uid = useId().replace(/:/g, '');

  const series: DayPoint[] = useMemo(() => {
    const serverByDate = new Map(
      (serverSummary?.dailyTrend ?? []).map((d) => [d.date, d]),
    );

    const xpByDate = new Map<string, number>();
    for (const ev of data.economyEvents) {
      if (ev.deltaXp > 0) {
        const key = ev.occurredAt.slice(0, 10);
        xpByDate.set(key, (xpByDate.get(key) ?? 0) + ev.deltaXp);
      }
    }

    const tasksByDate = new Map<string, number>();
    for (const t of data.tasks) {
      if (t.completed && t.completedAt) {
        const key = t.completedAt.slice(0, 10);
        tasksByDate.set(key, (tasksByDate.get(key) ?? 0) + 1);
      }
    }

    const studyByDate = new Map<string, number>();
    for (const s of data.studySessions) {
      const key = s.completedAt.slice(0, 10);
      studyByDate.set(key, (studyByDate.get(key) ?? 0) + s.durationMinutes);
    }

    const pts: DayPoint[] = [];
    for (let i = rangeDays - 1; i >= 0; i -= 1) {
      const iso = isoDateDaysAgo(i);
      const srv = serverByDate.get(iso);
      const localXp = xpByDate.get(iso) ?? 0;
      const localTasks = tasksByDate.get(iso) ?? 0;
      const localStudy = studyByDate.get(iso) ?? 0;
      pts.push({
        date: iso,
        label: shortDayLabel(iso),
        xp: Math.max(localXp, srv?.xpEarned ?? 0),
        tasks: Math.max(localTasks, srv?.tasksCompleted ?? 0),
        studyMinutes: Math.max(localStudy, srv?.studyMinutes ?? 0),
      });
    }
    return pts;
  }, [data.economyEvents, data.studySessions, data.tasks, rangeDays, serverSummary]);

  const totalXp = series.reduce((s, p) => s + p.xp, 0);
  const totalTasks = series.reduce((s, p) => s + p.tasks, 0);
  const peakDay = series.reduce(
    (best, cur) => (cur.xp > best.xp ? cur : best),
    series[0] ?? {date: '', label: '—', xp: 0, tasks: 0, studyMinutes: 0},
  );

  const W = 680;
  const H = 210;
  const PAD_L = 36;
  const PAD_R = 16;
  const PAD_T = 18;
  const PAD_B = 28;
  const chartW = W - PAD_L - PAD_R;
  const chartH = H - PAD_T - PAD_B;
  const maxVal = Math.max(80, ...series.map((p) => p.xp));

  const coords = series.map((pt, idx) => {
    const x =
      series.length <= 1
        ? PAD_L + chartW / 2
        : PAD_L + (idx / (series.length - 1)) * chartW;
    const y = PAD_T + chartH - (pt.xp / maxVal) * chartH;
    return {x, y, pt};
  });

  const linePath = buildSmoothPath(coords);
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(PAD_T + chartH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(PAD_T + chartH).toFixed(1)} Z`
      : '';

  const activeIndex = hoveredIdx !== null ? hoveredIdx : coords.length - 1;
  const activeCoord = coords[activeIndex] ?? coords[0];
  const areaGradId = `momentum-area-${uid}`;
  const lineGlowId = `momentum-glow-${uid}`;

  return (
    <LuminousSurface className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Momentum Velocity
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Daily XP earned &amp; tasks completed · Hover any day to inspect
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
          {([7, 14, 30] as const).map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => {
                setRangeDays(days);
                setHoveredIdx(null);
              }}
              className={`min-h-8 rounded-lg px-2.5 font-mono-tabular text-xs font-semibold transition-colors ${
                rangeDays === days
                  ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {days}D
            </button>
          ))}
        </div>
      </div>

      {/* Live Inspected Day Metrics Strip */}
      <div className="grid grid-cols-2 gap-3 border-y border-[var(--border-hairline)] py-3 sm:grid-cols-4">
        <div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {hoveredIdx !== null ? activeCoord?.pt.label : `Last ${rangeDays} days`}
          </p>
          <p className="mt-0.5 font-mono-tabular text-lg font-bold text-[var(--accent)]">
            {hoveredIdx !== null ? `${activeCoord?.pt.xp ?? 0} XP` : `${totalXp.toLocaleString()} XP`}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-[var(--text-muted)]">Tasks Completed</p>
          <p className="mt-0.5 font-mono-tabular text-lg font-bold text-[var(--text-primary)]">
            {hoveredIdx !== null ? activeCoord?.pt.tasks ?? 0 : totalTasks}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-[var(--text-muted)]">Study Logged</p>
          <p className="mt-0.5 font-mono-tabular text-lg font-bold text-[var(--text-primary)]">
            {hoveredIdx !== null
              ? `${activeCoord?.pt.studyMinutes ?? 0}m`
              : `${series.reduce((s, p) => s + p.studyMinutes, 0)}m`}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-[var(--text-muted)]">Peak Day</p>
          <p className="mt-0.5 font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
            {peakDay.xp > 0 ? `${peakDay.label} · ${peakDay.xp} XP` : 'Start logging today'}
          </p>
        </div>
      </div>

      {/* Interactive Smooth SVG Spline */}
      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-52 w-full select-none overflow-visible"
          role="img"
          aria-label="Daily XP momentum velocity spline chart"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.34" />
              <stop offset="75%" stopColor="var(--accent)" stopOpacity="0.07" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </linearGradient>
            <filter id={lineGlowId} x="-10%" y="-30%" width="120%" height="160%">
              <feGaussianBlur stdDeviation="2.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Horizontal Hairline Grid & Y-Axis Labels */}
          {[0, 0.5, 1].map((t) => {
            const y = PAD_T + chartH - t * chartH;
            const val = Math.round(t * maxVal);
            return (
              <g key={t}>
                <line
                  x1={PAD_L}
                  y1={y}
                  x2={W - PAD_R}
                  y2={y}
                  stroke="var(--border-hairline)"
                  strokeDasharray={t === 0 ? undefined : '3 4'}
                  strokeWidth={1}
                />
                <text
                  x={PAD_L - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-[var(--text-muted)] font-mono-tabular text-[10.5px]"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Subtle Task Volume Bars Underneath */}
          {coords.map((c, idx) => {
            const barH = Math.min(chartH * 0.45, c.pt.tasks * 14);
            if (barH <= 0) return null;
            return (
              <rect
                key={`bar-${c.pt.date}`}
                x={c.x - 4}
                y={PAD_T + chartH - barH}
                width={8}
                height={barH}
                rx={3}
                fill="var(--accent)"
                fillOpacity={hoveredIdx === idx ? 0.35 : 0.14}
              />
            );
          })}

          {/* Smooth Gradient Area & Luminous Spline */}
          {areaPath && (
            <motion.path
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              transition={{duration: 0.35}}
              d={areaPath}
              fill={`url(#${areaGradId})`}
            />
          )}
          {linePath && (
            <motion.path
              initial={{pathLength: 0.2, opacity: 0.5}}
              animate={{pathLength: 1, opacity: 1}}
              transition={{duration: 0.55, ease: [0.16, 1, 0.3, 1]}}
              d={linePath}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2.6}
              strokeLinecap="round"
              filter={`url(#${lineGlowId})`}
            />
          )}

          {/* Crosshair & Active Point */}
          {activeCoord && (
            <g>
              <line
                x1={activeCoord.x}
                y1={PAD_T}
                x2={activeCoord.x}
                y2={PAD_T + chartH}
                stroke="var(--accent)"
                strokeOpacity={0.45}
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <circle
                cx={activeCoord.x}
                cy={activeCoord.y}
                r={9}
                fill="var(--accent)"
                fillOpacity={0.18}
              />
              <circle
                cx={activeCoord.x}
                cy={activeCoord.y}
                r={4.5}
                fill="var(--bg-surface-solid)"
                stroke="var(--accent)"
                strokeWidth={2.4}
              />
            </g>
          )}

          {/* X-Axis Sparse Labels */}
          {coords.map((c, idx) => {
            const step = rangeDays === 7 ? 1 : rangeDays === 14 ? 3 : 6;
            const showLabel = idx === 0 || idx === coords.length - 1 || idx % step === 0;
            if (!showLabel) return null;
            return (
              <text
                key={`lbl-${c.pt.date}`}
                x={c.x}
                y={H - 6}
                textAnchor="middle"
                className="fill-[var(--text-muted)] font-mono-tabular text-[10.5px]"
              >
                {c.pt.label}
              </text>
            );
          })}

          {/* Interactive Hover Scrub Columns */}
          {coords.map((c, idx) => {
            const colW = chartW / Math.max(1, coords.length);
            return (
              <rect
                key={`hit-${c.pt.date}`}
                x={c.x - colW / 2}
                y={PAD_T}
                width={colW}
                height={chartH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() => setHoveredIdx(idx)}
              />
            );
          })}
        </svg>
      </div>
    </LuminousSurface>
  );
};

/**
 * Distinctive Multi-Pillar Cadence & Domain Distribution Breakdown
 */
export const PillarCadenceChart: React.FC = () => {
  const {data, preferences} = useLivoxy();
  const today = isoDateDaysAgo(0);

  const domains = data.progression.domains;
  const totalXp = Math.max(
    1,
    domains.execution + domains.discipline + domains.intellect + domains.vitality,
  );

  const pillars = [
    {key: 'execution', label: 'Execution', xp: domains.execution, color: '#3B82F6'},
    {key: 'discipline', label: 'Discipline', xp: domains.discipline, color: '#10B981'},
    {key: 'intellect', label: 'Intellect', xp: domains.intellect, color: '#8B5CF6'},
    {key: 'vitality', label: 'Vitality', xp: domains.vitality, color: '#F59E0B'},
  ];

  const todayHabitsDone = data.habits.filter((h) => h.completedDates.includes(today)).length;
  const habitPct =
    data.habits.length > 0 ? Math.round((todayHabitsDone / data.habits.length) * 100) : 0;

  const todayWater = data.hydrationLogs
    .filter((h) => h.date === today)
    .reduce((s, h) => s + h.amountMl, 0);
  const waterPct = Math.min(
    100,
    Math.round((todayWater / Math.max(1, preferences.hydrationTargetMl)) * 100),
  );

  const weeklyStudyMins = data.studySessions
    .filter((s) => Date.now() - Date.parse(s.completedAt) <= 7 * 86400000)
    .reduce((sum, s) => sum + s.durationMinutes, 0);
  const weeklyStudyTarget = Math.max(
    180,
    data.studySubjects.reduce((sum, sub) => sum + sub.targetMinutesPerWeek, 0),
  );
  const studyPct = Math.min(100, Math.round((weeklyStudyMins / weeklyStudyTarget) * 100));

  const ringItems = [
    {
      label: 'Habits Today',
      value: `${todayHabitsDone}/${data.habits.length}`,
      pct: habitPct,
      color: '#10B981',
      icon: Flame,
    },
    {
      label: 'Hydration',
      value: `${todayWater} ml`,
      pct: waterPct,
      color: '#3B82F6',
      icon: Droplets,
    },
    {
      label: 'Weekly Study',
      value: `${weeklyStudyMins} min`,
      pct: studyPct,
      color: '#8B5CF6',
      icon: Activity,
    },
  ];

  return (
    <LuminousSurface className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[var(--accent)]" />
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Pillar Balance &amp; Cadence
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Domain XP share &amp; active rhythm gauges
            </p>
          </div>
        </div>
        <span className="font-mono-tabular text-xs font-semibold text-[var(--text-secondary)]">
          {data.progression.totalXp.toLocaleString()} XP total
        </span>
      </div>

      {/* Segmented Proportional Domain Bar */}
      <div>
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
          {pillars.map((p) => {
            const pct = Math.max(4, Math.round((p.xp / totalXp) * 100));
            return (
              <div
                key={p.key}
                style={{width: `${pct}%`, backgroundColor: p.color}}
                className="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                title={`${p.label}: ${p.xp} XP`}
              />
            );
          })}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {pillars.map((p) => {
            const pct = Math.round((p.xp / totalXp) * 100);
            return (
              <div key={p.key} className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{backgroundColor: p.color}}
                  />
                  <span>{p.label}</span>
                </div>
                <p className="font-mono-tabular text-sm font-bold text-[var(--text-primary)]">
                  {p.xp} XP{' '}
                  <span className="text-xs font-normal text-[var(--text-muted)]">({pct}%)</span>
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Crisp Mini Radial Gauges */}
      <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-3">
        {ringItems.map((item) => {
          const Icon = item.icon;
          const r = 22;
          const circ = 2 * Math.PI * r;
          const offset = circ * (1 - item.pct / 100);
          return (
            <div
              key={item.label}
              className="flex items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 p-3"
            >
              <div className="relative h-14 w-14 shrink-0">
                <svg viewBox="0 0 56 56" className="h-14 w-14 -rotate-90">
                  <circle
                    cx="28"
                    cy="28"
                    r={r}
                    fill="none"
                    stroke="var(--border-hairline)"
                    strokeWidth="4.5"
                  />
                  <circle
                    cx="28"
                    cy="28"
                    r={r}
                    fill="none"
                    stroke={item.color}
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={offset}
                    className="transition-all duration-500"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center font-mono-tabular text-[11px] font-bold text-[var(--text-primary)]">
                  {item.pct}%
                </span>
              </div>
              <div className="min-w-0">
                <p className="flex items-center gap-1 text-xs font-medium text-[var(--text-muted)]">
                  <Icon className="h-3.5 w-3.5" style={{color: item.color}} />
                  <span className="truncate">{item.label}</span>
                </p>
                <p className="mt-0.5 truncate font-mono-tabular text-sm font-bold text-[var(--text-primary)]">
                  {item.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </LuminousSurface>
  );
};
