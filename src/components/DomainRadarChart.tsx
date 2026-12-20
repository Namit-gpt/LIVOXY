import React, {useId, useMemo, useState} from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import {
  ArrowRight,
  CheckSquare,
  Compass,
  Dumbbell,
  Flame,
  HeartPulse,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {todayIsoDate} from '../engines/progressionEngine';
import {
  computeDomainStats,
  type DomainMetricPoint,
  type LivoxyDomainKey,
} from '../engines/domainStats';
import {LuminousSurface} from './LuminousSurface';

export type {LivoxyDomainKey};

interface DomainRadarChartProps {
  compact?: boolean;
  onNavigate?: () => void;
}

const DOMAIN_ICONS: Record<LivoxyDomainKey, React.ComponentType<{className?: string}>> = {
  tasks: CheckSquare,
  habits: Flame,
  fitness: Dumbbell,
  health: HeartPulse,
};

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{payload?: DomainMetricPoint}>;
}

const RadarTooltip: React.FC<CustomTooltipProps> = ({active, payload}) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-solid)] px-3.5 py-2.5 shadow-lg">
      <div className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <span
            className="h-2 w-2 rounded-full"
            style={{backgroundColor: point.color}}
          />
          {point.domain}
        </span>
        <span className="font-mono-tabular text-xs font-bold text-[var(--accent)]">
          {point.score}%
        </span>
      </div>
      <p className="mt-1 font-mono-tabular text-[11px] font-medium text-[var(--text-primary)]">
        {point.headline}
      </p>
      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{point.detail}</p>
    </div>
  );
};

/**
 * Recharts-powered 4-Domain Radar Chart visualizing real-time progress across
 * LIVOXY's four core domains: Tasks, Habits, Fitness, and Health.
 */
export const DomainRadarChart: React.FC<DomainRadarChartProps> = ({
  compact = false,
  onNavigate,
}) => {
  const {data, preferences, setActiveRoute} = useLivoxy();
  const [selectedDomain, setSelectedDomain] = useState<LivoxyDomainKey>('tasks');
  const uid = useId().replace(/:/g, '');
  const today = todayIsoDate();

  const stats = useMemo(
    () => computeDomainStats(data, preferences, today),
    [data, preferences, today],
  );
  const domainMetrics = stats.metrics;
  const overallBalancePct = stats.overallBalancePct;

  const activeMetric =
    domainMetrics.find((m) => m.key === selectedDomain) ?? domainMetrics[0];

  const fillGradId = `livoxy-radar-fill-${uid}`;

  return (
    <LuminousSurface tilt className="h-full">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-[var(--accent)]" />
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              4-Domain Balance
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Tasks · Habits · Fitness · Health ·{' '}
              <span className="font-mono-tabular font-semibold text-[var(--text-secondary)]">
                {overallBalancePct}% avg
              </span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onNavigate ?? (() => setActiveRoute('analytics'))}
          className="flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
        >
          Deep review <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
        {/* Recharts Responsive Radar Visualization */}
        <div className="h-52 w-full sm:col-span-5 xl:h-56 xl:col-span-6">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="72%" data={domainMetrics}>
              <defs>
                <radialGradient id={fillGradId} cx="50%" cy="50%" r="60%">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.44} />
                  <stop offset="75%" stopColor="var(--accent)" stopOpacity={0.18} />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.07} />
                </radialGradient>
              </defs>

              <PolarGrid stroke="var(--border-strong)" strokeOpacity={0.45} />
              <PolarAngleAxis
                dataKey="domain"
                tick={{
                  fill: 'var(--text-secondary)',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              />
              <PolarRadiusAxis
                angle={45}
                domain={[0, 100]}
                tickCount={5}
                axisLine={false}
                tick={{
                  fill: 'var(--text-muted)',
                  fontSize: 10.5,
                }}
              />
              <Tooltip wrapperClassName="hidden sm:block" content={<RadarTooltip />} />
              <Radar
                name="Domain Progress"
                dataKey="score"
                stroke="var(--accent)"
                strokeWidth={2.4}
                fill={`url(#${fillGradId})`}
                fillOpacity={1}
                isAnimationActive
                animationDuration={420}
                dot={{
                  r: 4.5,
                  fill: 'var(--bg-surface-solid)',
                  stroke: 'var(--accent)',
                  strokeWidth: 2.2,
                }}
                activeDot={{
                  r: 6.5,
                  fill: 'var(--accent)',
                  stroke: 'var(--bg-surface-solid)',
                  strokeWidth: 2,
                }}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        {/* Interactive Domain Detail & Direct Navigation Column */}
        <div className="space-y-2.5 sm:col-span-7 xl:col-span-6">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 p-3">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{backgroundColor: activeMetric.color}}
                />
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {activeMetric.domain}
                </p>
              </div>
              <span className="font-mono-tabular text-sm font-bold text-[var(--accent)]">
                {activeMetric.score}%
              </span>
            </div>

            <p className="mt-1 font-mono-tabular text-xs font-medium text-[var(--text-primary)]">
              {activeMetric.headline}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {activeMetric.detail}
            </p>

            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-solid)]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(4, activeMetric.score)}%`,
                  backgroundColor: activeMetric.color,
                }}
              />
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--text-muted)]">
                {activeMetric.summary}
              </span>
              <button
                type="button"
                onClick={() => setActiveRoute(activeMetric.route)}
                className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[var(--accent)] hover:underline whitespace-nowrap"
              >
                Open <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {domainMetrics.map((m) => {
              const Icon = DOMAIN_ICONS[m.key];
              const selected = m.key === selectedDomain;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setSelectedDomain(m.key)}
                  onDoubleClick={() => setActiveRoute(m.route)}
                  className={`flex min-h-9 items-center justify-between rounded-xl border px-2.5 py-1.5 text-left text-xs transition-colors ${
                    selected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-hairline)] bg-transparent text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate font-medium">{m.domain}</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] font-semibold">
                    {m.score}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </LuminousSurface>
  );
};
