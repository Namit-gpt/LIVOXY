import {z} from 'zod';

const privacyLevelSchema = z.enum(['standard', 'privateSensitive', 'neverAi']).default('standard');
const taskCategorySchema = z
  .enum(['Work', 'Study', 'Fitness', 'Personal', 'Life', 'Goals'])
  .default('Personal');
const taskPrioritySchema = z.enum(['urgent', 'high', 'medium', 'low']).default('medium');

export const taskItemSchema = z.object({
  id: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(240),
  notes: z.string().max(2000).optional(),
  category: taskCategorySchema,
  priority: taskPrioritySchema,
  dueDate: z.string().trim().min(4).max(32),
  estimatedMinutes: z.number().min(5).max(480).default(25),
  completed: z.boolean().default(false),
  completedAt: z.string().max(64).optional(),
  goalId: z.string().max(120).optional(),
  privacyLevel: privacyLevelSchema,
  createdAt: z.string().max(64).optional(),
  scheduledStartMinute: z.number().min(0).max(1439).optional(),
  pinnedDate: z.string().max(32).optional(),
});

export const upsertTaskBodySchema = z.object({
  task: taskItemSchema,
  sortOrder: z.number().int().min(0).max(5000).optional(),
});

export const habitItemSchema = z.object({
  id: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(180),
  category: taskCategorySchema,
  frequency: z.enum(['daily', 'weekdays', '3x_week']).default('daily'),
  targetTime: z.string().max(32).optional(),
  streak: z.number().int().min(0).max(10000).default(0),
  bestStreak: z.number().int().min(0).max(10000).default(0),
  completedDates: z.array(z.string().max(32)).max(400).default([]),
  privacyLevel: privacyLevelSchema,
  createdAt: z.string().max(64).optional(),
});

export const upsertHabitBodySchema = z.object({
  habit: habitItemSchema,
  sortOrder: z.number().int().min(0).max(5000).optional(),
});

export const milestoneSchema = z.object({
  id: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(200),
  completed: z.boolean().default(false),
  completedAt: z.string().max(64).optional(),
});

export const goalItemSchema = z.object({
  id: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(1500).default(''),
  category: taskCategorySchema.default('Goals'),
  targetDate: z.string().trim().min(4).max(32),
  status: z.enum(['active', 'completed', 'archived']).default('active'),
  milestones: z.array(milestoneSchema).max(60).default([]),
  privacyLevel: privacyLevelSchema,
  createdAt: z.string().max(64).optional(),
});

export const upsertGoalBodySchema = z.object({
  goal: goalItemSchema,
});

export const memoryRecordSchema = z.object({
  id: z.string().trim().min(1).max(120),
  content: z.string().trim().min(1).max(600),
  category: z.enum(['Preference', 'Constraint', 'Goal', 'Routine']).default('Preference'),
  durable: z.boolean().default(true),
  privacyLevel: privacyLevelSchema,
  createdAt: z.string().max(64).optional(),
});

export const upsertMemoryBodySchema = z.object({
  memory: memoryRecordSchema,
});

export const studySessionSchema = z.object({
  id: z.string().trim().min(1).max(120),
  subjectId: z.string().trim().min(1).max(120),
  subjectName: z.string().trim().min(1).max(160),
  durationMinutes: z.number().int().min(1).max(600),
  sessionType: z.enum(['focus', 'practice', 'revision']).default('focus'),
  scorePercent: z.number().int().min(0).max(100).optional(),
  completedAt: z.string().trim().min(4).max(64),
});

export const createStudySessionBodySchema = z.object({
  session: studySessionSchema,
});

export const personalRecordSchema = z.object({
  id: z.string().trim().min(1).max(120),
  exerciseName: z.string().trim().min(1).max(160),
  weightKg: z.number().min(0).max(2000),
  reps: z.number().int().min(1).max(500),
  estimated1RmKg: z.number().min(0).max(3000),
  achievedAt: z.string().trim().min(4).max(64),
});

