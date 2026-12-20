import type {
  AccentTintId,
  AppPreferences,
  AutoThemeMode,
  BackdropMoodId,
  FocusModeId,
  GlassStyle,
  MotionProfile,
  SoundscapeId,
  SurfaceRadiusStyle,
  ThemeMode,
  ThemePreset,
} from '../types/livoxy';

export interface AccentSwatchSpec {
  id: AccentTintId;
  name: string;
  light: {
    accent: string;
    hover: string;
    fg: string;
    rgb: string;
    secondaryRgb: string;
  };
  dark: {
    accent: string;
    hover: string;
    fg: string;
    rgb: string;
    secondaryRgb: string;
  };
}

export const ACCENT_SWATCHES: AccentSwatchSpec[] = [
  {
    id: 'default',
    name: 'Theme',
    light: {accent: '#2563eb', hover: '#1d4ed8', fg: '#ffffff', rgb: '37, 99, 235', secondaryRgb: '56, 189, 248'},
    dark: {accent: '#3b82f6', hover: '#60a5fa', fg: '#ffffff', rgb: '59, 130, 246', secondaryRgb: '14, 165, 233'},
  },
  {
    id: 'cobalt',
    name: 'Ocean',
    light: {accent: '#0369a1', hover: '#075985', fg: '#ffffff', rgb: '3, 105, 161', secondaryRgb: '56, 189, 248'},
    dark: {accent: '#38bdf8', hover: '#7dd3fc', fg: '#082f49', rgb: '56, 189, 248', secondaryRgb: '14, 165, 233'},
  },
  {
    id: 'teal',
    name: 'Jade',
    light: {accent: '#0f766e', hover: '#115e59', fg: '#ffffff', rgb: '15, 118, 110', secondaryRgb: '45, 212, 191'},
    dark: {accent: '#2dd4bf', hover: '#5eead4', fg: '#042f2e', rgb: '45, 212, 191', secondaryRgb: '20, 184, 166'},
  },
  {
    id: 'emerald',
    name: 'Pine',
    light: {accent: '#047857', hover: '#065f46', fg: '#ffffff', rgb: '4, 120, 87', secondaryRgb: '52, 211, 153'},
    dark: {accent: '#34d399', hover: '#6ee7b7', fg: '#022c22', rgb: '52, 211, 153', secondaryRgb: '16, 185, 129'},
  },
  {
    id: 'amber',
    name: 'Bronze',
    light: {accent: '#b45309', hover: '#92400e', fg: '#ffffff', rgb: '180, 83, 9', secondaryRgb: '251, 191, 36'},
    dark: {accent: '#f59e0b', hover: '#fbbf24', fg: '#1c1003', rgb: '245, 158, 11', secondaryRgb: '217, 119, 6'},
  },
  {
    id: 'coral',
    name: 'Coral',
    light: {accent: '#be123c', hover: '#9f1239', fg: '#ffffff', rgb: '190, 18, 60', secondaryRgb: '251, 113, 133'},
    dark: {accent: '#fb7185', hover: '#fda4af', fg: '#4c0519', rgb: '251, 113, 133', secondaryRgb: '244, 63, 94'},
  },
  {
    id: 'amethyst',
    name: 'Iris',
    light: {accent: '#6d28d9', hover: '#5b21b6', fg: '#ffffff', rgb: '109, 40, 217', secondaryRgb: '167, 139, 250'},
    dark: {accent: '#a78bfa', hover: '#c4b5fd', fg: '#1e1b4b', rgb: '167, 139, 250', secondaryRgb: '139, 92, 246'},
  },
  {
    id: 'slate',
    name: 'Titanium',
    light: {accent: '#334155', hover: '#1e293b', fg: '#ffffff', rgb: '51, 65, 85', secondaryRgb: '148, 163, 184'},
    dark: {accent: '#cbd5e1', hover: '#e2e8f0', fg: '#0f172a', rgb: '203, 213, 225', secondaryRgb: '100, 116, 139'},
  },
];

export interface GlassStyleSpec {
  id: GlassStyle;
  name: string;
  description: string;
}

export const GLASS_STYLE_OPTIONS: GlassStyleSpec[] = [
  {id: 'liquid', name: 'Liquid Glass', description: 'Refractive frosted layers with dual optical rim light'},
  {id: 'tinted', name: 'Tinted Frosted', description: 'Soft color-infused glass inspired by One UI'},
  {id: 'solid', name: 'Matte Solid', description: 'Crisp opaque surfaces with razor-clean hairlines'},
];

export interface SurfaceRadiusSpec {
  id: SurfaceRadiusStyle;
  name: string;
  cardRadius: string;
  controlRadius: string;
}

export const SURFACE_RADIUS_OPTIONS: SurfaceRadiusSpec[] = [
  {id: 'soft', name: 'Soft', cardRadius: '1.5rem', controlRadius: '0.9rem'},
  {id: 'sculpted', name: 'Balanced', cardRadius: '1.125rem', controlRadius: '0.75rem'},
  {id: 'crisp', name: 'Crisp', cardRadius: '0.75rem', controlRadius: '0.5rem'},
];

