export type RouteId =
  | 'home'
  | 'tasks'
  | 'habits'
  | 'goals'
  | 'study'
  | 'fitness'
  | 'health'
  | 'economy'
  | 'analytics'
  | 'ai'
  | 'proactive'
  | 'activity'
  | 'governance'
  | 'tutorial'
  | 'settings';

export type ThemePreset = 'balance' | 'still' | 'ascend' | 'noir';
export type ThemeMode = 'light' | 'dark';
export type AutoThemeMode = 'manual' | 'system' | 'schedule';
export type GlassStyle = 'liquid' | 'tinted' | 'solid';
export type SurfaceRadiusStyle = 'soft' | 'crisp' | 'sculpted';
export type MotionProfile = 'fluid' | 'snappy' | 'calm' | 'reduced';
export type AccentTintId =
  | 'default'
  | 'cobalt'
  | 'teal'
  | 'emerald'
  | 'amber'
  | 'coral'
  | 'amethyst'
  | 'slate';
export type FocusModeId = 'none' | 'deep_work' | 'study' | 'training' | 'wind_down';

export type ResolvedSoundscapeId =
  | 'alpine_breeze'
  | 'soft_rain'
  | 'ocean_tide'
  | 'cedar_stream'
  | 'hearth_fire'
  | 'forest_dawn'
  | 'coffeehouse'
  | 'brown_focus'
  | 'binaural_alpha'
  | 'nocturnal_drone'
  | 'celestial_chimes';

export type SoundscapeId = 'match_theme' | ResolvedSoundscapeId;

export type ResolvedBackdropMoodId =
  | 'alpine_caustics'
  | 'jade_ripples'
  | 'golden_rays'
  | 'obsidian_contours'
  | 'rain_glass'
  | 'aurora_drift'
  | 'ember_glow'
  | 'starfield_nebula';

export type BackdropMoodId = 'match_theme' | ResolvedBackdropMoodId;

export type PrivacyLevel = 'standard' | 'privateSensitive' | 'neverAi';
export type SyncStatus = 'pending' | 'synced' | 'failed';
export type RiskLevel = 'R0' | 'R1' | 'R2' | 'R3' | 'R4';
export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';
export type TaskCategory = 'Work' | 'Study' | 'Fitness' | 'Personal' | 'Life' | 'Goals';
export type XpDomain = 'execution' | 'discipline' | 'intellect' | 'vitality';

export interface TaskItem {
  id: string;
  title: string;
  notes?: string;
  category: TaskCategory;
  priority: TaskPriority;
  dueDate: string; // YYYY-MM-DD
  estimatedMinutes: number;
  completed: boolean;
  completedAt?: string;
  goalId?: string;
  privacyLevel: PrivacyLevel;
  createdAt: string;
  scheduledStartMinute?: number; // Minutes from midnight (e.g. 540 = 09:00) for Day Timeline
  pinnedDate?: string; // YYYY-MM-DD when pinned in Morning Brief
}

export interface HabitItem {
  id: string;
  title: string;
  category: TaskCategory;
  frequency: 'daily' | 'weekdays' | '3x_week';
  targetTime?: string;
  streak: number;
  bestStreak: number;
  completedDates: string[]; // YYYY-MM-DD[]
  privacyLevel: PrivacyLevel;
  createdAt: string;
}

export interface MilestoneItem {
  id: string;
  title: string;
  completed: boolean;
  completedAt?: string;
}

export interface GoalItem {
  id: string;
  title: string;
  description: string;
  category: TaskCategory;
  targetDate: string;
  status: 'active' | 'completed' | 'archived';
  milestones: MilestoneItem[];
  privacyLevel: PrivacyLevel;
  createdAt: string;
}

export interface StudyChapter {
  id: string;
  title: string;
  status: 'not_started' | 'in_progress' | 'revised' | 'mastered';
  confidence: number; // 1-5
}

export interface StudySubject {
  id: string;
  name: string;
  examOrGoal: string;
  targetMinutesPerWeek: number;
  chapters: StudyChapter[];
}

export interface StudySession {
  id: string;
  subjectId: string;
  subjectName: string;
  durationMinutes: number;
  sessionType: 'focus' | 'practice' | 'revision';
  scorePercent?: number;
  completedAt: string;
}

export interface ActiveStudyTimer {
  subjectId: string;
  subjectName: string;
  targetMinutes: number;
  startedAt: number; // epoch ms for reload-safe reconciliation
  accumulatedSeconds: number;
  isRunning: boolean;
}