export const workoutLogSchema = z.object({
  id: z.string().trim().min(1).max(120),
  dayNumber: z.number().int().min(1).max(31).default(1),
  title: z.string().trim().min(1).max(180),
  durationSeconds: z.number().int().min(0).max(86400).default(0),
  totalWorkingSets: z.number().int().min(0).max(500).default(0),
  totalVolumeKg: z.number().min(0).max(1_000_000).default(0),
  prsAchieved: z.number().int().min(0).max(100).default(0),
  feedback: z.enum(['easy', 'optimal', 'hard']).default('optimal'),
  completedAt: z.string().trim().min(4).max(64),
});

export const createWorkoutBodySchema = z.object({
  workout: workoutLogSchema,
  newPrs: z.array(personalRecordSchema).max(30).optional(),
});

export const hydrationEntrySchema = z.object({
  id: z.string().trim().min(1).max(120),
  amountMl: z.number().int().min(10).max(5000),
  date: z.string().trim().min(4).max(32),
  loggedAt: z.string().trim().min(4).max(64),
});

export const createHydrationBodySchema = z.object({
  entry: hydrationEntrySchema,
});

export const moodEntrySchema = z.object({
  id: z.string().trim().min(1).max(120),
  date: z.string().trim().min(4).max(32),
  score: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  label: z.enum(['Drained', 'Low', 'Steady', 'Energized', 'Peak']),
  energy: z.number().int().min(1).max(10),
  note: z.string().max(1000).default(''),
  privacyLevel: privacyLevelSchema.default('privateSensitive'),
  loggedAt: z.string().trim().min(4).max(64),
});

export const createMoodBodySchema = z.object({
  entry: moodEntrySchema,
});

export const workspaceSyncBodySchema = z.object({
  data: z.record(z.string(), z.unknown()),
  preferences: z.record(z.string(), z.unknown()),
  baseRevision: z.number().int().min(0).optional(),
  force: z.boolean().optional(),
});

export const workspaceRestoreBodySchema = z.object({
  data: z.record(z.string(), z.unknown()),
  preferences: z.record(z.string(), z.unknown()).optional(),
});

export const syncPushBodySchema = z.object({
  universalEvents: z
    .array(
      z.object({
        id: z.string().min(1).max(140),
        eventType: z.string().min(1).max(100),
        aggregateType: z.string().min(1).max(40),
        aggregateId: z.string().min(1).max(140),
        occurredAt: z.string().min(4).max(64),
        idempotencyKey: z.string().min(1).max(200),
        privacyLevel: z.string().max(40).optional(),
        summary: z.string().max(600),
        payload: z.record(z.string(), z.unknown()).optional(),
      }),
    )
    .max(200)
    .default([]),
  economyEvents: z
    .array(
      z.object({
        id: z.string().min(1).max(140),
        eventType: z.string().min(1).max(100),
        domain: z.string().min(1).max(40),
        deltaXp: z.number().min(-10000).max(10000),
        deltaCoins: z.number().min(-100000).max(100000),
        referenceId: z.string().min(1).max(140),
        idempotencyKey: z.string().min(1).max(200),
        occurredAt: z.string().min(4).max(64),
      }),
    )
    .max(200)
    .default([]),
});

export const replanBodySchema = z.object({
  availableMinutes: z.coerce.number().min(20).max(720).default(90),
  startHour: z.coerce.number().int().min(0).max(23).default(9),
  startMinute: z.coerce.number().int().min(0).max(59).default(0),
  tasks: z
    .array(
      z.object({
        id: z.string().min(1).max(120),
        title: z.string().min(1).max(240),
        priority: taskPrioritySchema,
        estimatedMinutes: z.coerce.number().min(5).max(480).default(25),
        category: z.string().max(40).default('Personal'),
        dueDate: z.string().max(32).default('2099-01-01'),
      }),
    )
    .max(200)
    .default([]),
});

