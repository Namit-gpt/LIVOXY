import React, {useState} from 'react';
import {Droplets, Heart, Lock} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {todayIsoDate} from '../engines/progressionEngine';
import {AnimatedProgressRing} from '../components/KineticPrimitives';
import {LuminousSurface} from '../components/LuminousSurface';
import type {MoodEntry, PrivacyLevel} from '../types/livoxy';

export const HealthView: React.FC = () => {
  const {data, preferences, logHydration, logMood} = useLivoxy();
  const [customMl, setCustomMl] = useState(300);
  const [moodScore, setMoodScore] = useState<MoodEntry['score']>(4);
  const [energy, setEnergy] = useState(8);
  const [note, setNote] = useState('');
  const [privacy, setPrivacy] = useState<PrivacyLevel>('privateSensitive');

  const today = todayIsoDate();
  const todayLogs = data.hydrationLogs.filter((h) => h.date === today);
  const todayTotalMl = todayLogs.reduce((sum, h) => sum + h.amountMl, 0);
  const pct = Math.min(1, todayTotalMl / Math.max(1, preferences.hydrationTargetMl));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Health & Wellbeing</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Stay hydrated and capture quiet daily reflections—mood notes always stay private on your device.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Hydration Tracker */}
        <LuminousSurface className="space-y-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
              <Droplets className="h-4 w-4 text-[var(--accent)]" /> Daily Hydration
            </h2>
            <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
              Goal {preferences.hydrationTargetMl} ml
            </span>
          </div>

          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <AnimatedProgressRing
              progress={pct}
              size={144}
              strokeWidth={10}
              label={`${todayTotalMl} ml`}
              sublabel={`${Math.round(pct * 100)}% of goal`}
            />

            <div className="w-full flex-1 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {[250, 350, 500, 750].map((ml) => (
                  <button
                    key={ml}
                    onClick={() => logHydration(ml)}
                    className="min-h-11 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 py-2.5 text-sm font-semibold tabular-nums text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/50 hover:text-[var(--accent)]"
                  >
                    +{ml} ml
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  logHydration(customMl);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="number"
                  min={50}
                  max={2000}
                  value={customMl}
                  onChange={(e) => setCustomMl(Number(e.target.value))}
                  className="min-h-11 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 font-mono-tabular text-sm text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  className="min-h-11 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] whitespace-nowrap"
                >
                  Log ml
                </button>
              </form>
            </div>
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-3">
            <p className="mb-2 text-xs font-medium text-[var(--text-muted)]">
              Today’s Logs ({todayLogs.length})
            </p>
            {todayLogs.length === 0 ? (
              <p className="rounded-xl bg-[var(--bg-subtle)]/55 px-3.5 py-4 text-center text-xs text-[var(--text-muted)]">
                Tap a quick-add button above to record your first sip today.
              </p>
            ) : (
              <div className="max-h-40 divide-y divide-[var(--border-hairline)] overflow-y-auto text-xs">
                {todayLogs.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between py-2">
                    <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                      +{entry.amountMl} ml
                    </span>
                    <span className="tabular-nums text-[var(--text-muted)]">
                      {new Date(entry.loggedAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </LuminousSurface>

        {/* Private Mood Check-In */}
        <LuminousSurface className="space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
              <Heart className="h-4 w-4 text-[var(--accent)]" /> Mood & Energy
            </h2>
            <span className="inline-flex items-center gap-1 text-xs text-[var(--accent)]">
              <Lock className="h-3.5 w-3.5" /> Private
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              logMood(moodScore, energy, note, privacy);
              setNote('');
            }}
            className="space-y-4"
          >
            <div>
              <p className="mb-2 text-xs text-[var(--text-muted)]">How do you feel right now?</p>
              <div className="grid grid-cols-5 gap-2">
                {(
                  [
                    [1, 'Drained'],
                    [2, 'Low'],
                    [3, 'Steady'],
                    [4, 'Energized'],
                    [5, 'Peak'],
                  ] as const
                ).map(([score, label]) => (
                  <button
                    key={score}
                    type="button"
                    onClick={() => setMoodScore(score)}
                    className={`min-h-10 rounded-xl border py-2 text-xs font-medium transition-colors ${
                      moodScore === score
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>Energy Level</span>
                <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                  {energy}/10
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={energy}
                onChange={(e) => setEnergy(Number(e.target.value))}
                className="mt-1.5 w-full accent-[var(--accent)]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">
                Reflection Note
              </label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="How is your focus, rest, or recovery today?"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <select
                value={privacy}
                onChange={(e) => setPrivacy(e.target.value as PrivacyLevel)}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                <option value="privateSensitive">Private (On-device)</option>
                <option value="neverAi">Strictly Private</option>
              </select>
              <button
                type="submit"
                className="min-h-11 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-fg)]"
              >
                Save Check-In
              </button>
            </div>
          </form>

          <div className="border-t border-[var(--border-hairline)] pt-3">
            <p className="mb-2 text-xs font-medium text-[var(--text-muted)]">Recent Reflections</p>
            {data.moodEntries.length === 0 ? (
              <p className="rounded-xl bg-[var(--bg-subtle)]/55 px-3.5 py-4 text-center text-xs text-[var(--text-muted)]">
                Your private check-ins stay exclusively on your device.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)] space-y-1">
                {data.moodEntries.slice(0, 4).map((m) => (
                  <div key={m.id} className="py-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {m.label} · Energy {m.energy}/10
                      </span>
                      <span className="tabular-nums text-[var(--text-muted)]">{m.date}</span>
                    </div>
                    {m.note && <p className="mt-1 text-xs text-[var(--text-secondary)]">{m.note}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </LuminousSurface>
      </div>
    </div>
  );
};