export interface MotionProfileSpec {
  id: MotionProfile;
  name: string;
  description: string;
  spring: {type: 'spring'; stiffness: number; damping: number; mass: number};
  durationSec: number;
}

export const MOTION_PROFILE_OPTIONS: MotionProfileSpec[] = [
  {
    id: 'fluid',
    name: 'Fluid',
    description: 'Silky iOS-style momentum springs',
    spring: {type: 'spring', stiffness: 320, damping: 30, mass: 0.9},
    durationSec: 0.24,
  },
  {
    id: 'snappy',
    name: 'Snappy',
    description: 'Crisp 120Hz flagship response',
    spring: {type: 'spring', stiffness: 520, damping: 36, mass: 0.65},
    durationSec: 0.16,
  },
  {
    id: 'calm',
    name: 'Calm',
    description: 'Gentle unhurried glide',
    spring: {type: 'spring', stiffness: 210, damping: 28, mass: 1.0},
    durationSec: 0.34,
  },
  {
    id: 'reduced',
    name: 'Reduced',
    description: 'Minimal motion for comfort',
    spring: {type: 'spring', stiffness: 800, damping: 60, mass: 0.4},
    durationSec: 0.05,
  },
];

export interface FocusModePreset {
  id: Exclude<FocusModeId, 'none'>;
  name: string;
  shortLabel: string;
  tagline: string;
  accentHex: string;
  preset: ThemePreset;
  themeMode: ThemeMode;
  backdropMood: BackdropMoodId;
  soundscapeId: SoundscapeId;
  glassStyle: GlassStyle;
  density: 'comfortable' | 'compact';
  suggestRoute?: 'tasks' | 'study' | 'fitness' | 'health';
}

export const FOCUS_MODE_PRESETS: FocusModePreset[] = [
  {
    id: 'deep_work',
    name: 'Deep Work',
    shortLabel: 'Deep Work',
    tagline: 'Smoked dark studio, brown noise & tight focus density',
    accentHex: '#8b5cf6',
    preset: 'noir',
    themeMode: 'dark',
    backdropMood: 'obsidian_contours',
    soundscapeId: 'brown_focus',
    glassStyle: 'liquid',
    density: 'compact',
    suggestRoute: 'tasks',
  },
  {
    id: 'study',
    name: 'Study Flow',
    shortLabel: 'Study',
    tagline: 'Clear cobalt glass & gentle rainfall ambience',
    accentHex: '#2563eb',
    preset: 'balance',
    themeMode: 'light',
    backdropMood: 'rain_glass',
    soundscapeId: 'soft_rain',
    glassStyle: 'liquid',
    density: 'comfortable',
    suggestRoute: 'study',
  },
  {
    id: 'training',
    name: 'Training',
    shortLabel: 'Training',
    tagline: 'Warm bronze energy & high-contrast legibility',
    accentHex: '#d97706',
    preset: 'ascend',
    themeMode: 'light',
    backdropMood: 'golden_rays',
    soundscapeId: 'hearth_fire',
    glassStyle: 'tinted',
    density: 'comfortable',
    suggestRoute: 'fitness',
  },
  {
    id: 'wind_down',
    name: 'Wind Down',
    shortLabel: 'Wind Down',
    tagline: 'Evening jade calm, soft aurora & ocean tide',
    accentHex: '#14b8a6',
    preset: 'still',
    themeMode: 'dark',
    backdropMood: 'aurora_drift',
    soundscapeId: 'ocean_tide',
    glassStyle: 'liquid',
    density: 'comfortable',
    suggestRoute: 'health',
  },
];

export function getFocusModePreset(id: FocusModeId | undefined): FocusModePreset | null {
  if (!id || id === 'none') return null;
  return FOCUS_MODE_PRESETS.find((m) => m.id === id) ?? null;
}

export function getMotionProfileSpec(profile: MotionProfile | undefined): MotionProfileSpec {
  return (
    MOTION_PROFILE_OPTIONS.find((m) => m.id === profile) ?? MOTION_PROFILE_OPTIONS[0]
  );
}

export function getSurfaceRadiusSpec(style: SurfaceRadiusStyle | undefined): SurfaceRadiusSpec {
  return (
    SURFACE_RADIUS_OPTIONS.find((r) => r.id === style) ?? SURFACE_RADIUS_OPTIONS[0]
  );
}

/**
 * Parses an "HH:MM" 24-hour string into minutes from midnight [0..1439].
 * Returns null if malformed.
 */
