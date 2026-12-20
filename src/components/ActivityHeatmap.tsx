import React, {useMemo, useState} from 'react';
import {Flame} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {LuminousSurface} from './LuminousSurface';

interface DayCell {
  iso: string;
  label: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

function isoFromOffset(daysAgo: number): {iso: string; label: string} {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const label = d.toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
  return {iso: `${y}-${m}-${day}`, label};
}

/**
 * Interactive 12-Week (84-Day) Activity & Streak Heatmap aggregated live
 * from completed tasks, habit check-ins, study sessions, and workouts.
 */
export const ActivityHeatmap: React.FC = () => {
  const {data} = useLivoxy();
  const [selectedDay, setSelectedDay] = useState<DayCell | null>(null);

  const {weeks, activeDays, totalActions, currentStreak} = useMemo(() => {
    const counts = new Map<string, number>();
    const bump = (iso?: string) => {
      if (!iso) return;
      const key = iso.slice(0, 10);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    };

    for (const h of data.habits) {
      for (const d of h.completedDates) bump(d);
    }
    for (const t of data.tasks) {
      if (t.completed && t.completedAt) bump(t.completedAt);
    }
    for (const s of data.studySessions) bump(s.completedAt);
    for (const w of data.completedWorkouts) bump(w.completedAt);

    const cells: DayCell[] = [];
    for (let i = 83; i >= 0; i--) {
      const {iso, label} = isoFromOffset(i);
      const count = counts.get(iso) ?? 0;
      const level: DayCell['level'] =
        count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4;
      cells.push({iso, label, count, level});
    }

    const grouped: DayCell[][] = [];
    for (let w = 0; w < 12; w++) {
      grouped.push(cells.slice(w * 7, w * 7 + 7));
    }

    let streak = 0;
    for (let i = cells.length - 1; i >= 0; i--) {
      if (cells[i].count > 0) streak++;
      else if (i < cells.length - 1) break;
    }

    const active = cells.filter((c) => c.count > 0).length;
    const total = cells.reduce((sum, c) => sum + c.count, 0);

    return {weeks: grouped, activeDays: active, totalActions: total, currentStreak: streak};
  }, [data.completedWorkouts, data.habits, data.studySessions, data.tasks]);

  const activeCell = selectedDay ?? weeks[weeks.length - 1]?.[6] ?? null;

  const opacityForLevel: Record<DayCell['level'], string> = {
    0: 'bg-[var(--bg-subtle)] border-[var(--border-hairline)]',
    1: 'bg-[var(--accent)]/25 border-[var(--accent)]/30',
    2: 'bg-[var(--accent)]/50 border-[var(--accent)]/45',
    3: 'bg-[var(--accent)]/75 border-[var(--accent)]/60',
    4: 'bg-[var(--accent)] border-[var(--accent)]',
  };

  return (
    <LuminousSurface>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            12-Week Rhythm
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
              {totalActions}
            </span>{' '}
            completed actions across{' '}
            <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
              {activeDays}
            </span>{' '}
            active days
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-[var(--text-primary)]">
            <Flame className="h-3.5 w-3.5 text-[var(--accent)]" />
            {currentStreak}d active
          </span>
          {activeCell && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {activeCell.label}:{' '}
                <strong className="text-[var(--text-primary)]">
                  {activeCell.count} {activeCell.count === 1 ? 'action' : 'actions'}
                </strong>
              </span>
            </>
          )}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto pb-1">
        <div className="grid min-w-[440px] grid-cols-12 gap-1.5">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="grid grid-rows-7 gap-1.5">
              {week.map((day) => {
                const isSelected = activeCell?.iso === day.iso;
                return (
                  <button
                    key={day.iso}
                    type="button"
                    onMouseEnter={() => setSelectedDay(day)}
                    onFocus={() => setSelectedDay(day)}
                    onClick={() => setSelectedDay(day)}
                    aria-label={`${day.label}: ${day.count} actions`}
                    className={`h-3.5 w-full rounded-[4px] border transition-transform hover:scale-110 ${
                      opacityForLevel[day.level]
                    } ${isSelected ? 'ring-1 ring-[var(--text-primary)] ring-offset-1 ring-offset-[var(--bg-canvas)]' : ''}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <span>12 weeks ago</span>
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className={`h-2.5 w-2.5 rounded-[3px] border ${opacityForLevel[lvl]}`}
            />
          ))}
          <span>More</span>
        </div>
        <span>Today</span>
      </div>
    </LuminousSurface>
  );
};
