import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ArrowRight, CalendarClock, Check, Clock, GripHorizontal, Minus, Plus, X} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {todayIsoDate} from '../engines/progressionEngine';
import type {TaskItem} from '../types/livoxy';
import {LuminousSurface} from './LuminousSurface';
import {OdometerNumber} from './KineticChoreography';

interface DayTimelineCanvasProps {
  compact?: boolean;
  onOpenFull?: () => void;
}

const START_HOUR = 6; // 06:00
const END_HOUR = 22; // 22:00
const HOUR_HEIGHT = 60; // 1px per minute for crisp 15-min math

function formatMinutes(totalMin: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMin)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Interactive Visual Hourly Time-Blocking Canvas (06:00–22:00).
 * Drag or click unscheduled tasks onto hourly slots, drag blocks to reschedule,
 * and drag bottom handles to resize durations in 15-minute increments.
 */
export const DayTimelineCanvas: React.FC<DayTimelineCanvasProps> = ({
  compact = false,
  onOpenFull,
}) => {
  const {data, preferences, scheduleTaskBlock, toggleTask, setActiveRoute, setTasksViewMode} =
    useLivoxy();
  const today = todayIsoDate();

  const [nowMinutes, setNowMinutes] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [hoverHour, setHoverHour] = useState<number | null>(null);
  const [resizing, setResizing] = useState<{
    taskId: string;
    startY: number;
    initialMinutes: number;
  } | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  // Pointer drag-resize handler (15-min increments)
  useEffect(() => {
    if (!resizing) return;
    const onMove = (e: PointerEvent) => {
      const deltaY = e.clientY - resizing.startY;
      const stepped = Math.round((resizing.initialMinutes + deltaY) / 15) * 15;
      const clamped = Math.max(15, Math.min(240, stepped));
      const task = data.tasks.find((t) => t.id === resizing.taskId);
      if (task && typeof task.scheduledStartMinute === 'number' && task.estimatedMinutes !== clamped) {
        scheduleTaskBlock(task.id, task.scheduledStartMinute, clamped);
      }
    };
    const onUp = () => setResizing(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [data.tasks, resizing, scheduleTaskBlock]);

  const scheduledToday = useMemo(
    () =>
      data.tasks
        .filter((t) => !t.completed && typeof t.scheduledStartMinute === 'number')
        .sort((a, b) => (a.scheduledStartMinute ?? 0) - (b.scheduledStartMinute ?? 0)),
    [data.tasks],
  );

  const unscheduledOpen = useMemo(
    () =>
      data.tasks.filter((t) => !t.completed && typeof t.scheduledStartMinute !== 'number'),
    [data.tasks],
  );

  const totalScheduledMinutes = useMemo(
    () => scheduledToday.reduce((sum, t) => sum + t.estimatedMinutes, 0),
    [scheduledToday],
  );

  const capacityMin = Math.max(60, preferences.dailyCapacityMinutes);
  const bufferMinutes = Math.max(0, capacityMin - totalScheduledMinutes);
  const bufferPct = Math.round((bufferMinutes / capacityMin) * 100);

  const nextAvailableSlot = (duration: number): number => {
    const startCandidate = Math.max(540, Math.ceil(nowMinutes / 30) * 30);
    for (let m = startCandidate; m <= 21 * 60; m += 30) {
      const overlaps = scheduledToday.some((t) => {
        const s = t.scheduledStartMinute ?? 0;
        const e = s + t.estimatedMinutes;
        return m < e && m + duration > s;
      });
      if (!overlaps) return m;
    }
    return 540;
  };

  // ==================== COMPACT DASHBOARD BENTO PREVIEW ====================
  if (compact) {
    return (
      <LuminousSurface tilt className="h-full">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Day Timeline</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              if (onOpenFull) {
                onOpenFull();
              } else {
                setTasksViewMode('timeline');
                setActiveRoute('tasks');
              }
            }}
            className="flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
          >
            Open canvas <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-2 flex items-center gap-3 text-xs text-[var(--text-muted)]">
          <span>
            Scheduled:{' '}
            <OdometerNumber
              value={totalScheduledMinutes}
              suffix="m"
              className="font-semibold text-[var(--text-primary)]"
            />
          </span>
          <span>·</span>
          <span>
            Buffer:{' '}
            <span className="font-mono-tabular font-semibold text-[var(--success)]">
              {bufferPct}%
            </span>
          </span>
        </div>

        <div className="mt-3 space-y-2">
          {scheduledToday.slice(0, 4).map((task) => {
            const start = task.scheduledStartMinute ?? 540;
            const end = start + task.estimatedMinutes;
            return (
              <div
                key={task.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="shrink-0 font-mono-tabular text-xs font-semibold text-[var(--accent)]">
                    {formatMinutes(start)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                      {task.title}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      {formatMinutes(start)} – {formatMinutes(end)} · {task.category}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => toggleTask(task.id, {x: e.clientX, y: e.clientY})}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                  aria-label={`Complete ${task.title}`}
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}

          {scheduledToday.length === 0 && (
            <div className="rounded-xl border border-dashed border-[var(--border-hairline)] py-6 text-center text-xs text-[var(--text-muted)]">
              <p>No time blocks scheduled yet for {today}.</p>
              {unscheduledOpen[0] && (
                <button
                  type="button"
                  onClick={() =>
                    scheduleTaskBlock(
                      unscheduledOpen[0].id,
                      nextAvailableSlot(unscheduledOpen[0].estimatedMinutes),
                    )
                  }
                  className="mt-2 rounded-lg bg-[var(--accent-soft)] px-3 py-1.5 font-semibold text-[var(--accent)]"
                >
                  Schedule "{unscheduledOpen[0].title.slice(0, 26)}"
                </button>
              )}
            </div>
          )}
        </div>
      </LuminousSurface>
    );
  }

  // ==================== FULL INTERACTIVE HOURLY TIMELINE CANVAS ====================
  const hours = Array.from({length: END_HOUR - START_HOUR + 1}, (_, i) => START_HOUR + i);
  const nowOffsetPx = Math.max(
    0,
    Math.min((END_HOUR - START_HOUR) * HOUR_HEIGHT, nowMinutes - START_HOUR * 60),
  );
  const showNowLine = nowMinutes >= START_HOUR * 60 && nowMinutes <= END_HOUR * 60;

  const handleDropOnHour = (hour: number, e: React.DragEvent) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggingTaskId;
    if (taskId) {
      scheduleTaskBlock(taskId, hour * 60);
    }
    setDraggingTaskId(null);
    setHoverHour(null);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Unscheduled Task Tray */}
      <LuminousSurface className="space-y-4 lg:col-span-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Unscheduled Queue</h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Drag onto an hour or tap + to auto-place
            </p>
          </div>
          <span className="font-mono-tabular text-xs font-semibold text-[var(--text-secondary)]">
            {unscheduledOpen.length}
          </span>
        </div>

        {/* Live Capacity Summary */}
        <div className="rounded-xl bg-[var(--bg-subtle)] p-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-secondary)]">Scheduled load</span>
            <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
              {totalScheduledMinutes} / {capacityMin} min
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)]">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
              style={{width: `${Math.min(100, Math.round((totalScheduledMinutes / capacityMin) * 100))}%`}}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
            Recovery buffer:{' '}
            <strong className="font-mono-tabular text-[var(--success)]">
              {bufferMinutes}m ({bufferPct}%)
            </strong>
          </p>
        </div>

        <div className="space-y-2">
          {unscheduledOpen.map((task: TaskItem) => (
            <div
              key={task.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', task.id);
                setDraggingTaskId(task.id);
              }}
              onDragEnd={() => {
                setDraggingTaskId(null);
                setHoverHour(null);
              }}
              className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3 cursor-grab active:cursor-grabbing hover:border-[var(--accent)] transition-colors"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[var(--text-primary)]">{task.title}</p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {task.category} · {task.priority} ·{' '}
                  <span className="font-mono-tabular">{task.estimatedMinutes}m</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => scheduleTaskBlock(task.id, nextAvailableSlot(task.estimatedMinutes))}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] transition-colors"
                title="Place in next open slot"
                aria-label={`Schedule ${task.title}`}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          ))}

          {unscheduledOpen.length === 0 && (
            <p className="py-5 text-center text-xs text-[var(--text-muted)]">
              Every open task is placed on your timeline.
            </p>
          )}
        </div>
      </LuminousSurface>

      {/* Hourly Time-Blocking Grid */}
      <LuminousSurface className="lg:col-span-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Hourly Schedule · {today}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Drag blocks between hours or pull bottom edge to resize
          </p>
        </div>

        <div className="relative max-h-[620px] overflow-y-auto pr-1">
          <div
            ref={gridRef}
            className="relative"
            style={{height: `${(END_HOUR - START_HOUR) * HOUR_HEIGHT}px`}}
          >
            {/* Hourly Slots */}
            {hours.slice(0, -1).map((hour) => {
              const topPx = (hour - START_HOUR) * HOUR_HEIGHT;
              const isOver = hoverHour === hour;
              return (
                <div
                  key={hour}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (hoverHour !== hour) setHoverHour(hour);
                  }}
                  onDragLeave={() => {
                    if (hoverHour === hour) setHoverHour(null);
                  }}
                  onDrop={(e) => handleDropOnHour(hour, e)}
                  style={{top: `${topPx}px`, height: `${HOUR_HEIGHT}px`}}
                  className={`absolute right-0 left-0 flex items-start border-t border-[var(--border-hairline)] transition-colors ${
                    isOver ? 'bg-[var(--accent-soft)]' : ''
                  }`}
                >
                  <span className="w-14 shrink-0 pt-1 pr-3 text-right font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    {String(hour).padStart(2, '0')}:00
                  </span>
                  <div className="h-full flex-1 border-l border-[var(--border-hairline)]" />
                </div>
              );
            })}

            {/* Current Time Hairline */}
            {showNowLine && (
              <div
                style={{top: `${nowOffsetPx}px`}}
                className="pointer-events-none absolute right-0 left-14 z-20 flex items-center"
              >
                <span className="-ml-1.5 h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />
                <span className="h-[1.5px] flex-1 bg-[var(--accent)]" />
              </div>
            )}

            {/* Scheduled Task Blocks */}
            {scheduledToday.map((task) => {
              const startMin = task.scheduledStartMinute ?? 540;
              const topPx = Math.max(0, startMin - START_HOUR * 60);
              const heightPx = Math.max(38, task.estimatedMinutes);
              return (
                <div
                  key={task.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', task.id);
                    setDraggingTaskId(task.id);
                  }}
                  onDragEnd={() => {
                    setDraggingTaskId(null);
                    setHoverHour(null);
                  }}
                  style={{
                    top: `${topPx + 2}px`,
                    height: `${heightPx - 4}px`,
                  }}
                  className="absolute right-2 left-16 z-10 flex flex-col justify-between overflow-hidden rounded-xl border border-[var(--accent-border)] bg-[var(--bg-surface)] px-3 py-1.5 shadow-xs cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {task.title}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                        {formatMinutes(startMin)} – {formatMinutes(startMin + task.estimatedMinutes)} ·{' '}
                        {task.estimatedMinutes}m
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          scheduleTaskBlock(task.id, Math.max(START_HOUR * 60, startMin - 30))
                        }
                        className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                        title="Move 30m earlier"
                        aria-label="Move 30 minutes earlier"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          scheduleTaskBlock(task.id, Math.min((END_HOUR - 1) * 60, startMin + 30))
                        }
                        className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                        title="Move 30m later"
                        aria-label="Move 30 minutes later"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => toggleTask(task.id, {x: e.clientX, y: e.clientY})}
                        className="rounded-md p-1 text-[var(--success)] hover:bg-[var(--bg-subtle)]"
                        title="Complete task"
                        aria-label={`Complete ${task.title}`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => scheduleTaskBlock(task.id, null)}
                        className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--danger)]"
                        title="Return to unscheduled queue"
                        aria-label={`Unschedule ${task.title}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Drag-to-resize duration handle */}
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setResizing({
                        taskId: task.id,
                        startY: e.clientY,
                        initialMinutes: task.estimatedMinutes,
                      });
                    }}
                    className="flex cursor-ns-resize items-center justify-center pt-0.5 text-[var(--text-muted)]/60 hover:text-[var(--accent)]"
                    title="Drag vertically to resize duration"
                  >
                    <GripHorizontal className="h-3 w-3" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </LuminousSurface>
    </div>
  );
};
