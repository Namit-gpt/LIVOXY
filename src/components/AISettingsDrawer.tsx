import React, {useMemo, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  Brain,
  Check,
  Cloud,
  Cpu,
  Globe,
  History,
  Lightbulb,
  LogIn,
  Plus,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {generateDeterministicPlan} from '../engines/intelligenceEngine';
import {formatActionLabel} from '../engines/appCommandEngine';
import type {AIMemoryRecord, AIModelTier, AIPersonaId} from '../types/livoxy';

export type AISettingsTab = 'model' | 'memory' | 'safety' | 'plan';

const PERSONA_OPTIONS: Array<{id: AIPersonaId; label: string; desc: string}> = [
  {id: 'strategist', label: 'Daily Strategist', desc: 'Action-first planning & priorities'},
  {id: 'analyst', label: 'Deep Analyst', desc: 'Patterns, metrics & bottlenecks'},
  {id: 'study_coach', label: 'Study Coach', desc: 'Active recall & exam pacing'},
  {id: 'wellness', label: 'Wellness Advisor', desc: 'Recovery, energy & sustainable pace'},
];

const DEPTH_OPTIONS: Array<{id: AIModelTier; label: string; hint: string}> = [
  {id: 'fast', label: 'Fast', hint: 'Instant concise replies'},
  {id: 'balanced', label: 'Balanced', hint: 'Best everyday depth'},
  {id: 'deep', label: 'Deep', hint: 'Multi-step reasoning'},
];

const TAB_ITEMS: Array<{id: AISettingsTab; label: string; icon: React.ComponentType<{className?: string}>}> = [
  {id: 'model', label: 'Model', icon: SlidersHorizontal},
  {id: 'memory', label: 'Memory', icon: Brain},
  {id: 'safety', label: 'Safety', icon: Shield},
  {id: 'plan', label: 'Plan', icon: Lightbulb},
];

interface ToggleRowProps {
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({
  title,
  description,
  checked,
  disabled = false,
  onChange,
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={() => onChange(!checked)}
    role="switch"
    aria-checked={checked}
    className="flex w-full items-center justify-between gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-3.5 py-3 text-left transition-colors hover:border-[var(--border-strong)] disabled:opacity-50"
  >
    <div className="min-w-0">
      <p className="text-sm font-medium text-[var(--text-primary)]">{title}</p>
      <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">{description}</p>
    </div>
    <span
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-5.5' : 'translate-x-0.5'
        }`}
      />
    </span>
  </button>
);

export const AISettingsDrawer: React.FC<{
  open: boolean;
  initialTab?: AISettingsTab;
  onClose: () => void;
}> = ({open, initialTab = 'model', onClose}) => {
  const {
    data,
    preferences,
    updatePreferences,
    authUser,
    openLoginScreen,
    aiQuota,
    addAiMemory,
    deleteAiMemory,
    forgetAllAiMemories,
    acceptRecommendation,
    dismissRecommendation,
    adoptPlan,
    clearAiChat,
  } = useLivoxy();

  const [tab, setTab] = useState<AISettingsTab>(initialTab);
  const [newMemoryText, setNewMemoryText] = useState('');
  const [newMemoryCat, setNewMemoryCat] = useState<AIMemoryRecord['category']>('Preference');
  const [confirmForgetAll, setConfirmForgetAll] = useState(false);
  const [confirmClearChat, setConfirmClearChat] = useState(false);
  const [planMinutes, setPlanMinutes] = useState(preferences.dailyCapacityMinutes || 180);

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  React.useEffect(() => {
    setPlanMinutes(preferences.dailyCapacityMinutes || 180);
  }, [preferences.dailyCapacityMinutes]);

  const persona = preferences.aiPersona ?? 'strategist';
  const modelTier = preferences.aiModelTier ?? 'balanced';
  const autoUi = preferences.aiAutoApplyUiControls !== false;
  const autoLowRisk = Boolean(preferences.aiAutoApplyLowRisk);
  const webSearch = Boolean(preferences.aiUseWebSearch);
  const engineMode = preferences.aiEngineMode;
  const policy = preferences.aiPolicy;

  const activeSuggestions = useMemo(
    () => data.proactiveRecommendations.filter((r) => r.status === 'active'),
    [data.proactiveRecommendations],
  );
  const previewPlan = useMemo(
    () => generateDeterministicPlan(planMinutes, data.tasks),
    [data.tasks, planMinutes],
  );

  const handleAddMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemoryText.trim()) return;
    addAiMemory(newMemoryText.trim(), newMemoryCat);
    setNewMemoryText('');
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.18}}
          className="fixed inset-0 z-50 flex items-end justify-end bg-black/40 backdrop-blur-[6px] sm:items-stretch"
          onClick={onClose}
        >
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="AI Assistant Settings"
            initial={{x: '100%', opacity: 0.92}}
            animate={{x: 0, opacity: 1}}
            exit={{x: '100%', opacity: 0.92}}
            transition={{type: 'spring', stiffness: 360, damping: 34}}
            onClick={(e) => e.stopPropagation()}
            className="livoxy-glass-float flex h-[88vh] w-full flex-col overflow-hidden rounded-t-[28px] sm:h-full sm:max-w-[440px] sm:rounded-t-none sm:rounded-l-[28px]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-4">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                  AI Settings
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Control how your Assistant thinks, remembers, and acts
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close AI Settings"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Clean Segmented Tabs */}
            <div className="px-5 pt-3.5 pb-2">
              <div className="grid grid-cols-4 gap-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/80 p-1">
                {TAB_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`relative flex min-h-9 items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-medium transition-colors sm:px-2 sm:text-xs ${
                        active
                          ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-sm'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                      }`}
                    >
                      <Icon className="hidden h-3.5 w-3.5 shrink-0 sm:block" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Tab Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-3">
              {tab === 'model' && (
                <>
                  {/* Engine */}
                  <section className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                      Engine
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => updatePreferences({aiEngineMode: 'gemini'})}
                        className={`flex flex-col items-start gap-1 rounded-2xl border p-3.5 text-left transition-colors ${
                          engineMode === 'gemini'
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <Cloud
                          className={`h-4 w-4 ${
                            engineMode === 'gemini' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                          }`}
                        />
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          Gemini Cloud
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          Deep reasoning & web search
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => updatePreferences({aiEngineMode: 'local'})}
                        className={`flex flex-col items-start gap-1 rounded-2xl border p-3.5 text-left transition-colors ${
                          engineMode === 'local'
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <Cpu
                          className={`h-4 w-4 ${
                            engineMode === 'local' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                          }`}
                        />
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          On-device AI
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          Instant, private & offline
                        </span>
                      </button>
                    </div>

                    {!authUser && engineMode === 'gemini' && (
                      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-3.5 py-2.5">
                        <p className="text-xs text-[var(--text-secondary)]">
                          Sign in to use Gemini Cloud. Currently running instant on-device AI.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            openLoginScreen();
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-fg)]"
                        >
                          <LogIn className="h-3.5 w-3.5" />
                          Sign in
                        </button>
                      </div>
                    )}
                  </section>

                  {/* Persona */}
                  <section className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                      Persona
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {PERSONA_OPTIONS.map((opt) => {
                        const active = persona === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updatePreferences({aiPersona: opt.id})}
                            className={`rounded-2xl border px-3 py-2.5 text-left transition-colors ${
                              active
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-semibold text-[var(--text-primary)]">
                                {opt.label}
                              </span>
                              {active && <Check className="h-3.5 w-3.5 text-[var(--accent)]" />}
                            </div>
                            <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                              {opt.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Reasoning Depth */}
                  <section className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                      Thinking Depth
                    </h3>
                    <div className="grid grid-cols-3 gap-2">
                      {DEPTH_OPTIONS.map((opt) => {
                        const active = modelTier === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updatePreferences({aiModelTier: opt.id})}
                            className={`rounded-2xl border px-2.5 py-2.5 text-center transition-colors ${
                              active
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <div className="text-xs font-semibold">{opt.label}</div>
                            <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{opt.hint}</div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Seamless Full-App Automation */}
                  <section className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                      Automation
                    </h3>
                    <ToggleRow
                      title="Instant app controls"
                      description="Let the assistant switch themes, focus modes, soundscapes, and pages right away."
                      checked={autoUi}
                      onChange={(next) => updatePreferences({aiAutoApplyUiControls: next})}
                    />
                    <ToggleRow
                      title="Auto-run safe data actions"
                      description="Automatically add tasks, log water or habits, and start timers without asking each time."
                      checked={autoLowRisk}
                      onChange={(next) => updatePreferences({aiAutoApplyLowRisk: next})}
                    />
                    <ToggleRow
                      title="Live web search"
                      description="Ground cloud answers with up-to-date Google Search citations."
                      checked={webSearch}
                      disabled={!authUser || engineMode === 'local'}
                      onChange={(next) => updatePreferences({aiUseWebSearch: next})}
                    />
                  </section>

                  {/* Daily Quota Summary (quiet, unboxed) */}
                  {authUser && aiQuota && (
                    <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 p-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
                          <Globe className="h-3.5 w-3.5 text-[var(--accent)]" />
                          Daily Cloud Allowance
                        </span>
                        <span className="font-mono-tabular text-[var(--text-muted)]">
                          Resets midnight UTC
                        </span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                        <div>
                          <p className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
                            {aiQuota.standardChatsLimit - aiQuota.standardChatsUsed}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">Standard</p>
                        </div>
                        <div>
                          <p className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
                            {aiQuota.deepChatsLimit - aiQuota.deepChatsUsed}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">Deep</p>
                        </div>
                        <div>
                          <p className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
                            {aiQuota.webSearchesLimit - aiQuota.webSearchesUsed}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">Search</p>
                        </div>
                      </div>
                    </section>
                  )}
                </>
              )}

              {tab === 'memory' && (
                <div className="space-y-4">
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                    Teach your Assistant your preferences, routines, and constraints. You can remove anything anytime.
                  </p>

                  <form onSubmit={handleAddMemory} className="space-y-2">
                    <div className="flex gap-2">
                      <select
                        value={newMemoryCat}
                        onChange={(e) => setNewMemoryCat(e.target.value as AIMemoryRecord['category'])}
                        aria-label="Memory category"
                        className="min-h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                      >
                        <option value="Preference">Preference</option>
                        <option value="Constraint">Constraint</option>
                        <option value="Goal">Goal</option>
                        <option value="Routine">Routine</option>
                      </select>
                      <input
                        type="text"
                        value={newMemoryText}
                        onChange={(e) => setNewMemoryText(e.target.value)}
                        placeholder="e.g. Prefer morning deep work"
                        className="min-h-10 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={!newMemoryText.trim()}
                      className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] text-xs font-semibold text-[var(--accent-fg)] disabled:opacity-45"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Remember This
                    </button>
                  </form>

                  <div className="space-y-2">
                    {data.aiMemories.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] py-8 text-center text-xs text-[var(--text-muted)]">
                        No saved memories yet.
                      </div>
                    ) : (
                      data.aiMemories.map((mem) => (
                        <div
                          key={mem.id}
                          className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-3"
                        >
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold text-[var(--accent)]">{mem.category}</p>
                            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-primary)]">
                              {mem.content}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteAiMemory(mem.id)}
                            aria-label="Forget memory"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-solid)] hover:text-[var(--danger)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  {data.aiMemories.length > 0 && (
                    <div className="pt-1">
                      {confirmForgetAll ? (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              forgetAllAiMemories();
                              setConfirmForgetAll(false);
                            }}
                            className="min-h-10 flex-1 rounded-xl bg-[var(--danger)] text-xs font-semibold text-white"
                          >
                            Confirm Forget All
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmForgetAll(false)}
                            className="min-h-10 flex-1 rounded-xl border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmForgetAll(true)}
                          className="min-h-10 w-full rounded-xl border border-[var(--border-hairline)] text-xs font-medium text-[var(--danger)] hover:bg-[var(--bg-subtle)]"
                        >
                          Forget All Memories
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {tab === 'safety' && (
                <div className="space-y-3">
                  <ToggleRow
                    title="Read-only advisory mode"
                    description="Assistant can answer and plan, but cannot make any changes inside your workspace."
                    checked={policy.readOnlyMode}
                    onChange={(next) =>
                      updatePreferences({aiPolicy: {...policy, readOnlyMode: next}})
                    }
                  />
                  <div className="h-px bg-[var(--border-hairline)]" />
                  <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                    Allowed Permissions
                  </p>
                  <ToggleRow
                    title="Tasks & scheduling"
                    description="Create, complete, reschedule, or remove individual tasks."
                    checked={policy.allowTaskMutations}
                    disabled={policy.readOnlyMode}
                    onChange={(next) =>
                      updatePreferences({aiPolicy: {...policy, allowTaskMutations: next}})
                    }
                  />
                  <ToggleRow
                    title="Habits & streaks"
                    description="Create new habits and log daily check-ins."
                    checked={policy.allowHabitMutations}
                    disabled={policy.readOnlyMode}
                    onChange={(next) =>
                      updatePreferences({aiPolicy: {...policy, allowHabitMutations: next}})
                    }
                  />
                  <ToggleRow
                    title="Hydration & mood"
                    description="Log water intake and personal wellbeing check-ins."
                    checked={policy.allowHydrationMutations}
                    disabled={policy.readOnlyMode}
                    onChange={(next) =>
                      updatePreferences({aiPolicy: {...policy, allowHydrationMutations: next}})
                    }
                  />
                  <ToggleRow
                    title="Day replanning"
                    description="Adopt time-blocked schedules with a 10% recovery buffer."
                    checked={policy.allowPlanningAdoption}
                    disabled={policy.readOnlyMode}
                    onChange={(next) =>
                      updatePreferences({aiPolicy: {...policy, allowPlanningAdoption: next}})
                    }
                  />
                  <ToggleRow
                    title="Memory writes"
                    description="Save helpful preferences when you ask to remember them."
                    checked={policy.allowMemoryWrites}
                    disabled={policy.readOnlyMode}
                    onChange={(next) =>
                      updatePreferences({aiPolicy: {...policy, allowMemoryWrites: next}})
                    }
                  />
                </div>
              )}

              {tab === 'plan' && (
                <div className="space-y-5">
                  {/* Smart Day Replanner */}
                  <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                        <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                        Smart Day Replanner
                      </h3>
                      <span className="font-mono-tabular text-xs font-semibold text-[var(--accent)]">
                        {planMinutes} min
                      </span>
                    </div>
                    <input
                      type="range"
                      min={45}
                      max={480}
                      step={15}
                      value={planMinutes}
                      onChange={(e) => setPlanMinutes(Number(e.target.value))}
                      aria-label="Available minutes today"
                      className="mt-3 w-full accent-[var(--accent)]"
                    />
                    <p className="mt-2 text-xs text-[var(--text-muted)]">
                      Fits <span className="font-semibold text-[var(--text-primary)]">{previewPlan.slots.length}</span> tasks · protects{' '}
                      <span className="font-semibold text-[var(--text-primary)]">{previewPlan.bufferMinutes}m</span> recovery buffer.
                    </p>
                    <button
                      type="button"
                      disabled={previewPlan.slots.length === 0}
                      onClick={() => {
                        adoptPlan(previewPlan);
                        onClose();
                      }}
                      className="mt-3 flex min-h-10 w-full items-center justify-center rounded-xl bg-[var(--accent)] text-xs font-semibold text-[var(--accent-fg)] disabled:opacity-45"
                    >
                      Adopt This Schedule
                    </button>
                  </section>

                  {/* Suggestions */}
                  {activeSuggestions.length > 0 && (
                    <section className="space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                        Suggestions ({activeSuggestions.length})
                      </h3>
                      {activeSuggestions.slice(0, 4).map((rec) => (
                        <div
                          key={rec.id}
                          className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-3"
                        >
                          <p className="text-xs font-semibold text-[var(--text-primary)]">{rec.title}</p>
                          <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
                            {rec.summary}
                          </p>
                          <div className="mt-2.5 flex gap-2">
                            <button
                              type="button"
                              onClick={() => acceptRecommendation(rec.id)}
                              className="min-h-8 flex-1 rounded-lg bg-[var(--accent)] px-2.5 text-[11px] font-semibold text-[var(--accent-fg)]"
                            >
                              Apply
                            </button>
                            <button
                              type="button"
                              onClick={() => dismissRecommendation(rec.id)}
                              className="min-h-8 rounded-lg border border-[var(--border-hairline)] px-2.5 text-[11px] font-medium text-[var(--text-secondary)]"
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      ))}
                    </section>
                  )}

                  {/* Recent Action History */}
                  <section className="space-y-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                      <History className="h-3.5 w-3.5" />
                      Recent Actions
                    </h3>
                    {data.aiActionLedger.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">No actions recorded yet.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {data.aiActionLedger.slice(0, 6).map((entry) => (
                          <div
                            key={entry.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 px-3 py-2 text-xs"
                          >
                            <span className="truncate font-medium text-[var(--text-primary)]">
                              {formatActionLabel(
                                entry.actionType as Parameters<typeof formatActionLabel>[0],
                                {},
                              )}
                            </span>
                            <span
                              className={`shrink-0 text-[11px] font-medium capitalize ${
                                entry.status === 'applied'
                                  ? 'text-[var(--success)]'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {entry.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Conversation Management */}
                  <section className="border-t border-[var(--border-hairline)] pt-4">
                    {confirmClearChat ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            clearAiChat();
                            setConfirmClearChat(false);
                            onClose();
                          }}
                          className="min-h-10 flex-1 rounded-xl bg-[var(--danger)] text-xs font-semibold text-white"
                        >
                          Clear Chat History
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearChat(false)}
                          className="min-h-10 flex-1 rounded-xl border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearChat(true)}
                        className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--danger)]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset Conversation
                      </button>
                    )}
                  </section>
                </div>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