export const aiChatBodySchema = z.object({
  message: z.string().trim().min(1, 'Message is required.').max(6000),
  minimizedContext: z.string().max(8000).default(''),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(4000),
      }),
    )
    .max(30)
    .default([]),
  readOnlyMode: z.boolean().default(false),
  capabilities: z.record(z.string(), z.unknown()).default({}),
  modelTier: z.enum(['fast', 'balanced', 'deep']).default('balanced'),
  persona: z.enum(['strategist', 'analyst', 'study_coach', 'wellness']).default('strategist'),
  useWebSearch: z.boolean().default(false),
});

export const dailyInsightBodySchema = z.object({
  userName: z.string().trim().min(1).max(80).default('Member'),
  timeOfDay: z.enum(['morning', 'afternoon', 'evening']).default('morning'),
  date: z.string().trim().min(4).max(32),
  overallBalancePct: z.number().min(0).max(100),
  level: z.number().int().min(1).max(1000).default(1),
  dailyXpEarned: z.number().min(0).max(100000).default(0),
  dailyXpCap: z.number().min(1).max(100000).default(500),
  studyMinutesToday: z.number().min(0).max(1440).default(0),
  activeGoalsCount: z.number().int().min(0).max(500).default(0),
  domains: z.object({
    tasks: z.object({
      score: z.number().min(0).max(100),
      completedToday: z.number().int().min(0).max(5000),
      openDueTodayOrOverdue: z.number().int().min(0).max(5000),
      overdueCount: z.number().int().min(0).max(5000),
      totalOpen: z.number().int().min(0).max(5000),
      executionXp: z.number().min(0).max(10_000_000),
      nextPriorityTitle: z.string().trim().max(120).optional(),
    }),
    habits: z.object({
      score: z.number().min(0).max(100),
      completedToday: z.number().int().min(0).max(500),
      totalHabits: z.number().int().min(0).max(500),
      bestActiveStreak: z.number().int().min(0).max(10000),
      disciplineXp: z.number().min(0).max(10_000_000),
      streakSavers: z.number().int().min(0).max(1000).default(0),
    }),
    fitness: z.object({
      score: z.number().min(0).max(100),
      workoutsLast7d: z.number().int().min(0).max(100),
      weeklyTarget: z.number().int().min(1).max(14),
      weeklyVolumeKg: z.number().min(0).max(10_000_000),
      personalRecordsCount: z.number().int().min(0).max(5000),
      workoutInProgress: z.boolean().default(false),
      vitalityXp: z.number().min(0).max(10_000_000),
    }),
    health: z.object({
      score: z.number().min(0).max(100),
      todayHydrationMl: z.number().min(0).max(30000),
      hydrationTargetMl: z.number().min(500).max(20000),
      todayMoodLabel: z.string().trim().max(40).optional(),
      todayMoodEnergy: z.number().min(1).max(10).optional(),
      latestMoodLabel: z.string().trim().max(40).optional(),
    }),
  }),
});

export const analyticsQuerySchema = z.object({
  period: z.enum(['daily', 'weekly', 'monthly']).default('weekly'),
});

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1).max(120),
  scope: z.enum(['all', 'tasks', 'habits', 'goals', 'memories', 'activity', 'chat']).default('all'),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(500).default(0),
});

export const activityQuerySchema = z.object({
  type: z
    .enum(['all', 'task', 'habit', 'goal', 'study', 'fitness', 'health', 'economy', 'ai', 'plan', 'system'])
    .default('all'),
  q: z.string().trim().max(120).optional().default(''),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  offset: z.coerce.number().int().min(0).max(2000).default(0),
});

/**
 * Validates that external citation URIs strictly use safe http: or https: schemes.
 */
export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatZodError(error: z.ZodError): string {
  const first = error.issues[0];
  if (!first) return 'Invalid request payload.';
  const pathStr = first.path.length > 0 ? `${first.path.join('.')}: ` : '';
  return `${pathStr}${first.message}`;
}