export function parseClockMinutes(hhmm: string | undefined): number | null {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

/**
 * Determines whether a clock timestamp (minutes from midnight) lies inside
 * a quiet-hours window, handling ranges that wrap past midnight (e.g. 22:30 -> 06:30).
 */
export function isWithinScheduleWindow(
  currentMinutes: number,
  startHhmm: string,
  endHhmm: string,
): boolean {
  const start = parseClockMinutes(startHhmm);
  const end = parseClockMinutes(endHhmm);
  if (start === null || end === null || start === end) return false;
  const now = ((Math.floor(currentMinutes) % 1440) + 1440) % 1440;
  if (start < end) {
    return now >= start && now < end;
  }
  // Wraps midnight
  return now >= start || now < end;
}

/**
 * Resolves the effective light/dark mode from manual preference, OS preference,
 * or time-of-day schedule (matching quiet hours).
 */
export function resolveEffectiveThemeMode(input: {
  themeMode: ThemeMode;
  autoThemeMode?: AutoThemeMode;
  systemPrefersDark?: boolean;
  nowMinutes?: number;
  quietHoursStart?: string;
  quietHoursEnd?: string;
}): ThemeMode {
  const mode = input.autoThemeMode ?? 'manual';
  if (mode === 'system') {
    return input.systemPrefersDark ? 'dark' : 'light';
  }
  if (mode === 'schedule') {
    const start = input.quietHoursStart || '20:00';
    const end = input.quietHoursEnd || '07:00';
    const nowMin =
      typeof input.nowMinutes === 'number'
        ? input.nowMinutes
        : new Date().getHours() * 60 + new Date().getMinutes();
    return isWithinScheduleWindow(nowMin, start, end) ? 'dark' : 'light';
  }
  return input.themeMode;
}

/**
 * Returns CSS custom property overrides for a custom dynamic accent tint.
 * Returns null when using the active theme's native signature palette ('default').
 */
export function computeAccentCssVars(
  tint: AccentTintId | undefined,
  effectiveMode: ThemeMode,
): Record<string, string> | null {
  if (!tint || tint === 'default') return null;
  const spec = ACCENT_SWATCHES.find((s) => s.id === tint);
  if (!spec) return null;
  const t = effectiveMode === 'dark' ? spec.dark : spec.light;
  const softAlpha = effectiveMode === 'dark' ? 0.19 : 0.11;
  const borderAlpha = effectiveMode === 'dark' ? 0.36 : 0.29;
  const spotAlpha = effectiveMode === 'dark' ? 0.17 : 0.095;
  const amb1Alpha = effectiveMode === 'dark' ? 0.18 : 0.12;
  const amb2Alpha = effectiveMode === 'dark' ? 0.12 : 0.09;

  return {
    '--accent': t.accent,
    '--accent-hover': t.hover,
    '--accent-fg': t.fg,
    '--accent-soft': `rgba(${t.rgb}, ${softAlpha})`,
    '--accent-border': `rgba(${t.rgb}, ${borderAlpha})`,
    '--spot-color': `rgba(${t.rgb}, ${spotAlpha})`,
    '--ambient-1': `rgba(${t.rgb}, ${amb1Alpha})`,
    '--ambient-2': `rgba(${t.secondaryRgb}, ${amb2Alpha})`,
  };
}

/**
 * Builds the patch to enter or exit a LIVOXY Focus Mode while cleanly saving
 * and restoring the user's baseline appearance.
 */
export function buildFocusModePatch(
  prefs: AppPreferences,
  targetMode: FocusModeId,
): Partial<AppPreferences> {
  if (targetMode === 'none' || prefs.focusMode === targetMode) {
    const snap = prefs.focusRestoreSnapshot;
    if (snap) {
      return {
        focusMode: 'none',
        preset: snap.preset,
        themeMode: snap.themeMode,
        autoThemeMode: snap.autoThemeMode,
        backdropMood: snap.backdropMood,
        soundscapeId: snap.soundscapeId,
        soundscapeEnabled: snap.soundscapeEnabled,
        glassStyle: snap.glassStyle,
        density: snap.density,
        focusRestoreSnapshot: null,
      };
    }
    return {focusMode: 'none'};
  }

  const presetSpec = getFocusModePreset(targetMode);
  if (!presetSpec) return {focusMode: 'none'};

  const restoreSnapshot =
    prefs.focusMode && prefs.focusMode !== 'none' && prefs.focusRestoreSnapshot
      ? prefs.focusRestoreSnapshot
      : {
          preset: prefs.preset,
          themeMode: prefs.themeMode,
          autoThemeMode: prefs.autoThemeMode ?? 'manual',
          backdropMood: prefs.backdropMood,
          soundscapeId: prefs.soundscapeId,
          soundscapeEnabled: prefs.soundscapeEnabled,
          glassStyle: prefs.glassStyle ?? 'liquid',
          density: prefs.density,
        };

  return {
    focusMode: targetMode,
    focusRestoreSnapshot: restoreSnapshot,
    preset: presetSpec.preset,
    themeMode: presetSpec.themeMode,
    autoThemeMode: 'manual',
    backdropMood: presetSpec.backdropMood,
    soundscapeId: presetSpec.soundscapeId,
    soundscapeEnabled: true,
    glassStyle: presetSpec.glassStyle,
    density: presetSpec.density,
  };
}

/**
 * Computes clamped glass opacity multiplier for the Liquid Glass blur slider.
 */
export function clampGlassDepth(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0.78;
  return Math.max(0.35, Math.min(1, Number(value.toFixed(2))));
}
