import React, {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react';
import {onAuthStateChanged, type User as FirebaseUser} from 'firebase/auth';
import type {
  AccountProfile,
  AIActionLedgerEntry,
  AIActionProposal,
  AICitation,
  AIMemoryRecord,
  AIMessage,
  AIModelTier,
  AIPersonaId,
  AIQuotaStatus,
  AppPreferences,
  CompletedWorkout,
  GoalItem,
  HabitItem,
  HydrationEntry,
  LegalChecklistItem,
  LivoxyAccountData,
  MoodEntry,
  PersonalPlan,
  PersonalRecord,
  PrivacyLevel,
  RouteId,
  ServerAnalyticsSummary,
  StudySession,
  TaskCategory,
  TaskItem,
  TaskPriority,
  ToastNotice,
  UniversalEvent,
  WorkoutPlanDay,
  WorkspaceConflictState,
  WorkspaceSearchHit,
  XpDomain,
} from '../types/livoxy';
import {
  auth,
  formatFirebaseAuthError,
  resetPasswordWithEmail,
  signInWithEmail,
  signInWithGooglePopup,
  signOutFirebase,
  signUpWithEmail,
} from '../lib/firebase';
import {
  createSampleAccountData,
  createSeedAccountData,
  DEFAULT_ACCOUNTS,
  DEFAULT_DASHBOARD_LAYOUT,
  DEFAULT_FITNESS_PROGRAM,
  DEFAULT_PREFERENCES,
  migrateEconomyRewards,
} from '../data/seedData';
import {applyProgressionReward, todayIsoDate} from '../engines/progressionEngine';
import {
  buildMinimizedAiContext,
  generateDeterministicPlan,
  runLocalDeterministicNLU,
  stampProposedAction,
} from '../engines/intelligenceEngine';
import {audioEngine, resolveSoundscapeId} from '../engines/audioEngine';
import {
  buildFocusModePatch,
  clampGlassDepth,
  computeAccentCssVars,
  getFocusModePreset,
  getSurfaceRadiusSpec,
  resolveEffectiveThemeMode,
} from '../engines/themeEngine';
import {isActionPermittedByPolicy, shouldAutoApplyAction} from '../engines/appCommandEngine';
import type {
  AccentTintId,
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
import {triggerKineticBurst} from '../components/KineticChoreography';
import {useOnlineStatus} from '../hooks/usePWAInstall';
import {focusGlobalSearchInput, useGlobalSearchShortcut} from '../hooks/useGlobalSearchShortcut';

const STORAGE_PREFS_KEY = 'livoxy_v2_preferences';
const STORAGE_ACCOUNTS_KEY = 'livoxy_v2_accounts';
const STORAGE_ACTIVE_ACCOUNT_KEY = 'livoxy_v2_active_account';
const STORAGE_WORKSPACE_ENTERED_KEY = 'livoxy_v2_workspace_entered';
const STORAGE_LAYOUT_V3_KEY = 'livoxy_v3_focused_layout_migrated';
const accountStorageKey = (accountId: string) => `livoxy_v2_data_${accountId}`;

const PRESET_THEME_COLORS: Record<AppPreferences['preset'], string> = {
  balance: '#2563EB',
  still: '#0F766E',
  ascend: '#B45309',
  noir: '#6D28D9',
};

const PRESET_DARK_THEME_COLORS: Record<AppPreferences['preset'], string> = {
  balance: '#040914',
  still: '#030E0C',
  ascend: '#0B0704',
  noir: '#05040B',
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeDashboardLayout(
  savedLayout?: AppPreferences['dashboardLayout'],
): AppPreferences['dashboardLayout'] {
  if (!Array.isArray(savedLayout) || savedLayout.length === 0) {
    return DEFAULT_DASHBOARD_LAYOUT;
  }
  const alreadyMigrated = localStorage.getItem(STORAGE_LAYOUT_V3_KEY) === 'true';
  const withoutAiInsights = savedLayout.filter((item) => item.id !== 'insights');

  // One-time migration for existing users who had the legacy crowded all-visible layout
  if (!alreadyMigrated) {
    try {
      localStorage.setItem(STORAGE_LAYOUT_V3_KEY, 'true');
    } catch {
      // ignore
    }
    const visibleCount = withoutAiInsights.filter((w) => w.visible).length;
    if (visibleCount >= 6) {
      return DEFAULT_DASHBOARD_LAYOUT;
    }
  }

  return [
    ...withoutAiInsights,
    ...DEFAULT_DASHBOARD_LAYOUT.filter(
      (def) => !withoutAiInsights.some((item) => item.id === def.id),
    ),
  ];
}

function mergeIncomingPreferences(
  prev: AppPreferences,
  incoming: Partial<AppPreferences>,
): AppPreferences {
  const nextLayout =
    Array.isArray(incoming.dashboardLayout) && incoming.dashboardLayout.length > 0
      ? normalizeDashboardLayout(incoming.dashboardLayout)
      : prev.dashboardLayout;
  return {
    ...prev,
    ...incoming,
    aiPolicy: incoming.aiPolicy ? {...prev.aiPolicy, ...incoming.aiPolicy} : prev.aiPolicy,
    dashboardLayout: nextLayout,
  };
}

function normalizeAccountData(raw: LivoxyAccountData): LivoxyAccountData {
  return {
    ...raw,
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    habits: Array.isArray(raw.habits) ? raw.habits : [],
    goals: Array.isArray(raw.goals) ? raw.goals : [],
    studySubjects: Array.isArray(raw.studySubjects) ? raw.studySubjects : [],
    studySessions: Array.isArray(raw.studySessions) ? raw.studySessions : [],
    fitnessProgram: Array.isArray(raw.fitnessProgram) ? raw.fitnessProgram : DEFAULT_FITNESS_PROGRAM,
    completedWorkouts: Array.isArray(raw.completedWorkouts) ? raw.completedWorkouts : [],
    personalRecords: Array.isArray(raw.personalRecords) ? raw.personalRecords : [],
    hydrationLogs: Array.isArray(raw.hydrationLogs) ? raw.hydrationLogs : [],
    moodEntries: Array.isArray(raw.moodEntries) ? raw.moodEntries : [],
    economyEvents: Array.isArray(raw.economyEvents) ? raw.economyEvents : [],
    universalEvents: Array.isArray(raw.universalEvents) ? raw.universalEvents : [],
    aiMessages: Array.isArray(raw.aiMessages) ? raw.aiMessages : [],
    aiActionLedger: Array.isArray(raw.aiActionLedger) ? raw.aiActionLedger : [],
    aiMemories: Array.isArray(raw.aiMemories) ? raw.aiMemories : [],
    proactiveRecommendations: Array.isArray(raw.proactiveRecommendations)
      ? raw.proactiveRecommendations
      : [],
    legalChecklist: Array.isArray(raw.legalChecklist) ? raw.legalChecklist : [],
    economy: migrateEconomyRewards(raw.economy),
  };
}

function loadAccountData(accountId: string): LivoxyAccountData {
  const existing = safeReadJson<LivoxyAccountData | null>(accountStorageKey(accountId), null);
  if (existing && existing.accountId === accountId && Array.isArray(existing.tasks)) {
    return normalizeAccountData(existing);
  }
  const fresh = createSeedAccountData(accountId);
  try {
    localStorage.setItem(accountStorageKey(accountId), JSON.stringify(fresh));
  } catch {
    // ignore quota error
  }
  return fresh;
}

function mergeById<T extends {id: string}>(localArr: T[], serverArr: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of serverArr) map.set(item.id, item);
  for (const item of localArr) map.set(item.id, item);
  return Array.from(map.values());
}

function smartMergeWorkspaces(
  local: LivoxyAccountData,
  server: LivoxyAccountData,
): {merged: LivoxyAccountData; conflictingFields: string[]} {
  const conflictingFields: string[] = [];

  // Detect real conflicts on tasks (same task id edited differently on both devices)
  const serverTaskMap = new Map(server.tasks.map((t) => [t.id, t]));
  const mergedTaskMap = new Map(server.tasks.map((t) => [t.id, t]));
  for (const lt of local.tasks) {
    const st = serverTaskMap.get(lt.id);
    if (st && (st.completed !== lt.completed || st.title !== lt.title || st.dueDate !== lt.dueDate)) {
      conflictingFields.push(`Task "${lt.title}"`);
    }
    mergedTaskMap.set(lt.id, lt);
  }

  // Detect real conflicts on goals
  const serverGoalMap = new Map(server.goals.map((g) => [g.id, g]));
  const mergedGoalMap = new Map(server.goals.map((g) => [g.id, g]));
  for (const lg of local.goals) {
    const sg = serverGoalMap.get(lg.id);
    if (sg && (sg.title !== lg.title || sg.status !== lg.status)) {
      conflictingFields.push(`Goal "${lg.title}"`);
    }
    mergedGoalMap.set(lg.id, lg);
  }

  // Union habit completed dates smoothly
  const serverHabitMap = new Map(server.habits.map((h) => [h.id, h]));
  const mergedHabitMap = new Map(server.habits.map((h) => [h.id, h]));
  for (const lh of local.habits) {
    const sh = serverHabitMap.get(lh.id);
    if (sh) {
      const unionDates = Array.from(new Set([...sh.completedDates, ...lh.completedDates])).sort();
      mergedHabitMap.set(lh.id, {
        ...lh,
        completedDates: unionDates,
        streak: Math.max(sh.streak, lh.streak),
        bestStreak: Math.max(sh.bestStreak, lh.bestStreak),
      });
    } else {
      mergedHabitMap.set(lh.id, lh);
    }
  }

  const merged: LivoxyAccountData = normalizeAccountData({
    ...server,
    ...local,
    tasks: Array.from(mergedTaskMap.values()),
    habits: Array.from(mergedHabitMap.values()),
    goals: Array.from(mergedGoalMap.values()),
    studySubjects: mergeById(local.studySubjects, server.studySubjects),
    studySessions: mergeById(local.studySessions, server.studySessions),
    completedWorkouts: mergeById(local.completedWorkouts, server.completedWorkouts),
    personalRecords: mergeById(local.personalRecords, server.personalRecords),
    hydrationLogs: mergeById(local.hydrationLogs, server.hydrationLogs),
    moodEntries: mergeById(local.moodEntries, server.moodEntries),
    aiMemories: mergeById(local.aiMemories, server.aiMemories),
    aiMessages: mergeById(local.aiMessages, server.aiMessages),
    aiActionLedger: mergeById(local.aiActionLedger ?? [], server.aiActionLedger ?? []),
    proactiveRecommendations: mergeById(
      local.proactiveRecommendations ?? [],
      server.proactiveRecommendations ?? [],
    ),
    legalChecklist: mergeById(local.legalChecklist ?? [], server.legalChecklist ?? []),
    universalEvents: mergeById(local.universalEvents, server.universalEvents),
    economyEvents: mergeById(local.economyEvents, server.economyEvents),
    activeStudyTimer:
      local.activeStudyTimer && server.activeStudyTimer
        ? local.activeStudyTimer.startedAt >= server.activeStudyTimer.startedAt
          ? local.activeStudyTimer
          : server.activeStudyTimer
        : local.activeStudyTimer ?? server.activeStudyTimer ?? null,
    activeWorkout:
      local.activeWorkout && server.activeWorkout
        ? local.activeWorkout.startedAt >= server.activeWorkout.startedAt
          ? local.activeWorkout
          : server.activeWorkout
        : local.activeWorkout ?? server.activeWorkout ?? null,
    progression:
      local.progression.totalXp >= server.progression.totalXp ? local.progression : server.progression,
    economy: migrateEconomyRewards({
      ...local.economy,
      coins: Math.max(local.economy.coins, server.economy.coins),
      streakSavers: Math.max(local.economy.streakSavers, server.economy.streakSavers),
      unlockedRewardIds: Array.from(
        new Set([
          ...(server.economy.unlockedRewardIds ?? []),
          ...(local.economy.unlockedRewardIds ?? []),
        ]),
      ),
    }),
  });

  return {merged, conflictingFields};
}

interface SyncSummaryState {
  status: 'idle' | 'syncing' | 'synced' | 'error';
  lastError: string | null;
  pendingCount: number;
}

export interface AuthUserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export interface SendAiMessageOptions {
  modelTier?: AIModelTier;
  persona?: AIPersonaId;
  useWebSearch?: boolean;
}

interface BackendHealth {
  online: boolean;
  geminiConfigured: boolean;
  sqlConfigured: boolean;
  schemaVersion: number;
}

interface LivoxyContextValue {
  activeRoute: RouteId;
  setActiveRoute: (route: RouteId) => void;
  accounts: AccountProfile[];
  activeAccount: AccountProfile;
  authUser: AuthUserProfile | null;
  authReady: boolean;
  authLoading: boolean;
  authScreenOpen: boolean;
  openLoginScreen: () => void;
  closeLoginScreen: () => void;
  continueOfflineGuest: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmailPassword: (email: string, password: string) => Promise<{ok: boolean; error?: string; needsConsoleEnable?: boolean}>;
  signUpWithEmailPassword: (name: string, email: string, password: string) => Promise<{ok: boolean; error?: string; needsConsoleEnable?: boolean}>;
  sendPasswordReset: (email: string) => Promise<{ok: boolean; error?: string}>;
  signOutAccount: () => Promise<void>;
  getAuthToken: () => Promise<string | null>;
  aiQuota: AIQuotaStatus | null;
  setAiQuota: (quota: AIQuotaStatus | null) => void;
  refreshAiQuota: () => Promise<AIQuotaStatus | null>;
  data: LivoxyAccountData;
  preferences: AppPreferences;
  effectiveThemeMode: ThemeMode;
  updatePreferences: (patch: Partial<AppPreferences>) => void;
  applyFocusMode: (mode: FocusModeId) => void;
  isOnline: boolean;
  syncState: SyncSummaryState;
  backendHealth: BackendHealth;
  toasts: ToastNotice[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastNotice, 'id'>) => void;
  levelUpTo: number | null;
  dismissLevelUp: () => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  commandPaletteFocusNonce: number;
  openAndFocusSearch: () => void;
  quickAddOpen: boolean;
  setQuickAddOpen: (open: boolean) => void;
  zenFocusOpen: boolean;
  setZenFocusOpen: (open: boolean) => void;
  controlCenterOpen: boolean;
  setControlCenterOpen: (open: boolean) => void;
  ritualModal: 'morning' | 'evening' | null;
  setRitualModal: (mode: 'morning' | 'evening' | null) => void;
  tasksViewMode: 'list' | 'timeline';
  setTasksViewMode: (mode: 'list' | 'timeline') => void;
  toggleSoundscape: () => void;
  aiLoading: boolean;

  // Task operations
  addTask: (input: {
    title: string;
    category: TaskCategory;
    priority: TaskPriority;
    dueDate: string;
    estimatedMinutes: number;
    notes?: string;
    goalId?: string;
    privacyLevel?: PrivacyLevel;
    scheduledStartMinute?: number;
  }) => TaskItem;
  toggleTask: (taskId: string, coords?: {x: number; y: number}) => void;
  rescheduleTask: (taskId: string, newDate: string) => void;
  scheduleTaskBlock: (taskId: string, startMinute: number | null, estimatedMinutes?: number) => void;
  pinPriorityTasks: (taskIds: string[]) => void;
  rolloverUnfinishedTasks: () => number;
  deleteTask: (taskId: string) => void;
  reorderTasks: (orderedIds: string[]) => void;

  // Habit operations
  addHabit: (input: {
    title: string;
    category: TaskCategory;
    frequency: HabitItem['frequency'];
    targetTime?: string;
    privacyLevel?: PrivacyLevel;
  }) => void;
  toggleHabitToday: (habitId: string, coords?: {x: number; y: number}) => void;
  deleteHabit: (habitId: string) => void;
  reorderHabits: (orderedIds: string[]) => void;

  // Goal operations
  addGoal: (input: {
    title: string;
    description: string;
    category: TaskCategory;
    targetDate: string;
    milestones: string[];
  }) => void;
  toggleMilestone: (goalId: string, milestoneId: string) => void;
  addMilestone: (goalId: string, title: string) => void;
  deleteGoal: (goalId: string) => void;

  // Study operations
  addStudySubject: (name: string, examOrGoal: string, targetMinutesPerWeek: number) => void;
  addStudyChapter: (subjectId: string, title: string) => void;
  cycleChapterStatus: (subjectId: string, chapterId: string) => void;
  startStudyTimer: (subjectId: string, targetMinutes: number, customLabel?: string) => void;
  togglePauseStudyTimer: () => void;
  completeStudyTimer: () => void;
  cancelStudyTimer: () => void;
  logPracticeSession: (subjectId: string, durationMinutes: number, scorePercent: number) => void;

  // Fitness operations
  startWorkoutDay: (dayNumber: number) => void;
  setWorkoutExerciseIndex: (idx: number) => void;
  logWorkoutSet: (exerciseId: string, weightKg: number, reps: number, rpe: number) => void;
  startWorkoutRest: (seconds: number) => void;
  clearWorkoutRest: () => void;
  completeWorkout: (feedback: 'easy' | 'optimal' | 'hard') => void;
  abandonWorkout: () => void;
  addCustomWorkout: (day: Omit<WorkoutPlanDay, 'dayNumber'>) => void;
  loadStarterFitnessSplit: () => void;

  // Health operations
  logHydration: (amountMl: number) => void;
  logMood: (score: MoodEntry['score'], energy: number, note: string, privacyLevel?: PrivacyLevel) => void;

  // Economy operations
  purchaseReward: (rewardId: string) => boolean;
  equipTitle: (title: string | null) => void;
  equipBadge: (badge: string | null) => void;
  useStreakSaver: (habitId: string) => boolean;

  // Planning & Proactive operations
  generatePlanPreview: (availableMinutes: number) => PersonalPlan;
  adoptPlan: (plan: PersonalPlan) => void;
  acceptRecommendation: (recId: string) => void;
  dismissRecommendation: (recId: string) => void;

  // AI Assistant & Memory operations
  sendAiMessage: (content: string, options?: SendAiMessageOptions) => Promise<void>;
  appendVoiceTranscript: (
    turns: Array<{role: 'user' | 'assistant'; text: string}>,
    engine: 'gemini_live' | 'browser_voice',
  ) => void;
  approveAiAction: (messageId: string, proposalId: string) => void;
  approveAllAiActions: (messageId: string) => void;
  rejectAiAction: (messageId: string, proposalId: string) => void;
  clearAiChat: () => void;
  addAiMemory: (content: string, category: AIMemoryRecord['category']) => void;
  deleteAiMemory: (memoryId: string) => void;
  forgetAllAiMemories: () => void;

  // Server Analytics, Search, Paginated Activity & Multi-Device Conflict Sync
  syncConflict: WorkspaceConflictState | null;
  resolveSyncConflict: (strategy: 'merge' | 'local' | 'cloud') => Promise<void>;
  fetchAnalyticsSummary: (period: 'daily' | 'weekly' | 'monthly') => Promise<ServerAnalyticsSummary | null>;
  searchWorkspaceServer: (query: string, scope?: string) => Promise<WorkspaceSearchHit[] | null>;
  fetchActivityPage: (opts: {
    type?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }) => Promise<{items: UniversalEvent[]; total: number; hasMore: boolean} | null>;

  // Governance, Sync & Account operations
  toggleLegalChecklistStatus: (itemId: string) => void;
  syncNow: () => Promise<void>;
  switchAccount: (accountId: string) => void;
  createAccount: (displayName: string) => void;
  migrateGuestToActive: () => void;
  exportSnapshotJson: () => string;
  importSnapshotJson: (jsonStr: string) => boolean;
  exportWorkspaceBackup: () => Promise<string>;
  restoreWorkspaceBackup: (jsonStr: string) => Promise<boolean>;
  loadSampleWorkspace: () => void;
  resetCurrentAccount: () => void;
}

const LivoxyContext = createContext<LivoxyContextValue | null>(null);

const MOOD_LABELS: Record<MoodEntry['score'], MoodEntry['label']> = {
  1: 'Drained',
  2: 'Low',
  3: 'Steady',
  4: 'Energized',
  5: 'Peak',
};

export const LivoxyProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const isOnline = useOnlineStatus();
  const [activeRoute, setActiveRoute] = useState<RouteId>('home');
  const [accounts, setAccounts] = useState<AccountProfile[]>(() =>
    safeReadJson<AccountProfile[]>(STORAGE_ACCOUNTS_KEY, DEFAULT_ACCOUNTS),
  );
  const [activeAccountId, setActiveAccountId] = useState<string>(() =>
    localStorage.getItem(STORAGE_ACTIVE_ACCOUNT_KEY) || 'guest_local',
  );
  const [preferences, setPreferences] = useState<AppPreferences>(() => {
    const saved = safeReadJson<Partial<AppPreferences>>(STORAGE_PREFS_KEY, {});
    return {
      ...DEFAULT_PREFERENCES,
      ...saved,
      dashboardLayout: normalizeDashboardLayout(saved.dashboardLayout),
    };
  });
  const [data, setData] = useState<LivoxyAccountData>(() => loadAccountData(activeAccountId));
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [levelUpTo, setLevelUpTo] = useState<number | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [commandPaletteFocusNonce, setCommandPaletteFocusNonce] = useState(0);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [zenFocusOpen, setZenFocusOpen] = useState(false);
  const [controlCenterOpen, setControlCenterOpen] = useState(false);
  const [ritualModal, setRitualModal] = useState<'morning' | 'evening' | null>(null);
  const [tasksViewMode, setTasksViewMode] = useState<'list' | 'timeline'>('list');
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [clockMinuteTick, setClockMinuteTick] = useState<number>(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });
  const [aiLoading, setAiLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authScreenOpen, setAuthScreenOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_WORKSPACE_ENTERED_KEY) !== 'true';
    } catch {
      return false;
    }
  });
  const [aiQuota, setAiQuota] = useState<AIQuotaStatus | null>(null);
  const [syncConflict, setSyncConflict] = useState<WorkspaceConflictState | null>(null);
  const [backendHealth, setBackendHealth] = useState<BackendHealth>({
    online: false,
    geminiConfigured: false,
    sqlConfigured: false,
    schemaVersion: 20,
  });

  const dataRef = useRef(data);
  dataRef.current = data;
  const preferencesRef = useRef(preferences);
  preferencesRef.current = preferences;
  const firebaseUserRef = useRef<FirebaseUser | null>(null);
  const cloudHydratedRef = useRef(false);
  const workspaceRevisionRef = useRef<number>(1);
  const cloudSyncTimerRef = useRef<number | null>(null);

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === activeAccountId) ?? accounts[0],
    [accounts, activeAccountId],
  );

  // Listen for OS light/dark changes and minute clock ticks for Auto Theme modes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    setSystemPrefersDark(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (preferences.autoThemeMode !== 'schedule') return;
    const tick = () => {
      const d = new Date();
      setClockMinuteTick(d.getHours() * 60 + d.getMinutes());
    };
    tick();
    const id = window.setInterval(tick, 60000);
    return () => window.clearInterval(id);
  }, [preferences.autoThemeMode]);

  const effectiveThemeMode = useMemo<ThemeMode>(
    () =>
      resolveEffectiveThemeMode({
        themeMode: preferences.themeMode,
        autoThemeMode: preferences.autoThemeMode,
        systemPrefersDark,
        nowMinutes: clockMinuteTick,
        quietHoursStart: preferences.quietHoursStart,
        quietHoursEnd: preferences.quietHoursEnd,
      }),
    [
      preferences.themeMode,
      preferences.autoThemeMode,
      systemPrefersDark,
      clockMinuteTick,
      preferences.quietHoursStart,
      preferences.quietHoursEnd,
    ],
  );

  // Persist preferences and apply flagship HTML theme attributes, glass & dynamic accents
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(preferences));
    } catch {
      // ignore
    }
    const root = document.documentElement;
    const isDark = effectiveThemeMode === 'dark';
    root.classList.toggle('dark', isDark);
    root.setAttribute('data-preset', preferences.preset);
    root.setAttribute('data-density', preferences.density || 'comfortable');
    root.setAttribute('data-minimal', preferences.minimalAppearance ? 'true' : 'false');
    root.setAttribute('data-glass', preferences.glassStyle || 'liquid');
    root.setAttribute('data-oled', preferences.oledDark ? 'true' : 'false');
    root.setAttribute('data-motion', preferences.motionProfile || 'fluid');
    root.setAttribute('data-focus-mode', preferences.focusMode || 'none');

    const radiusSpec = getSurfaceRadiusSpec(preferences.surfaceRadius);
    root.style.setProperty('--radius-card', radiusSpec.cardRadius);
    root.style.setProperty('--radius-control', radiusSpec.controlRadius);
    root.style.setProperty('--glass-depth', String(clampGlassDepth(preferences.glassDepth)));

    const accentVars = computeAccentCssVars(preferences.accentTint, effectiveThemeMode);
    const accentKeys = [
      '--accent',
      '--accent-hover',
      '--accent-fg',
      '--accent-soft',
      '--accent-border',
      '--spot-color',
      '--spot-color-2',
      '--ambient-1',
      '--ambient-2',
    ];
    if (accentVars) {
      for (const [k, v] of Object.entries(accentVars)) {
        root.style.setProperty(k, v);
      }
      root.style.setProperty('--spot-color-2', accentVars['--ambient-2'] || accentVars['--spot-color']);
    } else {
      for (const k of accentKeys) {
        root.style.removeProperty(k);
      }
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        isDark
          ? preferences.oledDark
            ? '#000000'
            : PRESET_DARK_THEME_COLORS[preferences.preset]
          : accentVars
            ? accentVars['--accent']
            : PRESET_THEME_COLORS[preferences.preset],
      );
    }

    audioEngine.setSfxEnabled(Boolean(preferences.soundEffectsEnabled));
    audioEngine.setSoundscapeVolume(preferences.soundscapeVolume ?? 0.35);
    if (preferences.soundscapeEnabled) {
      audioEngine.startSoundscape(resolveSoundscapeId(preferences.soundscapeId, preferences.preset));
    } else {
      audioEngine.stopSoundscape();
    }
  }, [preferences, effectiveThemeMode]);

  // Persist account list and active account data cleanly
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ACCOUNTS_KEY, JSON.stringify(accounts));
      localStorage.setItem(STORAGE_ACTIVE_ACCOUNT_KEY, activeAccountId);
    } catch {
      // ignore
    }
  }, [accounts, activeAccountId]);

  useEffect(() => {
    try {
      localStorage.setItem(accountStorageKey(data.accountId), JSON.stringify(data));
    } catch {
      // ignore
    }
  }, [data]);

  // Cross-tab live synchronization (themes, tasks, habits, goals, timers, AI settings, accounts)
  useEffect(() => {
    const handleStorageSync = (e: StorageEvent) => {
      if (!e.key || !e.newValue) return;
      try {
        if (e.key === STORAGE_PREFS_KEY) {
          const incoming = JSON.parse(e.newValue) as Partial<AppPreferences>;
          setPreferences((prev) => mergeIncomingPreferences(prev, incoming));
        } else if (e.key === STORAGE_ACCOUNTS_KEY) {
          const incomingAccounts = JSON.parse(e.newValue) as AccountProfile[];
          if (Array.isArray(incomingAccounts) && incomingAccounts.length > 0) {
            setAccounts(incomingAccounts);
          }
        } else if (e.key === STORAGE_ACTIVE_ACCOUNT_KEY) {
          if (e.newValue !== activeAccountId) {
            setActiveAccountId(e.newValue);
            setData(loadAccountData(e.newValue));
          }
        } else if (e.key === accountStorageKey(activeAccountId)) {
          const incomingData = JSON.parse(e.newValue) as LivoxyAccountData;
          if (incomingData && incomingData.accountId === activeAccountId) {
            setData(normalizeAccountData(incomingData));
          }
        }
      } catch {
        // Ignore malformed cross-tab payloads
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, [activeAccountId]);

  // Check backend health once on boot and when coming back online
  useEffect(() => {
    let active = true;
    const checkHealth = async () => {
      try {
        const res = await fetch('/api/health');
        if (!res.ok) throw new Error('Health check failed');
        const json = (await res.json()) as {
          geminiConfigured?: boolean;
          sqlConfigured?: boolean;
          schemaVersion?: number;
        };
        if (active) {
          setBackendHealth({
            online: true,
            geminiConfigured: Boolean(json.geminiConfigured),
            sqlConfigured: Boolean(json.sqlConfigured),
            schemaVersion: json.schemaVersion ?? 18,
          });
        }
      } catch {
        if (active) {
          setBackendHealth((prev) => ({...prev, online: false}));
        }
      }
    };
    if (isOnline) checkHealth();
    else setBackendHealth((prev) => ({...prev, online: false}));
    return () => {
      active = false;
    };
  }, [isOnline]);

  // Helper to fetch current Firebase ID token cleanly
  const getAuthToken = useCallback(async (): Promise<string | null> => {
    const user = firebaseUserRef.current;
    if (!user) return null;
    try {
      return await user.getIdToken();
    } catch {
      return null;
    }
  }, []);

  // Non-blocking authenticated REST helper for granular PostgreSQL mutations
  const fireAuthedApi = useCallback(
    async (path: string, method: 'POST' | 'DELETE', body?: Record<string, unknown>) => {
      if (!firebaseUserRef.current || !isOnline) return;
      const token = await getAuthToken();
      if (!token) return;
      try {
        await fetch(path, {
          method,
          headers: {
            Authorization: `Bearer ${token}`,
            ...(body ? {'Content-Type': 'application/json'} : {}),
          },
          ...(body ? {body: JSON.stringify(body)} : {}),
        });
      } catch {
        // Snapshot sync still reconciles all edits reliably
      }
    },
    [getAuthToken, isOnline],
  );

  // Refresh signed-in user's personal daily AI quota
  const refreshAiQuota = useCallback(async (): Promise<AIQuotaStatus | null> => {
    const token = await getAuthToken();
    if (!token) {
      setAiQuota(null);
      return null;
    }
    try {
      const res = await fetch('/api/ai/quota', {
        headers: {Authorization: `Bearer ${token}`},
      });
      if (!res.ok) return null;
      const json = (await res.json()) as {quota?: AIQuotaStatus};
      if (json.quota) {
        setAiQuota(json.quota);
        return json.quota;
      }
      return null;
    } catch {
      return null;
    }
  }, [getAuthToken]);

  // Listen to Firebase Auth state & automatically bootstrap Cloud SQL workspace
  useEffect(() => {
    let cancelled = false;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      firebaseUserRef.current = fbUser;
      if (!fbUser) {
        cloudHydratedRef.current = false;
        setAuthUser(null);
        setAiQuota(null);
        setAuthReady(true);
        return;
      }

      const profile: AuthUserProfile = {
        uid: fbUser.uid,
        email: fbUser.email,
        displayName: fbUser.displayName,
        photoURL: fbUser.photoURL,
      };
      setAuthUser(profile);

      const cloudAccountId = `google_${fbUser.uid}`;
      const friendlyName = fbUser.displayName || fbUser.email?.split('@')[0] || 'LIVOXY Member';
      setAccounts((prev) => {
        if (prev.some((a) => a.id === cloudAccountId)) {
          return prev.map((a) => (a.id === cloudAccountId ? {...a, displayName: friendlyName} : a));
        }
        return [
          ...prev,
          {
            id: cloudAccountId,
            displayName: friendlyName,
            role: 'Synced Account',
            isGuest: false,
            createdAt: new Date().toISOString(),
          },
        ];
      });
      setActiveAccountId(cloudAccountId);

      try {
        const token = await fbUser.getIdToken();
        const res = await fetch('/api/workspace/bootstrap', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            localData: dataRef.current,
            localPreferences: preferencesRef.current,
          }),
        });
        if (!cancelled && res.ok) {
          const payload = (await res.json()) as {
            source?: 'cloud' | 'seeded_from_local' | 'empty';
            data?: LivoxyAccountData;
            preferences?: Partial<AppPreferences>;
            revision?: number;
            quota?: AIQuotaStatus;
          };
          if (typeof payload.revision === 'number') {
            workspaceRevisionRef.current = payload.revision;
          }
          if (payload.quota) {
            setAiQuota(payload.quota);
          }
          setAuthScreenOpen(false);
          try {
            localStorage.setItem(STORAGE_WORKSPACE_ENTERED_KEY, 'true');
          } catch {
            // ignore
          }
          if (payload.source === 'cloud' && payload.data) {
            setData(normalizeAccountData({...payload.data, accountId: cloudAccountId}));
            if (payload.preferences && Object.keys(payload.preferences).length > 0) {
              setPreferences((prev) => mergeIncomingPreferences(prev, payload.preferences!));
            }
          } else if (payload.source === 'seeded_from_local' && payload.data) {
            setData(normalizeAccountData({...payload.data, accountId: cloudAccountId}));
          } else {
            setData((prev) => normalizeAccountData({...prev, accountId: cloudAccountId}));
          }
          cloudHydratedRef.current = true;
          setSyncStatus('synced');
        }
      } catch {
        cloudHydratedRef.current = true;
      } finally {
        if (!cancelled) setAuthReady(true);
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // Debounced revision-guarded automatic cloud workspace persistence when signed in
  useEffect(() => {
    if (!authUser || !cloudHydratedRef.current || !isOnline || syncConflict) return;
    if (cloudSyncTimerRef.current) {
      window.clearTimeout(cloudSyncTimerRef.current);
    }
    cloudSyncTimerRef.current = window.setTimeout(async () => {
      const token = await getAuthToken();
      if (!token) return;
      try {
        const res = await fetch('/api/workspace/sync', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            data: dataRef.current,
            preferences: preferencesRef.current,
            baseRevision: workspaceRevisionRef.current,
          }),
        });
        if (res.status === 409) {
          const conflictPayload = (await res.json()) as {
            serverRevision?: number;
            serverData?: LivoxyAccountData;
            serverPreferences?: Partial<AppPreferences>;
          };
          if (conflictPayload.serverData) {
            const {merged, conflictingFields} = smartMergeWorkspaces(
              dataRef.current,
              conflictPayload.serverData,
            );
            if (conflictingFields.length === 0) {
              // Additive changes on different items -> auto-merge seamlessly
              setData(merged);
              const forceRes = await fetch('/api/workspace/sync', {
                method: 'PUT',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                  data: merged,
                  preferences: preferencesRef.current,
                  force: true,
                }),
              });
              if (forceRes.ok) {
                const saved = (await forceRes.json()) as {revision?: number};
                if (typeof saved.revision === 'number') {
                  workspaceRevisionRef.current = saved.revision;
                }
                setSyncStatus('synced');
              }
            } else {
              // Genuine conflicting edits on same records -> prompt user calmly
              setSyncConflict({
                detectedAt: new Date().toISOString(),
                localRevision: workspaceRevisionRef.current,
                serverRevision: conflictPayload.serverRevision ?? workspaceRevisionRef.current + 1,
                serverData: conflictPayload.serverData,
                serverPreferences: conflictPayload.serverPreferences ?? {},
                conflictSummary: `${conflictingFields.length} item${conflictingFields.length > 1 ? 's were' : ' was'} updated on another device while you edited here.`,
                conflictingFields: conflictingFields.slice(0, 5),
              });
            }
          }
          return;
        }
        if (res.ok) {
          const saved = (await res.json()) as {revision?: number};
          if (typeof saved.revision === 'number') {
            workspaceRevisionRef.current = saved.revision;
          }
          setSyncStatus('synced');
        }
      } catch {
        // Silently retry on next mutation; localStorage already holds every edit
      }
    }, 1200);

    return () => {
      if (cloudSyncTimerRef.current) {
        window.clearTimeout(cloudSyncTimerRef.current);
      }
    };
  }, [authUser, data, preferences, isOnline, getAuthToken, syncConflict]);

  const openAndFocusSearch = useCallback(() => {
    setQuickAddOpen(false);
    setRitualModal(null);
    setCommandPaletteOpen(true);
    setCommandPaletteFocusNonce((n) => n + 1);
  }, []);

  const focusExistingSearch = useCallback(() => {
    setCommandPaletteFocusNonce((n) => n + 1);
    focusGlobalSearchInput(true);
  }, []);

  // Global Cmd+K / Ctrl+K search shortcut listener (active even when command palette is hidden)
  useGlobalSearchShortcut({
    isOpen: commandPaletteOpen,
    onOpenAndFocus: openAndFocusSearch,
    onFocusExisting: focusExistingSearch,
    onClose: () => setCommandPaletteOpen(false),
    onEscape: () => {
      setCommandPaletteOpen(false);
      setQuickAddOpen(false);
      setZenFocusOpen(false);
      setRitualModal(null);
    },
  });

  const pushToast = useCallback((toast: Omit<ToastNotice, 'id'>) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), {...toast, id}]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const updatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    if (patch.preset) {
      audioEngine.playThemeSwitch(patch.preset);
    }
    setPreferences((prev) => ({
      ...prev,
      ...patch,
      aiPolicy: patch.aiPolicy ? {...prev.aiPolicy, ...patch.aiPolicy} : prev.aiPolicy,
    }));
  }, []);

  const toggleSoundscape = useCallback(() => {
    setPreferences((prev) => {
      const nextEnabled = !prev.soundscapeEnabled;
      if (nextEnabled) {
        audioEngine.startSoundscape(resolveSoundscapeId(prev.soundscapeId, prev.preset));
      } else {
        audioEngine.stopSoundscape();
      }
      return {...prev, soundscapeEnabled: nextEnabled};
    });
  }, []);

  const applyFocusMode = useCallback(
    (mode: FocusModeId) => {
      setPreferences((prev) => {
        const patch = buildFocusModePatch(prev, mode);
        const nextPreset = patch.preset ?? prev.preset;
        audioEngine.playThemeSwitch(nextPreset);
        if (patch.focusMode && patch.focusMode !== 'none') {
          const spec = getFocusModePreset(patch.focusMode);
          if (spec) {
            setToasts((t) => [
              ...t.slice(-2),
              {
                id: `focus_${Date.now()}`,
                title: `${spec.name} activated`,
                detail: spec.tagline,
                tone: 'accent',
              },
            ]);
          }
        } else if (prev.focusMode && prev.focusMode !== 'none') {
          setToasts((t) => [
            ...t.slice(-2),
            {
              id: `focus_exit_${Date.now()}`,
              title: 'Focus Mode ended',
              detail: 'Restored your personal theme and ambience.',
              tone: 'success',
            },
          ]);
        }
        return {...prev, ...patch};
      });
    },
    [],
  );

  const makeUniversalEvent = (
    accountId: string,
    eventType: string,
    aggregateType: UniversalEvent['aggregateType'],
    aggregateId: string,
    summary: string,
    idempotencyKey: string,
    privacyLevel: PrivacyLevel = 'standard',
  ): UniversalEvent => ({
    id: `ue_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    accountId,
    eventType,
    aggregateType,
    aggregateId,
    occurredAt: new Date().toISOString(),
    idempotencyKey,
    privacyLevel,
    summary,
    syncStatus: 'pending',
  });

  // Helper to apply domain reward + append event atomically
  const awardDomainXpOnState = (
    state: LivoxyAccountData,
    domain: XpDomain,
    baseXp: number,
    baseCoins: number,
    referenceId: string,
    idempotencyKey: string,
  ) => {
    const res = applyProgressionReward({
      accountId: state.accountId,
      progression: state.progression,
      economy: state.economy,
      existingEconomyEvents: state.economyEvents,
      domain,
      baseXp,
      baseCoins,
      referenceId,
      idempotencyKey,
    });
    if (res.leveledUpTo) {
      setTimeout(() => {
        audioEngine.playLevelUp();
        setLevelUpTo(res.leveledUpTo);
      }, 120);
    }
    return {
      progression: res.progression,
      economy: res.economy,
      economyEvents: res.economyEvent
        ? [res.economyEvent, ...state.economyEvents]
        : state.economyEvents,
      awardedXp: res.awardedXp,
      awardedCoins: res.awardedCoins,
    };
  };

  // ==================== TASKS ====================
  const addTask: LivoxyContextValue['addTask'] = useCallback(
    (input) => {
      const task: TaskItem = {
        id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        title: input.title.trim(),
        notes: input.notes?.trim() || undefined,
        category: input.category,
        priority: input.priority,
        dueDate: input.dueDate || todayIsoDate(),
        estimatedMinutes: Math.max(5, Math.min(240, input.estimatedMinutes || 25)),
        completed: false,
        goalId: input.goalId || undefined,
        privacyLevel: input.privacyLevel ?? 'standard',
        scheduledStartMinute: input.scheduledStartMinute,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        tasks: [task, ...prev.tasks],
        universalEvents: [
          makeUniversalEvent(
            prev.accountId,
            'taskCreated',
            'task',
            task.id,
            `Created task "${task.title}" (${task.priority} · ${task.category})`,
            `ue_${prev.accountId}_task_create_${task.id}`,
            task.privacyLevel,
          ),
          ...prev.universalEvents,
        ],
      }));
      void fireAuthedApi('/api/tasks', 'POST', {task, sortOrder: 0});
      audioEngine.playTap();
      pushToast({title: 'Task added', detail: task.title, tone: 'accent'});
      return task;
    },
    [fireAuthedApi, pushToast],
  );

  const toggleTask = useCallback(
    (taskId: string, coords?: {x: number; y: number}) => {
      let toastDetail = '';
      let wasCompleting = false;
      let earnedXp = 0;
      let earnedCoins = 0;
      setData((prev) => {
        const target = prev.tasks.find((t) => t.id === taskId);
        if (!target) return prev;
        wasCompleting = !target.completed;
        const nextTasks = prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                completed: wasCompleting,
                completedAt: wasCompleting ? new Date().toISOString() : undefined,
              }
            : t,
        );

        const evt = makeUniversalEvent(
          prev.accountId,
          wasCompleting ? 'taskCompleted' : 'taskReopened',
          'task',
          taskId,
          `${wasCompleting ? 'Completed' : 'Reopened'} task "${target.title}"`,
          `ue_${prev.accountId}_task_${taskId}_${wasCompleting ? 'done' : 'reopen'}_${Date.now()}`,
          target.privacyLevel,
        );

        if (wasCompleting) {
          const xpMap: Record<TaskPriority, number> = {urgent: 45, high: 35, medium: 25, low: 15};
          const coinMap: Record<TaskPriority, number> = {urgent: 20, high: 15, medium: 10, low: 6};
          const reward = awardDomainXpOnState(
            prev,
            'execution',
            xpMap[target.priority],
            coinMap[target.priority],
            taskId,
            `eco_${prev.accountId}_task_complete_${taskId}`,
          );
          earnedXp = reward.awardedXp;
          earnedCoins = reward.awardedCoins;
          toastDetail =
            reward.awardedXp > 0
              ? `+${reward.awardedXp} Execution XP · +${reward.awardedCoins} coins`
              : target.title;
          return {
            ...prev,
            tasks: nextTasks,
            progression: reward.progression,
            economy: reward.economy,
            economyEvents: reward.economyEvents,
            universalEvents: [evt, ...prev.universalEvents],
          };
        }

        toastDetail = target.title;
        return {
          ...prev,
          tasks: nextTasks,
          universalEvents: [evt, ...prev.universalEvents],
        };
      });

      if (wasCompleting) {
        audioEngine.playComplete();
        triggerKineticBurst({
          x: coords?.x,
          y: coords?.y,
          xp: earnedXp,
          coins: earnedCoins,
        });
      } else {
        audioEngine.playTap();
      }

      const updatedTask = dataRef.current.tasks.find((t) => t.id === taskId);
      if (updatedTask) {
        void fireAuthedApi('/api/tasks', 'POST', {
          task: {
            ...updatedTask,
            completed: wasCompleting,
            completedAt: wasCompleting ? new Date().toISOString() : undefined,
          },
        });
      }

      pushToast({
        title: wasCompleting ? 'Task completed' : 'Task reopened',
        detail: toastDetail,
        tone: wasCompleting ? 'success' : 'accent',
        undoAction: wasCompleting ? () => toggleTask(taskId) : undefined,
      });
    },
    [fireAuthedApi, pushToast],
  );

  const rescheduleTask = useCallback(
    (taskId: string, newDate: string) => {
      setData((prev) => {
        const target = prev.tasks.find((t) => t.id === taskId);
        if (!target) return prev;
        return {
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === taskId ? {...t, dueDate: newDate} : t)),
          universalEvents: [
            makeUniversalEvent(
              prev.accountId,
              'taskRescheduled',
              'task',
              taskId,
              `Rescheduled "${target.title}" to ${newDate}`,
              `ue_${prev.accountId}_task_resched_${taskId}_${newDate}_${Date.now()}`,
              target.privacyLevel,
            ),
            ...prev.universalEvents,
          ],
        };
      });
      audioEngine.playDefer();
      pushToast({title: 'Task rescheduled', detail: `Moved to ${newDate}`, tone: 'accent'});
    },
    [pushToast],
  );

  const scheduleTaskBlock = useCallback(
    (taskId: string, startMinute: number | null, estimatedMinutes?: number) => {
      const today = todayIsoDate();
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                dueDate: startMinute !== null ? today : t.dueDate,
                scheduledStartMinute: startMinute === null ? undefined : Math.max(360, Math.min(1320, startMinute)),
                estimatedMinutes:
                  typeof estimatedMinutes === 'number'
                    ? Math.max(15, Math.min(240, estimatedMinutes))
                    : t.estimatedMinutes,
              }
            : t,
        ),
      }));
      audioEngine.playTap();
    },
    [],
  );

  const pinPriorityTasks = useCallback(
    (taskIds: string[]) => {
      const today = todayIsoDate();
      const set = new Set(taskIds.slice(0, 3));
      setData((prev) => {
        const pinned = prev.tasks
          .filter((t) => set.has(t.id))
          .map((t) => ({...t, pinnedDate: today, dueDate: today}));
        const rest = prev.tasks
          .filter((t) => !set.has(t.id))
          .map((t) => (t.pinnedDate === today ? {...t, pinnedDate: undefined} : t));
        return {...prev, tasks: [...pinned, ...rest]};
      });
      audioEngine.playChime();
    },
    [],
  );

  const rolloverUnfinishedTasks = useCallback(() => {
    const today = todayIsoDate();
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const tomorrow = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`;
    let count = 0;
    setData((prev) => {
      const nextTasks = prev.tasks.map((t) => {
        if (!t.completed && t.dueDate <= today) {
          count += 1;
          return {...t, dueDate: tomorrow, scheduledStartMinute: undefined, pinnedDate: undefined};
        }
        return t;
      });
      return {...prev, tasks: nextTasks};
    });
    if (count > 0) {
      audioEngine.playChime();
      pushToast({
        title: 'Clean slate ready',
        detail: `Moved ${count} unfinished task${count > 1 ? 's' : ''} to tomorrow.`,
        tone: 'success',
      });
    }
    return count;
  }, [pushToast]);

  const deleteTask = useCallback(
    (taskId: string) => {
      setData((prev) => {
        const target = prev.tasks.find((t) => t.id === taskId);
        if (!target) return prev;
        return {
          ...prev,
          tasks: prev.tasks.filter((t) => t.id !== taskId),
          universalEvents: [
            makeUniversalEvent(
              prev.accountId,
              'taskDeleted',
              'task',
              taskId,
              `Removed task "${target.title}"`,
              `ue_${prev.accountId}_task_del_${taskId}`,
              target.privacyLevel,
            ),
            ...prev.universalEvents,
          ],
        };
      });
      void fireAuthedApi(`/api/tasks/${encodeURIComponent(taskId)}`, 'DELETE');
      pushToast({title: 'Task removed', tone: 'warning'});
    },
    [fireAuthedApi, pushToast],
  );

  const reorderTasks = useCallback((orderedIds: string[]) => {
    setData((prev) => {
      const rank = new Map(orderedIds.map((id, idx) => [id, idx]));
      const ordered = [...prev.tasks].sort((a, b) => {
        const ra = rank.has(a.id) ? rank.get(a.id)! : Number.MAX_SAFE_INTEGER;
        const rb = rank.has(b.id) ? rank.get(b.id)! : Number.MAX_SAFE_INTEGER;
        return ra - rb;
      });
      return {...prev, tasks: ordered};
    });
  }, []);

  // ==================== HABITS ====================
  const addHabit: LivoxyContextValue['addHabit'] = useCallback(
    (input) => {
      const habit: HabitItem = {
        id: `hab_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        title: input.title.trim(),
        category: input.category,
        frequency: input.frequency,
        targetTime: input.targetTime || '08:00',
        streak: 0,
        bestStreak: 0,
        completedDates: [],
        privacyLevel: input.privacyLevel ?? 'standard',
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        habits: [habit, ...prev.habits],
        universalEvents: [
          makeUniversalEvent(
            prev.accountId,
            'habitCreated',
            'habit',
            habit.id,
            `Added habit "${habit.title}" (${habit.frequency})`,
            `ue_${prev.accountId}_hab_create_${habit.id}`,
            habit.privacyLevel,
          ),
          ...prev.universalEvents,
        ],
      }));
      void fireAuthedApi('/api/habits', 'POST', {habit, sortOrder: 0});
      pushToast({title: 'Habit added', detail: habit.title, tone: 'accent'});
    },
    [fireAuthedApi, pushToast],
  );

  const toggleHabitToday = useCallback(
    (habitId: string, coords?: {x: number; y: number}) => {
      const today = todayIsoDate();
      let checkedIn = false;
      let detail = '';
      let earnedXp = 0;
      let earnedCoins = 0;
      setData((prev) => {
        const habit = prev.habits.find((h) => h.id === habitId);
        if (!habit) return prev;
        const alreadyDone = habit.completedDates.includes(today);
        checkedIn = !alreadyDone;
        const nextDates = checkedIn
          ? [...habit.completedDates, today]
          : habit.completedDates.filter((d) => d !== today);
        const nextStreak = checkedIn ? habit.streak + 1 : Math.max(0, habit.streak - 1);
        const nextBest = Math.max(habit.bestStreak, nextStreak);

        const nextHabits = prev.habits.map((h) =>
          h.id === habitId
            ? {...h, completedDates: nextDates, streak: nextStreak, bestStreak: nextBest}
            : h,
        );

        const evt = makeUniversalEvent(
          prev.accountId,
          checkedIn ? 'habitCheckin' : 'habitUndo',
          'habit',
          habitId,
          `${checkedIn ? 'Checked in' : 'Unchecked'} "${habit.title}" (${nextStreak}d streak)`,
          `ue_${prev.accountId}_hab_${habitId}_${today}_${checkedIn ? 'in' : 'out'}_${Date.now()}`,
          habit.privacyLevel,
        );

        if (checkedIn) {
          const milestoneBonus = [3, 7, 14, 30, 60, 100].includes(nextStreak) ? 25 : 0;
          const reward = awardDomainXpOnState(
            prev,
            'discipline',
            25 + milestoneBonus,
            12 + Math.round(milestoneBonus / 2),
            habitId,
            `eco_${prev.accountId}_hab_${habitId}_${today}`,
          );
          earnedXp = reward.awardedXp;
          earnedCoins = reward.awardedCoins;
          detail =
            reward.awardedXp > 0
              ? `${nextStreak}-day streak · +${reward.awardedXp} Discipline XP · +${reward.awardedCoins} coins`
              : `${nextStreak}-day streak active`;
          return {
            ...prev,
            habits: nextHabits,
            progression: reward.progression,
            economy: reward.economy,
            economyEvents: reward.economyEvents,
            universalEvents: [evt, ...prev.universalEvents],
          };
        }

        detail = habit.title;
        return {
          ...prev,
          habits: nextHabits,
          universalEvents: [evt, ...prev.universalEvents],
        };
      });

      if (checkedIn) {
        audioEngine.playComplete();
        triggerKineticBurst({
          x: coords?.x,
          y: coords?.y,
          xp: earnedXp,
          coins: earnedCoins,
        });
      } else {
        audioEngine.playTap();
      }

      const latestHabit = dataRef.current.habits.find((h) => h.id === habitId);
      if (latestHabit) {
        const nextDates = checkedIn
          ? Array.from(new Set([...latestHabit.completedDates, today]))
          : latestHabit.completedDates.filter((d) => d !== today);
        const nextStreak = checkedIn ? latestHabit.streak + 1 : Math.max(0, latestHabit.streak - 1);
        void fireAuthedApi('/api/habits', 'POST', {
          habit: {
            ...latestHabit,
            completedDates: nextDates,
            streak: nextStreak,
            bestStreak: Math.max(latestHabit.bestStreak, nextStreak),
          },
        });
      }

      pushToast({
        title: checkedIn ? 'Habit checked in' : 'Check-in undone',
        detail,
        tone: checkedIn ? 'success' : 'accent',
      });
    },
    [fireAuthedApi, pushToast],
  );

  const deleteHabit = useCallback(
    (habitId: string) => {
      setData((prev) => ({
        ...prev,
        habits: prev.habits.filter((h) => h.id !== habitId),
      }));
      void fireAuthedApi(`/api/habits/${encodeURIComponent(habitId)}`, 'DELETE');
      pushToast({title: 'Habit removed', tone: 'warning'});
    },
    [fireAuthedApi, pushToast],
  );

  const reorderHabits = useCallback((orderedIds: string[]) => {
    setData((prev) => {
      const rank = new Map(orderedIds.map((id, idx) => [id, idx]));
      const ordered = [...prev.habits].sort((a, b) => {
        const ra = rank.has(a.id) ? rank.get(a.id)! : Number.MAX_SAFE_INTEGER;
        const rb = rank.has(b.id) ? rank.get(b.id)! : Number.MAX_SAFE_INTEGER;
        return ra - rb;
      });
      return {...prev, habits: ordered};
    });
  }, []);

  // ==================== GOALS ====================
  const addGoal: LivoxyContextValue['addGoal'] = useCallback(
    (input) => {
      const goal: GoalItem = {
        id: `goal_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        title: input.title.trim(),
        description: input.description.trim(),
        category: input.category,
        targetDate: input.targetDate,
        status: 'active',
        privacyLevel: 'standard',
        createdAt: new Date().toISOString(),
        milestones: input.milestones
          .filter((m) => m.trim().length > 0)
          .map((m, idx) => ({
            id: `ms_${Date.now()}_${idx}`,
            title: m.trim(),
            completed: false,
          })),
      };
      setData((prev) => ({
        ...prev,
        goals: [goal, ...prev.goals],
        universalEvents: [
          makeUniversalEvent(
            prev.accountId,
            'goalCreated',
            'goal',
            goal.id,
            `Created goal "${goal.title}" with ${goal.milestones.length} milestones`,
            `ue_${prev.accountId}_goal_create_${goal.id}`,
          ),
          ...prev.universalEvents,
        ],
      }));
      void fireAuthedApi('/api/goals', 'POST', {goal});
      pushToast({title: 'Goal added', detail: goal.title, tone: 'accent'});
    },
    [fireAuthedApi, pushToast],
  );

  const toggleMilestone = useCallback(
    (goalId: string, milestoneId: string) => {
      let completedNow = false;
      let detail = '';
      setData((prev) => {
        const goal = prev.goals.find((g) => g.id === goalId);
        if (!goal) return prev;
        const ms = goal.milestones.find((m) => m.id === milestoneId);
        if (!ms) return prev;
        completedNow = !ms.completed;

        const nextMilestones = goal.milestones.map((m) =>
          m.id === milestoneId
            ? {...m, completed: completedNow, completedAt: completedNow ? new Date().toISOString() : undefined}
            : m,
        );
        const allDone = nextMilestones.length > 0 && nextMilestones.every((m) => m.completed);
        const nextGoals = prev.goals.map((g) =>
          g.id === goalId
            ? {...g, milestones: nextMilestones, status: allDone ? ('completed' as const) : ('active' as const)}
            : g,
        );

        const evt = makeUniversalEvent(
          prev.accountId,
          completedNow ? 'goalMilestoneCompleted' : 'goalMilestoneReopened',
          'goal',
          goalId,
          `${completedNow ? 'Completed' : 'Reopened'} milestone "${ms.title}" on "${goal.title}"`,
          `ue_${prev.accountId}_ms_${milestoneId}_${completedNow ? 'done' : 'open'}_${Date.now()}`,
        );

        if (completedNow) {
          const reward = awardDomainXpOnState(
            prev,
            'execution',
            allDone ? 90 : 40,
            allDone ? 45 : 20,
            milestoneId,
            `eco_${prev.accountId}_ms_${milestoneId}`,
          );
          detail = allDone
            ? `Goal achieved! +${reward.awardedXp} XP · +${reward.awardedCoins} coins`
            : `+${reward.awardedXp} Execution XP · +${reward.awardedCoins} coins`;
          return {
            ...prev,
            goals: nextGoals,
            progression: reward.progression,
            economy: reward.economy,
            economyEvents: reward.economyEvents,
            universalEvents: [evt, ...prev.universalEvents],
          };
        }

        detail = ms.title;
        return {
          ...prev,
          goals: nextGoals,
          universalEvents: [evt, ...prev.universalEvents],
        };
      });
      pushToast({
        title: completedNow ? 'Milestone completed' : 'Milestone reopened',
        detail,
        tone: completedNow ? 'success' : 'accent',
      });
    },
    [pushToast],
  );

  const addMilestone = useCallback((goalId: string, title: string) => {
    if (!title.trim()) return;
    setData((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              status: 'active',
              milestones: [
                ...g.milestones,
                {id: `ms_${Date.now()}`, title: title.trim(), completed: false},
              ],
            }
          : g,
      ),
    }));
  }, []);

  const deleteGoal = useCallback(
    (goalId: string) => {
      setData((prev) => ({...prev, goals: prev.goals.filter((g) => g.id !== goalId)}));
      void fireAuthedApi(`/api/goals/${encodeURIComponent(goalId)}`, 'DELETE');
      pushToast({title: 'Goal removed', tone: 'warning'});
    },
    [fireAuthedApi, pushToast],
  );

  // ==================== STUDY ====================
  const addStudySubject = useCallback(
    (name: string, examOrGoal: string, targetMinutesPerWeek: number) => {
      if (!name.trim()) return;
      setData((prev) => ({
        ...prev,
        studySubjects: [
          ...prev.studySubjects,
          {
            id: `sub_${Date.now()}`,
            name: name.trim(),
            examOrGoal: examOrGoal.trim() || 'Self-Mastery',
            targetMinutesPerWeek: Math.max(30, targetMinutesPerWeek || 120),
            chapters: [],
          },
        ],
      }));
      pushToast({title: 'Subject added', detail: name.trim(), tone: 'accent'});
    },
    [pushToast],
  );

  const addStudyChapter = useCallback((subjectId: string, title: string) => {
    if (!title.trim()) return;
    setData((prev) => ({
      ...prev,
      studySubjects: prev.studySubjects.map((s) =>
        s.id === subjectId
          ? {
              ...s,
              chapters: [
                ...s.chapters,
                {id: `ch_${Date.now()}`, title: title.trim(), status: 'not_started', confidence: 2},
              ],
            }
          : s,
      ),
    }));
  }, []);

  const cycleChapterStatus = useCallback((subjectId: string, chapterId: string) => {
    const order: Array<'not_started' | 'in_progress' | 'revised' | 'mastered'> = [
      'not_started',
      'in_progress',
      'revised',
      'mastered',
    ];
    setData((prev) => ({
      ...prev,
      studySubjects: prev.studySubjects.map((s) =>
        s.id === subjectId
          ? {
              ...s,
              chapters: s.chapters.map((c) => {
                if (c.id !== chapterId) return c;
                const nextStatus = order[(order.indexOf(c.status) + 1) % order.length];
                return {
                  ...c,
                  status: nextStatus,
                  confidence: nextStatus === 'mastered' ? 5 : nextStatus === 'revised' ? 4 : nextStatus === 'in_progress' ? 3 : 2,
                };
              }),
            }
          : s,
      ),
    }));
  }, []);

  const startStudyTimer = useCallback(
    (subjectId: string, targetMinutes: number, customLabel?: string) => {
      const subject = dataRef.current.studySubjects.find((s) => s.id === subjectId);
      const resolvedId = subject?.id ?? (subjectId || 'general_focus');
      const resolvedName = subject?.name ?? customLabel ?? 'Deep Focus';
      setData((prev) => ({
        ...prev,
        activeStudyTimer: {
          subjectId: resolvedId,
          subjectName: resolvedName,
          targetMinutes: Math.max(5, targetMinutes),
          startedAt: Date.now(),
          accumulatedSeconds: 0,
          isRunning: true,
        },
      }));
      pushToast({title: 'Focus session started', detail: `${resolvedName} · ${targetMinutes}m`, tone: 'accent'});
    },
    [pushToast],
  );

  const togglePauseStudyTimer = useCallback(() => {
    setData((prev) => {
      const t = prev.activeStudyTimer;
      if (!t) return prev;
      if (t.isRunning) {
        const elapsed = Math.floor((Date.now() - t.startedAt) / 1000);
        return {
          ...prev,
          activeStudyTimer: {
            ...t,
            accumulatedSeconds: t.accumulatedSeconds + Math.max(0, elapsed),
            isRunning: false,
          },
        };
      }
      return {
        ...prev,
        activeStudyTimer: {...t, startedAt: Date.now(), isRunning: true},
      };
    });
  }, []);

  const completeStudyTimer = useCallback(() => {
    let loggedMins = 0;
    let savedSession: StudySession | null = null;
    setData((prev) => {
      const t = prev.activeStudyTimer;
      if (!t) return prev;
      const totalSeconds =
        t.accumulatedSeconds + (t.isRunning ? Math.floor((Date.now() - t.startedAt) / 1000) : 0);
      loggedMins = Math.max(1, Math.round(totalSeconds / 60));
      const sessionId = `ss_${Date.now()}`;
      const newSession: StudySession = {
        id: sessionId,
        subjectId: t.subjectId,
        subjectName: t.subjectName,
        durationMinutes: loggedMins,
        sessionType: 'focus',
        completedAt: new Date().toISOString(),
      };
      savedSession = newSession;
      const reward = awardDomainXpOnState(
        prev,
        'intellect',
        Math.min(75, Math.max(15, loggedMins * 2)),
        Math.min(35, Math.max(8, Math.round(loggedMins * 0.8))),
        sessionId,
        `eco_${prev.accountId}_study_${sessionId}`,
      );
      return {
        ...prev,
        activeStudyTimer: null,
        studySessions: [newSession, ...prev.studySessions],
        progression: reward.progression,
        economy: reward.economy,
        economyEvents: reward.economyEvents,
        universalEvents: [
          makeUniversalEvent(
            prev.accountId,
            'studySessionCompleted',
            'study',
            sessionId,
            `Completed ${loggedMins}m focus session on "${t.subjectName}"`,
            `ue_${prev.accountId}_study_${sessionId}`,
          ),
          ...prev.universalEvents,
        ],
      };
    });
    if (savedSession) {
      void fireAuthedApi('/api/study/sessions', 'POST', {session: savedSession});
    }
    pushToast({title: 'Focus session saved', detail: `${loggedMins}m logged · Intellect XP earned`, tone: 'success'});
  }, [fireAuthedApi, pushToast]);

  const cancelStudyTimer = useCallback(() => {
    setData((prev) => ({...prev, activeStudyTimer: null}));
    pushToast({title: 'Focus timer cleared', tone: 'warning'});
  }, [pushToast]);

  const logPracticeSession = useCallback(
    (subjectId: string, durationMinutes: number, scorePercent: number) => {
      const subject = dataRef.current.studySubjects.find((s) => s.id === subjectId);
      if (!subject) return;
      const sessionId = `ss_prac_${Date.now()}`;
      const newSession: StudySession = {
        id: sessionId,
        subjectId,
        subjectName: subject.name,
        durationMinutes: Math.max(5, durationMinutes),
        sessionType: 'practice',
        scorePercent: Math.min(100, Math.max(0, scorePercent)),
        completedAt: new Date().toISOString(),
      };
      setData((prev) => {
        const reward = awardDomainXpOnState(
          prev,
          'intellect',
          40,
          18,
          sessionId,
          `eco_${prev.accountId}_prac_${sessionId}`,
        );
        return {
          ...prev,
          studySessions: [newSession, ...prev.studySessions],
          progression: reward.progression,
          economy: reward.economy,
          economyEvents: reward.economyEvents,
          universalEvents: [
            makeUniversalEvent(
              prev.accountId,
              'practiceSessionLogged',
              'study',
              sessionId,
              `Logged ${durationMinutes}m practice drill on "${subject.name}" (${scorePercent}%)`,
              `ue_${prev.accountId}_prac_${sessionId}`,
            ),
            ...prev.universalEvents,
          ],
        };
      });
      void fireAuthedApi('/api/study/sessions', 'POST', {session: newSession});
      pushToast({title: 'Practice drill logged', detail: `${scorePercent}% · +40 Intellect XP`, tone: 'success'});
    },
    [fireAuthedApi, pushToast],
  );

  // ==================== FITNESS ====================
  const startWorkoutDay = useCallback(
    (dayNumber: number) => {
      const day = dataRef.current.fitnessProgram.find((d) => d.dayNumber === dayNumber);
      if (!day) return;
      setData((prev) => ({
        ...prev,
        activeWorkout: {
          sessionId: `wk_${Date.now()}`,
          dayNumber: day.dayNumber,
          title: day.title,
          startedAt: Date.now(),
          currentExerciseIndex: 0,
          exercises: day.exercises,
          loggedSets: {},
          restEndsAt: null,
        },
      }));
      pushToast({title: 'Workout Player launched', detail: day.title, tone: 'accent'});
    },
    [pushToast],
  );

  const setWorkoutExerciseIndex = useCallback((idx: number) => {
    setData((prev) => {
      if (!prev.activeWorkout) return prev;
      const clamped = Math.max(0, Math.min(prev.activeWorkout.exercises.length - 1, idx));
      return {
        ...prev,
        activeWorkout: {...prev.activeWorkout, currentExerciseIndex: clamped},
      };
    });
  }, []);

  const logWorkoutSet = useCallback(
    (exerciseId: string, weightKg: number, reps: number, rpe: number) => {
      let achievedPr = false;
      let exerciseName = '';
      setData((prev) => {
        const aw = prev.activeWorkout;
        if (!aw) return prev;
        const ex = aw.exercises.find((e) => e.id === exerciseId);
        if (!ex) return prev;
        exerciseName = ex.name;

        const e1rm = Number((weightKg * (1 + reps / 30)).toFixed(1));
        const existingPr = prev.personalRecords.find((p) => p.exerciseName === ex.name);
        achievedPr = weightKg > 0 && (!existingPr || e1rm > existingPr.estimated1RmKg);

        const prevSets = aw.loggedSets[exerciseId] ?? [];
        const newSet = {
          setNumber: prevSets.length + 1,
          weightKg,
          reps,
          rpe,
          isPr: achievedPr,
          completedAt: new Date().toISOString(),
        };

        const nextPrs = achievedPr
          ? [
              {
                id: `pr_${Date.now()}`,
                exerciseName: ex.name,
                weightKg,
                reps,
                estimated1RmKg: e1rm,
                achievedAt: new Date().toISOString(),
              },
              ...prev.personalRecords.filter((p) => p.exerciseName !== ex.name),
            ]
          : prev.personalRecords;

        return {
          ...prev,
          personalRecords: nextPrs,
          activeWorkout: {
            ...aw,
            loggedSets: {
              ...aw.loggedSets,
              [exerciseId]: [...prevSets, newSet],
            },
            restEndsAt: Date.now() + ex.restSeconds * 1000,
          },
        };
      });

      if (achievedPr) {
        pushToast({
          title: 'New Personal Record!',
          detail: `${exerciseName} · ${weightKg} kg × ${reps} reps`,
          tone: 'success',
        });
      }
    },
    [pushToast],
  );

  const startWorkoutRest = useCallback((seconds: number) => {
    setData((prev) =>
      prev.activeWorkout
        ? {...prev, activeWorkout: {...prev.activeWorkout, restEndsAt: Date.now() + seconds * 1000}}
        : prev,
    );
  }, []);

  const clearWorkoutRest = useCallback(() => {
    setData((prev) =>
      prev.activeWorkout ? {...prev, activeWorkout: {...prev.activeWorkout, restEndsAt: null}} : prev,
    );
  }, []);

  const completeWorkout = useCallback(
    (feedback: 'easy' | 'optimal' | 'hard') => {
      let summary = '';
      let savedWorkout: CompletedWorkout | null = null;
      let latestPrs: PersonalRecord[] = [];
      setData((prev) => {
        const aw = prev.activeWorkout;
        if (!aw) return prev;
        const durationSeconds = Math.max(60, Math.floor((Date.now() - aw.startedAt) / 1000));
        const allSets = Object.values(aw.loggedSets).flat();
        const totalVolumeKg = Math.round(
          allSets.reduce((sum, s) => sum + Math.max(1, s.weightKg) * s.reps, 0),
        );
        const prsAchieved = allSets.filter((s) => s.isPr).length;

        const completed: CompletedWorkout = {
          id: aw.sessionId,
          dayNumber: aw.dayNumber,
          title: aw.title,
          durationSeconds,
          totalWorkingSets: allSets.length,
          totalVolumeKg,
          prsAchieved,
          feedback,
          completedAt: new Date().toISOString(),
        };
        savedWorkout = completed;
        latestPrs = prev.personalRecords.slice(0, Math.max(prsAchieved, 5));

        const reward = awardDomainXpOnState(
          prev,
          'vitality',
          65 + prsAchieved * 15,
          30 + prsAchieved * 10,
          aw.sessionId,
          `eco_${prev.accountId}_wk_${aw.sessionId}`,
        );
        summary = `${allSets.length} sets · ${totalVolumeKg.toLocaleString()} kg · +${reward.awardedXp} Vitality XP`;

        const nextDay =
          prev.fitnessProgram.length > 0 ? (prev.currentProgramDay % prev.fitnessProgram.length) + 1 : 1;
        return {
          ...prev,
          activeWorkout: null,
          currentProgramDay: nextDay,
          completedWorkouts: [completed, ...prev.completedWorkouts],
          progression: reward.progression,
          economy: reward.economy,
          economyEvents: reward.economyEvents,
          universalEvents: [
            makeUniversalEvent(
              prev.accountId,
              'workoutCompleted',
              'fitness',
              aw.sessionId,
              `Completed "${aw.title}" (${allSets.length} sets, ${totalVolumeKg} kg volume)`,
              `ue_${prev.accountId}_wk_${aw.sessionId}`,
            ),
            ...prev.universalEvents,
          ],
        };
      });
      if (savedWorkout) {
        void fireAuthedApi('/api/fitness/workouts', 'POST', {
          workout: savedWorkout,
          newPrs: latestPrs,
        });
      }
      pushToast({title: 'Workout completed!', detail: summary, tone: 'success'});
    },
    [fireAuthedApi, pushToast],
  );

  const abandonWorkout = useCallback(() => {
    setData((prev) => {
      const aw = prev.activeWorkout;
      if (!aw) return prev;
      return {
        ...prev,
        activeWorkout: null,
        universalEvents: [
          makeUniversalEvent(
            prev.accountId,
            'workoutAbandoned',
            'fitness',
            aw.sessionId,
            `Ended workout "${aw.title}" early`,
            `ue_${prev.accountId}_wk_abandoned_${aw.sessionId}`,
          ),
          ...prev.universalEvents,
        ],
      };
    });
    pushToast({title: 'Workout ended', detail: 'Closed without logging XP.', tone: 'warning'});
  }, [pushToast]);

  const addCustomWorkout = useCallback(
    (day: Omit<WorkoutPlanDay, 'dayNumber'>) => {
      setData((prev) => ({
        ...prev,
        fitnessProgram: [
          ...prev.fitnessProgram,
          {...day, dayNumber: prev.fitnessProgram.length + 1},
        ],
      }));
      pushToast({title: 'Workout added to plan', detail: day.title, tone: 'accent'});
    },
    [pushToast],
  );

  const loadStarterFitnessSplit = useCallback(() => {
    setData((prev) => ({
      ...prev,
      fitnessProgram: DEFAULT_FITNESS_PROGRAM,
      currentProgramDay: 1,
    }));
    pushToast({
      title: 'Starter 3-Day Split added',
      detail: 'Upper Strength, Lower Power & Active Recovery are ready.',
      tone: 'success',
    });
  }, [pushToast]);

  // ==================== HEALTH ====================
  const logHydration = useCallback(
    (amountMl: number) => {
      const safeMl = Math.max(50, Math.min(2000, Math.round(amountMl)));
      const today = todayIsoDate();
      const entryId = `hyd_${Date.now()}`;
      const newEntry: HydrationEntry = {
        id: entryId,
        amountMl: safeMl,
        date: today,
        loggedAt: new Date().toISOString(),
      };
      setData((prev) => {
        const prevTotal = prev.hydrationLogs
          .filter((h) => h.date === today)
          .reduce((s, h) => s + h.amountMl, 0);
        const nextTotal = prevTotal + safeMl;
        const hitTarget =
          prevTotal < preferences.hydrationTargetMl && nextTotal >= preferences.hydrationTargetMl;

        const reward = hitTarget
          ? awardDomainXpOnState(
              prev,
              'vitality',
              35,
              15,
              `hyd_target_${today}`,
              `eco_${prev.accountId}_hyd_target_${today}`,
            )
          : null;

        return {
          ...prev,
          hydrationLogs: [newEntry, ...prev.hydrationLogs],
          progression: reward ? reward.progression : prev.progression,
          economy: reward ? reward.economy : prev.economy,
          economyEvents: reward ? reward.economyEvents : prev.economyEvents,
          universalEvents: [
            makeUniversalEvent(
              prev.accountId,
              'hydrationLogged',
              'health',
              entryId,
              `Logged +${safeMl} ml water (${nextTotal} ml today)`,
              `ue_${prev.accountId}_hyd_${entryId}`,
            ),
            ...prev.universalEvents,
          ],
        };
      });
      void fireAuthedApi('/api/health/hydration', 'POST', {entry: newEntry});
      pushToast({title: `+${safeMl} ml logged`, detail: 'Hydration updated', tone: 'success'});
    },
    [fireAuthedApi, preferences.hydrationTargetMl, pushToast],
  );

  const logMood = useCallback(
    (score: MoodEntry['score'], energy: number, note: string, privacyLevel: PrivacyLevel = 'privateSensitive') => {
      const today = todayIsoDate();
      const id = `mood_${Date.now()}`;
      const newEntry: MoodEntry = {
        id,
        date: today,
        score,
        label: MOOD_LABELS[score],
        energy: Math.min(10, Math.max(1, energy)),
        note: note.trim(),
        privacyLevel,
        loggedAt: new Date().toISOString(),
      };
      setData((prev) => {
        const reward = awardDomainXpOnState(
          prev,
          'vitality',
          15,
          8,
          id,
          `eco_${prev.accountId}_mood_${today}`,
        );
        return {
          ...prev,
          moodEntries: [newEntry, ...prev.moodEntries],
          progression: reward.progression,
          economy: reward.economy,
          economyEvents: reward.economyEvents,
          universalEvents: [
            makeUniversalEvent(
              prev.accountId,
              'moodLogged',
              'health',
              id,
              `Logged ${MOOD_LABELS[score]} check-in (${newEntry.energy}/10 energy)`,
              `ue_${prev.accountId}_mood_${id}`,
              privacyLevel,
            ),
            ...prev.universalEvents,
          ],
        };
      });
      void fireAuthedApi('/api/health/mood', 'POST', {entry: newEntry});
      pushToast({
        title: 'Check-in saved',
        detail: `${MOOD_LABELS[score]} · Kept private on your account`,
        tone: 'success',
      });
    },
    [fireAuthedApi, pushToast],
  );

  // ==================== ECONOMY (100% DIGITAL REWARDS) ====================
  const purchaseReward = useCallback(
    (rewardId: string): boolean => {
      const currentEconomy = dataRef.current.economy;
      const target = currentEconomy.rewards.find((r) => r.id === rewardId);
      if (!target) return false;

      const unlocked = new Set(currentEconomy.unlockedRewardIds ?? []);
      const isOneTimeUnlock = target.repeatable === false;
      if (isOneTimeUnlock && unlocked.has(rewardId)) {
        pushToast({
          title: 'Already unlocked',
          detail: `${target.title} is already in your collection.`,
          tone: 'accent',
        });
        return false;
      }

      if (currentEconomy.coins < target.costCoins) {
        pushToast({
          title: 'Insufficient coins',
          detail: `Need ${target.costCoins} coins (current: ${currentEconomy.coins}).`,
          tone: 'warning',
        });
        return false;
      }

      const txId = `purchase_${Date.now()}`;
      let detailMsg = `${target.title} (-${target.costCoins} coins)`;
      setData((prev) => {
        const reward = prev.economy.rewards.find((r) => r.id === rewardId);
        if (!reward || prev.economy.coins < reward.costCoins) return prev;
        const prevUnlocked = new Set(prev.economy.unlockedRewardIds ?? []);
        let nextStreakSavers = prev.economy.streakSavers;
        let nextXpBoostUntil = prev.economy.xpBoostUntil ?? null;
        let nextRestDayPassDate = prev.economy.restDayPassDate ?? null;
        let nextEquippedTitle = prev.economy.equippedTitle ?? null;
        let nextEquippedBadge = prev.economy.equippedBadge ?? null;

        switch (reward.effectType) {
          case 'streak_saver':
            nextStreakSavers += Number(reward.effectValue ?? 1);
            detailMsg = `+1 Streak Saver Shield added (now ${nextStreakSavers}).`;
            break;
          case 'weekend_freeze':
            nextStreakSavers += Number(reward.effectValue ?? 2);
            detailMsg = `+2 Weekend Freeze Shields added (now ${nextStreakSavers}).`;
            break;
          case 'xp_boost_24h': {
            const hours = Number(reward.effectValue ?? 24);
            const baseMs =
              nextXpBoostUntil && Date.parse(nextXpBoostUntil) > Date.now()
                ? Date.parse(nextXpBoostUntil)
                : Date.now();
            nextXpBoostUntil = new Date(baseMs + hours * 3600 * 1000).toISOString();
            detailMsg = `2× XP Focus Booster active for ${hours} hours!`;
            break;
          }
          case 'rest_day_pass':
            nextRestDayPassDate = todayIsoDate();
            detailMsg = 'Guilt-Free Rest Day Pass activated for today.';
            break;
          case 'title':
            prevUnlocked.add(rewardId);
            nextEquippedTitle = String(reward.effectValue ?? reward.title);
            detailMsg = `Unlocked & equipped title "${nextEquippedTitle}".`;
            break;
          case 'badge':
            prevUnlocked.add(rewardId);
            nextEquippedBadge = String(reward.effectValue ?? reward.title);
            detailMsg = `Unlocked & equipped emblem "${nextEquippedBadge}".`;
            break;
          case 'soundscape':
            prevUnlocked.add(rewardId);
            detailMsg = `Unlocked soundscape "${reward.title}" in Ambience Studio.`;
            break;
          case 'backdrop':
            prevUnlocked.add(rewardId);
            detailMsg = `Unlocked shader backdrop "${reward.title}" in Ambience Studio.`;
            break;
          default:
            if (reward.category === 'Protection') {
              nextStreakSavers += 1;
            }
            break;
        }

        const ecoEvt = {
          id: `eco_${txId}`,
          accountId: prev.accountId,
          eventType: 'rewardPurchased' as const,
          domain: 'economy' as const,
          deltaXp: 0,
          deltaCoins: -reward.costCoins,
          referenceId: rewardId,
          idempotencyKey: `eco_${prev.accountId}_${txId}`,
          occurredAt: new Date().toISOString(),
          syncStatus: 'pending' as const,
        };
        return {
          ...prev,
          economy: {
            ...prev.economy,
            coins: prev.economy.coins - reward.costCoins,
            streakSavers: nextStreakSavers,
            xpBoostUntil: nextXpBoostUntil,
            restDayPassDate: nextRestDayPassDate,
            unlockedRewardIds: Array.from(prevUnlocked),
            equippedTitle: nextEquippedTitle,
            equippedBadge: nextEquippedBadge,
            rewards: prev.economy.rewards.map((r) =>
              r.id === rewardId ? {...r, purchasedCount: r.purchasedCount + 1} : r,
            ),
          },
          economyEvents: [ecoEvt, ...prev.economyEvents],
          universalEvents: [
            makeUniversalEvent(
              prev.accountId,
              'rewardPurchased',
              'economy',
              rewardId,
              `Redeemed "${reward.title}" for ${reward.costCoins} coins`,
              `ue_${prev.accountId}_${txId}`,
            ),
            ...prev.universalEvents,
          ],
        };
      });

      audioEngine.playChime();
      pushToast({title: 'Reward redeemed', detail: detailMsg, tone: 'success'});
      return true;
    },
    [pushToast],
  );

  const equipTitle = useCallback(
    (title: string | null) => {
      setData((prev) => ({
        ...prev,
        economy: {...prev.economy, equippedTitle: title},
      }));
      audioEngine.playTap();
      pushToast({
        title: title ? 'Title equipped' : 'Title cleared',
        detail: title ? `Showing "${title}" on your profile.` : 'Reverted to default rank display.',
        tone: 'accent',
      });
    },
    [pushToast],
  );

  const equipBadge = useCallback(
    (badge: string | null) => {
      setData((prev) => ({
        ...prev,
        economy: {...prev.economy, equippedBadge: badge},
      }));
      audioEngine.playTap();
      pushToast({
        title: badge ? 'Emblem equipped' : 'Emblem cleared',
        detail: badge ? `Showing "${badge}" emblem.` : 'Emblem hidden.',
        tone: 'accent',
      });
    },
    [pushToast],
  );

  const useStreakSaver = useCallback(
    (habitId: string): boolean => {
      const today = todayIsoDate();
      const current = dataRef.current;
      if (current.economy.streakSavers <= 0) {
        pushToast({
          title: 'No Streak Savers available',
          detail: 'Redeem a Streak Saver Shield in the Rewards Store.',
          tone: 'warning',
        });
        return false;
      }
      const habit = current.habits.find((h) => h.id === habitId);
      if (!habit) return false;
      if (habit.completedDates.includes(today)) {
        pushToast({
          title: 'Already protected today',
          detail: `${habit.title} is already checked in for today.`,
          tone: 'accent',
        });
        return false;
      }
      setData((prev) => {
        if (prev.economy.streakSavers <= 0) return prev;
        const target = prev.habits.find((h) => h.id === habitId);
        if (!target || target.completedDates.includes(today)) return prev;
        return {
          ...prev,
          economy: {
            ...prev.economy,
            streakSavers: Math.max(0, prev.economy.streakSavers - 1),
          },
          habits: prev.habits.map((h) =>
            h.id === habitId
              ? {
                  ...h,
                  completedDates: [...h.completedDates, today],
                  streak: Math.max(1, h.streak),
                  bestStreak: Math.max(h.bestStreak, Math.max(1, h.streak)),
                }
              : h,
          ),
          universalEvents: [
            makeUniversalEvent(
              prev.accountId,
              'streakSaverUsed',
              'habit',
              habitId,
              `Used 1 Streak Saver shield to protect "${target.title}"`,
              `ue_${prev.accountId}_shield_${habitId}_${today}`,
            ),
            ...prev.universalEvents,
          ],
        };
      });
      audioEngine.playChime();
      pushToast({
        title: 'Streak protected',
        detail: `Used 1 Streak Saver Shield on "${habit.title}".`,
        tone: 'success',
      });
      return true;
    },
    [pushToast],
  );

  // ==================== PLANNING & PROACTIVE ====================
  const generatePlanPreview = useCallback(
    (availableMinutes: number) => generateDeterministicPlan(availableMinutes, dataRef.current.tasks),
    [],
  );

  const adoptPlan = useCallback(
    (plan: PersonalPlan) => {
      const adopted: PersonalPlan = {
        ...plan,
        isAdopted: true,
        adoptedAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        activePlan: adopted,
        universalEvents: [
          makeUniversalEvent(
            prev.accountId,
            'personalPlanAccepted',
            'plan',
            adopted.id,
            `Adopted ${adopted.totalCapacityMinutes}m plan (${adopted.slots.length} blocks, ${Math.round(
              adopted.reserveRatio * 100,
            )}% reserve)`,
            `ue_${prev.accountId}_plan_adopt_${adopted.id}_${Date.now()}`,
          ),
          ...prev.universalEvents,
        ],
      }));
      pushToast({
        title: 'Personal Plan adopted',
        detail: `${adopted.slots.length} slots scheduled · ${adopted.bufferMinutes}m reserve protected`,
        tone: 'success',
      });
    },
    [pushToast],
  );

  // ==================== AI ASSISTANT & ACTION LEDGER ====================
  const executeApprovedPayload = useCallback(
    (actionType: AIActionProposal['actionType'], payload: Record<string, unknown>) => {
      switch (actionType) {
        case 'create_task':
          addTask({
            title: String(payload.title || 'AI Proposed Task'),
            category: (payload.category as TaskCategory) || 'Personal',
            priority: (payload.priority as TaskPriority) || 'medium',
            dueDate: String(payload.dueDate || todayIsoDate()),
            estimatedMinutes: Number(payload.estimatedMinutes || 30),
          });
          break;
        case 'complete_task':
          if (payload.taskId) toggleTask(String(payload.taskId));
          break;
        case 'reschedule_task':
          if (payload.taskId && payload.dueDate) {
            rescheduleTask(String(payload.taskId), String(payload.dueDate));
          }
          break;
        case 'create_habit':
          addHabit({
            title: String(payload.title || 'New Daily Habit'),
            category: (payload.category as TaskCategory) || 'Life',
            frequency: (payload.frequency as HabitItem['frequency']) || 'daily',
            targetTime: payload.targetTime ? String(payload.targetTime) : undefined,
          });
          break;
        case 'log_habit': {
          const habitId = String(payload.habitId || '');
          const match =
            dataRef.current.habits.find((h) => h.id === habitId) ??
            dataRef.current.habits.find((h) => !h.completedDates.includes(todayIsoDate()));
          if (match) toggleHabitToday(match.id);
          break;
        }
        case 'log_hydration':
          logHydration(Number(payload.amountMl || 350));
          break;
        case 'log_mood': {
          const rawScore = Number(payload.score || 3);
          const clampedScore = Math.min(5, Math.max(1, Math.round(rawScore))) as MoodEntry['score'];
          const clampedEnergy = Math.min(5, Math.max(1, Math.round(Number(payload.energy || 3))));
          logMood(clampedScore, clampedEnergy, String(payload.note || ''), 'privateSensitive');
          break;
        }
        case 'start_focus': {
          const mins = Math.min(180, Math.max(5, Number(payload.durationMinutes || 25)));
          const subjectId = String(payload.subjectId || 'general');
          const label = payload.label ? String(payload.label) : 'Focused Sprint';
          startStudyTimer(subjectId, mins, label);
          break;
        }
        case 'create_goal':
          addGoal({
            title: String(payload.title || 'New Strategic Goal'),
            description: String(payload.description || ''),
            category: (payload.category as TaskCategory) || 'Goals',
            targetDate: String(payload.targetDate || todayIsoDate()),
            milestones: Array.isArray(payload.milestones)
              ? payload.milestones.map(String)
              : ['Define initial milestone'],
          });
          break;
        case 'save_memory':
          setData((prev) => ({
            ...prev,
            aiMemories: [
              {
                id: `mem_${Date.now()}`,
                content: String(payload.content || ''),
                category: (payload.category as AIMemoryRecord['category']) || 'Preference',
                durable: true,
                privacyLevel: 'standard',
                createdAt: new Date().toISOString(),
              },
              ...prev.aiMemories,
            ],
          }));
          pushToast({title: 'AI Memory saved', detail: String(payload.content || ''), tone: 'success'});
          break;
        case 'delete_task':
          if (payload.taskId) {
            deleteTask(String(payload.taskId));
          }
          break;
        case 'delete_habit':
          if (payload.habitId) {
            deleteHabit(String(payload.habitId));
          }
          break;
        case 'toggle_goal_milestone':
          if (payload.goalId && payload.milestoneId) {
            toggleMilestone(String(payload.goalId), String(payload.milestoneId));
          }
          break;
        case 'pause_focus':
          if (dataRef.current.activeStudyTimer) {
            togglePauseStudyTimer();
          } else {
            pushToast({title: 'No active timer', detail: 'Say “start 25m focus” to begin one.', tone: 'accent'});
          }
          break;
        case 'end_focus':
          if (dataRef.current.activeStudyTimer) {
            completeStudyTimer();
          } else {
            pushToast({title: 'No active timer', tone: 'accent'});
          }
          break;
        case 'start_workout': {
          const dayNum = Math.max(
            1,
            Math.min(
              dataRef.current.fitnessProgram.length || 30,
              Number(payload.dayNumber || dataRef.current.currentProgramDay || 1),
            ),
          );
          startWorkoutDay(dayNum);
          setActiveRoute('fitness');
          break;
        }
        case 'navigate': {
          const validRoutes: RouteId[] = [
            'home',
            'tasks',
            'habits',
            'goals',
            'study',
            'fitness',
            'health',
            'economy',
            'analytics',
            'ai',
            'proactive',
            'activity',
            'governance',
            'tutorial',
            'settings',
          ];
          const route = String(payload.route || '') as RouteId;
          if (validRoutes.includes(route)) {
            setActiveRoute(route);
            pushToast({
              title: `Opened ${String(payload.label || route)}`,
              tone: 'accent',
            });
          }
          break;
        }
        case 'set_theme': {
          const patch: Partial<AppPreferences> = {};
          const presets: ThemePreset[] = ['balance', 'still', 'ascend', 'noir'];
          const modes: ThemeMode[] = ['light', 'dark'];
          const autoModes: AutoThemeMode[] = ['manual', 'system', 'schedule'];
          const glassStyles: GlassStyle[] = ['liquid', 'tinted', 'solid'];
          const radii: SurfaceRadiusStyle[] = ['soft', 'crisp', 'sculpted'];
          const motions: MotionProfile[] = ['fluid', 'snappy', 'calm', 'reduced'];
          const accents: AccentTintId[] = [
            'default',
            'cobalt',
            'teal',
            'emerald',
            'amber',
            'coral',
            'amethyst',
            'slate',
          ];

          if (presets.includes(payload.preset as ThemePreset)) patch.preset = payload.preset as ThemePreset;
          if (modes.includes(payload.themeMode as ThemeMode)) patch.themeMode = payload.themeMode as ThemeMode;
          if (autoModes.includes(payload.autoThemeMode as AutoThemeMode)) {
            patch.autoThemeMode = payload.autoThemeMode as AutoThemeMode;
          }
          if (typeof payload.oledDark === 'boolean') patch.oledDark = payload.oledDark;
          if (glassStyles.includes(payload.glassStyle as GlassStyle)) {
            patch.glassStyle = payload.glassStyle as GlassStyle;
          }
          if (typeof payload.glassDepth === 'number') {
            patch.glassDepth = Math.min(1, Math.max(0.35, payload.glassDepth));
          }
          if (radii.includes(payload.surfaceRadius as SurfaceRadiusStyle)) {
            patch.surfaceRadius = payload.surfaceRadius as SurfaceRadiusStyle;
          }
          if (motions.includes(payload.motionProfile as MotionProfile)) {
            patch.motionProfile = payload.motionProfile as MotionProfile;
          }
          if (accents.includes(payload.accentTint as AccentTintId)) {
            patch.accentTint = payload.accentTint as AccentTintId;
          }
          if (Object.keys(patch).length > 0) {
            updatePreferences(patch);
            pushToast({title: 'Appearance updated', tone: 'success'});
          }
          break;
        }
        case 'set_focus_mode': {
          const validModes: FocusModeId[] = ['none', 'deep_work', 'study', 'training', 'wind_down'];
          const mode = String(payload.mode || 'none') as FocusModeId;
          if (validModes.includes(mode)) {
            applyFocusMode(mode);
          }
          break;
        }
        case 'set_soundscape': {
          const patch: Partial<AppPreferences> = {};
          if (typeof payload.enabled === 'boolean') patch.soundscapeEnabled = payload.enabled;
          if (typeof payload.soundscapeId === 'string') {
            patch.soundscapeId = payload.soundscapeId as SoundscapeId;
          }
          if (typeof payload.backdropMood === 'string') {
            patch.backdropMood = payload.backdropMood as BackdropMoodId;
          }
          if (typeof payload.volume === 'number') {
            patch.soundscapeVolume = Math.min(1, Math.max(0, payload.volume));
          }
          if (Object.keys(patch).length > 0) {
            updatePreferences(patch);
            pushToast({
              title: patch.soundscapeEnabled === false ? 'Ambience muted' : 'Ambience updated',
              tone: 'success',
            });
          }
          break;
        }
        case 'open_ritual':
          setRitualModal(payload.mode === 'evening' ? 'evening' : 'morning');
          break;
        case 'open_control_center':
          setControlCenterOpen(payload.open !== false);
          break;
        case 'open_zen_focus':
          setZenFocusOpen(payload.open !== false);
          break;
        case 'update_ai_settings': {
          const patch: Partial<AppPreferences> = {};
          if (payload.aiEngineMode === 'gemini' || payload.aiEngineMode === 'local') {
            patch.aiEngineMode = payload.aiEngineMode;
          }
          if (
            payload.aiPersona === 'strategist' ||
            payload.aiPersona === 'analyst' ||
            payload.aiPersona === 'study_coach' ||
            payload.aiPersona === 'wellness'
          ) {
            patch.aiPersona = payload.aiPersona;
          }
          if (
            payload.aiModelTier === 'fast' ||
            payload.aiModelTier === 'balanced' ||
            payload.aiModelTier === 'deep'
          ) {
            patch.aiModelTier = payload.aiModelTier;
          }
          if (typeof payload.aiAutoApplyUiControls === 'boolean') {
            patch.aiAutoApplyUiControls = payload.aiAutoApplyUiControls;
          }
          if (typeof payload.aiAutoApplyLowRisk === 'boolean') {
            patch.aiAutoApplyLowRisk = payload.aiAutoApplyLowRisk;
          }
          if (Object.keys(patch).length > 0) {
            updatePreferences(patch);
            pushToast({title: 'AI settings updated', tone: 'success'});
          }
          break;
        }
        case 'apply_replan': {
          const mins = Number(payload.availableMinutes || 90);
          const plan = generateDeterministicPlan(mins, dataRef.current.tasks);
          adoptPlan(plan);
          break;
        }
      }
    },
    [
      addGoal,
      addHabit,
      addTask,
      adoptPlan,
      applyFocusMode,
      completeStudyTimer,
      deleteHabit,
      deleteTask,
      logHydration,
      logMood,
      pushToast,
      rescheduleTask,
      startStudyTimer,
      startWorkoutDay,
      toggleHabitToday,
      toggleMilestone,
      togglePauseStudyTimer,
      toggleTask,
      updatePreferences,
    ],
  );

  const acceptRecommendation = useCallback(
    (recId: string) => {
      const rec = dataRef.current.proactiveRecommendations.find((r) => r.id === recId);
      if (!rec) return;
      if (rec.suggestedActionType && rec.suggestedPayload) {
        executeApprovedPayload(rec.suggestedActionType, rec.suggestedPayload);
      }
      setData((prev) => ({
        ...prev,
        proactiveRecommendations: prev.proactiveRecommendations.map((r) =>
          r.id === recId
            ? {...r, status: 'accepted', cooldownUntil: new Date(Date.now() + 86400000).toISOString()}
            : r,
        ),
      }));
    },
    [executeApprovedPayload],
  );

  const dismissRecommendation = useCallback((recId: string) => {
    setData((prev) => ({
      ...prev,
      proactiveRecommendations: prev.proactiveRecommendations.map((r) =>
        r.id === recId
          ? {...r, status: 'dismissed', cooldownUntil: new Date(Date.now() + 86400000).toISOString()}
          : r,
      ),
    }));
  }, []);

  const openLoginScreen = useCallback(() => {
    setAuthScreenOpen(true);
  }, []);

  const closeLoginScreen = useCallback(() => {
    setAuthScreenOpen(false);
    try {
      localStorage.setItem(STORAGE_WORKSPACE_ENTERED_KEY, 'true');
    } catch {
      // ignore
    }
  }, []);

  const continueOfflineGuest = useCallback(() => {
    setAuthScreenOpen(false);
    try {
      localStorage.setItem(STORAGE_WORKSPACE_ENTERED_KEY, 'true');
    } catch {
      // ignore
    }
    pushToast({
      title: 'Offline workspace ready',
      detail: 'All data stays private on this device. Sign in anytime to sync.',
      tone: 'accent',
    });
  }, [pushToast]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthLoading(true);
    try {
      const user = await signInWithGooglePopup();
      setAuthScreenOpen(false);
      try {
        localStorage.setItem(STORAGE_WORKSPACE_ENTERED_KEY, 'true');
      } catch {
        // ignore
      }
      pushToast({
        title: 'Signed in with Google',
        detail: `Welcome, ${user.displayName || user.email || 'Member'}. Syncing your workspace.`,
        tone: 'success',
      });
      return true;
    } catch (err: unknown) {
      const code = (err as {code?: string})?.code;
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        const formatted = formatFirebaseAuthError(err);
        pushToast({
          title: formatted.title,
          detail: formatted.detail,
          tone: 'warning',
        });
      }
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, [pushToast]);

  const signInWithEmailPassword = useCallback(
    async (
      email: string,
      password: string,
    ): Promise<{ok: boolean; error?: string; needsConsoleEnable?: boolean}> => {
      setAuthLoading(true);
      try {
        const user = await signInWithEmail(email, password);
        setAuthScreenOpen(false);
        try {
          localStorage.setItem(STORAGE_WORKSPACE_ENTERED_KEY, 'true');
        } catch {
          // ignore
        }
        pushToast({
          title: 'Welcome back',
          detail: `Signed in as ${user.displayName || user.email || 'Member'}.`,
          tone: 'success',
        });
        return {ok: true};
      } catch (err: unknown) {
        const formatted = formatFirebaseAuthError(err);
        return {ok: false, error: formatted.detail, needsConsoleEnable: formatted.needsConsoleEnable};
      } finally {
        setAuthLoading(false);
      }
    },
    [pushToast],
  );

  const signUpWithEmailPassword = useCallback(
    async (
      name: string,
      email: string,
      password: string,
    ): Promise<{ok: boolean; error?: string; needsConsoleEnable?: boolean}> => {
      setAuthLoading(true);
      try {
        const user = await signUpWithEmail(name, email, password);
        setAuthScreenOpen(false);
        try {
          localStorage.setItem(STORAGE_WORKSPACE_ENTERED_KEY, 'true');
        } catch {
          // ignore
        }
        pushToast({
          title: 'Account created',
          detail: `Welcome to LIVOXY, ${user.displayName || name || 'Member'}.`,
          tone: 'success',
        });
        return {ok: true};
      } catch (err: unknown) {
        const formatted = formatFirebaseAuthError(err);
        return {ok: false, error: formatted.detail, needsConsoleEnable: formatted.needsConsoleEnable};
      } finally {
        setAuthLoading(false);
      }
    },
    [pushToast],
  );

  const sendPasswordReset = useCallback(
    async (email: string): Promise<{ok: boolean; error?: string}> => {
      setAuthLoading(true);
      try {
        await resetPasswordWithEmail(email);
        pushToast({
          title: 'Password reset sent',
          detail: `Check ${email.trim()} for your reset link.`,
          tone: 'success',
        });
        return {ok: true};
      } catch (err: unknown) {
        const formatted = formatFirebaseAuthError(err);
        return {ok: false, error: formatted.detail};
      } finally {
        setAuthLoading(false);
      }
    },
    [pushToast],
  );

  const signOutAccount = useCallback(async (): Promise<void> => {
    setAuthLoading(true);
    try {
      // Flush one final sync before signing out so no edits are lost
      const token = await getAuthToken();
      if (token && isOnline && cloudHydratedRef.current) {
        const flushRes = await fetch('/api/workspace/sync', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            data: dataRef.current,
            preferences: preferencesRef.current,
            baseRevision: workspaceRevisionRef.current,
          }),
        }).catch(() => null);
        if (flushRes && flushRes.status === 409) {
          const conflictPayload = (await flushRes.json().catch(() => ({}))) as {
            serverData?: LivoxyAccountData;
          };
          if (conflictPayload.serverData) {
            const {merged, conflictingFields} = smartMergeWorkspaces(
              dataRef.current,
              conflictPayload.serverData,
            );
            if (conflictingFields.length === 0) {
              await fetch('/api/workspace/sync', {
                method: 'PUT',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                  data: merged,
                  preferences: preferencesRef.current,
                  force: true,
                }),
              }).catch(() => {});
            }
          }
        } else if (flushRes && flushRes.ok) {
          const saved = (await flushRes.json().catch(() => ({}))) as {revision?: number};
          if (typeof saved.revision === 'number') {
            workspaceRevisionRef.current = saved.revision;
          }
        }
      }
      await signOutFirebase();
      cloudHydratedRef.current = false;
      setAuthUser(null);
      setAiQuota(null);
      setActiveAccountId('guest_local');
      setData(loadAccountData('guest_local'));
      setAuthScreenOpen(true);
      pushToast({
        title: 'Signed out',
        detail: 'Sign in with another account or continue offline.',
        tone: 'accent',
      });
    } catch {
      pushToast({title: 'Sign-out failed', tone: 'warning'});
    } finally {
      setAuthLoading(false);
    }
  }, [getAuthToken, isOnline, pushToast]);

  const appendVoiceTranscript = useCallback(
    (
      turns: Array<{role: 'user' | 'assistant'; text: string}>,
      engine: 'gemini_live' | 'browser_voice',
    ) => {
      const cleaned = turns.filter((t) => t.text.trim().length > 0);
      if (cleaned.length === 0) return;
      const nowIso = new Date().toISOString();
      const newMessages: AIMessage[] = cleaned.map((turn, idx) => ({
        id: `msg_voice_${Date.now()}_${idx}`,
        role: turn.role,
        content: turn.text.trim(),
        timestamp: nowIso,
        source: turn.role === 'assistant' ? (engine === 'gemini_live' ? 'gemini_cloud' : 'local_deterministic') : undefined,
        model:
          turn.role === 'assistant'
            ? engine === 'gemini_live'
              ? 'gemini-3.8-live (Voice)'
              : 'Local AI (Browser Voice)'
            : undefined,
        provenance: turn.role === 'assistant' ? 'Suggestion' : undefined,
      }));
      setData((prev) => ({...prev, aiMessages: [...prev.aiMessages, ...newMessages]}));
      pushToast({
        title: 'Voice conversation saved',
        detail: `Added ${cleaned.length} turn${cleaned.length === 1 ? '' : 's'} to your Assistant chat.`,
        tone: 'success',
      });
    },
    [pushToast],
  );

  const sendAiMessage = useCallback(
    async (content: string, options?: SendAiMessageOptions) => {
      const trimmed = content.trim();
      if (!trimmed || aiLoading) return;

      const prefs = preferencesRef.current;
      const persona: AIPersonaId = options?.persona ?? prefs.aiPersona ?? 'strategist';
      const modelTier: AIModelTier = options?.modelTier ?? prefs.aiModelTier ?? 'balanced';
      const useWebSearch = Boolean(options?.useWebSearch ?? prefs.aiUseWebSearch);

      const userMsg: AIMessage = {
        id: `msg_u_${Date.now()}`,
        role: 'user',
        content: trimmed,
        timestamp: new Date().toISOString(),
      };
      setData((prev) => ({...prev, aiMessages: [...prev.aiMessages, userMsg]}));
      setAiLoading(true);

      const minimized = buildMinimizedAiContext(dataRef.current);
      const isSignedIn = Boolean(firebaseUserRef.current);

      const finalizeAssistantActions = (
        rawActions: AIActionProposal[],
      ): {actions: AIActionProposal[]; ledgerEntries: AIActionLedgerEntry[]} => {
        const currentPrefs = preferencesRef.current;
        const ledgerEntries: AIActionLedgerEntry[] = [];
        const resolved = rawActions.map((action) => {
          if (
            action.status === 'pending' &&
            isActionPermittedByPolicy(action.actionType, currentPrefs.aiPolicy) &&
            shouldAutoApplyAction(action, currentPrefs)
          ) {
            try {
              executeApprovedPayload(action.actionType, action.payload);
              ledgerEntries.push({
                id: `ledger_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                accountId: dataRef.current.accountId,
                proposalId: action.proposalId,
                actionType: action.actionType,
                payloadFingerprint: action.payloadFingerprint,
                idempotencyKey: action.idempotencyKey,
                status: 'applied',
                recordedAt: new Date().toISOString(),
              });
              return {
                ...action,
                status: 'applied' as const,
                autoApplied: true,
                statusNote: 'Applied automatically',
              };
            } catch {
              return action;
            }
          }
          return action;
        });
        return {actions: resolved, ledgerEntries};
      };

      const runLocalFallback = async (prefixNote?: string) => {
        await new Promise((r) => setTimeout(r, 90));
        const currentPrefs = preferencesRef.current;
        const local = runLocalDeterministicNLU(trimmed, dataRef.current, currentPrefs.aiPolicy, persona, {
          depth: modelTier,
          dailyCapacityMinutes: currentPrefs.dailyCapacityMinutes,
          hydrationGoalMl: currentPrefs.hydrationTargetMl,
        });
        const {actions, ledgerEntries} = finalizeAssistantActions(local.proposedActions);
        const aiMsg: AIMessage = {
          id: `msg_a_${Date.now()}`,
          role: 'assistant',
          content: prefixNote ? `${prefixNote}\n\n${local.reply}` : local.reply,
          timestamp: new Date().toISOString(),
          provenance: local.provenance,
          source: 'local_deterministic',
          model: `On-device · ${modelTier}`,
          contextWordCount: minimized.wordCount,
          confidence: local.confidence,
          proposedActions: actions,
          reasoningSteps: local.reasoningSteps,
          followUps: local.followUps,
        };
        setData((prev) => ({
          ...prev,
          aiActionLedger: ledgerEntries.length > 0 ? [...ledgerEntries, ...prev.aiActionLedger] : prev.aiActionLedger,
          aiMessages: [...prev.aiMessages, aiMsg],
        }));
      };

      // Signed-out guests OR Offline/Local mode use the upgraded on-device command engine
      if (!isSignedIn || prefs.aiEngineMode === 'local' || !isOnline) {
        await runLocalFallback();
        setAiLoading(false);
        return;
      }

      // Signed-In Cloud Mode: Interactions API (gemini-helium) with graceful automatic fallback
      try {
        const token = await getAuthToken();
        if (!token) {
          await runLocalFallback();
          setAiLoading(false);
          return;
        }

        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            message: trimmed,
            minimizedContext: minimized.text,
            history: dataRef.current.aiMessages.slice(-10).map((m) => ({
              role: m.role,
              content: m.content,
            })),
            readOnlyMode: prefs.aiPolicy.readOnlyMode,
            capabilities: prefs.aiPolicy,
            modelTier,
            persona,
            useWebSearch,
          }),
        });

        const payload = (await res.json()) as {
          code?: string;
          error?: string;
          model?: string;
          contextWordCount?: number;
          reply?: string;
          provenance?: 'Fact' | 'Inference' | 'Suggestion';
          confidence?: number;
          citations?: AICitation[];
          quota?: AIQuotaStatus;
          reasoningSteps?: string[];
          followUps?: string[];
          proposedActions?: Array<{
            actionType: AIActionProposal['actionType'];
            title: string;
            rationale: string;
            riskLevel: AIActionProposal['riskLevel'];
            payload: Record<string, unknown>;
          }>;
        };

        if (payload.quota) {
          setAiQuota(payload.quota);
        }

        // Graceful zero-error fallback on quota limit or temporary upstream issue
        if (res.status === 429 && payload.code === 'QUOTA_EXCEEDED') {
          await runLocalFallback(
            '*Daily cloud quota reached — answered seamlessly with on-device Local AI.*',
          );
          setAiLoading(false);
          return;
        }

        if (!res.ok) {
          await runLocalFallback(
            '*Cloud AI is momentarily busy — handled seamlessly with on-device Local AI.*',
          );
          setAiLoading(false);
          return;
        }

        const stampedActions = (payload.proposedActions ?? []).map((a) => stampProposedAction(a));
        const {actions, ledgerEntries} = finalizeAssistantActions(stampedActions);
        const aiMsg: AIMessage = {
          id: `msg_a_${Date.now()}`,
          role: 'assistant',
          content: payload.reply ?? 'Advisory response received.',
          timestamp: new Date().toISOString(),
          provenance: payload.provenance ?? 'Suggestion',
          source: 'gemini_cloud',
          model: payload.model ?? 'Gemini · Balanced',
          contextWordCount: payload.contextWordCount ?? minimized.wordCount,
          confidence: payload.confidence ?? 0.9,
          citations: payload.citations ?? [],
          proposedActions: actions,
          reasoningSteps: payload.reasoningSteps ?? [],
          followUps: payload.followUps ?? [],
        };
        setData((prev) => ({
          ...prev,
          aiActionLedger: ledgerEntries.length > 0 ? [...ledgerEntries, ...prev.aiActionLedger] : prev.aiActionLedger,
          aiMessages: [...prev.aiMessages, aiMsg],
        }));
      } catch {
        await runLocalFallback(
          '*Connection interrupted — handled seamlessly with on-device Local AI.*',
        );
      } finally {
        setAiLoading(false);
      }
    },
    [aiLoading, executeApprovedPayload, getAuthToken, isOnline],
  );

  const approveAiAction = useCallback(
    (messageId: string, proposalId: string) => {
      const msg = dataRef.current.aiMessages.find((m) => m.id === messageId);
      const proposal = msg?.proposedActions?.find((p) => p.proposalId === proposalId);
      if (!proposal) return;

      if (preferences.aiPolicy.readOnlyMode) {
        pushToast({
          title: 'Blocked by Read-Only Mode',
          detail: 'Disable Read-Only Assistant Mode in Settings to apply AI proposals.',
          tone: 'warning',
        });
        return;
      }

      if (proposal.riskLevel === 'R4') {
        pushToast({
          title: 'Refused by D-3 Safety Policy',
          detail: 'Risk R4 destructive actions cannot be executed.',
          tone: 'danger',
        });
        return;
      }

      // Idempotency claim check against aiActionLedger (E-08 / I04)
      const existingClaim = dataRef.current.aiActionLedger.find(
        (entry) =>
          entry.accountId === dataRef.current.accountId &&
          entry.idempotencyKey === proposal.idempotencyKey &&
          entry.status === 'applied',
      );
      if (existingClaim) {
        setData((prev) => ({
          ...prev,
          aiMessages: prev.aiMessages.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  proposedActions: m.proposedActions?.map((p) =>
                    p.proposalId === proposalId
                      ? {...p, status: 'applied', statusNote: 'Already applied — nothing was run again.'}
                      : p,
                  ),
                }
              : m,
          ),
        }));
        pushToast({
          title: 'Already applied',
          detail: 'Idempotency guard prevented duplicate execution.',
          tone: 'accent',
        });
        return;
      }

      executeApprovedPayload(proposal.actionType, proposal.payload);

      setData((prev) => ({
        ...prev,
        aiActionLedger: [
          {
            id: `ledger_${Date.now()}`,
            accountId: prev.accountId,
            proposalId: proposal.proposalId,
            actionType: proposal.actionType,
            payloadFingerprint: proposal.payloadFingerprint,
            idempotencyKey: proposal.idempotencyKey,
            status: 'applied',
            recordedAt: new Date().toISOString(),
          },
          ...prev.aiActionLedger,
        ],
        aiMessages: prev.aiMessages.map((m) =>
          m.id === messageId
            ? {
                ...m,
                proposedActions: m.proposedActions?.map((p) =>
                  p.proposalId === proposalId
                    ? {...p, status: 'applied', statusNote: 'Confirmed & applied to canonical store.'}
                    : p,
                ),
              }
            : m,
        ),
        universalEvents: [
          makeUniversalEvent(
            prev.accountId,
            'aiActionApproved',
            'ai',
            proposal.proposalId,
            `User approved AI action: ${proposal.title} (${proposal.riskLevel})`,
            `ue_${prev.accountId}_ai_apply_${proposal.proposalId}`,
          ),
          ...prev.universalEvents,
        ],
      }));
    },
    [executeApprovedPayload, preferences.aiPolicy.readOnlyMode, pushToast],
  );

  const approveAllAiActions = useCallback(
    (messageId: string) => {
      const msg = dataRef.current.aiMessages.find((m) => m.id === messageId);
      const pending = msg?.proposedActions?.filter((p) => p.status === 'pending' && p.riskLevel !== 'R4') ?? [];
      for (const proposal of pending) {
        approveAiAction(messageId, proposal.proposalId);
      }
    },
    [approveAiAction],
  );

  const rejectAiAction = useCallback(
    (messageId: string, proposalId: string) => {
      setData((prev) => {
        const msg = prev.aiMessages.find((m) => m.id === messageId);
        const proposal = msg?.proposedActions?.find((p) => p.proposalId === proposalId);
        if (!proposal) return prev;
        return {
          ...prev,
          aiActionLedger: [
            {
              id: `ledger_${Date.now()}`,
              accountId: prev.accountId,
              proposalId: proposal.proposalId,
              actionType: proposal.actionType,
              payloadFingerprint: proposal.payloadFingerprint,
              idempotencyKey: proposal.idempotencyKey,
              status: 'rejected',
              recordedAt: new Date().toISOString(),
            },
            ...prev.aiActionLedger,
          ],
          aiMessages: prev.aiMessages.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  proposedActions: m.proposedActions?.map((p) =>
                    p.proposalId === proposalId
                      ? {...p, status: 'rejected', statusNote: 'Declined — zero database writes performed.'}
                      : p,
                  ),
                }
              : m,
          ),
        };
      });
      pushToast({title: 'Proposal declined', detail: 'Zero writes made.', tone: 'accent'});
    },
    [pushToast],
  );

  const clearAiChat = useCallback(() => {
    setData((prev) => ({
      ...prev,
      aiMessages: prev.aiMessages.slice(0, 1),
    }));
    pushToast({title: 'Conversation cleared', tone: 'accent'});
  }, [pushToast]);

  const addAiMemory = useCallback(
    (content: string, category: AIMemoryRecord['category']) => {
      if (!content.trim()) return;
      const newMem: AIMemoryRecord = {
        id: `mem_${Date.now()}`,
        content: content.trim(),
        category,
        durable: true,
        privacyLevel: 'standard',
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        aiMemories: [newMem, ...prev.aiMemories],
      }));
      void fireAuthedApi('/api/memories', 'POST', {memory: newMem});
      pushToast({title: 'Preference remembered', detail: content.trim(), tone: 'success'});
    },
    [fireAuthedApi, pushToast],
  );

  const deleteAiMemory = useCallback(
    (memoryId: string) => {
      setData((prev) => ({
        ...prev,
        aiMemories: prev.aiMemories.filter((m) => m.id !== memoryId),
      }));
      void fireAuthedApi(`/api/memories/${encodeURIComponent(memoryId)}`, 'DELETE');
    },
    [fireAuthedApi],
  );

  const forgetAllAiMemories = useCallback(() => {
    const existingIds = dataRef.current.aiMemories.map((m) => m.id);
    setData((prev) => ({...prev, aiMemories: []}));
    existingIds.forEach((id) => {
      void fireAuthedApi(`/api/memories/${encodeURIComponent(id)}`, 'DELETE');
    });
    pushToast({title: 'Saved memories cleared', tone: 'warning'});
  }, [fireAuthedApi, pushToast]);

  // ==================== SERVER ANALYTICS, SEARCH, ACTIVITY & CONFLICT SYNC ====================
  const resolveSyncConflict = useCallback(
    async (strategy: 'merge' | 'local' | 'cloud') => {
      if (!syncConflict) return;
      const token = await getAuthToken();

      if (strategy === 'cloud') {
        setData(normalizeAccountData({...syncConflict.serverData, accountId: activeAccountId}));
        if (Object.keys(syncConflict.serverPreferences).length > 0) {
          setPreferences((prev) => mergeIncomingPreferences(prev, syncConflict.serverPreferences));
        }
        workspaceRevisionRef.current = syncConflict.serverRevision;
        setSyncConflict(null);
        setSyncStatus('synced');
        pushToast({
          title: 'Loaded latest cloud version',
          detail: 'Your workspace now matches your other device.',
          tone: 'success',
        });
        return;
      }

      const nextData =
        strategy === 'merge'
          ? smartMergeWorkspaces(dataRef.current, syncConflict.serverData).merged
          : dataRef.current;

      setData({...nextData, accountId: activeAccountId});
      setSyncConflict(null);

      if (token && isOnline) {
        try {
          const res = await fetch('/api/workspace/sync', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              data: nextData,
              preferences: preferencesRef.current,
              force: true,
            }),
          });
          if (res.ok) {
            const saved = (await res.json()) as {revision?: number};
            if (typeof saved.revision === 'number') {
              workspaceRevisionRef.current = saved.revision;
            }
            setSyncStatus('synced');
          }
        } catch {
          // Will retry on next autosave
        }
      }

      pushToast({
        title: strategy === 'merge' ? 'Merged edits cleanly' : 'Kept this device’s changes',
        detail: 'Your workspace is back in sync.',
        tone: 'success',
      });
    },
    [activeAccountId, getAuthToken, isOnline, pushToast, syncConflict],
  );

  const fetchAnalyticsSummary = useCallback(
    async (period: 'daily' | 'weekly' | 'monthly'): Promise<ServerAnalyticsSummary | null> => {
      const token = await getAuthToken();
      if (!token || !isOnline) return null;
      try {
        const res = await fetch(`/api/analytics/summary?period=${encodeURIComponent(period)}`, {
          headers: {Authorization: `Bearer ${token}`},
        });
        if (!res.ok) return null;
        return (await res.json()) as ServerAnalyticsSummary;
      } catch {
        return null;
      }
    },
    [getAuthToken, isOnline],
  );

  const searchWorkspaceServer = useCallback(
    async (query: string, scope = 'all'): Promise<WorkspaceSearchHit[] | null> => {
      const trimmed = query.trim();
      if (!trimmed) return [];
      const token = await getAuthToken();
      if (!token || !isOnline) return null;
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}&scope=${encodeURIComponent(scope)}&limit=20`,
          {headers: {Authorization: `Bearer ${token}`}},
        );
        if (!res.ok) return null;
        const json = (await res.json()) as {hits?: WorkspaceSearchHit[]};
        return json.hits ?? [];
      } catch {
        return null;
      }
    },
    [getAuthToken, isOnline],
  );

  const fetchActivityPage = useCallback(
    async (opts: {
      type?: string;
      q?: string;
      limit?: number;
      offset?: number;
    }): Promise<{items: UniversalEvent[]; total: number; hasMore: boolean} | null> => {
      const token = await getAuthToken();
      if (!token || !isOnline) return null;
      try {
        const params = new URLSearchParams();
        if (opts.type) params.set('type', opts.type);
        if (opts.q) params.set('q', opts.q);
        params.set('limit', String(opts.limit ?? 30));
        params.set('offset', String(opts.offset ?? 0));
        const res = await fetch(`/api/activity?${params.toString()}`, {
          headers: {Authorization: `Bearer ${token}`},
        });
        if (!res.ok) return null;
        return (await res.json()) as {items: UniversalEvent[]; total: number; hasMore: boolean};
      } catch {
        return null;
      }
    },
    [getAuthToken, isOnline],
  );

  // ==================== GOVERNANCE, SYNC & MULTI-ACCOUNT ====================
  const toggleLegalChecklistStatus = useCallback((itemId: string) => {
    const order: LegalChecklistItem['status'][] = ['PENDING', 'READY', 'COMPLETED', 'OPTIONAL'];
    setData((prev) => ({
      ...prev,
      legalChecklist: prev.legalChecklist.map((item) =>
        item.id === itemId
          ? {...item, status: order[(order.indexOf(item.status) + 1) % order.length]}
          : item,
      ),
    }));
  }, []);

  const syncNow = useCallback(async () => {
    if (!isOnline) {
      setSyncStatus('error');
      setSyncError('Device is offline. Your updates stay saved on this device.');
      pushToast({title: 'Offline mode', detail: 'Changes remain saved locally until online.', tone: 'warning'});
      return;
    }

    const token = await getAuthToken();
    if (!token) {
      pushToast({
        title: 'Local workspace saved',
        detail: 'Sign in with Google to sync your workspace across devices.',
        tone: 'accent',
      });
      return;
    }

    setSyncStatus('syncing');
    setSyncError(null);
    const current = dataRef.current;
    const pendingUniversal = current.universalEvents.filter((e) => e.syncStatus === 'pending');
    const pendingEconomy = current.economyEvents.filter((e) => e.syncStatus === 'pending');

    try {
      const [wsRes, res] = await Promise.all([
        fetch('/api/workspace/sync', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            data: current,
            preferences: preferencesRef.current,
            baseRevision: workspaceRevisionRef.current,
          }),
        }),
        fetch('/api/sync/push', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            accountId: current.accountId,
            universalEvents: pendingUniversal,
            economyEvents: pendingEconomy,
          }),
        }),
      ]);

      if (wsRes.status === 409) {
        const conflictPayload = (await wsRes.json().catch(() => ({}))) as {
          serverRevision?: number;
          serverData?: LivoxyAccountData;
          serverPreferences?: Partial<AppPreferences>;
        };
        if (conflictPayload.serverData) {
          const {merged, conflictingFields} = smartMergeWorkspaces(
            current,
            conflictPayload.serverData,
          );
          if (conflictingFields.length === 0) {
            setData(merged);
            const forceRes = await fetch('/api/workspace/sync', {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                data: merged,
                preferences: preferencesRef.current,
                force: true,
              }),
            });
            if (!forceRes.ok) throw new Error('Unable to complete cloud sync right now.');
            const saved = (await forceRes.json().catch(() => ({}))) as {revision?: number};
            if (typeof saved.revision === 'number') {
              workspaceRevisionRef.current = saved.revision;
            }
          } else {
            setSyncConflict({
              detectedAt: new Date().toISOString(),
              localRevision: workspaceRevisionRef.current,
              serverRevision: conflictPayload.serverRevision ?? workspaceRevisionRef.current + 1,
              serverData: conflictPayload.serverData,
              serverPreferences: conflictPayload.serverPreferences ?? {},
              conflictSummary: `${conflictingFields.length} item${conflictingFields.length > 1 ? 's were' : ' was'} updated on another device while you edited here.`,
              conflictingFields: conflictingFields.slice(0, 5),
            });
            setSyncStatus('idle');
            pushToast({
              title: 'Sync paused — review edits',
              detail: 'Newer changes were found on another device. Choose how to merge them.',
              tone: 'warning',
            });
            return;
          }
        } else {
          throw new Error('Another device saved newer changes. Please refresh and try again.');
        }
      } else if (!wsRes.ok) {
        throw new Error('Unable to complete cloud sync right now.');
      } else {
        const saved = (await wsRes.json().catch(() => ({}))) as {revision?: number};
        if (typeof saved.revision === 'number') {
          workspaceRevisionRef.current = saved.revision;
        }
      }

      if (!res.ok) throw new Error('Unable to complete cloud sync right now.');
      const result = (await res.json()) as {
        syncedUniversalIds: string[];
        duplicateUniversalIds: string[];
        syncedEconomyIds: string[];
        duplicateEconomyIds: string[];
        serverTimestamp: string;
      };

      const ackUniversal = new Set([...result.syncedUniversalIds, ...result.duplicateUniversalIds]);
      const ackEconomy = new Set([...result.syncedEconomyIds, ...result.duplicateEconomyIds]);

      setData((prev) => ({
        ...prev,
        lastSyncedAt: result.serverTimestamp,
        universalEvents: prev.universalEvents.map((e) =>
          ackUniversal.has(e.id) ? {...e, syncStatus: 'synced'} : e,
        ),
        economyEvents: prev.economyEvents.map((e) =>
          ackEconomy.has(e.id) ? {...e, syncStatus: 'synced'} : e,
        ),
      }));

      setSyncStatus('synced');
      pushToast({
        title: 'Workspace synced',
        detail: 'Your tasks, goals, habits, and assistant history are up to date.',
        tone: 'success',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sync failed';
      setSyncStatus('error');
      setSyncError(msg);
      pushToast({title: 'Sync deferred', detail: msg, tone: 'warning'});
    }
  }, [getAuthToken, isOnline, pushToast]);

  const switchAccount = useCallback(
    (accountId: string) => {
      setActiveAccountId(accountId);
      setData(loadAccountData(accountId));
      const profile = accounts.find((a) => a.id === accountId);
      pushToast({
        title: 'Switched workspace',
        detail: `Now viewing ${profile?.displayName ?? accountId}.`,
        tone: 'accent',
      });
    },
    [accounts, pushToast],
  );

  const createAccount = useCallback(
    (displayName: string) => {
      if (!displayName.trim()) return;
      const slug = `acct_${displayName.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 16)}_${Date.now().toString(36).slice(-3)}`;
      const profile: AccountProfile = {
        id: slug,
        displayName: displayName.trim(),
        role: 'Separate Workspace',
        isGuest: false,
        createdAt: new Date().toISOString(),
      };
      setAccounts((prev) => [...prev, profile]);
      setActiveAccountId(slug);
      setData(loadAccountData(slug));
      pushToast({title: 'Workspace created', detail: `${profile.displayName} starts completely fresh.`, tone: 'success'});
    },
    [pushToast],
  );

  const migrateGuestToActive = useCallback(() => {
    if (activeAccountId === 'guest_local') return;
    const guest = loadAccountData('guest_local');
    setData((prev) => {
      const existingTaskIds = new Set(prev.tasks.map((t) => t.id));
      const mergedTasks = [...prev.tasks, ...guest.tasks.filter((t) => !existingTaskIds.has(t.id))];
      return {
        ...prev,
        tasks: mergedTasks,
        universalEvents: [
          makeUniversalEvent(
            prev.accountId,
            'guestMigrationCompleted',
            'system',
            prev.accountId,
            `Copied local guest items into "${prev.accountId}"`,
            `ue_${prev.accountId}_guest_mig_${Date.now()}`,
          ),
          ...prev.universalEvents,
        ],
      };
    });
    pushToast({title: 'Local items merged', detail: 'Copied cleanly without duplicates.', tone: 'success'});
  }, [activeAccountId, pushToast]);

  const exportSnapshotJson = useCallback(() => JSON.stringify(dataRef.current, null, 2), []);

  const importSnapshotJson = useCallback(
    (jsonStr: string): boolean => {
      try {
        const parsed = JSON.parse(jsonStr) as
          | LivoxyAccountData
          | {data?: LivoxyAccountData; preferences?: Partial<AppPreferences>};
        const candidateData =
          parsed && 'data' in parsed && parsed.data ? parsed.data : (parsed as LivoxyAccountData);
        if (!candidateData || !Array.isArray(candidateData.tasks) || !Array.isArray(candidateData.habits)) {
          return false;
        }
        setData({...candidateData, accountId: activeAccountId});
        if (parsed && 'preferences' in parsed && parsed.preferences) {
          setPreferences((prev) => ({...prev, ...parsed.preferences}));
        }
        pushToast({title: 'Backup restored', detail: 'Your workspace has been recovered.', tone: 'success'});
        return true;
      } catch {
        return false;
      }
    },
    [activeAccountId, pushToast],
  );

  const exportWorkspaceBackup = useCallback(async (): Promise<string> => {
    const token = await getAuthToken();
    if (token && isOnline) {
      try {
        const res = await fetch('/api/workspace/export', {
          headers: {Authorization: `Bearer ${token}`},
        });
        if (res.ok) {
          const json = await res.json();
          return JSON.stringify(json, null, 2);
        }
      } catch {
        // fallback to local bundle
      }
    }
    return JSON.stringify(
      {
        product: 'LIVOXY',
        backupVersion: 2,
        exportedAt: new Date().toISOString(),
        data: dataRef.current,
        preferences: preferencesRef.current,
      },
      null,
      2,
    );
  }, [getAuthToken, isOnline]);

  const restoreWorkspaceBackup = useCallback(
    async (jsonStr: string): Promise<boolean> => {
      try {
        const parsed = JSON.parse(jsonStr) as
          | LivoxyAccountData
          | {data?: LivoxyAccountData; preferences?: Partial<AppPreferences>};
        const candidateData =
          parsed && 'data' in parsed && parsed.data ? parsed.data : (parsed as LivoxyAccountData);
        if (!candidateData || !Array.isArray(candidateData.tasks) || !Array.isArray(candidateData.habits)) {
          return false;
        }
        const incomingPrefs =
          parsed && 'preferences' in parsed && parsed.preferences ? parsed.preferences : undefined;
        const normalizedData: LivoxyAccountData = {...candidateData, accountId: activeAccountId};
        setData(normalizedData);
        if (incomingPrefs) {
          setPreferences((prev) => ({...prev, ...incomingPrefs}));
        }

        const token = await getAuthToken();
        if (token && isOnline) {
          const res = await fetch('/api/workspace/restore', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              data: normalizedData,
              preferences: incomingPrefs ?? preferencesRef.current,
            }),
          });
          if (res.ok) {
            const restored = (await res.json()) as {revision?: number};
            if (typeof restored.revision === 'number') {
              workspaceRevisionRef.current = restored.revision;
            }
          }
        }
        pushToast({title: 'Backup restored', detail: 'Your workspace is ready.', tone: 'success'});
        return true;
      } catch {
        return false;
      }
    },
    [activeAccountId, getAuthToken, isOnline, pushToast],
  );

  const loadSampleWorkspace = useCallback(() => {
    const sample = createSampleAccountData(activeAccountId);
    setData(sample);
    pushToast({
      title: 'Sample workspace loaded',
      detail: 'Explore example tasks, habits, and goals. Reset anytime in Settings.',
      tone: 'accent',
    });
  }, [activeAccountId, pushToast]);

  const resetCurrentAccount = useCallback(() => {
    const fresh = createSeedAccountData(activeAccountId);
    setData(fresh);
    setPreferences((prev) => ({...prev, onboardingDismissed: false, onboardingVibePicked: false}));
    pushToast({title: 'Workspace cleared', detail: 'Started fresh with an empty slate.', tone: 'warning'});
  }, [activeAccountId, pushToast]);

  const pendingCount = useMemo(
    () =>
      data.universalEvents.filter((e) => e.syncStatus === 'pending').length +
      data.economyEvents.filter((e) => e.syncStatus === 'pending').length,
    [data.economyEvents, data.universalEvents],
  );

  const syncState: SyncSummaryState = useMemo(
    () => ({status: syncStatus, lastError: syncError, pendingCount}),
    [pendingCount, syncError, syncStatus],
  );

  const value: LivoxyContextValue = {
    activeRoute,
    setActiveRoute,
    accounts,
    activeAccount,
    authUser,
    authReady,
    authLoading,
    authScreenOpen,
    openLoginScreen,
    closeLoginScreen,
    continueOfflineGuest,
    signInWithGoogle,
    signInWithEmailPassword,
    signUpWithEmailPassword,
    sendPasswordReset,
    signOutAccount,
    getAuthToken,
    aiQuota,
    setAiQuota,
    refreshAiQuota,
    data,
    preferences,
    effectiveThemeMode,
    updatePreferences,
    applyFocusMode,
    isOnline,
    syncState,
    backendHealth,
    toasts,
    dismissToast,
    pushToast,
    levelUpTo,
    dismissLevelUp: () => setLevelUpTo(null),
    commandPaletteOpen,
    setCommandPaletteOpen,
    commandPaletteFocusNonce,
    openAndFocusSearch,
    quickAddOpen,
    setQuickAddOpen,
    zenFocusOpen,
    setZenFocusOpen,
    controlCenterOpen,
    setControlCenterOpen,
    ritualModal,
    setRitualModal,
    tasksViewMode,
    setTasksViewMode,
    toggleSoundscape,
    aiLoading,
    addTask,
    toggleTask,
    rescheduleTask,
    scheduleTaskBlock,
    pinPriorityTasks,
    rolloverUnfinishedTasks,
    deleteTask,
    reorderTasks,
    addHabit,
    toggleHabitToday,
    deleteHabit,
    reorderHabits,
    addGoal,
    toggleMilestone,
    addMilestone,
    deleteGoal,
    addStudySubject,
    addStudyChapter,
    cycleChapterStatus,
    startStudyTimer,
    togglePauseStudyTimer,
    completeStudyTimer,
    cancelStudyTimer,
    logPracticeSession,
    startWorkoutDay,
    setWorkoutExerciseIndex,
    logWorkoutSet,
    startWorkoutRest,
    clearWorkoutRest,
    completeWorkout,
    abandonWorkout,
    addCustomWorkout,
    loadStarterFitnessSplit,
    logHydration,
    logMood,
    purchaseReward,
    equipTitle,
    equipBadge,
    useStreakSaver,
    generatePlanPreview,
    adoptPlan,
    acceptRecommendation,
    dismissRecommendation,
    sendAiMessage,
    appendVoiceTranscript,
    approveAiAction,
    approveAllAiActions,
    rejectAiAction,
    clearAiChat,
    addAiMemory,
    deleteAiMemory,
    forgetAllAiMemories,
    syncConflict,
    resolveSyncConflict,
    fetchAnalyticsSummary,
    searchWorkspaceServer,
    fetchActivityPage,
    toggleLegalChecklistStatus,
    syncNow,
    switchAccount,
    createAccount,
    migrateGuestToActive,
    exportSnapshotJson,
    importSnapshotJson,
    exportWorkspaceBackup,
    restoreWorkspaceBackup,
    loadSampleWorkspace,
    resetCurrentAccount,
  };

  return <LivoxyContext.Provider value={value}>{children}</LivoxyContext.Provider>;
};

export function useLivoxy(): LivoxyContextValue {
  const ctx = useContext(LivoxyContext);
  if (!ctx) throw new Error('useLivoxy must be used inside LivoxyProvider');
  return ctx;
}