export interface ExerciseTemplate {
  id: string;
  name: string;
  muscleGroup: string;
  targetSets: number;
  targetReps: number;
  suggestedWeightKg: number;
  restSeconds: number;
}

export interface WorkoutPlanDay {
  dayNumber: number;
  title: string;
  focus: string;
  estimatedMinutes: number;
  exercises: ExerciseTemplate[];
}

export interface LoggedSet {
  setNumber: number;
  weightKg: number;
  reps: number;
  rpe: number; // 6-10
  isPr: boolean;
  completedAt: string;
}

export interface ActiveWorkoutState {
  sessionId: string;
  dayNumber: number;
  title: string;
  startedAt: number;
  currentExerciseIndex: number;
  exercises: ExerciseTemplate[];
  loggedSets: Record<string, LoggedSet[]>; // exerciseId -> sets
  restEndsAt: number | null;
}

export interface CompletedWorkout {
  id: string;
  dayNumber: number;
  title: string;
  durationSeconds: number;
  totalWorkingSets: number;
  totalVolumeKg: number;
  prsAchieved: number;
  feedback: 'easy' | 'optimal' | 'hard';
  completedAt: string;
}

export interface PersonalRecord {
  id: string;
  exerciseName: string;
  weightKg: number;
  reps: number;
  estimated1RmKg: number;
  achievedAt: string;
}

export interface HydrationEntry {
  id: string;
  amountMl: number;
  date: string; // YYYY-MM-DD
  loggedAt: string;
}

export interface MoodEntry {
  id: string;
  date: string;
  score: 1 | 2 | 3 | 4 | 5;
  label: 'Drained' | 'Low' | 'Steady' | 'Energized' | 'Peak';
  energy: number; // 1-10
  note: string;
  privacyLevel: PrivacyLevel; // Defaults to privateSensitive (I17)
  loggedAt: string;
}

export interface QuadDomainXp {
  execution: number;
  discipline: number;
  intellect: number;
  vitality: number;
}

export interface ProgressionState {
  domains: QuadDomainXp;
  totalXp: number;
  level: number;
  prestigeRank: string;
  dailyXpEarned: number;
  dailyXpCap: number;
  lastXpDate: string;
}

export type RewardCategory = 'Protection' | 'Boosters' | 'Identity' | 'Ambience';

export type RewardEffectType =
  | 'streak_saver'
  | 'weekend_freeze'
  | 'xp_boost_24h'
  | 'rest_day_pass'
  | 'title'
  | 'badge'
  | 'soundscape'
  | 'backdrop';

export interface RewardItem {
  id: string;
  title: string;
  description: string;
  costCoins: number;
  category: RewardCategory;
  effectType?: RewardEffectType;
  effectValue?: string | number;
  repeatable?: boolean;
  purchasedCount: number;
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  unlockedAt?: string;
  rewardCoins: number;
}

export interface EconomyState {
  coins: number;
  streakSavers: number;
  rewards: RewardItem[];
  achievements: AchievementItem[];
  xpBoostUntil?: string | null;
  restDayPassDate?: string | null;
  unlockedRewardIds?: string[];
  equippedTitle?: string | null;
  equippedBadge?: string | null;
}

export interface EconomyEvent {
  id: string;
  accountId: string;
  eventType:
    | 'rewardGranted'
    | 'rewardPurchased'
    | 'streakSaverConsumed'
    | 'achievementUnlocked'
    | 'xpAdjusted';
  domain: XpDomain | 'economy';
  deltaXp: number;
  deltaCoins: number;
  referenceId: string;
  idempotencyKey: string;
  occurredAt: string;
  syncStatus: SyncStatus;
}

export interface UniversalEvent {
  id: string;
  accountId: string;
  eventType: string;
  aggregateType:
    | 'task'
    | 'habit'
    | 'goal'
    | 'study'
    | 'fitness'
    | 'health'
    | 'economy'
    | 'ai'
    | 'plan'
    | 'system';
  aggregateId: string;
  occurredAt: string;
  causationId?: string;
  idempotencyKey: string;
  privacyLevel: PrivacyLevel;
  summary: string;
  syncStatus: SyncStatus;
}

export interface DecisionExplanation {
  title: string;
  objective: string;
  evidence: string[];
  factors: string[];
  confidence: number;
}

export interface PlanSlot {
  taskId: string;
  title: string;
  category: string;
  priority: string;
  startLabel: string;
  endLabel: string;
  durationMinutes: number;
}

