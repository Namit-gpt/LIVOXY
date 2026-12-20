import React, {useRef, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Database,
  Download,
  Laptop,
  LayoutGrid,
  LogIn,
  LogOut,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  Rows3,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {THEME_PRESET_LIST} from '../data/themeAtmospheres';
import {
  ACCENT_SWATCHES,
  FOCUS_MODE_PRESETS,
  GLASS_STYLE_OPTIONS,
  MOTION_PROFILE_OPTIONS,
  SURFACE_RADIUS_OPTIONS,
  clampGlassDepth,
} from '../engines/themeEngine';
import {LuminousSurface} from '../components/LuminousSurface';
import {AmbienceStudioPopover} from '../components/AmbienceStudioPopover';

const ToggleRow: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}> = ({label, description, checked, onChange, disabled = false}) => (
  <div className="flex items-center justify-between gap-4 py-3">
    <div className="min-w-0">
      <p className="text-sm font-medium text-[var(--text-primary)]">{label}</p>
      <p className="text-xs text-[var(--text-muted)]">{description}</p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
        checked ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  </div>
);

export const SettingsView: React.FC = () => {
  const {
    accounts,
    activeAccount,
    authUser,
    authLoading,
    openLoginScreen,
    signOutAccount,
    aiQuota,
    data,
    preferences,
    effectiveThemeMode,
    updatePreferences,
    applyFocusMode,
    setActiveRoute,
    syncState,
    syncNow,
    switchAccount,
    createAccount,
    migrateGuestToActive,
    exportWorkspaceBackup,
    restoreWorkspaceBackup,
    loadSampleWorkspace,
    resetCurrentAccount,
    pushToast,
  } = useLivoxy();

  const [newAccountName, setNewAccountName] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [busyBackup, setBusyBackup] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    setBusyBackup(true);
    try {
      const json = await exportWorkspaceBackup();
      const blob = new Blob([json], {type: 'application/json'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `livoxy-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast({
        title: 'Backup exported',
        detail: authUser ? 'Downloaded full cloud & workspace backup' : 'Saved to your device',
        tone: 'success',
      });
    } finally {
      setBusyBackup(false);
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      setBusyBackup(true);
      try {
        const ok = await restoreWorkspaceBackup(String(reader.result || ''));
        if (!ok) {
          pushToast({title: 'Invalid backup file', tone: 'danger'});
        }
      } finally {
        setBusyBackup(false);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccountName.trim()) return;
    createAccount(newAccountName.trim());
    setNewAccountName('');
  };

  const jumpToSection = (id: string) => {
    if (id === 'settings-advanced') {
      setAdvancedOpen(true);
    }
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      el?.scrollIntoView({behavior: 'smooth', block: 'start'});
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 sm:space-y-6">
      <div>
        <h1 className="hidden text-2xl font-bold text-[var(--text-primary)] sm:block">Settings</h1>
        <p className="mt-1 hidden text-sm text-[var(--text-secondary)] sm:block">
          Personalize your LIVOXY atmosphere, daily rhythm targets, assistant permissions, and profiles.
        </p>
        <nav
          aria-label="Settings sections"
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 sm:mt-4"
        >
          {[
            {id: 'settings-appearance', label: 'Appearance'},
            {id: 'settings-ambience', label: 'Ambience'},
            {id: 'settings-assistant', label: 'Assistant'},
            {id: 'settings-account', label: 'Account'},
            {id: 'settings-advanced', label: 'Advanced'},
          ].map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => jumpToSection(sec.id)}
              className="shrink-0 whitespace-nowrap rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              {sec.label}
            </button>
          ))}
        </nav>
      </div>

      {/* 1. High-Resolution Theme Studio */}
      <div id="settings-appearance" className="scroll-mt-20">
      <LuminousSurface>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-[var(--accent)]" />
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">Theme Studio</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Each theme transforms artwork, display typography, lighting, and its companion widget.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
              {[
                {id: 'light' as const, label: 'Light', icon: Sun},
                {id: 'dark' as const, label: 'Dark', icon: Moon},
                {id: 'system' as const, label: 'Auto', icon: Laptop},
                {id: 'schedule' as const, label: 'Time', icon: Clock},
              ].map((opt) => {
                const Icon = opt.icon;
                const autoMode = preferences.autoThemeMode ?? 'manual';
                const active =
                  autoMode === 'manual' ? preferences.themeMode === opt.id : autoMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      opt.id === 'light' || opt.id === 'dark'
                        ? updatePreferences({themeMode: opt.id, autoThemeMode: 'manual'})
                        : updatePreferences({autoThemeMode: opt.id})
                    }
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors sm:px-3 ${
                      active
                        ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* High-Res Artwork Theme Preview Grid */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {THEME_PRESET_LIST.map((theme) => {
            const selected = preferences.preset === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => updatePreferences({preset: theme.id})}
                className={`group overflow-hidden rounded-2xl border text-left transition-all ${
                  selected
                    ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/25'
                    : 'border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div
                  className="relative h-28 w-full overflow-hidden"
                  style={{backgroundImage: theme.fallbackGradient}}
                >
                  <img
                    src={theme.heroImage}
                    alt={theme.heroAlt}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                  <div className="absolute inset-x-3.5 bottom-3 flex items-end justify-between gap-2 text-white">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full ring-1 ring-white/50"
                          style={{backgroundColor: theme.swatchHex}}
                        />
                        <span className="text-sm font-bold">{theme.name}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-white/80">
                        {theme.displayFontName} · {theme.widgetName}
                      </p>
                    </div>
                    {selected && (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-slate-950">
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                      </span>
                    )}
                  </div>
                </div>
                <div className="bg-[var(--bg-subtle)] px-3.5 py-2.5">
                  <p className="text-xs text-[var(--text-secondary)]">{theme.tagline}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Flagship OS Surface Material, Accent Tint, Geometry & Motion */}
        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-5 md:grid-cols-2">
          {/* Material Finish & Frost Depth */}
          <div className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[var(--text-primary)]">Material Finish</p>
              <SlidersHorizontal className="h-4 w-4 text-[var(--text-muted)]" />
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface)]/75 p-1">
              {GLASS_STYLE_OPTIONS.map((g) => {
                const active = (preferences.glassStyle ?? 'liquid') === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => updatePreferences({glassStyle: g.id, minimalAppearance: false})}
                    className={`min-h-9 rounded-lg px-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {g.id === 'liquid' ? 'Liquid' : g.id === 'tinted' ? 'Tinted' : 'Solid'}
                  </button>
                );
              })}
            </div>
            {(preferences.glassStyle ?? 'liquid') !== 'solid' && (
              <div className="flex items-center gap-3 pt-1">
                <span className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">
                  Frost Depth
                </span>
                <input
                  type="range"
                  min={0.35}
                  max={1}
                  step={0.05}
                  value={clampGlassDepth(preferences.glassDepth)}
                  onChange={(e) => updatePreferences({glassDepth: Number(e.target.value)})}
                  aria-label="Material frost depth"
                  className="h-1.5 flex-1 cursor-pointer accent-[var(--accent)]"
                />
                <span className="w-9 text-right font-mono-tabular text-xs text-[var(--text-muted)]">
                  {Math.round(clampGlassDepth(preferences.glassDepth) * 100)}%
                </span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Corner Shape</span>
              <div className="flex gap-1">
                {SURFACE_RADIUS_OPTIONS.map((r) => {
                  const active = (preferences.surfaceRadius ?? 'soft') === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => updatePreferences({surfaceRadius: r.id})}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {r.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Dynamic Accent Tint & Motion Feel */}
          <div className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-[var(--text-primary)]">Dynamic Accent Tint</p>
              <span className="text-xs text-[var(--text-muted)]">
                {ACCENT_SWATCHES.find((s) => s.id === (preferences.accentTint ?? 'default'))?.name}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_SWATCHES.map((swatch) => {
                const active = (preferences.accentTint ?? 'default') === swatch.id;
                const hex = effectiveThemeMode === 'dark' ? swatch.dark.accent : swatch.light.accent;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    title={swatch.name}
                    aria-label={`Select accent ${swatch.name}`}
                    aria-pressed={active}
                    onClick={() => updatePreferences({accentTint: swatch.id})}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform active:scale-90 ${
                      active ? 'border-[var(--text-primary)] scale-105' : 'border-transparent hover:scale-105'
                    }`}
                  >
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-full shadow-xs"
                      style={{
                        background:
                          swatch.id === 'default'
                            ? 'conic-gradient(#2563eb 0deg 90deg, #0f766e 90deg 180deg, #b45309 180deg 270deg, #6d28d9 270deg 360deg)'
                            : hex,
                      }}
                    >
                      {active && <Check className="h-3 w-3 text-white stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="pt-1">
              <p className="mb-1.5 text-xs font-medium text-[var(--text-secondary)]">Motion Feel</p>
              <div className="grid grid-cols-4 gap-1 rounded-xl bg-[var(--bg-surface)]/75 p-1">
                {MOTION_PROFILE_OPTIONS.map((m) => {
                  const active = (preferences.motionProfile ?? 'fluid') === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => updatePreferences({motionProfile: m.id})}
                      className={`min-h-8 rounded-lg text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-xs'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {m.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* One-Tap LIVOXY Focus Modes */}
        <div className="mt-5 border-t border-[var(--border-hairline)] pt-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Focus Mode Routines</p>
              <p className="text-xs text-[var(--text-muted)]">
                Switch theme, glass style, ambience, and spacing for your current activity in one tap.
              </p>
            </div>
            {preferences.focusMode && preferences.focusMode !== 'none' && (
              <button
                type="button"
                onClick={() => applyFocusMode('none')}
                className="shrink-0 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent)]"
              >
                Restore default
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {FOCUS_MODE_PRESETS.map((mode) => {
              const active = preferences.focusMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => applyFocusMode(mode.id)}
                  className={`rounded-2xl border p-3 text-left transition-all ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{backgroundColor: mode.accentHex}}
                    />
                    {active && <span className="text-[11px] font-semibold text-[var(--accent)]">Active</span>}
                  </div>
                  <p className="mt-2 text-xs font-semibold text-[var(--text-primary)]">{mode.name}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">{mode.tagline}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Layout Density & Appearance Toggles */}
        <div className="mt-5 flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">Layout Density</p>
            <p className="text-xs text-[var(--text-muted)]">
              Choose spacious breathing room or tighter information density.
            </p>
          </div>
          <div className="inline-flex self-start rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
            <button
              type="button"
              onClick={() => updatePreferences({density: 'comfortable'})}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium ${
                preferences.density !== 'compact'
                  ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Comfortable
            </button>
            <button
              type="button"
              onClick={() => updatePreferences({density: 'compact'})}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium ${
                preferences.density === 'compact'
                  ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Rows3 className="h-3.5 w-3.5" />
              Compact
            </button>
          </div>
        </div>

        <div className="mt-3 divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
          <ToggleRow
            label="True Black OLED Dark Mode"
            description="Uses a pure #000000 canvas in Dark mode for deep contrast on OLED phones and monitors."
            checked={Boolean(preferences.oledDark)}
            onChange={(v) => updatePreferences({oledDark: v})}
          />
          <ToggleRow
            label="Subtle UI Acoustics"
            description="Soft tactile chimes and marimba ticks on completions, check-ins, and theme switches."
            checked={Boolean(preferences.soundEffectsEnabled)}
            onChange={(v) => updatePreferences({soundEffectsEnabled: v})}
          />
          <ToggleRow
            label="Minimal Mode"
            description="Turns off hero artwork, shaders, and 3D tilt for a quiet, distraction-free surface."
            checked={preferences.minimalAppearance}
            onChange={(v) => updatePreferences({minimalAppearance: v})}
          />
          <ToggleRow
            label="Orbit Quick Launcher"
            description="Shows the floating radial launcher button in the corner for rapid navigation."
            checked={preferences.orbitEnabled}
            onChange={(v) => updatePreferences({orbitEnabled: v})}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">Quick-Start Guide</p>
              <p className="text-xs text-[var(--text-muted)]">
                Bring back the 3-step welcome checklist on your Dashboard anytime.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                updatePreferences({onboardingDismissed: false});
                setActiveRoute('home');
              }}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
              Show Quick-Start Guide
            </button>
          </div>
        </div>
      </LuminousSurface>
      </div>

      {/* 1b. Independent Ambience Studio (Soundscapes + Visual Backdrops) */}
      <div id="settings-ambience" className="scroll-mt-20">
      <LuminousSurface>
        <AmbienceStudioPopover variant="embedded" />
      </LuminousSurface>
      </div>

      {/* 2. Assistant Permissions */}
      <div id="settings-assistant" className="scroll-mt-20">
      <LuminousSurface>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-[var(--accent)]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Assistant Permissions
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              LIVOXY always asks before making changes. Turn individual categories off anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveRoute('ai')}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--accent-soft)] px-3.5 text-xs font-semibold text-[var(--accent)] transition-opacity hover:opacity-90 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Open AI Settings
          </button>
        </div>

        <div className="mt-3 divide-y divide-[var(--border-hairline)]">
          <ToggleRow
            label="Read-Only Mode"
            description="Assistant answers questions and gives advice without suggesting edits."
            checked={preferences.aiPolicy.readOnlyMode}
            onChange={(v) => updatePreferences({aiPolicy: {...preferences.aiPolicy, readOnlyMode: v}})}
          />
          <ToggleRow
            label="Task Suggestions"
            description="Allow creating, completing, or rescheduling tasks after your approval."
            checked={preferences.aiPolicy.allowTaskMutations}
            disabled={preferences.aiPolicy.readOnlyMode}
            onChange={(v) => updatePreferences({aiPolicy: {...preferences.aiPolicy, allowTaskMutations: v}})}
          />
          <ToggleRow
            label="Habit Check-Ins"
            description="Allow logging daily habits after your approval."
            checked={preferences.aiPolicy.allowHabitMutations}
            disabled={preferences.aiPolicy.readOnlyMode}
            onChange={(v) => updatePreferences({aiPolicy: {...preferences.aiPolicy, allowHabitMutations: v}})}
          />
          <ToggleRow
            label="Hydration Logging"
            description="Allow recording water intake after your approval."
            checked={preferences.aiPolicy.allowHydrationMutations}
            disabled={preferences.aiPolicy.readOnlyMode}
            onChange={(v) => updatePreferences({aiPolicy: {...preferences.aiPolicy, allowHydrationMutations: v}})}
          />
          <ToggleRow
            label="Schedule Planning"
            description="Allow suggesting updated daily schedules after your approval."
            checked={preferences.aiPolicy.allowPlanningAdoption}
            disabled={preferences.aiPolicy.readOnlyMode}
            onChange={(v) => updatePreferences({aiPolicy: {...preferences.aiPolicy, allowPlanningAdoption: v}})}
          />
          <ToggleRow
            label="Remember Preferences"
            description="Allow suggesting helpful preferences to remember for future advice."
            checked={preferences.aiPolicy.allowMemoryWrites}
            disabled={preferences.aiPolicy.readOnlyMode}
            onChange={(v) => updatePreferences({aiPolicy: {...preferences.aiPolicy, allowMemoryWrites: v}})}
          />
        </div>
      </LuminousSurface>
      </div>

      {/* 3. Account Sync, Profiles & Daily Goals */}
      <div id="settings-account" className="scroll-mt-20">
      <LuminousSurface className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[var(--accent)]" />
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Account, Profiles &amp; Daily Targets
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Sign in optionally with Google to sync across devices and unlock personal daily cloud AI quotas.
              </p>
            </div>
          </div>
        </div>

        {/* Google Account Panel */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 sm:flex-row sm:items-center sm:justify-between">
          {authUser ? (
            <>
              <div className="flex items-center gap-3 min-w-0">
                {authUser.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt={authUser.displayName || 'Account'}
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-[var(--border-hairline)]"
                  />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-bold text-[var(--accent-fg)]">
                    {(authUser.displayName || authUser.email || 'L')[0].toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {authUser.displayName || 'LIVOXY Member'}
                  </p>
                  <p className="truncate text-xs text-[var(--text-muted)]">
                    {authUser.email}
                    {aiQuota
                      ? ` · ${aiQuota.standardChatsUsed}/${aiQuota.standardChatsLimit} chats · ${aiQuota.webSearchesUsed}/${aiQuota.webSearchesLimit} searches today`
                      : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void signOutAccount()}
                className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </>
          ) : (
            <>
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Using Free On-Device Workspace
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Includes unlimited Local AI &amp; Browser Voice. Sign in with Email &amp; Password (Web, Windows .exe, Android .apk) or Google on web to sync across devices.
                </p>
              </div>
              <button
                type="button"
                disabled={authLoading}
                onClick={openLoginScreen}
                className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-fg)] disabled:opacity-50"
              >
                <LogIn className="h-4 w-4" />
                Sign In / Create Account
              </button>
            </>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {accounts.map((acc) => {
            const active = acc.id === activeAccount.id;
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => switchAccount(acc.id)}
                className={`flex min-h-14 items-center justify-between rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {acc.displayName}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {acc.isGuest ? 'Local workspace' : 'Personal profile'}
                  </p>
                </div>
                {active && <Check className="h-4 w-4 text-[var(--accent)]" />}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleCreateAccount} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newAccountName}
            onChange={(e) => setNewAccountName(e.target.value)}
            placeholder="Create a separate profile (e.g., Work, Study)..."
            className="min-h-11 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!newAccountName.trim()}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-fg)] disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            Add Profile
          </button>
          {!activeAccount.isGuest && (
            <button
              type="button"
              onClick={migrateGuestToActive}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-3.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              Import Guest Data
            </button>
          )}
        </form>

        <div className="grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Daily Focus Window (minutes)
            </span>
            <input
              type="number"
              min={60}
              max={720}
              step={15}
              value={preferences.dailyCapacityMinutes}
              onChange={(e) =>
                updatePreferences({
                  dailyCapacityMinutes: Math.max(60, Math.min(720, Number(e.target.value) || 240)),
                })
              }
              className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 font-mono-tabular text-sm text-[var(--text-primary)]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Daily Hydration Goal (ml)
            </span>
            <input
              type="number"
              min={1000}
              max={6000}
              step={100}
              value={preferences.hydrationTargetMl}
              onChange={(e) =>
                updatePreferences({
                  hydrationTargetMl: Math.max(1000, Math.min(6000, Number(e.target.value) || 2500)),
                })
              }
              className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 font-mono-tabular text-sm text-[var(--text-primary)]"
            />
          </label>
        </div>
      </LuminousSurface>
      </div>

      {/* 4. Quiet Collapsible Advanced & System Drawer */}
      <div id="settings-advanced" className="scroll-mt-20">
      <LuminousSurface>
        <button
          type="button"
          onClick={() => setAdvancedOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[var(--text-muted)]" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Advanced, Backups & System
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Sync, JSON backup restore, system audit, and export tools.
              </p>
            </div>
          </div>
          {advancedOpen ? (
            <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
          )}
        </button>

        <AnimatePresence initial={false}>
          {advancedOpen && (
            <motion.div
              initial={{opacity: 0, height: 0}}
              animate={{opacity: 1, height: 'auto'}}
              exit={{opacity: 0, height: 0}}
              className="overflow-hidden"
            >
              <div className="mt-4 space-y-4 border-t border-[var(--border-hairline)] pt-4">
                <p className="text-xs text-[var(--text-muted)]">
                  Last synced:{' '}
                  <strong className="font-mono-tabular text-[var(--text-primary)]">
                    {data.lastSyncedAt ? new Date(data.lastSyncedAt).toLocaleString() : 'Local only'}
                  </strong>
                </p>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => syncNow()}
                    disabled={syncState.status === 'syncing'}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-fg)]"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${syncState.status === 'syncing' ? 'animate-spin' : ''}`} />
                    Sync Now
                  </button>

                  <button
                    type="button"
                    disabled={busyBackup}
                    onClick={() => void handleExport()}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-4 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export Backup
                  </button>

                  <button
                    type="button"
                    disabled={busyBackup}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-4 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Restore Backup
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => setActiveRoute('governance')}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-4 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
                    System Audit &amp; Flutter Pack
                  </button>

                  <button
                    type="button"
                    onClick={() => loadSampleWorkspace()}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-4 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Load Sample Workspace
                  </button>

                  {confirmReset ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          resetCurrentAccount();
                          setConfirmReset(false);
                        }}
                        className="min-h-10 rounded-xl bg-[var(--danger)] px-4 text-xs font-semibold text-white"
                      >
                        Confirm Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="min-h-10 rounded-xl border border-[var(--border-hairline)] px-3 text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-4 text-xs font-medium text-[var(--danger)] hover:bg-[var(--bg-subtle)]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Clear Workspace
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </LuminousSurface>
      </div>
    </div>
  );
};
