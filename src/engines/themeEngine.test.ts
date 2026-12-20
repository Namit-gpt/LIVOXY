import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCENT_SWATCHES,
  FOCUS_MODE_PRESETS,
  buildFocusModePatch,
  clampGlassDepth,
  computeAccentCssVars,
  getMotionProfileSpec,
  getSurfaceRadiusSpec,
  isWithinScheduleWindow,
  parseClockMinutes,
  resolveEffectiveThemeMode,
} from './themeEngine';
import {DEFAULT_PREFERENCES} from '../data/seedData';

test('parseClockMinutes validates 24-hour times', () => {
  assert.equal(parseClockMinutes('00:00'), 0);
  assert.equal(parseClockMinutes('22:30'), 22 * 60 + 30);
  assert.equal(parseClockMinutes('24:00'), null);
  assert.equal(parseClockMinutes('bad'), null);
});

test('isWithinScheduleWindow handles midnight wraparound correctly', () => {
  // 22:30 -> 06:30 quiet hours
  assert.equal(isWithinScheduleWindow(23 * 60, '22:30', '06:30'), true);
  assert.equal(isWithinScheduleWindow(2 * 60, '22:30', '06:30'), true);
  assert.equal(isWithinScheduleWindow(6 * 60 + 29, '22:30', '06:30'), true);
  assert.equal(isWithinScheduleWindow(6 * 60 + 30, '22:30', '06:30'), false);
  assert.equal(isWithinScheduleWindow(14 * 60, '22:30', '06:30'), false);
  // Same-day window
  assert.equal(isWithinScheduleWindow(10 * 60, '09:00', '17:00'), true);
  assert.equal(isWithinScheduleWindow(18 * 60, '09:00', '17:00'), false);
});

test('resolveEffectiveThemeMode honors manual, system, and schedule modes', () => {
  assert.equal(
    resolveEffectiveThemeMode({themeMode: 'dark', autoThemeMode: 'manual', systemPrefersDark: false}),
    'dark',
  );
  assert.equal(
    resolveEffectiveThemeMode({themeMode: 'light', autoThemeMode: 'system', systemPrefersDark: true}),
    'dark',
  );
  assert.equal(
    resolveEffectiveThemeMode({
      themeMode: 'light',
      autoThemeMode: 'schedule',
      nowMinutes: 23 * 60,
      quietHoursStart: '22:00',
      quietHoursEnd: '06:00',
    }),
    'dark',
  );
  assert.equal(
    resolveEffectiveThemeMode({
      themeMode: 'dark',
      autoThemeMode: 'schedule',
      nowMinutes: 11 * 60,
      quietHoursStart: '22:00',
      quietHoursEnd: '06:00',
    }),
    'light',
  );
});

test('computeAccentCssVars returns null for theme default and valid vars for overrides', () => {
  assert.equal(computeAccentCssVars('default', 'light'), null);
  for (const swatch of ACCENT_SWATCHES) {
    if (swatch.id === 'default') continue;
    const light = computeAccentCssVars(swatch.id, 'light');
    const dark = computeAccentCssVars(swatch.id, 'dark');
    assert.ok(light && light['--accent'].startsWith('#'));
    assert.ok(dark && dark['--accent'].startsWith('#'));
    assert.ok(light['--accent-soft'].startsWith('rgba('));
  }
});

test('motion profiles and surface radii return distinct presets', () => {
  const fluid = getMotionProfileSpec('fluid');
  const snappy = getMotionProfileSpec('snappy');
  const calm = getMotionProfileSpec('calm');
  const reduced = getMotionProfileSpec('reduced');
  assert.ok(snappy.spring.stiffness > fluid.spring.stiffness);
  assert.ok(fluid.spring.stiffness > calm.spring.stiffness);
  assert.ok(reduced.durationSec < calm.durationSec);

  const soft = getSurfaceRadiusSpec('soft');
  const crisp = getSurfaceRadiusSpec('crisp');
  assert.notEqual(soft.cardRadius, crisp.cardRadius);
});

test('buildFocusModePatch enters a mode, saves snapshot, switches cleanly, and restores baseline', () => {
  assert.equal(FOCUS_MODE_PRESETS.length, 4);
  const startPrefs = {
    ...DEFAULT_PREFERENCES,
    preset: 'still' as const,
    themeMode: 'light' as const,
    soundscapeEnabled: false,
    soundscapeId: 'match_theme' as const,
    backdropMood: 'match_theme' as const,
  };

  // Enter Deep Work
  const enterPatch = buildFocusModePatch(startPrefs, 'deep_work');
  assert.equal(enterPatch.focusMode, 'deep_work');
  assert.equal(enterPatch.preset, 'noir');
  assert.equal(enterPatch.themeMode, 'dark');
  assert.equal(enterPatch.soundscapeEnabled, true);
  assert.ok(enterPatch.focusRestoreSnapshot);
  assert.equal(enterPatch.focusRestoreSnapshot?.preset, 'still');

  // Switch directly to Study while Deep Work is active — snapshot stays original 'still'
  const deepPrefs = {...startPrefs, ...enterPatch};
  const switchPatch = buildFocusModePatch(deepPrefs, 'study');
  assert.equal(switchPatch.focusMode, 'study');
  assert.equal(switchPatch.preset, 'balance');
  assert.equal(switchPatch.focusRestoreSnapshot?.preset, 'still');

  // Toggle Study off — restores original 'still' baseline
  const studyPrefs = {...deepPrefs, ...switchPatch};
  const exitPatch = buildFocusModePatch(studyPrefs, 'study');
  assert.equal(exitPatch.focusMode, 'none');
  assert.equal(exitPatch.preset, 'still');
  assert.equal(exitPatch.themeMode, 'light');
  assert.equal(exitPatch.soundscapeEnabled, false);
  assert.equal(exitPatch.focusRestoreSnapshot, null);
});

test('clampGlassDepth keeps slider bounds safe', () => {
  assert.equal(clampGlassDepth(undefined), 0.78);
  assert.equal(clampGlassDepth(0.1), 0.35);
  assert.equal(clampGlassDepth(2), 1);
  assert.equal(clampGlassDepth(0.64), 0.64);
});
