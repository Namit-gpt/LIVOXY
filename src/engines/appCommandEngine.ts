import type {
  AccentTintId,
  AICapabilityPolicy,
  AIModelTier,
  AIPersonaId,
  AIProposedAction,
  AppPreferences,
  AutoThemeMode,
  BackdropMoodId,
  FocusModeId,
  GlassStyle,
  LivoxyAccountData,
  MotionProfile,
  RouteId,
  SoundscapeId,
  SurfaceRadiusStyle,
  ThemeMode,
  ThemePreset,
} from '../types/livoxy.ts';

export type AppActionType = AIProposedAction['actionType'];

export const ALL_ALLOWED_ACTION_TYPES: readonly AppActionType[] = [
  'create_task',
  'complete_task',
  'reschedule_task',
  'delete_task',
  'create_habit',
  'log_habit',
  'delete_habit',
  'log_hydration',
  'log_mood',
  'create_goal',
  'toggle_goal_milestone',
  'start_focus',
  'pause_focus',
  'end_focus',
  'start_workout',
  'navigate',
  'set_theme',
  'set_focus_mode',
  'set_soundscape',
  'open_ritual',
  'open_control_center',
  'open_zen_focus',
  'update_ai_settings',
  'save_memory',
  'apply_replan',
] as const;

export const UI_CONTROL_ACTION_TYPES = new Set<AppActionType>([
  'navigate',
  'set_theme',
  'set_focus_mode',
  'set_soundscape',
  'open_ritual',
  'open_control_center',
  'open_zen_focus',
  'pause_focus',
  'update_ai_settings',
]);

export const LOW_RISK_AUTO_ACTION_TYPES = new Set<AppActionType>([
  'create_task',
  'complete_task',
  'reschedule_task',
  'create_habit',
  'log_habit',
  'log_hydration',
  'log_mood',
  'create_goal',
  'toggle_goal_milestone',
  'start_focus',
  'end_focus',
  'start_workout',
  'save_memory',
  'apply_replan',
]);