export interface PersonalPlan {
  id: string;
  generatedAt: string;
  totalCapacityMinutes: number;
  allocatedMinutes: number;
  bufferMinutes: number;
  reserveRatio: number;
  meetsReserveInvariant: boolean;
  slots: PlanSlot[];
  deferredCount: number;
  isAdopted: boolean; // Invariant I19: user sovereignty gate
  adoptedAt?: string;
  explanation: DecisionExplanation;
}

export interface ProactiveRecommendation {
  id: string;
  title: string;
  summary: string;
  category: 'Workload' | 'Streak' | 'Recovery' | 'Study' | 'Fitness';
  priority: 'high' | 'medium' | 'low';
  status: 'active' | 'accepted' | 'dismissed';
  cooldownUntil?: string;
  suggestedActionType?: AIProposedAction['actionType'];
  suggestedPayload?: Record<string, unknown>;
  explanation: DecisionExplanation;
}

export interface AIProposedAction {
  proposalId: string;
  actionType:
    | 'create_task'
    | 'complete_task'
    | 'reschedule_task'
    | 'delete_task'
    | 'create_habit'
    | 'log_habit'
    | 'delete_habit'
    | 'log_hydration'
    | 'log_mood'
    | 'create_goal'
    | 'toggle_goal_milestone'
    | 'start_focus'
    | 'pause_focus'
    | 'end_focus'
    | 'start_workout'
    | 'navigate'
    | 'set_theme'
    | 'set_focus_mode'
    | 'set_soundscape'
    | 'open_ritual'
    | 'open_control_center'
    | 'open_zen_focus'
    | 'update_ai_settings'
    | 'save_memory'
    | 'apply_replan';
  title: string;
  rationale: string;
  riskLevel: RiskLevel;
  payload: Record<string, unknown>;
  payloadFingerprint: string;
  idempotencyKey: string;
  status: 'pending' | 'applied' | 'rejected' | 'refused';
  statusNote?: string;
  autoApplied?: boolean;
}

export type AIActionProposal = AIProposedAction;

export interface AIActionLedgerEntry {
  id: string;
  accountId: string;
  proposalId: string;
  actionType: string;
  payloadFingerprint: string;
  idempotencyKey: string;
  status: 'applied' | 'rejected' | 'refused';
  recordedAt: string;
}

export interface AICitation {
  title: string;
  uri: string;
}

export type AIModelTier = 'fast' | 'balanced' | 'deep';
export type AIPersonaId = 'strategist' | 'analyst' | 'study_coach' | 'wellness';

export interface AIQuotaStatus {
  usageDate: string;
  standardChatsUsed: number;
  standardChatsLimit: number;
  deepChatsUsed: number;
  deepChatsLimit: number;
  webSearchesUsed: number;
  webSearchesLimit: number;
  voiceSecondsUsed: number;
  voiceSecondsLimit: number;
  resetAtIso: string;
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  provenance?: 'Fact' | 'Inference' | 'Suggestion';
  source?: 'gemini_cloud' | 'local_deterministic' | 'system_error';
  model?: string;
  contextWordCount?: number;
  confidence?: number;
  citations?: AICitation[];
  proposedActions?: AIProposedAction[];
  reasoningSteps?: string[];
  followUps?: string[];
}

export interface AIMemoryRecord {
  id: string;
  content: string;
  category: 'Preference' | 'Constraint' | 'Goal' | 'Routine';
  durable: boolean;
  privacyLevel: PrivacyLevel;
  createdAt: string;
}

export interface AICapabilityPolicy {
  readOnlyMode: boolean;
  allowTaskMutations: boolean;
  allowHabitMutations: boolean;
  allowHydrationMutations: boolean;
  allowPlanningAdoption: boolean;
  allowMemoryWrites: boolean;
}

export interface LegalChecklistItem {
  id: string;
  category: string;
  actionItem: string;
  status: 'PENDING' | 'READY' | 'OPTIONAL' | 'COMPLETED';
  owner: string;
  reference: string;
}

export interface AccountProfile {
  id: string;
  displayName: string;
  role: string;
  isGuest: boolean;
  createdAt: string;
}

export type DashboardWidgetId =
  | 'tasks'
  | 'habits'
  | 'radar'
  | 'daily_insight'
  | 'timeline'
  | 'goals'
  | 'overview'
  | 'insights'
  | 'heatmap';

export interface DashboardWidgetConfig {
  id: DashboardWidgetId;
  visible: boolean;
  span: 'standard' | 'wide';
}

export interface FocusRestoreSnapshot {
  preset: ThemePreset;
  themeMode: ThemeMode;
  autoThemeMode: AutoThemeMode;
  backdropMood: BackdropMoodId;
  soundscapeId: SoundscapeId;
  soundscapeEnabled: boolean;
  glassStyle: GlassStyle;
  density: 'comfortable' | 'compact';
}

