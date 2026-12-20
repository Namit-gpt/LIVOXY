import React, {useMemo, useState} from 'react';
import {motion, Reorder} from 'motion/react';
import {
  Calendar,
  CalendarClock,
  CheckSquare,
  GripVertical,
  List,
  Lock,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {todayIsoDate} from '../engines/progressionEngine';
import {LuminousSurface} from '../components/LuminousSurface';
import {AnimatedCheckmark, SwipeableActionRow} from '../components/KineticChoreography';
import {DayTimelineCanvas} from '../components/DayTimelineCanvas';
import type {PrivacyLevel, TaskCategory, TaskPriority} from '../types/livoxy';

const CATEGORIES: Array<'All' | TaskCategory> = [
  'All',
  'Work',
  'Study',
  'Fitness',
  'Personal',
  'Life',
  'Goals',
];

function tomorrowIsoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

export const TasksView: React.FC = () => {
  const {
    data,
    tasksViewMode,
    setTasksViewMode,
    addTask,
    toggleTask,
    rescheduleTask,
    deleteTask,
    reorderTasks,
  } = useLivoxy();
  const [category, setCategory] = useState<'All' | TaskCategory>('All');
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('high');
  const [newCategory, setNewCategory] = useState<TaskCategory>('Work');
  const [minutes, setMinutes] = useState(30);
  const [privacy, setPrivacy] = useState<PrivacyLevel>('standard');
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);

  const today = todayIsoDate();
  const tomorrow = tomorrowIsoDate();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.tasks.filter((t) => {
      if (category !== 'All' && t.category !== category) return false;
      if (q && !t.title.toLowerCase().includes(q) && !(t.notes ?? '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [category, data.tasks, search]);

  const todayAndOverdue = filtered.filter((t) => !t.completed && t.dueDate <= today);
  const upcoming = filtered.filter((t) => !t.completed && t.dueDate > today);
  const completed = filtered.filter((t) => t.completed);

  const canReorder = category === 'All' && search.trim() === '';

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addTask({
      title,
      category: newCategory,
      priority,
      dueDate: today,
      estimatedMinutes: minutes,
      privacyLevel: privacy,
    });
    setTitle('');
  };

  const handleReorderGroup = (reordered: typeof filtered, others: typeof filtered) => {
    reorderTasks([...reordered.map((t) => t.id), ...others.map((t) => t.id)]);
  };

  const renderTaskRow = (task: (typeof filtered)[number], draggable = false) => {
    const isOverdue = !task.completed && task.dueDate < today;
    const isPinnedToday = !task.completed && task.pinnedDate === today;

    const inner = (
      <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-1.5">
          {draggable && (
            <GripVertical className="mt-2.5 h-4 w-4 shrink-0 text-[var(--text-muted)]/60" />
          )}
          <button
            onClick={(e) => toggleTask(task.id, {x: e.clientX, y: e.clientY})}
            aria-label={`Toggle ${task.title}`}
            className="-ml-1.5 -my-1.5 flex h-11 w-11 shrink-0 items-center justify-center"
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-md border transition-colors ${
                task.completed
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'border-[var(--border-strong)] hover:border-[var(--accent)]'
              }`}
            >
              <AnimatedCheckmark checked={task.completed} />
            </span>
          </button>
          <div className="min-w-0">
            <p
              className={`flex items-center gap-1.5 text-sm font-medium ${
                task.completed
                  ? 'text-[var(--text-muted)] line-through'
                  : 'text-[var(--text-primary)]'
              }`}
            >
              {isPinnedToday && (
                <Star className="h-3.5 w-3.5 shrink-0 fill-[var(--accent)] text-[var(--accent)]" />
              )}
              <span className="truncate">{task.title}</span>
            </p>
            {task.notes && (
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{task.notes}</p>
            )}
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <span>{task.category}</span>
              <span>·</span>
              <span
                className={
                  task.priority === 'urgent'
                    ? 'font-semibold text-[var(--danger)]'
                    : task.priority === 'high'
                      ? 'font-medium text-[var(--warning)]'
                      : ''
                }
              >
                {task.priority}
              </span>
              <span>·</span>
              <span className="font-mono-tabular">{task.estimatedMinutes}m</span>
              <span>·</span>
              <span className={isOverdue ? 'font-semibold text-[var(--danger)]' : 'font-mono-tabular'}>
                {isOverdue ? `Overdue (${task.dueDate})` : task.dueDate}
              </span>
              {typeof task.scheduledStartMinute === 'number' && !task.completed && (
                <>
                  <span>·</span>
                  <span className="font-mono-tabular text-[var(--accent)]">
                    {String(Math.floor(task.scheduledStartMinute / 60)).padStart(2, '0')}:
                    {String(task.scheduledStartMinute % 60).padStart(2, '0')}
                  </span>
                </>
              )}
              {task.privacyLevel !== 'standard' && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                    <Lock className="h-3 w-3" /> Private
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 pl-9 sm:pl-0">
          {rescheduleId === task.id ? (
            <input
              type="date"
              defaultValue={task.dueDate}
              onChange={(e) => {
                if (e.target.value) rescheduleTask(task.id, e.target.value);
                setRescheduleId(null);
              }}
              onBlur={() => setRescheduleId(null)}
              autoFocus
              className="rounded-lg border border-[var(--accent)] bg-[var(--bg-subtle)] px-2 py-1 text-xs text-[var(--text-primary)]"
            />
          ) : (
            !task.completed && (
              <button
                onClick={() => setRescheduleId(task.id)}
                className="rounded-lg border border-[var(--border-hairline)] p-2 text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                title="Reschedule task"
              >
                <Calendar className="h-3.5 w-3.5" />
              </button>
            )
          )}
          <button
            onClick={() => deleteTask(task.id)}
            className="rounded-lg border border-[var(--border-hairline)] p-2 text-[var(--text-muted)] hover:border-[var(--danger)] hover:text-[var(--danger)]"
            title="Delete task"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );

    if (task.completed) return inner;

    return (
      <SwipeableActionRow
        onSwipeComplete={(coords) => toggleTask(task.id, coords)}
        onSwipeDefer={() => rescheduleTask(task.id, tomorrow)}
      >
        {inner}
      </SwipeableActionRow>
    );
  };

  const renderSection = (
    heading: string,
    items: typeof filtered,
    otherItems: typeof filtered,
    enableDrag = false,
  ) => (
    <LuminousSurface>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">{heading}</h2>
          {enableDrag && canReorder && items.length > 0 && (
            <p className="text-[11px] text-[var(--text-muted)]">
              Swipe right to complete · Swipe left for tomorrow · Drag vertically to prioritize
            </p>
          )}
        </div>
        <span className="font-mono-tabular text-xs text-[var(--text-muted)]">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="mt-4 text-xs text-[var(--text-muted)]">No tasks in this section.</p>
      ) : enableDrag && canReorder ? (
        <Reorder.Group
          axis="y"
          values={items}
          onReorder={(reordered) => handleReorderGroup(reordered, otherItems)}
          className="mt-3 divide-y divide-[var(--border-hairline)]"
        >
          {items.map((task) => (
            <Reorder.Item
              key={task.id}
              value={task}
              className="cursor-grab active:cursor-grabbing"
            >
              {renderTaskRow(task, true)}
            </Reorder.Item>
          ))}
        </Reorder.Group>
      ) : (
        <div className="mt-3 divide-y divide-[var(--border-hairline)]">
          {items.map((task) => (
            <div key={task.id}>{renderTaskRow(task, false)}</div>
          ))}
        </div>
      )}
    </LuminousSurface>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center justify-between gap-3 sm:block">
          <div className="min-w-0">
            <h1 className="hidden text-2xl font-bold text-[var(--text-primary)] sm:block">
              Tasks & Schedule
            </h1>
            <p className="mt-1 hidden text-sm text-[var(--text-secondary)] sm:block">
              Manage priorities with gesture check-ins or arrange your day visually on the hourly timeline.
            </p>
            <p className="text-xs font-medium text-[var(--text-muted)] sm:hidden">
              {todayAndOverdue.length + upcoming.length} open · {completed.length} done
            </p>
          </div>

          {/* Segmented List / Hourly Timeline Switch — inline on mobile */}
          <div className="inline-flex shrink-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1 sm:hidden">
            <button
              type="button"
              onClick={() => setTasksViewMode('list')}
              className={`relative inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tasksViewMode === 'list' ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-muted)]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setTasksViewMode('timeline')}
              className={`relative inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tasksViewMode === 'timeline' ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-muted)]'
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              <span>Timeline</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented List / Hourly Timeline Switch — desktop/tablet */}
          <div className="hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1 sm:inline-flex">
            <button
              type="button"
              onClick={() => setTasksViewMode('list')}
              className={`relative inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                tasksViewMode === 'list' ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {tasksViewMode === 'list' && (
                <motion.span
                  layoutId="tasksViewModePill"
                  transition={{type: 'spring', stiffness: 420, damping: 32}}
                  className="absolute inset-0 rounded-lg bg-[var(--bg-surface-solid)] shadow-xs"
                />
              )}
              <List className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">List</span>
            </button>
            <button
              type="button"
              onClick={() => setTasksViewMode('timeline')}
              className={`relative inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                tasksViewMode === 'timeline'
                  ? 'text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {tasksViewMode === 'timeline' && (
                <motion.span
                  layoutId="tasksViewModePill"
                  transition={{type: 'spring', stiffness: 420, damping: 32}}
                  className="absolute inset-0 rounded-lg bg-[var(--bg-surface-solid)] shadow-xs"
                />
              )}
              <CalendarClock className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">Timeline</span>
            </button>
          </div>

          {tasksViewMode === 'list' && (data.tasks.length > 0 || search.trim().length > 0) && (
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter tasks..."
                className="min-h-10 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* Calm Single-Line Task Composer with Expandable Options */}
      <LuminousSurface as="div" className="!p-3 sm:!p-4">
        <form onSubmit={handleAdd} className="space-y-3">
          <div className="flex items-center gap-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Add a task for today..."
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setOptionsOpen((v) => !v)}
              aria-expanded={optionsOpen}
              aria-label="Task options"
              className={`inline-flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap sm:w-auto sm:px-3 ${
                optionsOpen
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">{newCategory} · {minutes}m</span>
            </button>
            <button
              type="submit"
              aria-label="Add task"
              className="flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] text-sm font-semibold text-[var(--accent-fg)] transition-opacity hover:opacity-95 whitespace-nowrap sm:w-auto sm:px-5"
            >
              <Plus className="h-[18px] w-[18px] sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Add</span>
            </button>
          </div>

          {optionsOpen && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3 text-xs">
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as TaskCategory)}
                aria-label="Task category"
                className="min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--text-primary)]"
              >
                {(['Work', 'Study', 'Fitness', 'Personal', 'Life', 'Goals'] as TaskCategory[]).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                aria-label="Task priority"
                className="min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--text-primary)]"
              >
                <option value="urgent">Urgent priority</option>
                <option value="high">High priority</option>
                <option value="medium">Medium priority</option>
                <option value="low">Low priority</option>
              </select>
              <label className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value))}
                  aria-label="Estimated minutes"
                  className="min-h-9 w-20 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-mono-tabular text-[var(--text-primary)]"
                />
                <span>min</span>
              </label>
              <select
                value={privacy}
                onChange={(e) => setPrivacy(e.target.value as PrivacyLevel)}
                aria-label="Task privacy level"
                className="min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[var(--text-primary)]"
              >
                <option value="standard">Standard</option>
                <option value="privateSensitive">Private</option>
                <option value="neverAi">Strictly Private</option>
              </select>
            </div>
          )}
        </form>
      </LuminousSurface>

      {tasksViewMode === 'timeline' ? (
        <DayTimelineCanvas />
      ) : data.tasks.length === 0 ? (
        <LuminousSurface className="flex flex-col items-center px-6 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <CheckSquare className="h-6 w-6" />
          </span>
          <h2 className="mt-4 font-display text-lg font-semibold text-[var(--text-primary)]">
            A clean slate for today
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
            Capture your next priority above, or start with a quick suggestion below.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {[
              {title: 'Plan top 3 priorities', category: 'Work' as TaskCategory, minutes: 15, priority: 'high' as TaskPriority},
              {title: 'Deep focus work block', category: 'Work' as TaskCategory, minutes: 45, priority: 'high' as TaskPriority},
              {title: 'Evening desk reset', category: 'Life' as TaskCategory, minutes: 10, priority: 'low' as TaskPriority},
            ].map((starter) => (
              <button
                key={starter.title}
                type="button"
                onClick={() =>
                  addTask({
                    title: starter.title,
                    category: starter.category,
                    priority: starter.priority,
                    dueDate: today,
                    estimatedMinutes: starter.minutes,
                    privacyLevel: 'standard',
                  })
                }
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <Plus className="h-3.5 w-3.5" />
                {starter.title}
              </button>
            ))}
          </div>
        </LuminousSurface>
      ) : (
        <>
          {/* Category Segmented Bar */}
          <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`relative shrink-0 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  category === c
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {category === c && (
                  <motion.span
                    layoutId="taskCategoryHighlight"
                    transition={{type: 'spring', stiffness: 420, damping: 32}}
                    className="absolute inset-0 rounded-lg bg-[var(--bg-surface-solid)] shadow-xs"
                  />
                )}
                <span className="relative z-10">{c}</span>
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {renderSection('Today & Overdue', todayAndOverdue, [...upcoming, ...completed], true)}
            {(upcoming.length > 0 || category !== 'All') &&
              renderSection('Upcoming', upcoming, [...todayAndOverdue, ...completed], true)}
            {completed.length > 0 &&
              renderSection('Completed', completed, [...todayAndOverdue, ...upcoming], false)}
          </div>
        </>
      )}
    </div>
  );
};