export function computeCommandFingerprint(
  actionType: string,
  payload: Record<string, unknown>,
): string {
  const keys = Object.keys(payload).sort();
  const canonical = JSON.stringify(payload, keys);
  let hash = 2166136261;
  const seed = `${actionType}:${canonical}`;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fp_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function stampCommandAction(
  input: Omit<AIProposedAction, 'proposalId' | 'payloadFingerprint' | 'idempotencyKey' | 'status'>,
): AIProposedAction {
  const fp = computeCommandFingerprint(input.actionType, input.payload);
  const idempotencyKey = `idem_${input.actionType}_${fp}`;
  return {
    ...input,
    proposalId: `prop_${fp}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    payloadFingerprint: fp,
    idempotencyKey,
    status: 'pending',
  };
}

export function isActionTypeAllowed(value: string): value is AppActionType {
  return (ALL_ALLOWED_ACTION_TYPES as readonly string[]).includes(value);
}

export function isActionPermittedByPolicy(
  actionType: AppActionType,
  policy: Partial<AICapabilityPolicy>,
): boolean {
  if (policy.readOnlyMode) return false;
  switch (actionType) {
    case 'create_task':
    case 'complete_task':
    case 'reschedule_task':
    case 'delete_task':
      return policy.allowTaskMutations !== false;
    case 'create_habit':
    case 'log_habit':
    case 'delete_habit':
      return policy.allowHabitMutations !== false;
    case 'log_hydration':
    case 'log_mood':
      return policy.allowHydrationMutations !== false;
    case 'apply_replan':
      return policy.allowPlanningAdoption !== false;
    case 'save_memory':
      return policy.allowMemoryWrites !== false;
    default:
      return true;
  }
}

export function shouldAutoApplyAction(
  action: Pick<AIProposedAction, 'actionType' | 'riskLevel'>,
  preferences: Pick<AppPreferences, 'aiPolicy' | 'aiAutoApplyUiControls' | 'aiAutoApplyLowRisk'>,
): boolean {
  if (action.riskLevel === 'R4') return false;
  if (preferences.aiPolicy.readOnlyMode) return false;
  if (!isActionPermittedByPolicy(action.actionType, preferences.aiPolicy)) return false;

  const autoUi = preferences.aiAutoApplyUiControls !== false; // default true
  if (autoUi && UI_CONTROL_ACTION_TYPES.has(action.actionType) && action.riskLevel === 'R0') {
    return true;
  }

  const autoLowRisk = Boolean(preferences.aiAutoApplyLowRisk); // default false
  if (
    autoLowRisk &&
    LOW_RISK_AUTO_ACTION_TYPES.has(action.actionType) &&
    (action.riskLevel === 'R0' || action.riskLevel === 'R1')
  ) {
    return true;
  }

  return false;
}

export function detectMassDestructiveIntent(input: string): boolean {
  const lower = input.toLowerCase().trim();
  return /\b(delete|wipe|erase|remove|clear|destroy|nuke|purge|reset)\s+(all|every|everything|entire|whole|my\s+entire|all\s+my)\b/.test(
    lower,
  ) || /\b(factory\s+reset|wipe\s+account|delete\s+account|drop\s+all)\b/.test(lower);
}

const ROUTE_ALIASES: Array<{route: RouteId; label: string; patterns: RegExp[]}> = [
  {route: 'home', label: 'Dashboard', patterns: [/\b(home|dashboard|overview|good morning)\b/]},
  {route: 'tasks', label: 'Tasks', patterns: [/\b(tasks?|to-?dos?|agenda|timeline)\b/]},
  {route: 'habits', label: 'Habits', patterns: [/\b(habits?|streaks?|routines?)\b/]},
  {route: 'goals', label: 'Goals', patterns: [/\b(goals?|milestones?|objectives?)\b/]},
  {route: 'study', label: 'Study', patterns: [/\b(study|studying|flashcards?|chapters?|focus timer)\b/]},
  {route: 'fitness', label: 'Fitness', patterns: [/\b(fitness|workouts?|gym|training log|exercises?)\b/]},
  {route: 'health', label: 'Health', patterns: [/\b(health|wellbeing|hydration|water log|mood log)\b/]},
  {route: 'economy', label: 'Rewards', patterns: [/\b(rewards?|store|shop|coins?|shields?|economy)\b/]},
  {route: 'analytics', label: 'Analytics', patterns: [/\b(analytics|charts?|stats|statistics|insights?|reports?)\b/]},
  {route: 'proactive', label: 'Suggestions', patterns: [/\b(proactive|suggestions?|recommendations?)\b/]},
  {route: 'activity', label: 'Activity', patterns: [/\b(activity|audit|history|ledger|event log)\b/]},
  {route: 'governance', label: 'Privacy & Docs', patterns: [/\b(governance|privacy|docs|documentation|legal)\b/]},
  {route: 'tutorial', label: 'Tutorial', patterns: [/\b(tutorial|guide|walkthrough|how it works)\b/]},
  {route: 'settings', label: 'Settings', patterns: [/\b(settings?|preferences?|theme studio)\b/]},
];

const SOUNDSCAPE_MATCHERS: Array<{id: SoundscapeId; label: string; pattern: RegExp}> = [
  {id: 'soft_rain', label: 'Soft Rain', pattern: /\b(soft\s+)?rain(y|fall|drops)?\b/},
  {id: 'ocean_tide', label: 'Ocean Tide', pattern: /\b(ocean|waves?|sea|tide|beach)\b/},
  {id: 'hearth_fire', label: 'Hearth Fire', pattern: /\b(fire(place)?|hearth|campfire|crackle)\b/},
  {id: 'forest_dawn', label: 'Forest Dawn', pattern: /\b(forest|birds?|woods?|dawn|nature)\b/},
  {id: 'coffeehouse', label: 'Coffeehouse', pattern: /\b(coffee(house|shop)?|cafe|café)\b/},
  {id: 'brown_focus', label: 'Brown Noise', pattern: /\b(brown\s+noise|deep\s+noise|white\s+noise|focus\s+noise)\b/},
  {id: 'binaural_alpha', label: 'Binaural Alpha', pattern: /\b(binaural|alpha\s+waves?)\b/},
  {id: 'alpine_breeze', label: 'Alpine Breeze', pattern: /\b(alpine|wind|breeze|mountain)\b/},
  {id: 'cedar_stream', label: 'Cedar Stream', pattern: /\b(stream|river|creek|brook|cedar)\b/},
  {id: 'nocturnal_drone', label: 'Nocturnal Drone', pattern: /\b(nocturnal|drone|ambient\s+hum)\b/},
  {id: 'celestial_chimes', label: 'Celestial Chimes', pattern: /\b(chimes?|celestial|bells?)\b/},
];

const BACKDROP_MATCHERS: Array<{id: BackdropMoodId; label: string; pattern: RegExp}> = [
  {id: 'starfield_nebula', label: 'Midnight Nebula', pattern: /\b(nebula|starfield|stars?|space|galaxy)\b/},
  {id: 'aurora_drift', label: 'Aurora Drift', pattern: /\b(aurora|northern\s+lights?)\b/},
  {id: 'ember_glow', label: 'Ember Glow', pattern: /\b(ember\s+glow|warm\s+glow)\b/},
  {id: 'rain_glass', label: 'Rain Glass', pattern: /\b(rain\s+glass)\b/},
  {id: 'jade_ripples', label: 'Jade Ripples', pattern: /\b(jade|ripples?)\b/},
  {id: 'golden_rays', label: 'Golden Rays', pattern: /\b(golden\s+rays?|sunrays?)\b/},
  {id: 'obsidian_contours', label: 'Obsidian Contours', pattern: /\b(obsidian\s+contours?|contours?)\b/},
  {id: 'alpine_caustics', label: 'Alpine Caustics', pattern: /\b(caustics?|alpine\s+water)\b/},
];

const ACCENT_MATCHERS: Array<{id: AccentTintId; label: string; pattern: RegExp}> = [
  {id: 'cobalt', label: 'Cobalt', pattern: /\b(cobalt|blue)\b/},
  {id: 'teal', label: 'Teal', pattern: /\b(teal|cyan)\b/},
  {id: 'emerald', label: 'Emerald', pattern: /\b(emerald|green|mint)\b/},
  {id: 'amber', label: 'Amber', pattern: /\b(amber|gold|yellow|orange)\b/},
  {id: 'coral', label: 'Coral', pattern: /\b(coral|red|rose|pink)\b/},
  {id: 'amethyst', label: 'Amethyst', pattern: /\b(amethyst|purple|violet|lavender)\b/},
  {id: 'slate', label: 'Slate', pattern: /\b(slate|gray|grey|silver|monochrome)\b/},
];

function extractSingleThemeAction(lower: string): AIProposedAction | null {
  const payload: Record<string, unknown> = {};
  const changes: string[] = [];

  // Presets
  if (/\b(still|jade|zen\s+theme|calm\s+theme)\b/.test(lower) && /\b(theme|preset|mode|switch|change|use|set|look)\b/.test(lower)) {
    payload.preset = 'still' as ThemePreset;
    changes.push('Still theme');
  } else if (/\b(ascend|amber\s+theme|gold\s+theme|warm\s+theme)\b/.test(lower) && /\b(theme|preset|mode|switch|change|use|set|look)\b/.test(lower)) {
    payload.preset = 'ascend' as ThemePreset;
    changes.push('Ascend theme');
  } else if (/\b(noir|obsidian\s+theme|stealth\s+theme|midnight\s+theme)\b/.test(lower) && /\b(theme|preset|mode|switch|change|use|set|look)\b/.test(lower)) {
    payload.preset = 'noir' as ThemePreset;
    changes.push('Noir theme');
  } else if (/\b(balance)\b/.test(lower) && /\b(theme|preset|mode|switch|change|use|set|look)\b/.test(lower)) {
    payload.preset = 'balance' as ThemePreset;
    changes.push('Balance theme');
  }

  // Light / Dark / Auto / Schedule
  if (/\b(true\s+black|oled(\s+dark|\s+mode|\s+black)?|pitch\s+black)\b/.test(lower)) {
    const turningOff = /\b(off|disable|turn\s+off|no)\s+(true\s+black|oled)/.test(lower);
    payload.oledDark = !turningOff;
    if (!turningOff) payload.themeMode = 'dark' as ThemeMode;
    changes.push(turningOff ? 'OLED off' : 'OLED True Black');
  } else if (/\b(dark\s+mode|dark\s+theme|go\s+dark|switch\s+to\s+dark|turn\s+on\s+dark|enable\s+dark)\b/.test(lower)) {
    payload.themeMode = 'dark' as ThemeMode;
    payload.autoThemeMode = 'manual' as AutoThemeMode;
    changes.push('Dark mode');
  } else if (/\b(light\s+mode|light\s+theme|go\s+light|switch\s+to\s+light|turn\s+on\s+light|bright\s+mode|day\s+mode)\b/.test(lower)) {
    payload.themeMode = 'light' as ThemeMode;
    payload.autoThemeMode = 'manual' as AutoThemeMode;
    changes.push('Light mode');
  } else if (/\b(auto(\s+theme|\s+mode)?|follow\s+system|system\s+theme|match\s+(os|system|device))\b/.test(lower)) {
    payload.autoThemeMode = 'system' as AutoThemeMode;
    changes.push('System Auto theme');
  } else if (/\b(schedule\s+theme|sunrise\s+to\s+sunset|time[- ]based\s+theme)\b/.test(lower)) {
    payload.autoThemeMode = 'schedule' as AutoThemeMode;
    changes.push('Scheduled light/dark');
  }

  // Glass Style
  if (/\b(liquid\s+glass|frosted\s+glass|glass\s+mode|translucent)\b/.test(lower)) {
    payload.glassStyle = 'liquid' as GlassStyle;
    changes.push('Liquid Glass');
  } else if (/\b(tinted\s+glass|tinted\s+surface|tinted\s+style)\b/.test(lower)) {
    payload.glassStyle = 'tinted' as GlassStyle;
    changes.push('Tinted Glass');
  } else if (/\b(solid\s+glass|solid\s+cards?|opaque|high\s+contrast\s+cards?|no\s+blur)\b/.test(lower)) {
    payload.glassStyle = 'solid' as GlassStyle;
    changes.push('Solid surfaces');
  }

  // Corner shape
  if (/\b(sculpted\s+corners?|pill\s+corners?|extra\s+round(ed)?)\b/.test(lower)) {
    payload.surfaceRadius = 'sculpted' as SurfaceRadiusStyle;
    changes.push('Sculpted corners');
  } else if (/\b(crisp\s+corners?|sharp\s+corners?|square\s+corners?)\b/.test(lower)) {
    payload.surfaceRadius = 'crisp' as SurfaceRadiusStyle;
    changes.push('Crisp corners');
  } else if (/\b(soft\s+corners?|default\s+corners?)\b/.test(lower)) {
    payload.surfaceRadius = 'soft' as SurfaceRadiusStyle;
    changes.push('Soft corners');
  }

  // Motion profile
  if (/\b(reduced\s+motion|reduce\s+motion|turn\s+off\s+animations?|no\s+animations?)\b/.test(lower)) {
    payload.motionProfile = 'reduced' as MotionProfile;
    changes.push('Reduced motion');
  } else if (/\b(snappy\s+motion|fast\s+animations?|snappy\s+animations?)\b/.test(lower)) {
    payload.motionProfile = 'snappy' as MotionProfile;
    changes.push('Snappy motion');
  } else if (/\b(calm\s+motion|gentle\s+animations?|slow\s+animations?)\b/.test(lower)) {
    payload.motionProfile = 'calm' as MotionProfile;
    changes.push('Calm motion');
  } else if (/\b(fluid\s+motion|smooth\s+animations?|spring\s+animations?)\b/.test(lower)) {
    payload.motionProfile = 'fluid' as MotionProfile;
    changes.push('Fluid motion');
  }

  // Accent tint
  if (/\b(accent|tint|highlight\s+colou?r|colou?r)\b/.test(lower)) {
    if (/\b(default|reset)\b/.test(lower)) {
      payload.accentTint = 'default' as AccentTintId;
      changes.push('Default accent');
    } else {
      const accent = ACCENT_MATCHERS.find((m) => m.pattern.test(lower));
      if (accent) {
        payload.accentTint = accent.id;
        changes.push(`${accent.label} accent`);
      }
    }
  }

  if (changes.length === 0) return null;

  return stampCommandAction({
    actionType: 'set_theme',
    title: `Appearance: ${changes.join(' · ')}`,
    rationale: 'Update your LIVOXY visual appearance immediately.',
    riskLevel: 'R0',
    payload,
  });
}

function extractFocusModeAction(lower: string): AIProposedAction | null {
  if (/\b(exit|end|stop|turn\s+off|clear|disable)\s+(the\s+)?focus\s+mode\b/.test(lower)) {
    return stampCommandAction({
      actionType: 'set_focus_mode',
      title: 'Exit Focus Mode',
      rationale: 'Restore your previous theme, glass, and soundscape settings.',
      riskLevel: 'R0',
      payload: {mode: 'none' as FocusModeId},
    });
  }
  if (/\b(deep\s+work(\s+mode)?)\b/.test(lower) && /\b(start|enable|activate|enter|turn\s+on|switch|set|go|use)\b/.test(lower)) {
    return stampCommandAction({
      actionType: 'set_focus_mode',
      title: 'Enter Deep Work Focus Mode',
      rationale: 'Dark calm visuals with brown noise for distraction-free execution.',
      riskLevel: 'R0',
      payload: {mode: 'deep_work' as FocusModeId},
    });
  }
  if (/\b(study\s+mode)\b/.test(lower) && /\b(start|enable|activate|enter|turn\s+on|switch|set|go|use)\b/.test(lower)) {
    return stampCommandAction({
      actionType: 'set_focus_mode',
      title: 'Enter Study Focus Mode',
      rationale: 'Balanced lighting and soft audio tuned for retention.',
      riskLevel: 'R0',
      payload: {mode: 'study' as FocusModeId},
    });
  }
  if (/\b(training\s+mode|workout\s+mode|gym\s+mode)\b/.test(lower) && /\b(start|enable|activate|enter|turn\s+on|switch|set|go|use)\b/.test(lower)) {
    return stampCommandAction({
      actionType: 'set_focus_mode',
      title: 'Enter Training Focus Mode',
      rationale: 'High-energy visual contrast tailored for workout sessions.',
      riskLevel: 'R0',
      payload: {mode: 'training' as FocusModeId},
    });
  }
  if (/\b(wind\s*down(\s+mode)?|sleep\s+mode|evening\s+mode|bedtime\s+mode)\b/.test(lower) && /\b(start|enable|activate|enter|turn\s+on|switch|set|go|use)\b/.test(lower)) {
    return stampCommandAction({
      actionType: 'set_focus_mode',
      title: 'Enter Wind Down Mode',
      rationale: 'Soft nocturnal tones to ease into evening recovery.',
      riskLevel: 'R0',
      payload: {mode: 'wind_down' as FocusModeId},
    });
  }
  return null;
}

function extractSoundscapeAction(lower: string): AIProposedAction | null {
  const payload: Record<string, unknown> = {};
  const parts: string[] = [];

  if (/\b(mute|stop|turn\s+off|pause|silence|quiet)\s+(the\s+)?(audio|sound(scape)?|music|ambience|noise|rain|ocean|fire)\b/.test(lower)) {
    payload.enabled = false;
    parts.push('Mute ambience');
  } else if (/\b(play|start|turn\s+on|enable|resume|with|set)\b/.test(lower)) {
    const matchedSound = SOUNDSCAPE_MATCHERS.find((m) => m.pattern.test(lower));
    if (matchedSound) {
      payload.enabled = true;
      payload.soundscapeId = matchedSound.id;
      parts.push(`Play ${matchedSound.label}`);
    } else if (/\b(ambience|soundscape|background\s+sound|audio)\b/.test(lower)) {
      payload.enabled = true;
      parts.push('Enable ambience');
    }
  }

  const volMatch = lower.match(/\bvolume\s+(?:to|at)?\s*(\d{1,3})\s*%?/);
  if (volMatch) {
    const pct = Math.min(100, Math.max(0, Number(volMatch[1])));
    payload.volume = Number((pct / 100).toFixed(2));
    parts.push(`Volume ${pct}%`);
  }

  if (/\b(backdrop|wallpaper|background\s+mood|scene)\b/.test(lower)) {
    const matchedBackdrop = BACKDROP_MATCHERS.find((m) => m.pattern.test(lower));
    if (matchedBackdrop) {
      payload.backdropMood = matchedBackdrop.id;
      parts.push(`${matchedBackdrop.label} backdrop`);
    }
  }

  if (parts.length === 0) return null;

  return stampCommandAction({
    actionType: 'set_soundscape',
    title: `Ambience: ${parts.join(' · ')}`,
    rationale: 'Adjust your live soundscape and atmospheric backdrop.',
    riskLevel: 'R0',
    payload,
  });
}

function extractNavigationAction(lower: string): AIProposedAction | null {
  const isNavVerb = /\b(open|go\s+to|take\s+me\s+to|navigate\s+to|switch\s+to|show\s+me|view|visit|jump\s+to)\b/.test(lower);
  if (!isNavVerb) return null;

  // Avoid stealing "open morning brief" or "open control center" or "switch to dark mode"
  if (/\b(morning\s+brief|evening\s+review|control\s+center|zen\s+focus|dark\s+mode|light\s+mode|oled|deep\s+work|study\s+mode|training\s+mode|wind\s*down)\b/.test(lower)) {
    return null;
  }

  // Avoid stealing task/habit/goal creation
  if (/\b(add|create|new|log|drink|complete|finish|mark|delete|remove|schedule)\b/.test(lower)) {
    return null;
  }

  for (const alias of ROUTE_ALIASES) {
    if (alias.patterns.some((p) => p.test(lower))) {
      return stampCommandAction({
        actionType: 'navigate',
        title: `Open ${alias.label}`,
        rationale: `Jump straight to the ${alias.label} section.`,
        riskLevel: 'R0',
        payload: {route: alias.route, label: alias.label},
      });
    }
  }
  return null;
}

function extractOverlayAction(lower: string): AIProposedAction | null {
  if (/\b(open|show|start|launch)\s+(the\s+)?(morning\s+brief|morning\s+ritual|morning\s+check-?in)\b/.test(lower)) {
    return stampCommandAction({
      actionType: 'open_ritual',
      title: 'Open Morning Brief',
      rationale: 'Review today’s priorities and set your daily focus.',
      riskLevel: 'R0',
      payload: {mode: 'morning'},
    });
  }
  if (/\b(open|show|start|launch)\s+(the\s+)?(evening\s+review|evening\s+ritual|wind\s*down\s+review)\b/.test(lower)) {
    return stampCommandAction({
      actionType: 'open_ritual',
      title: 'Open Evening Review',
      rationale: 'Reflect on today’s wins and close unfinished loops.',
      riskLevel: 'R0',
      payload: {mode: 'evening'},
    });
  }
  if (/\b(open|show|toggle)\s+(the\s+)?control\s+center\b/.test(lower)) {
    return stampCommandAction({
      actionType: 'open_control_center',
      title: 'Open Control Center',
      rationale: 'Quick access to theme, glass, soundscapes, and focus modes.',
      riskLevel: 'R0',
      payload: {open: true},
    });
  }
  if (/\b(close|hide)\s+(the\s+)?control\s+center\b/.test(lower)) {
    return stampCommandAction({
      actionType: 'open_control_center',
      title: 'Close Control Center',
      rationale: 'Dismiss the Control Center overlay.',
      riskLevel: 'R0',
      payload: {open: false},
    });
  }
  if (/\b(open|enter|launch|start)\s+(the\s+)?(zen\s+focus|focus\s+sanctuary|sanctuary)\b/.test(lower)) {
    return stampCommandAction({
      actionType: 'open_zen_focus',
      title: 'Enter Zen Focus Sanctuary',
      rationale: 'Switch to a serene distraction-free focus view.',
      riskLevel: 'R0',
      payload: {open: true},
    });
  }
  return null;
}

function extractTimerAndWorkoutAction(lower: string, data: LivoxyAccountData): AIProposedAction | null {
  if (/\b(pause|resume|unpause)\s+(my\s+|the\s+)?(focus|study|timer|sprint)\b/.test(lower)) {
    return stampCommandAction({
      actionType: 'pause_focus',
      title: data.activeStudyTimer?.isRunning ? 'Pause Focus Timer' : 'Resume Focus Timer',
      rationale: 'Control your active study/focus countdown.',
      riskLevel: 'R0',
      payload: {},
    });
  }
  if (/\b(end|finish|complete|stop)\s+(my\s+|the\s+)?(focus|study|timer|sprint)\b/.test(lower)) {
    return stampCommandAction({
      actionType: 'end_focus',
      title: 'Complete Focus Session',
      rationale: 'Log the current study timer session and award XP.',
      riskLevel: 'R1',
      payload: {},
    });
  }
  const workoutMatch = lower.match(/\b(start|begin|launch)\s+(my\s+|the\s+|today'?s\s+)?workout(?:\s+day\s*(\d+))?\b/);
  if (workoutMatch) {
    const requestedDay = workoutMatch[3] ? Number(workoutMatch[3]) : data.currentProgramDay || 1;
    const validDay = Math.max(1, Math.min(data.fitnessProgram.length || 30, requestedDay));
    return stampCommandAction({
      actionType: 'start_workout',
      title: `Start Workout Day ${validDay}`,
      rationale: 'Launch your workout tracker and navigate to Fitness.',
      riskLevel: 'R0',
      payload: {dayNumber: validDay},
    });
  }
  return null;
}

function extractAiSettingsAction(lower: string): AIProposedAction | null {
  const payload: Record<string, unknown> = {};
  const parts: string[] = [];

  if (/\b(use|switch\s+to|set)\s+(local(\s+ai)?|on-device(\s+ai)?|offline\s+ai)\b/.test(lower)) {
    payload.aiEngineMode = 'local';
    parts.push('Local AI engine');
  } else if (/\b(use|switch\s+to|set)\s+(gemini|cloud\s+ai)\b/.test(lower)) {
    payload.aiEngineMode = 'gemini';
    parts.push('Gemini cloud engine');
  }

  if (/\b(persona|voice|style|coach|mode)\b/.test(lower)) {
    const personaMap: Array<{id: AIPersonaId; label: string; re: RegExp}> = [
      {id: 'strategist', label: 'Daily Strategist', re: /\bstrategist\b/},
      {id: 'analyst', label: 'Deep Analyst', re: /\banalyst\b/},
      {id: 'study_coach', label: 'Study Coach', re: /\bstudy\s+coach\b/},
      {id: 'wellness', label: 'Wellness Advisor', re: /\bwellness\b/},
    ];
    const hit = personaMap.find((p) => p.re.test(lower));
    if (hit) {
      payload.aiPersona = hit.id;
      parts.push(hit.label);
    }
  }

  if (/\b(fast|balanced|deep)\s+(depth|mode|thinking|reasoning|tier)\b/.test(lower)) {
    const tierMatch = lower.match(/\b(fast|balanced|deep)\s+(?:depth|mode|thinking|reasoning|tier)\b/);
    if (tierMatch) {
      const tier = tierMatch[1] as AIModelTier;
      payload.aiModelTier = tier;
      parts.push(`${tier.charAt(0).toUpperCase()}${tier.slice(1)} depth`);
    }
  }

  if (/\b(enable|turn\s+on|auto)\s+(auto[- ]?(apply|run|execute))\b/.test(lower)) {
    payload.aiAutoApplyLowRisk = true;
    parts.push('Auto-run safe actions ON');
  } else if (/\b(disable|turn\s+off|stop)\s+(auto[- ]?(apply|run|execute))\b/.test(lower)) {
    payload.aiAutoApplyLowRisk = false;
    parts.push('Auto-run safe actions OFF');
  }

  if (parts.length === 0) return null;

  return stampCommandAction({
    actionType: 'update_ai_settings',
    title: `AI Settings: ${parts.join(' · ')}`,
    rationale: 'Update your Assistant preferences immediately.',
    riskLevel: 'R0',
    payload,
  });
}

function extractChainedCreateTaskAction(clause: string): AIProposedAction | null {
  const trimmed = clause.trim();
  if (!trimmed) return null;
  const m = trimmed.match(
    /^(?:please\s+)?(?:add|create|make|schedule|new)\s+(?:a\s+|an\s+)?(?:(urgent|high|medium|low)\s+priority\s+)?task\s+(?:to\s+|called\s+|named\s+)?(.+?)$/i,
  );
  if (!m) return null;

  const rawPriority = m[1]?.toLowerCase();
  let body = m[2].trim().replace(/[.!,]+$/, '');
  if (!body || body.length < 2) return null;

  let dueDate = new Date().toISOString().slice(0, 10);
  if (/\btomorrow\b/i.test(body)) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    dueDate = d.toISOString().slice(0, 10);
    body = body.replace(/\s*\b(?:for\s+|by\s+|on\s+)?tomorrow\b/gi, '').trim();
  } else if (/\btoday\b/i.test(body)) {
    body = body.replace(/\s*\b(?:for\s+|by\s+|on\s+)?today\b/gi, '').trim();
  }

  let estimatedMinutes = 30;
  const durMatch = body.match(/\b(\d{1,3})\s*(m|min|mins|minutes|h|hr|hrs|hours)\b/i);
  if (durMatch) {
    const val = Number(durMatch[1]);
    const isHour = /^h/i.test(durMatch[2]);
    estimatedMinutes = Math.min(240, Math.max(5, isHour ? val * 60 : val));
    body = body.replace(durMatch[0], '').trim();
  }

  const priority =
    rawPriority === 'urgent' ||
    rawPriority === 'high' ||
    rawPriority === 'low' ||
    rawPriority === 'medium'
      ? rawPriority
      : 'medium';

  const title = body.replace(/\s{2,}/g, ' ').trim();
  const prettyTitle = title ? title.charAt(0).toUpperCase() + title.slice(1) : 'New Task';

  return stampCommandAction({
    actionType: 'create_task',
    title: `Add task: ${prettyTitle}`,
    rationale: `${priority.charAt(0).toUpperCase()}${priority.slice(1)} priority · ${estimatedMinutes}m · due ${dueDate}`,
    riskLevel: 'R1',
    payload: {
      title: prettyTitle,
      priority,
      dueDate,
      estimatedMinutes,
      category: 'Personal',
    },
  });
}

function extractDeleteTaskAction(input: string, data: LivoxyAccountData): AIProposedAction | null {
  const m = input.trim().match(/^(?:delete|remove)\s+(?:the\s+)?task\s+["']?(.+?)["']?$/i);
  if (!m) return null;
  const query = m[1].trim().toLowerCase();
  if (!query || query === 'all' || query === 'everything') return null;

  const task = data.tasks.find(
    (t) => t.title.toLowerCase() === query || t.title.toLowerCase().includes(query),
  );
  if (!task) return null;

  return stampCommandAction({
    actionType: 'delete_task',
    title: `Delete task: ${task.title}`,
    rationale: 'Removes this single task (can be undone from the banner).',
    riskLevel: 'R2',
    payload: {taskId: task.id, title: task.title},
  });
}

function extractMilestoneAction(input: string, data: LivoxyAccountData): AIProposedAction | null {
  const m = input.trim().match(/^(?:complete|finish|check\s+off|mark\s+done)\s+(?:the\s+)?milestone\s+["']?(.+?)["']?$/i);
  if (!m) return null;
  const query = m[1].trim().toLowerCase();
  if (!query) return null;

  for (const goal of data.goals) {
    const ms = goal.milestones.find(
      (item) =>
        !item.completed &&
        (item.title.toLowerCase() === query || item.title.toLowerCase().includes(query)),
    );
    if (ms) {
      return stampCommandAction({
        actionType: 'toggle_goal_milestone',
        title: `Complete milestone: ${ms.title}`,
        rationale: `Mark milestone complete inside "${goal.title}".`,
        riskLevel: 'R1',
        payload: {goalId: goal.id, milestoneId: ms.id, title: ms.title},
      });
    }
  }
  return null;
}

/**
 * Extracts harmless & full-app control commands from a single natural-language clause.
 * Returns both parsed actions and a friendly concise summary string when handled.
 */
export function extractAppControlActions(
  clause: string,
  data: LivoxyAccountData,
): AIProposedAction[] {
  const trimmed = clause.trim();
  if (!trimmed) return [];
  const lower = trimmed.toLowerCase();

  const actions: AIProposedAction[] = [];

  const theme = extractSingleThemeAction(lower);
  if (theme) actions.push(theme);

  const focusMode = extractFocusModeAction(lower);
  if (focusMode) actions.push(focusMode);

  const sound = extractSoundscapeAction(lower);
  if (sound) actions.push(sound);

  const overlay = extractOverlayAction(lower);
  if (overlay) actions.push(overlay);

  const timerWorkout = extractTimerAndWorkoutAction(lower, data);
  if (timerWorkout) actions.push(timerWorkout);

  const aiSettings = extractAiSettingsAction(lower);
  if (aiSettings) actions.push(aiSettings);

  const delTask = extractDeleteTaskAction(trimmed, data);
  if (delTask) actions.push(delTask);

  const addTask = extractChainedCreateTaskAction(trimmed);
  if (addTask) actions.push(addTask);

  const milestone = extractMilestoneAction(trimmed, data);
  if (milestone) actions.push(milestone);

  const nav = extractNavigationAction(lower);
  if (nav) actions.push(nav);

  return actions;
}

export function formatActionLabel(
  actionType: AppActionType,
  payload: Record<string, unknown>,
): string {
  switch (actionType) {
    case 'create_task':
      return `Add task “${String(payload.title || 'Task')}”`;
    case 'complete_task':
      return `Complete task${payload.title ? ` “${String(payload.title)}”` : ''}`;
    case 'reschedule_task':
      return `Move task to ${String(payload.dueDate || 'new date')}`;
    case 'delete_task':
      return `Delete task${payload.title ? ` “${String(payload.title)}”` : ''}`;
    case 'create_habit':
      return `Create habit “${String(payload.title || 'Habit')}”`;
    case 'log_habit':
      return `Check in habit${payload.title ? ` “${String(payload.title)}”` : ''}`;
    case 'delete_habit':
      return `Delete habit${payload.title ? ` “${String(payload.title)}”` : ''}`;
    case 'log_hydration':
      return `Log ${Number(payload.amountMl || 350)}ml water`;
    case 'log_mood':
      return `Log mood (${Number(payload.score || 3)}/5)`;
    case 'create_goal':
      return `Create goal “${String(payload.title || 'Goal')}”`;
    case 'toggle_goal_milestone':
      return `Complete milestone “${String(payload.title || '')}”`;
    case 'start_focus':
      return `Start ${Number(payload.durationMinutes || 25)}m focus timer`;
    case 'pause_focus':
      return 'Pause / resume focus timer';
    case 'end_focus':
      return 'Complete active focus timer';
    case 'start_workout':
      return `Start Workout Day ${Number(payload.dayNumber || 1)}`;
    case 'navigate':
      return `Open ${String(payload.label || payload.route || 'page')}`;
    case 'set_theme':
      return 'Update appearance settings';
    case 'set_focus_mode':
      return `Focus Mode: ${String(payload.mode || 'none').replace('_', ' ')}`;
    case 'set_soundscape':
      return payload.enabled === false ? 'Mute ambient audio' : 'Update ambience & backdrop';
    case 'open_ritual':
      return payload.mode === 'evening' ? 'Open Evening Review' : 'Open Morning Brief';
    case 'open_control_center':
      return payload.open === false ? 'Close Control Center' : 'Open Control Center';
    case 'open_zen_focus':
      return 'Open Zen Focus Sanctuary';
    case 'update_ai_settings':
      return 'Update AI Assistant settings';
    case 'save_memory':
      return 'Save preference to memory';
    case 'apply_replan':
      return `Apply ${Number(payload.availableMinutes || 90)}m day plan`;
    default:
      return String(actionType);
  }
}

/**
 * Shared full-app capability manifest used to train server-side Gemini so it can
 * seamlessly control every LIVOXY module in one clean structured response.
 */
export const LIVOXY_GEMINI_CAPABILITY_MANIFEST = `
FULL LIVOXY APP ACTION CATALOG (emit in proposedActions whenever the user asks to DO something in the app; chain multiple actions freely for compound requests):
- create_task (R1): {"title":string,"category":"Work"|"Study"|"Fitness"|"Personal"|"Life"|"Goals","priority":"urgent"|"high"|"medium"|"low","dueDate":"YYYY-MM-DD","estimatedMinutes":number}
- complete_task (R1): {"taskId":string,"title":string}
- reschedule_task (R1): {"taskId":string,"dueDate":"YYYY-MM-DD"}
- delete_task (R2): {"taskId":string,"title":string} — SINGLE task only, never mass delete
- create_habit (R1): {"title":string,"category":string,"frequency":"daily"|"weekdays"|"3x_week","targetTime":"HH:mm"}
- log_habit (R1): {"habitId":string,"title":string}
- delete_habit (R2): {"habitId":string,"title":string} — SINGLE habit only
- log_hydration (R1): {"amountMl":number}
- log_mood (R1): {"score":1|2|3|4|5,"energy":1..5,"note":string}
- create_goal (R1): {"title":string,"description":string,"category":string,"targetDate":"YYYY-MM-DD","milestones":string[]}
- toggle_goal_milestone (R1): {"goalId":string,"milestoneId":string,"title":string}
- start_focus (R1): {"durationMinutes":number,"label":string,"subjectId":string}
- pause_focus (R0): {}
- end_focus (R1): {}
- start_workout (R0): {"dayNumber":number}
- navigate (R0): {"route":"home"|"tasks"|"habits"|"goals"|"study"|"fitness"|"health"|"economy"|"analytics"|"proactive"|"activity"|"governance"|"tutorial"|"settings","label":string}
- set_theme (R0): {"preset"?: "balance"|"still"|"ascend"|"noir","themeMode"?: "light"|"dark","autoThemeMode"?: "manual"|"system"|"schedule","oledDark"?: boolean,"glassStyle"?: "liquid"|"tinted"|"solid","surfaceRadius"?: "soft"|"crisp"|"sculpted","motionProfile"?: "fluid"|"snappy"|"calm"|"reduced","accentTint"?: "default"|"cobalt"|"teal"|"emerald"|"amber"|"coral"|"amethyst"|"slate"}
- set_focus_mode (R0): {"mode":"none"|"deep_work"|"study"|"training"|"wind_down"}
- set_soundscape (R0): {"enabled"?:boolean,"soundscapeId"?:"match_theme"|"alpine_breeze"|"soft_rain"|"ocean_tide"|"cedar_stream"|"hearth_fire"|"forest_dawn"|"coffeehouse"|"brown_focus"|"binaural_alpha"|"nocturnal_drone"|"celestial_chimes","backdropMood"?:"match_theme"|"alpine_caustics"|"jade_ripples"|"golden_rays"|"obsidian_contours"|"rain_glass"|"aurora_drift"|"ember_glow"|"starfield_nebula","volume"?:0..1}
- open_ritual (R0): {"mode":"morning"|"evening"}
- open_control_center (R0): {"open":boolean}
- open_zen_focus (R0): {"open":boolean}
- update_ai_settings (R0): {"aiEngineMode"?:"gemini"|"local","aiPersona"?:"strategist"|"analyst"|"study_coach"|"wellness","aiModelTier"?:"fast"|"balanced"|"deep","aiAutoApplyUiControls"?:boolean,"aiAutoApplyLowRisk"?:boolean}
- save_memory (R1): {"content":string,"category":"Preference"|"Constraint"|"Goal"|"Routine"}
- apply_replan (R2): {"availableMinutes":number}

BEHAVIOR & QUALITY RULES:
1. If the user expresses a free-form intent ("I have 2 hours free, help me lock in", "make it cozy and rainy", "reset my look to dark oled"), translate it proactively into concrete actions from the catalog above AND give a warm, crisp reply summarizing what you prepared.
2. NEVER emit R4 destructive wipes ("delete all", "wipe everything"). Politely refuse and explain why.
3. If readOnlyMode is true, proposedActions MUST be [].
4. Always keep payloadJson valid JSON matching the exact keys above.
5. Respect the >= 10% capacity reserve buffer on any day plan.
6. Keep answers clear, concise, modern, and easy to scan in clean Markdown. No fluff.
`.trim();