export interface AppPreferences {
  preset: ThemePreset;
  themeMode: ThemeMode;
  autoThemeMode?: AutoThemeMode;
  oledDark?: boolean;
  glassStyle?: GlassStyle;
  glassDepth?: number; // 0.35..1
  surfaceRadius?: SurfaceRadiusStyle;
  motionProfile?: MotionProfile;
  accentTint?: AccentTintId;
  focusMode?: FocusModeId;
  focusRestoreSnapshot?: FocusRestoreSnapshot | null;
  density: 'comfortable' | 'compact';
  minimalAppearance: boolean;
  orbitEnabled: boolean;
  sidebarCollapsed: boolean;
  aiEngineMode: 'gemini' | 'local';
  aiPersona?: AIPersonaId;
  aiModelTier?: AIModelTier;
  aiAutoApplyUiControls?: boolean;
  aiAutoApplyLowRisk?: boolean;
  aiUseWebSearch?: boolean;
  hydrationTargetMl: number;
  dailyCapacityMinutes: number;
  quietHoursStart: string; // "22:30"
  quietHoursEnd: string; // "06:30"
  hapticsVisualEnabled: boolean;
  soundEffectsEnabled: boolean;
  soundscapeEnabled: boolean;
  soundscapeId: SoundscapeId;
  backdropMood: BackdropMoodId;
  soundscapeVolume: number; // 0..1
  dashboardLayout: DashboardWidgetConfig[];
  onboardingDismissed?: boolean;
  onboardingVibePicked?: boolean;
  lastMorningBriefDate?: string;
  lastEveningReviewDate?: string;
  aiPolicy: AICapabilityPolicy;
}

export interface LivoxyAccountData {
  accountId: string;
  tasks: TaskItem[];
  habits: HabitItem[];
  goals: GoalItem[];
  studySubjects: StudySubject[];
  studySessions: StudySession[];
  activeStudyTimer: ActiveStudyTimer | null;
  fitnessProgram: WorkoutPlanDay[];
  currentProgramDay: number;
  activeWorkout: ActiveWorkoutState | null;
  completedWorkouts: CompletedWorkout[];
  personalRecords: PersonalRecord[];
  hydrationLogs: HydrationEntry[];
  moodEntries: MoodEntry[];
  progression: ProgressionState;
  economy: EconomyState;
  economyEvents: EconomyEvent[];
  universalEvents: UniversalEvent[];
  aiMessages: AIMessage[];
  aiActionLedger: AIActionLedgerEntry[];
  aiMemories: AIMemoryRecord[];
  activePlan: PersonalPlan | null;
  proactiveRecommendations: ProactiveRecommendation[];
  legalChecklist: LegalChecklistItem[];
  lastSyncedAt: string | null;
}

export interface ToastNotice {
  id: string;
  title: string;
  detail?: string;
  tone: 'accent' | 'success' | 'warning' | 'danger';
  undoAction?: () => void;
}

export interface ServerAnalyticsSummary {
  period: 'daily' | 'weekly' | 'monthly';
  windowStartIso: string;
  tasksTotal: number;
  tasksCompleted: number;
  tasksCompletedInPeriod: number;
  habitsCount: number;
  habitsCompletedToday: number;
  studyMinutesInPeriod: number;
  studySessionsInPeriod: number;
  workoutsInPeriod: number;
  workoutVolumeKgInPeriod: number;
  personalRecordsTotal: number;
  hydrationAvgDailyMl: number;
  hydrationTodayMl: number;
  moodAvgScore: number | null;
  moodAvgEnergy: number | null;
  xpEarnedInPeriod: number;
  coinsEarnedInPeriod: number;
  domainXpBreakdown: Record<XpDomain, number>;
  dailyTrend: Array<{
    date: string;
    tasksCompleted: number;
    studyMinutes: number;
    xpEarned: number;
  }>;
  generatedAt: string;
}

export interface WorkspaceSearchHit {
  id: string;
  kind: 'task' | 'habit' | 'goal' | 'memory' | 'activity' | 'chat';
  title: string;
  subtitle: string;
  route: RouteId;
  timestamp?: string;
  badge?: string;
}

export interface WorkspaceConflictState {
  detectedAt: string;
  localRevision: number;
  serverRevision: number;
  serverData: LivoxyAccountData;
  serverPreferences: Partial<AppPreferences>;
  conflictSummary: string;
  conflictingFields: string[];
}
