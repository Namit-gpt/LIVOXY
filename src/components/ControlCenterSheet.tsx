import React, {useMemo} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Droplets,
  Dumbbell,
  Laptop,
  Maximize2,
  Moon,
  Play,
  SlidersHorizontal,
  Sun,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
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
  getMotionProfileSpec,
} from '../engines/themeEngine';
import {resolveSoundscapeId, SOUNDSCAPE_META} from '../engines/audioEngine';
import type {AutoThemeMode, FocusModeId} from '../types/livoxy';

const FOCUS_ICONS: Record<Exclude<FocusModeId, 'none'>, React.ComponentType<{className?: string}>> = {
  deep_work: Laptop,
  study: BookOpen,
  training: Dumbbell,
  wind_down: Wind,
};

/**
 * Flagship OS-inspired Quick Control Center:
 * Floating Liquid Glass popover on tablet/desktop, thumb-zone sheet on mobile.
 * Unifies Focus Modes, Theme switching, Liquid Glass finish, OLED Dark,
 * Dynamic Accent Tints, Motion Feel, Ambience, and instant LIVOXY actions.
 */
export const ControlCenterSheet: React.FC = () => {
  const {
    data,
    preferences,
    effectiveThemeMode,
    updatePreferences,
    applyFocusMode,
    toggleSoundscape,
    controlCenterOpen,
    setControlCenterOpen,
    setActiveRoute,
    setZenFocusOpen,
    setRitualModal,
    startStudyTimer,
    logHydration,
    pushToast,
  } = useLivoxy();

  const motionSpec = useMemo(
    () => getMotionProfileSpec(preferences.motionProfile),
    [preferences.motionProfile],
  );
  const resolvedSound = resolveSoundscapeId(preferences.soundscapeId, preferences.preset);
  const soundMeta = SOUNDSCAPE_META[resolvedSound];
  const isDark = effectiveThemeMode === 'dark';
  const glassDepth = clampGlassDepth(preferences.glassDepth);
  const isEvening = new Date().getHours() >= 17;

  const activeAutoMode: AutoThemeMode = preferences.autoThemeMode ?? 'manual';

  const handleAppearanceSelect = (choice: 'light' | 'dark' | 'system' | 'schedule') => {
    if (choice === 'light' || choice === 'dark') {
      updatePreferences({themeMode: choice, autoThemeMode: 'manual'});
    } else {
      updatePreferences({autoThemeMode: choice});
    }
  };

  const handleLaunchSprint = () => {
    const first = data.studySubjects[0];
    if (first) {
      startStudyTimer(first.id, 25);
    }
    setControlCenterOpen(false);
    setZenFocusOpen(true);
  };

  return (
    <AnimatePresence>
      {controlCenterOpen && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.18}}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[3px] sm:items-start sm:justify-end sm:p-4 sm:pt-[72px]"
          onClick={() => setControlCenterOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Appearance and Quick Controls"
        >
          <motion.div
            initial={{opacity: 0, y: 24, scale: 0.97}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: 20, scale: 0.97}}
            transition={motionSpec.spring}
            onClick={(e) => e.stopPropagation()}
            className="livoxy-glass-float pb-safe max-h-[88dvh] w-full overflow-y-auto rounded-t-[28px] p-4 text-[var(--text-primary)] sm:max-h-[calc(100dvh-96px)] sm:w-[400px] sm:rounded-[26px] sm:p-5"
          >
            {/* Mobile grab bar */}
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border-strong)] sm:hidden" />

            {/* Header */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="font-display text-sm font-bold tracking-tight">Control Center</h2>
              </div>
              <div className="flex items-center gap-1.5">
                {preferences.focusMode && preferences.focusMode !== 'none' && (
                  <button
                    type="button"
                    onClick={() => applyFocusMode('none')}
                    className="rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)] transition-opacity hover:opacity-85"
                  >
                    Exit Focus
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setControlCenterOpen(false)}
                  aria-label="Close Control Center"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* 1. LIVOXY Focus Modes (iOS Focus + One UI Routines) */}
            <div className="mt-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--text-muted)]">Focus Modes</span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Shifts theme, ambience &amp; density
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {FOCUS_MODE_PRESETS.map((mode) => {
                  const Icon = FOCUS_ICONS[mode.id];
                  const active = preferences.focusMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => applyFocusMode(mode.id)}
                      className={`flex min-h-[46px] items-center gap-2 rounded-2xl border px-2.5 py-1.5 text-left transition-all active:scale-[0.98] ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${
                          active ? 'bg-white/20 text-[var(--accent-fg)]' : 'bg-[var(--bg-surface-solid)]'
                        }`}
                        style={!active ? {color: mode.accentHex} : undefined}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold">{mode.shortLabel}</span>
                        <span
                          className={`block truncate text-[11px] ${
                            active ? 'opacity-85' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {active ? 'Active' : mode.preset.charAt(0).toUpperCase() + mode.preset.slice(1)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Quick Theme Switcher */}
            <div className="mt-3">
              <span className="mb-1.5 block text-[11px] font-semibold text-[var(--text-muted)]">
                Atmosphere Theme
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {THEME_PRESET_LIST.map((theme) => {
                  const active = preferences.preset === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        updatePreferences({
                          preset: theme.id,
                          focusMode: 'none',
                          focusRestoreSnapshot: null,
                        })
                      }
                      className={`group relative overflow-hidden rounded-xl border text-center transition-all active:scale-[0.97] ${
                        active
                          ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/30'
                          : 'border-[var(--border-hairline)] opacity-85 hover:opacity-100'
                      }`}
                    >
                      <div
                        className="relative h-10 w-full overflow-hidden"
                        style={{backgroundImage: theme.fallbackGradient}}
                      >
                        <img
                          src={theme.heroImage}
                          alt={theme.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                        {active && (
                          <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-white text-slate-950 shadow-xs">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <span className="block bg-[var(--bg-subtle)] py-1 text-[11px] font-semibold text-[var(--text-primary)]">
                        {theme.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Appearance (Light / Dark / System / Schedule) & OLED Black */}
            <div className="mt-4 space-y-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
              <div className="grid grid-cols-4 gap-1 rounded-xl bg-[var(--bg-surface)]/70 p-1 text-[11px] font-semibold">
                {[
                  {id: 'light' as const, label: 'Light', icon: Sun},
                  {id: 'dark' as const, label: 'Dark', icon: Moon},
                  {id: 'system' as const, label: 'Auto', icon: Laptop},
                  {id: 'schedule' as const, label: 'Time', icon: Clock},
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active =
                    activeAutoMode === 'manual'
                      ? preferences.themeMode === opt.id
                      : activeAutoMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleAppearanceSelect(opt.id)}
                      className={`relative flex min-h-8 items-center justify-center gap-1 rounded-lg transition-colors ${
                        active
                          ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-xs'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-3 px-0.5">
                <div>
                  <p className="text-xs font-semibold">True Black OLED</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Pure #000 canvas in dark mode for AMOLED displays
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(preferences.oledDark)}
                  onClick={() =>
                    updatePreferences({
                      oledDark: !preferences.oledDark,
                      ...(!preferences.oledDark && !isDark
                        ? {themeMode: 'dark', autoThemeMode: 'manual'}
                        : {}),
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    preferences.oledDark ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      preferences.oledDark ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* 4. Material Finish & Glass Frost Depth */}
            <div className="mt-3 space-y-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface)]/70 p-1 text-[11px] font-semibold">
                {GLASS_STYLE_OPTIONS.map((g) => {
                  const active = (preferences.glassStyle ?? 'liquid') === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => updatePreferences({glassStyle: g.id, minimalAppearance: false})}
                      className={`min-h-8 rounded-lg px-2 transition-colors whitespace-nowrap ${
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
                <div className="flex items-center gap-3 px-0.5">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)] whitespace-nowrap">
                    Frost Depth
                  </span>
                  <input
                    type="range"
                    min={0.35}
                    max={1}
                    step={0.05}
                    value={glassDepth}
                    onChange={(e) => updatePreferences({glassDepth: Number(e.target.value)})}
                    aria-label="Glass frost depth"
                    className="h-1.5 flex-1 cursor-pointer accent-[var(--accent)]"
                  />
                  <span className="w-8 text-right font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    {Math.round(glassDepth * 100)}%
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 px-0.5 pt-0.5">
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">Corners</span>
                <div className="flex gap-1">
                  {SURFACE_RADIUS_OPTIONS.map((r) => {
                    const active = (preferences.surfaceRadius ?? 'soft') === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => updatePreferences({surfaceRadius: r.id})}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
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

            {/* 5. Dynamic Accent Tint */}
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--text-muted)]">Accent Tint</span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {ACCENT_SWATCHES.find((s) => s.id === (preferences.accentTint ?? 'default'))?.name}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1.5">
                {ACCENT_SWATCHES.map((swatch) => {
                  const active = (preferences.accentTint ?? 'default') === swatch.id;
                  const hex = isDark ? swatch.dark.accent : swatch.light.accent;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      title={swatch.name}
                      aria-label={`Accent tint ${swatch.name}`}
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
            </div>

            {/* 6. Motion Feel */}
            <div className="mt-4">
              <span className="mb-2 block text-[11px] font-semibold text-[var(--text-muted)]">
                Motion Feel
              </span>
              <div className="grid grid-cols-4 gap-1 rounded-xl bg-[var(--bg-subtle)] p-1 text-[11px] font-semibold">
                {MOTION_PROFILE_OPTIONS.map((m) => {
                  const active = (preferences.motionProfile ?? 'fluid') === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => updatePreferences({motionProfile: m.id})}
                      className={`min-h-8 rounded-lg transition-colors ${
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

            {/* 7. Soundscape & Instant LIVOXY Actions */}
            <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2.5">
              <button
                type="button"
                onClick={toggleSoundscape}
                aria-label={preferences.soundscapeEnabled ? 'Mute soundscape' : 'Play soundscape'}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                  preferences.soundscapeEnabled
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'bg-[var(--bg-surface-solid)] text-[var(--text-secondary)]'
                }`}
              >
                {preferences.soundscapeEnabled ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold">{soundMeta.title}</p>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={preferences.soundscapeVolume ?? 0.35}
                  onChange={(e) => updatePreferences({soundscapeVolume: Number(e.target.value)})}
                  aria-label="Ambient volume"
                  className="mt-1 h-1.5 w-full cursor-pointer accent-[var(--accent)]"
                />
              </div>
            </div>

            {/* Quick LIVOXY tiles */}
            <div className="mt-3 grid grid-cols-4 gap-2 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  logHydration(250);
                  pushToast({title: '+250 ml logged', tone: 'success'});
                }}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-2.5 text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
              >
                <Droplets className="h-4 w-4 text-[var(--accent)]" />
                <span>+250ml</span>
              </button>
              <button
                type="button"
                onClick={handleLaunchSprint}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-2.5 text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
              >
                <Play className="h-4 w-4 text-[var(--accent)]" />
                <span>25m</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setControlCenterOpen(false);
                  setZenFocusOpen(true);
                }}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-2.5 text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
              >
                <Maximize2 className="h-4 w-4 text-[var(--accent)]" />
                <span>Zen</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setControlCenterOpen(false);
                  setRitualModal(isEvening ? 'evening' : 'morning');
                }}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-2.5 text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
              >
                <Zap className="h-4 w-4 text-[var(--accent)]" />
                <span>{isEvening ? 'Review' : 'Brief'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setControlCenterOpen(false);
                setActiveRoute('settings');
              }}
              className="mt-3 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              Open Full Theme Studio <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
