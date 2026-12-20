import React, {useEffect, useState} from 'react';
import {BookOpen, CheckCircle2, Maximize2, Pause, Play, Plus, RotateCcw, Square} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {AnimatedProgressRing} from '../components/KineticPrimitives';
import {LuminousSurface} from '../components/LuminousSurface';

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const StudyView: React.FC = () => {
  const {
    data,
    addStudySubject,
    addStudyChapter,
    cycleChapterStatus,
    startStudyTimer,
    togglePauseStudyTimer,
    completeStudyTimer,
    cancelStudyTimer,
    logPracticeSession,
    setZenFocusOpen,
  } = useLivoxy();

  const [selectedSubjectId, setSelectedSubjectId] = useState(
    data.studySubjects[0]?.id ?? '',
  );
  const [timerMinutes, setTimerMinutes] = useState(25);
  const [now, setNow] = useState(Date.now());
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectGoal, setNewSubjectGoal] = useState('');
  const [chapterInput, setChapterInput] = useState<Record<string, string>>({});
  const [practiceMins, setPracticeMins] = useState(30);
  const [practiceScore, setPracticeScore] = useState(88);

  useEffect(() => {
    if (!data.activeStudyTimer?.isRunning) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [data.activeStudyTimer?.isRunning]);

  useEffect(() => {
    if (
      data.studySubjects.length > 0 &&
      !data.studySubjects.some((s) => s.id === selectedSubjectId)
    ) {
      setSelectedSubjectId(data.studySubjects[0].id);
    }
  }, [data.studySubjects, selectedSubjectId]);

  const activeTimer = data.activeStudyTimer;
  const elapsedSeconds = activeTimer
    ? activeTimer.accumulatedSeconds +
      (activeTimer.isRunning ? Math.floor((now - activeTimer.startedAt) / 1000) : 0)
    : 0;
  const targetSeconds = (activeTimer?.targetMinutes ?? timerMinutes) * 60;
  const timerProgress = Math.min(1, elapsedSeconds / Math.max(1, targetSeconds));

  const totalStudyMinutes = data.studySessions.reduce((sum, s) => sum + s.durationMinutes, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Study & Focus Studio</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Deep focus timers, chapter mastery tracking, and timed practice drills that build Intellect XP.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-xs text-[var(--text-secondary)]">
            Total logged:{' '}
            <strong className="font-mono-tabular text-[var(--text-primary)]">{totalStudyMinutes} min</strong>
          </p>
          <button
            type="button"
            onClick={() => setZenFocusOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Zen Focus
          </button>
        </div>
      </div>

      {/* Focus Timer + Practice Logger Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <LuminousSurface as="section" className="flex flex-col items-center gap-6 lg:col-span-7 sm:flex-row">
          <AnimatedProgressRing
            progress={activeTimer ? timerProgress : 0}
            size={156}
            strokeWidth={10}
            label={activeTimer ? formatClock(elapsedSeconds) : `${timerMinutes}:00`}
            sublabel={activeTimer ? (activeTimer.isRunning ? 'Focusing' : 'Paused') : 'Ready'}
          />

          <div className="flex-1 w-full space-y-4">
            <div>
              <p className="text-xs text-[var(--text-muted)]">Focus Timer</p>
              <h2 className="mt-0.5 text-lg font-semibold text-[var(--text-primary)]">
                {activeTimer ? activeTimer.subjectName : 'Configure Deep Work Block'}
              </h2>
            </div>

            {!activeTimer ? (
              <>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    value={selectedSubjectId || data.studySubjects[0]?.id || 'general_focus'}
                    onChange={(e) => setSelectedSubjectId(e.target.value)}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
                  >
                    {data.studySubjects.length === 0 ? (
                      <option value="general_focus">Deep Focus (General)</option>
                    ) : (
                      data.studySubjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))
                    )}
                  </select>
                  <div className="flex items-center gap-1.5">
                    {[15, 25, 45, 60].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setTimerMinutes(m)}
                        className={`flex-1 rounded-xl border py-2 text-xs font-mono-tabular font-medium ${
                          timerMinutes === m
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => {
                    const subj =
                      data.studySubjects.find((s) => s.id === selectedSubjectId) ??
                      data.studySubjects[0];
                    startStudyTimer(
                      subj?.id ?? 'general_focus',
                      timerMinutes,
                      subj?.name ?? 'Deep Focus',
                    );
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)]"
                >
                  <Play className="h-4 w-4" /> Start Focus Timer
                </button>
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={togglePauseStudyTimer}
                  className="flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  {activeTimer.isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {activeTimer.isRunning ? 'Pause' : 'Resume'}
                </button>
                <button
                  onClick={completeStudyTimer}
                  className="flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)]"
                >
                  <CheckCircle2 className="h-4 w-4" /> Finish & Save
                </button>
                <button
                  onClick={cancelStudyTimer}
                  className="flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-3 py-2.5 text-sm text-[var(--text-muted)] transition-colors hover:border-[var(--danger)] hover:text-[var(--danger)]"
                >
                  <Square className="h-3.5 w-3.5" /> Discard
                </button>
              </div>
            )}
          </div>
        </LuminousSurface>

        {/* Quick Practice Drill Log */}
        <LuminousSurface as="section" className="space-y-4 lg:col-span-5">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Log Practice Drill</h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Record timed problem sets or mock exams for Intellect XP.
            </p>
          </div>
          {data.studySubjects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 px-4 py-8 text-center">
              <BookOpen className="mx-auto h-5 w-5 text-[var(--accent)] opacity-80" />
              <p className="mt-2.5 text-xs font-medium text-[var(--text-primary)]">
                Add a subject below to log drills
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
                Or jump straight into a Deep Focus timer on the left anytime.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <select
                value={selectedSubjectId || data.studySubjects[0]?.id || ''}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                aria-label="Practice subject"
                className="min-h-10 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                {data.studySubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[var(--text-muted)]">Duration (min)</label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={practiceMins}
                    onChange={(e) => setPracticeMins(Number(e.target.value))}
                    className="mt-1 min-h-10 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm tabular-nums text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-muted)]">Score (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={practiceScore}
                    onChange={(e) => setPracticeScore(Number(e.target.value))}
                    className="mt-1 min-h-10 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm tabular-nums text-[var(--text-primary)]"
                  />
                </div>
              </div>
              <button
                onClick={() =>
                  logPracticeSession(
                    selectedSubjectId || data.studySubjects[0]?.id || '',
                    practiceMins,
                    practiceScore,
                  )
                }
                className="min-h-11 w-full rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] py-2.5 text-sm font-semibold text-[var(--accent)] transition-opacity hover:opacity-90"
              >
                Save Practice Record
              </button>
            </div>
          )}
        </LuminousSurface>
      </div>

      {/* Add Subject Row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!newSubjectName.trim()) return;
          addStudySubject(newSubjectName, newSubjectGoal, 180);
          setNewSubjectName('');
          setNewSubjectGoal('');
        }}
        className="livoxy-surface rounded-2xl p-4 flex flex-col gap-2 sm:flex-row"
      >
        <input
          value={newSubjectName}
          onChange={(e) => setNewSubjectName(e.target.value)}
          placeholder="New subject (e.g., Operating Systems)..."
          className="flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
        />
        <input
          value={newSubjectGoal}
          onChange={(e) => setNewSubjectGoal(e.target.value)}
          placeholder="Exam or target outcome..."
          className="flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
        />
        <button
          type="submit"
          className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" /> Add Subject
        </button>
      </form>

      {/* Subjects & Chapters Grid */}
      {data.studySubjects.length === 0 ? (
        <LuminousSurface as="section" className="py-10 text-center">
          <p className="text-sm font-medium text-[var(--text-primary)]">No study subjects yet</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Add a course, book, or skill above—or start a general Deep Focus timer right away.
          </p>
        </LuminousSurface>
      ) : (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {data.studySubjects.map((subject) => {
          const masteredCount = subject.chapters.filter((c) => c.status === 'mastered').length;
          return (
            <LuminousSurface as="section" key={subject.id} className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
                    <BookOpen className="h-4 w-4 text-[var(--accent)]" />
                    {subject.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {subject.examOrGoal} · {masteredCount}/{subject.chapters.length} mastered
                  </p>
                </div>
                <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                  {subject.targetMinutesPerWeek}m/wk
                </span>
              </div>

              <div className="divide-y divide-[var(--border-hairline)]">
                {subject.chapters.map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => cycleChapterStatus(subject.id, ch.id)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-[var(--bg-subtle)]/50 rounded-lg px-2 -mx-2"
                    title="Click to cycle mastery status"
                  >
                    <span className="text-sm text-[var(--text-primary)]">{ch.title}</span>
                    <span
                      className={`flex items-center gap-1.5 text-xs font-medium shrink-0 ${
                        ch.status === 'mastered'
                          ? 'text-[var(--success)]'
                          : ch.status === 'revised'
                            ? 'text-[var(--accent)]'
                            : ch.status === 'in_progress'
                              ? 'text-[var(--warning)]'
                              : 'text-[var(--text-muted)]'
                      }`}
                    >
                      <RotateCcw className="h-3 w-3 opacity-70" />
                      {ch.status.replace('_', ' ')}
                    </span>
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = chapterInput[subject.id] ?? '';
                  if (!val.trim()) return;
                  addStudyChapter(subject.id, val);
                  setChapterInput((prev) => ({...prev, [subject.id]: ''}));
                }}
                className="flex items-center gap-2 pt-2 border-t border-[var(--border-hairline)]"
              >
                <input
                  value={chapterInput[subject.id] ?? ''}
                  onChange={(e) =>
                    setChapterInput((prev) => ({...prev, [subject.id]: e.target.value}))
                  }
                  placeholder="Add chapter..."
                  className="flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  className="rounded-xl border border-[var(--border-hairline)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  Add
                </button>
              </form>
            </LuminousSurface>
          );
        })}
      </div>
      )}

      {/* Recent Sessions */}
      <LuminousSurface as="section">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Recent Study Sessions</h2>
        {data.studySessions.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--text-muted)]">
            Completed focus timers and practice drills will appear here.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-[var(--border-hairline)]">
            {data.studySessions.slice(0, 6).map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div>
                  <p className="font-medium text-[var(--text-primary)]">{s.subjectName}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {s.sessionType}
                    {typeof s.scorePercent === 'number' ? ` · Score ${s.scorePercent}%` : ''} ·{' '}
                    {new Date(s.completedAt).toLocaleDateString()}
                  </p>
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)]">
                  {s.durationMinutes} min
                </span>
              </div>
            ))}
          </div>
        )}
      </LuminousSurface>
    </div>
  );
};
