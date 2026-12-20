import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {WebSocketServer, type WebSocket} from 'ws';
import {z} from 'zod';
import {GoogleGenAI, Modality, ThinkingLevel, Type, type LiveServerMessage} from '@google/genai';
import {requireAuth, verifyIdTokenString, type AuthRequest} from './src/middleware/auth.ts';
import {aiChatLimiter, generalApiLimiter, syncWriteLimiter} from './src/middleware/rateLimit.ts';
import {isSqlConfigured} from './src/db/index.ts';
import {getTutorialChapterById} from './src/data/tutorialChapters.ts';
import {
  ALL_ALLOWED_ACTION_TYPES,
  LIVOXY_GEMINI_CAPABILITY_MANIFEST,
  isActionPermittedByPolicy,
  isActionTypeAllowed,
} from './src/engines/appCommandEngine.ts';
import {
  checkAndConsumeAiQuota,
  deleteUserGoal,
  deleteUserHabit,
  deleteUserMemory,
  deleteUserTask,
  exportFullWorkspace,
  getAnalyticsSummary,
  getOrCreateUser,
  getUserQuotaStatus,
  insertHydrationLog,
  insertMoodEntry,
  insertStudySession,
  insertWorkoutLog,
  listActivityPaginated,
  listHydrationLogs,
  listMoodEntries,
  listStudySessions,
  listUserGoals,
  listUserHabits,
  listUserMemories,
  listUserTasks,
  listWorkoutLogs,
  loadWorkspaceSnapshot,
  pullDbSyncEvents,
  pushDbSyncEvents,
  recordVoiceQuotaSeconds,
  restoreFullWorkspace,
  saveWorkspaceSnapshot,
  searchWorkspace,
  upsertUserGoal,
  upsertUserHabit,
  upsertUserMemory,
  upsertUserTask,
} from './src/db/repository.ts';
import {
  activityQuerySchema,
  aiChatBodySchema,
  analyticsQuerySchema,
  createHydrationBodySchema,
  createMoodBodySchema,
  createStudySessionBodySchema,
  createWorkoutBodySchema,
  dailyInsightBodySchema,
  formatZodError,
  isSafeHttpUrl,
  replanBodySchema,
  searchQuerySchema,
  syncPushBodySchema,
  upsertGoalBodySchema,
  upsertHabitBodySchema,
  upsertMemoryBodySchema,
  upsertTaskBodySchema,
  workspaceRestoreBodySchema,
  workspaceSyncBodySchema,
} from './src/validation/schemas.ts';
import type {
  AIMemoryRecord,
  AIModelTier,
  AIPersonaId,
  AppPreferences,
  CompletedWorkout,
  GoalItem,
  HabitItem,
  HydrationEntry,
  LivoxyAccountData,
  MoodEntry,
  PersonalRecord,
  StudySession,
  TaskItem,
} from './src/types/livoxy.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// ============================================================================
// Gemini Server-Side Client
// ============================================================================

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Audio transcription and TTS require v1beta (SDK 3.0+ defaults to v1).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const tutorialNarrationCache = new Map<string, Buffer>();
const MAX_TUTORIAL_CACHE_ENTRIES = 60;

const tutorialNarrateBodySchema = z.object({
  chapterId: z.string().trim().min(1).max(64),
  voice: z.enum(['Charon', 'Fenrir', 'Puck']).default('Charon'),
});

const PERSONA_INSTRUCTIONS: Record<AIPersonaId, string> = {
  strategist:
    'Role: Daily Strategist inside LIVOXY. Focus on calm prioritization, realistic time-blocking, and protecting at least a 10% recovery buffer.',
  analyst:
    'Role: Deep Analyst inside LIVOXY. Break down complex problems step by step, evaluate trade-offs clearly, and deliver structured, actionable recommendations.',
  study_coach:
    'Role: Study Coach inside LIVOXY. Apply spaced repetition, active recall, exam readiness planning, and focused study blocks.',
  wellness:
    'Role: Fitness & Wellness Advisor inside LIVOXY. Give evidence-based guidance on sustainable training, joint-safe exercise substitutes, hydration, sleep, and recovery.',
};

const VALID_VOICE_NAMES = new Set(['Zephyr', 'Kore', 'Puck', 'Charon', 'Fenrir']);

// ============================================================================
// Deterministic Whole-Life Capacity Replanner
// ============================================================================

interface ReplanTaskInput {
  id: string;
  title: string;
  priority: 'urgent' | 'high' | 'medium' | 'low';
  estimatedMinutes: number;
  category: string;
  dueDate: string;
}

interface ReplanSlot {
  taskId: string;
  title: string;
  category: string;
  priority: string;
  startLabel: string;
  endLabel: string;
  durationMinutes: number;
}

const PRIORITY_WEIGHT: Record<string, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

function computeDeterministicReplan(
  availableMinutes: number,
  tasksInput: ReplanTaskInput[],
  startHour = 9,
  startMinute = 0,
) {
  const safeTotal = Math.max(20, Math.min(720, Math.round(availableMinutes)));
  const mandatoryBufferMinutes = Math.max(5, Math.ceil(safeTotal * 0.1));
  const schedulableBudget = Math.max(10, safeTotal - mandatoryBufferMinutes);

  const sorted = [...tasksInput].sort((a, b) => {
    const pDiff = (PRIORITY_WEIGHT[b.priority] ?? 1) - (PRIORITY_WEIGHT[a.priority] ?? 1);
    if (pDiff !== 0) return pDiff;
    const dDiff = a.dueDate.localeCompare(b.dueDate);
    if (dDiff !== 0) return dDiff;
    const mDiff = a.estimatedMinutes - b.estimatedMinutes;
    if (mDiff !== 0) return mDiff;
    return a.id.localeCompare(b.id);
  });

  const slots: ReplanSlot[] = [];
  const deferred: ReplanTaskInput[] = [];
  let cursorMinutes = startHour * 60 + startMinute;
  let allocatedMinutes = 0;

  const formatClock = (totalMins: number) => {
    const wrapped = ((totalMins % 1440) + 1440) % 1440;
    const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
    const mm = String(wrapped % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  };

  for (const task of sorted) {
    const dur = Math.max(10, Math.min(180, Math.round(task.estimatedMinutes || 25)));
    if (allocatedMinutes + dur <= schedulableBudget) {
      const startLabel = formatClock(cursorMinutes);
      cursorMinutes += dur;
      const endLabel = formatClock(cursorMinutes);
      slots.push({
        taskId: task.id,
        title: task.title,
        category: task.category,
        priority: task.priority,
        startLabel,
        endLabel,
        durationMinutes: dur,
      });
      allocatedMinutes += dur;
    } else {
      deferred.push(task);
    }
  }

  const actualBufferMinutes = safeTotal - allocatedMinutes;
  const reserveRatio = Number((actualBufferMinutes / safeTotal).toFixed(4));

  return {
    totalCapacityMinutes: safeTotal,
    allocatedMinutes,
    bufferMinutes: actualBufferMinutes,
    reserveRatio,
    meetsReserveInvariant: reserveRatio >= 0.1,
    slots,
    deferredCount: deferred.length,
    deferredTitles: deferred.map((t) => t.title),
    explanation: {
      title: `Smart ${safeTotal}-minute Plan`,
      objective: `Fit your highest-priority work while protecting at least 10% (${mandatoryBufferMinutes} min) breathing room.`,
      evidence: [
        `Scheduled ${slots.length} priority block(s) totaling ${allocatedMinutes} min.`,
        `Protected ${actualBufferMinutes} min (${Math.round(reserveRatio * 100)}%) buffer so your day stays realistic.`,
        deferred.length > 0
          ? `Set aside ${deferred.length} lower-priority item(s) for later.`
          : 'Everything on your list fits comfortably inside your available time.',
      ],
      factors: ['Priority', 'Due Date', 'Duration Fit', '10% Breathing Room'],
      confidence: 0.96,
    },
  };
}

async function ensureAuthUserRow(req: AuthRequest) {
  const uid = req.user!.uid;
  await getOrCreateUser({
    uid,
    email: req.user!.email || `${uid}@livoxy.user`,
    displayName: req.user!.name || req.user!.email?.split('@')[0] || 'LIVOXY Member',
    photoUrl: req.user!.picture || null,
  });
  return uid;
}

// ============================================================================
// Express App + Node HTTP Server + Live Voice WebSocket Bridge
// ============================================================================

async function startServer() {
  const app = express();
  app.use(express.json({limit: '4mb'}));

  // Global sliding-window rate limiter on all API routes
  app.use('/api', generalApiLimiter);

  // Health & Diagnostics
  app.get('/api/health', (_req, res) => {
    const geminiConfigured = getGeminiClient() !== null;
    res.json({
      status: 'ok',
      product: 'LIVOXY',
      version: '2.2.0',
      schemaVersion: 20,
      geminiConfigured,
      sqlConfigured: isSqlConfigured(),
      timestamp: new Date().toISOString(),
    });
  });

  // ==========================================================================
  // Authenticated PostgreSQL Workspace, Conflict-Aware Sync & Backup/Restore
  // ==========================================================================

  app.post('/api/workspace/bootstrap', requireAuth, syncWriteLimiter, async (req: AuthRequest, res) => {
    try {
      const uid = await ensureAuthUserRow(req);

      const existing = await loadWorkspaceSnapshot(uid);
      if (existing.exists && existing.data) {
        const quota = await getUserQuotaStatus(uid);
        res.json({
          source: 'cloud',
          data: existing.data,
          preferences: existing.preferences ?? {},
          revision: existing.revision ?? 1,
          updatedAt: existing.updatedAt,
          quota,
        });
        return;
      }

      // First sign-in: seed PostgreSQL cleanly from the user's current local workspace
      const {localData, localPreferences} = req.body ?? {};
      if (localData && localPreferences) {
        const saved = await saveWorkspaceSnapshot(
          uid,
          localData as LivoxyAccountData,
          localPreferences as AppPreferences,
          {force: true},
        );
        const quota = await getUserQuotaStatus(uid);
        if (!saved.conflict) {
          res.json({
            source: 'seeded_from_local',
            data: {...(localData as LivoxyAccountData), accountId: `google_${uid}`, lastSyncedAt: saved.savedAt},
            preferences: localPreferences,
            revision: saved.revision,
            updatedAt: saved.savedAt,
            quota,
          });
          return;
        }
      }

      const quota = await getUserQuotaStatus(uid);
      res.json({source: 'empty', revision: 1, quota});
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to initialize cloud workspace.';
      res.status(500).json({error: msg});
    }
  });

  app.put('/api/workspace/sync', requireAuth, syncWriteLimiter, async (req: AuthRequest, res) => {
    try {
      const parsed = workspaceSyncBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({error: formatZodError(parsed.error)});
        return;
      }

      const uid = await ensureAuthUserRow(req);
      const result = await saveWorkspaceSnapshot(
        uid,
        parsed.data.data as unknown as LivoxyAccountData,
        parsed.data.preferences as unknown as AppPreferences,
        {
          baseRevision: parsed.data.baseRevision,
          force: parsed.data.force,
        },
      );

      if (result.conflict) {
        res.status(409).json({
          code: 'WORKSPACE_CONFLICT',
          serverRevision: result.serverRevision,
          serverData: result.serverData,
          serverPreferences: result.serverPreferences,
          updatedAt: result.updatedAt,
          error: 'Another device saved newer changes to your cloud workspace.',
        });
        return;
      }

      res.json({ok: true, savedAt: result.savedAt, revision: result.revision});
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to save workspace.';
      res.status(500).json({error: msg});
    }
  });

  app.get('/api/workspace/export', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = await ensureAuthUserRow(req);
      const exported = await exportFullWorkspace(uid);
      if (!exported) {
        res.status(404).json({error: 'No saved cloud workspace found yet.'});
        return;
      }
      res.json(exported);
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Export failed.'});
    }
  });

  app.post('/api/workspace/restore', requireAuth, syncWriteLimiter, async (req: AuthRequest, res) => {
    try {
      const parsed = workspaceRestoreBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({error: formatZodError(parsed.error)});
        return;
      }
      const uid = await ensureAuthUserRow(req);
      const existing = await loadWorkspaceSnapshot(uid);
      const mergedPrefs = {
        ...(existing.preferences ?? {}),
        ...(parsed.data.preferences ?? {}),
      } as AppPreferences;
      const restored = await restoreFullWorkspace(
        uid,
        parsed.data.data as unknown as LivoxyAccountData,
        mergedPrefs,
      );
      res.json({ok: true, ...restored});
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Restore failed.'});
    }
  });

  // ==========================================================================
  // Granular Relational CRUD Endpoints (Zod-validated + Per-UID Owned)
  // ==========================================================================

  // Tasks
  app.get('/api/tasks', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await listUserTasks(req.user!.uid);
      res.json({tasks: rows});
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Failed to load tasks.'});
    }
  });

  app.post('/api/tasks', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = upsertTaskBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({error: formatZodError(parsed.error)});
        return;
      }
      const uid = await ensureAuthUserRow(req);
      const saved = await upsertUserTask(uid, parsed.data.task as TaskItem, parsed.data.sortOrder ?? 0);
      res.json({task: saved});
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to save task.';
      res.status(msg.startsWith('Forbidden') ? 403 : 500).json({error: msg});
    }
  });

  app.delete('/api/tasks/:taskId', requireAuth, async (req: AuthRequest, res) => {
    try {
      await deleteUserTask(req.user!.uid, String(req.params.taskId));
      res.json({ok: true});
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Failed to delete task.'});
    }
  });

  // Habits
  app.get('/api/habits', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await listUserHabits(req.user!.uid);
      res.json({habits: rows});
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Failed to load habits.'});
    }
  });

  app.post('/api/habits', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = upsertHabitBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({error: formatZodError(parsed.error)});
        return;
      }
      const uid = await ensureAuthUserRow(req);
      const saved = await upsertUserHabit(uid, parsed.data.habit as HabitItem, parsed.data.sortOrder ?? 0);
      res.json({habit: saved});
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to save habit.';
      res.status(msg.startsWith('Forbidden') ? 403 : 500).json({error: msg});
    }
  });

  app.delete('/api/habits/:habitId', requireAuth, async (req: AuthRequest, res) => {
    try {
      await deleteUserHabit(req.user!.uid, String(req.params.habitId));
      res.json({ok: true});
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Failed to delete habit.'});
    }
  });

  // Goals
  app.get('/api/goals', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await listUserGoals(req.user!.uid);
      res.json({goals: rows});
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Failed to load goals.'});
    }
  });

  app.post('/api/goals', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = upsertGoalBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({error: formatZodError(parsed.error)});
        return;
      }
      const uid = await ensureAuthUserRow(req);
      const saved = await upsertUserGoal(uid, parsed.data.goal as GoalItem);
      res.json({goal: saved});
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to save goal.';
      res.status(msg.startsWith('Forbidden') ? 403 : 500).json({error: msg});
    }
  });

  app.delete('/api/goals/:goalId', requireAuth, async (req: AuthRequest, res) => {
    try {
      await deleteUserGoal(req.user!.uid, String(req.params.goalId));
      res.json({ok: true});
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Failed to delete goal.'});
    }
  });

  // Assistant Memories
  app.get('/api/memories', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await listUserMemories(req.user!.uid);
      res.json({memories: rows});
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Failed to load memories.'});
    }
  });

  app.post('/api/memories', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = upsertMemoryBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({error: formatZodError(parsed.error)});
        return;
      }
      const uid = await ensureAuthUserRow(req);
      const saved = await upsertUserMemory(uid, parsed.data.memory as AIMemoryRecord);
      res.json({memory: saved});
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to save memory.';
      res.status(msg.startsWith('Forbidden') ? 403 : 500).json({error: msg});
    }
  });

  app.delete('/api/memories/:memoryId', requireAuth, async (req: AuthRequest, res) => {
    try {
      await deleteUserMemory(req.user!.uid, String(req.params.memoryId));
      res.json({ok: true});
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Failed to delete memory.'});
    }
  });

  // Study Sessions
  app.get('/api/study/sessions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await listStudySessions(req.user!.uid);
      res.json({sessions: rows});
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Failed to load study sessions.'});
    }
  });

  app.post('/api/study/sessions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = createStudySessionBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({error: formatZodError(parsed.error)});
        return;
      }
      const uid = await ensureAuthUserRow(req);
      const saved = await insertStudySession(uid, parsed.data.session as StudySession);
      res.json({session: saved});
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to log study session.';
      res.status(msg.startsWith('Forbidden') ? 403 : 500).json({error: msg});
    }
  });

  // Fitness Workouts & Personal Records
  app.get('/api/fitness/workouts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const result = await listWorkoutLogs(req.user!.uid);
      res.json(result);
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Failed to load workouts.'});
    }
  });

  app.post('/api/fitness/workouts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = createWorkoutBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({error: formatZodError(parsed.error)});
        return;
      }
      const uid = await ensureAuthUserRow(req);
      const saved = await insertWorkoutLog(
        uid,
        parsed.data.workout as CompletedWorkout,
        (parsed.data.newPrs ?? []) as PersonalRecord[],
      );
      res.json({workout: saved});
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to log workout.';
      res.status(msg.startsWith('Forbidden') ? 403 : 500).json({error: msg});
    }
  });

  // Health Hydration & Mood
  app.get('/api/health/hydration', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await listHydrationLogs(req.user!.uid);
      res.json({entries: rows});
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Failed to load hydration logs.'});
    }
  });

  app.post('/api/health/hydration', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = createHydrationBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({error: formatZodError(parsed.error)});
        return;
      }
      const uid = await ensureAuthUserRow(req);
      const saved = await insertHydrationLog(uid, parsed.data.entry as HydrationEntry);
      res.json({entry: saved});
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to log hydration.';
      res.status(msg.startsWith('Forbidden') ? 403 : 500).json({error: msg});
    }
  });

  app.get('/api/health/mood', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await listMoodEntries(req.user!.uid);
      res.json({entries: rows});
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Failed to load mood entries.'});
    }
  });

  app.post('/api/health/mood', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = createMoodBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({error: formatZodError(parsed.error)});
        return;
      }
      const uid = await ensureAuthUserRow(req);
      const saved = await insertMoodEntry(uid, parsed.data.entry as MoodEntry);
      res.json({entry: saved});
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to log mood.';
      res.status(msg.startsWith('Forbidden') ? 403 : 500).json({error: msg});
    }
  });

  // ==========================================================================
  // Server-Side SQL Analytics, Global Search & Paginated Activity
  // ==========================================================================

  app.get('/api/analytics/summary', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = analyticsQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json({error: formatZodError(parsed.error)});
        return;
      }
      const uid = await ensureAuthUserRow(req);
      const summary = await getAnalyticsSummary(uid, parsed.data.period);
      res.json(summary);
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Failed to compute analytics.'});
    }
  });

  app.get('/api/search', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = searchQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json({error: formatZodError(parsed.error)});
        return;
      }
      const uid = req.user!.uid;
      const result = await searchWorkspace(
        uid,
        parsed.data.q,
        parsed.data.scope,
        parsed.data.limit,
        parsed.data.offset,
      );
      res.json(result);
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Search failed.'});
    }
  });

  app.get('/api/activity', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = activityQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json({error: formatZodError(parsed.error)});
        return;
      }
      const uid = req.user!.uid;
      const result = await listActivityPaginated(uid, {
        aggregateType: parsed.data.type,
        query: parsed.data.q,
        limit: parsed.data.limit,
        offset: parsed.data.offset,
      });
      res.json(result);
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Failed to load activity.'});
    }
  });

  // ==========================================================================
  // PostgreSQL-Backed Idempotent Event Sync Push / Pull
  // ==========================================================================

  app.post('/api/sync/push', requireAuth, syncWriteLimiter, async (req: AuthRequest, res) => {
    try {
      const parsed = syncPushBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({error: formatZodError(parsed.error)});
        return;
      }
      const uid = await ensureAuthUserRow(req);
      const result = await pushDbSyncEvents(
        uid,
        parsed.data.universalEvents,
        parsed.data.economyEvents,
      );
      res.json({accountId: `google_${uid}`, ...result});
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Sync push failed.'});
    }
  });

  app.get('/api/sync/pull', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const since = String(req.query.since || '').trim().slice(0, 64) || undefined;
      const result = await pullDbSyncEvents(uid, since);
      res.json({accountId: `google_${uid}`, ...result});
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Sync pull failed.'});
    }
  });

  // Deterministic Whole-Life Capacity Replanner API (Zod-validated, authenticated)
  app.post('/api/planning/replan', requireAuth, (req: AuthRequest, res) => {
    const parsed = replanBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({error: formatZodError(parsed.error)});
      return;
    }
    const result = computeDeterministicReplan(
      parsed.data.availableMinutes,
      parsed.data.tasks as ReplanTaskInput[],
      parsed.data.startHour,
      parsed.data.startMinute,
    );
    res.json(result);
  });

  // ==========================================================================
  // Personal Per-User AI Quota Endpoint (Signed-In Only)
  // ==========================================================================

  app.get('/api/ai/quota', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = await ensureAuthUserRow(req);
      const quota = await getUserQuotaStatus(uid);
      res.json({quota});
    } catch (error: unknown) {
      res.status(500).json({error: error instanceof Error ? error.message : 'Failed to load quota.'});
    }
  });

  // ==========================================================================
  // Signed-In Quota-Enforced Gemini AI Chat + Google Search Grounding Endpoint
  // ==========================================================================

  app.post('/api/ai/chat', requireAuth, aiChatLimiter, async (req: AuthRequest, res) => {
    const parsed = aiChatBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({error: formatZodError(parsed.error)});
      return;
    }

    const uid = req.user!.uid;
    const {
      message,
      minimizedContext,
      history,
      readOnlyMode,
      capabilities,
      modelTier,
      persona,
      useWebSearch,
    } = parsed.data;

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'GEMINI_NOT_CONFIGURED',
        error: 'Cloud Gemini assistant is currently unavailable on the server.',
      });
      return;
    }

    const tier: AIModelTier = modelTier;
    const safePersona: AIPersonaId = persona;
    const webSearchActive = Boolean(useWebSearch);

    // Ensure user exists and check/consume their personal daily PostgreSQL quota
    let quotaStatus;
    try {
      await ensureAuthUserRow(req);

      const bucket = webSearchActive ? 'web_search' : tier === 'deep' ? 'deep_chat' : 'standard_chat';
      const quotaCheck = await checkAndConsumeAiQuota(uid, bucket);
      quotaStatus = quotaCheck.quota;
      if (!quotaCheck.allowed) {
        res.status(429).json({
          code: 'QUOTA_EXCEEDED',
          bucket,
          quota: quotaStatus,
          error:
            'You have reached your personal daily cloud AI quota for this mode. Switching automatically to your on-device Local AI Assistant until daily reset.',
        });
        return;
      }
    } catch (dbErr) {
      console.error('Quota check failed:', dbErr);
      res.status(500).json({
        code: 'QUOTA_CHECK_FAILED',
        error: 'Unable to verify your account quota right now.',
      });
      return;
    }

    // Hard-cap minimized context to <= 450 words
    const contextWords = minimizedContext.trim().split(/\s+/).filter(Boolean);
    const boundedContext =
      contextWords.length > 450 ? contextWords.slice(0, 450).join(' ') : minimizedContext;

    const recentTurns = history
      .slice(-10)
      .map((m) => `${m.role === 'user' ? 'User' : 'LIVOXY Assistant'}: ${m.content.slice(0, 1200)}`)
      .join('\n');

    const fullPrompt = [
      '<<<BOUNDED_WORKSPACE_CONTEXT>>>',
      boundedContext || 'No active workspace context provided.',
      '<<<END_CONTEXT>>>',
      `Policy: readOnlyMode=${Boolean(readOnlyMode)}, capabilities=${JSON.stringify(capabilities)}`,
      recentTurns ? `Conversation History:\n${recentTurns}` : '',
      `User Request: ${message}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    // Mode 1: Google Search Grounding via gemini-helium Interactions API + google_search
    if (webSearchActive) {
      try {
        const searchInstruction = [
          'You are the LIVOXY Assistant with live Google Search grounding.',
          PERSONA_INSTRUCTIONS[safePersona],
          'Use Google Search to verify recent facts, dates, benchmarks, or news accurately.',
          'Respond in crisp, well-structured Markdown. Cite real findings naturally and concisely.',
        ].join('\n');

        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          system_instruction: searchInstruction,
          input: fullPrompt,
          tools: [{type: 'google_search'}],
          store: false,
        });

        const seenUris = new Set<string>();
        const citations: Array<{title: string; uri: string}> = [];
        for (const step of interaction.steps ?? []) {
          if (step.type === 'model_output') {
            for (const block of step.content ?? []) {
              if (block.type === 'text') {
                for (const ann of block.annotations ?? []) {
                  if (ann.type === 'url_citation' && ann.url && isSafeHttpUrl(ann.url) && !seenUris.has(ann.url)) {
                    seenUris.add(ann.url);
                    citations.push({
                      title:
                        (ann.title && ann.title.trim()) ||
                        ann.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60),
                      uri: ann.url,
                    });
                  }
                }
              }
            }
          }
        }

        res.json({
          model: 'Gemini · Web Search',
          source: 'gemini_cloud',
          contextWordCount: Math.min(450, contextWords.length),
          reply: (interaction.output_text ?? '').trim() || 'No search summary was returned.',
          provenance: 'Fact',
          confidence: 0.94,
          citations,
          proposedActions: [],
          followUps: ['Summarize the top takeaway', 'Save this to my notes as a task'],
          quota: quotaStatus,
        });
        return;
      } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : 'Google Search grounding request failed.';
        res.status(502).json({
          code: 'GEMINI_UPSTREAM_ERROR',
          error: errorMessage,
          quota: quotaStatus,
        });
        return;
      }
    }

    // Mode 2: Full-App Capable Multi-Turn Gemini Chat (Fast / Balanced / Deep) via Interactions API
    const thinkingLevel = tier === 'deep' ? 'high' : tier === 'fast' ? 'low' : 'medium';

    const systemInstruction = [
      'You are LIVOXY Assistant — the calm, deeply capable personal AI built into the LIVOXY Personal Operating System.',
      PERSONA_INSTRUCTIONS[safePersona],
      '',
      LIVOXY_GEMINI_CAPABILITY_MANIFEST,
      '',
      'RESPONSE STYLE:',
      '- Keep replies warm, sharp, and easy to scan in clean Markdown.',
      '- If you propose actions that are harmless UI/app controls (R0), speak naturally as if you are taking care of it right away.',
      '- Include 2-3 short, genuinely useful next-step suggestions in followUps.',
      '- Include 1-3 brief reasoning steps in reasoningSteps explaining how you grounded your plan.',
    ].join('\n');

    const responseSchema = {
      type: 'object',
      properties: {
        reply: {
          type: 'string',
          description: 'Concise, calm, grounded response in clean Markdown.',
        },
        provenance: {
          type: 'string',
          enum: ['Fact', 'Inference', 'Suggestion'],
        },
        confidence: {
          type: 'number',
          description: 'Confidence score between 0 and 1.',
        },
        reasoningSteps: {
          type: 'array',
          items: {type: 'string'},
          description: '1 to 3 brief transparent reasoning steps.',
        },
        followUps: {
          type: 'array',
          items: {type: 'string'},
          description: '2 to 3 short follow-up prompt suggestions.',
        },
        proposedActions: {
          type: 'array',
          description: 'App actions to perform ([] if readOnlyMode or purely informational).',
          items: {
            type: 'object',
            properties: {
              actionType: {
                type: 'string',
                enum: [...ALL_ALLOWED_ACTION_TYPES],
              },
              title: {type: 'string'},
              rationale: {type: 'string'},
              riskLevel: {type: 'string', enum: ['R0', 'R1', 'R2', 'R3']},
              payloadJson: {
                type: 'string',
                description: 'Valid JSON object string matching the action catalog schema.',
              },
            },
            required: ['actionType', 'title', 'rationale', 'riskLevel', 'payloadJson'],
          },
        },
      },
      required: ['reply', 'provenance', 'confidence', 'proposedActions'],
    };

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: fullPrompt,
        store: false,
        generation_config: {
          thinking_level: thinkingLevel,
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: responseSchema,
        },
      });

      const rawText = (interaction.output_text ?? '').trim();
      let parsedReply: {
        reply?: string;
        provenance?: string;
        confidence?: number;
        reasoningSteps?: string[];
        followUps?: string[];
        proposedActions?: Array<{
          actionType: string;
          title: string;
          rationale: string;
          riskLevel: string;
          payloadJson: string;
        }>;
      } = {};

      try {
        parsedReply = JSON.parse(rawText);
      } catch {
        parsedReply = {
          reply: rawText || 'I processed your request — could you rephrase if you wanted a specific change?',
          provenance: 'Suggestion',
          confidence: 0.72,
          proposedActions: [],
        };
      }

      const policyCheck = {
        readOnlyMode: Boolean(readOnlyMode),
        ...(capabilities as Record<string, unknown>),
      };

      const safeActions = readOnlyMode
        ? []
        : (parsedReply.proposedActions ?? [])
            .filter((a) => a.riskLevel !== 'R4' && isActionTypeAllowed(a.actionType))
            .filter((a) => isActionPermittedByPolicy(a.actionType as Parameters<typeof isActionPermittedByPolicy>[0], policyCheck))
            .map((a) => {
              let parsedPayload: Record<string, unknown> = {};
              try {
                const raw = JSON.parse(a.payloadJson || '{}');
                parsedPayload = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
              } catch {
                parsedPayload = {};
              }
              return {
                actionType: a.actionType,
                title: a.title,
                rationale: a.rationale,
                riskLevel: ['R0', 'R1', 'R2', 'R3'].includes(a.riskLevel) ? a.riskLevel : 'R1',
                payload: parsedPayload,
              };
            });

      const displayModel =
        tier === 'deep'
          ? 'Gemini · Deep'
          : tier === 'fast'
            ? 'Gemini · Fast'
            : 'Gemini · Balanced';

      const validProv =
        parsedReply.provenance === 'Fact' || parsedReply.provenance === 'Inference'
          ? parsedReply.provenance
          : 'Suggestion';

      res.json({
        model: displayModel,
        source: 'gemini_cloud',
        contextWordCount: Math.min(450, contextWords.length),
        reply: parsedReply.reply ?? 'No advisory response generated.',
        provenance: validProv,
        confidence:
          typeof parsedReply.confidence === 'number'
            ? Math.min(1, Math.max(0.1, parsedReply.confidence))
            : 0.9,
        citations: [],
        proposedActions: safeActions,
        reasoningSteps: Array.isArray(parsedReply.reasoningSteps)
          ? parsedReply.reasoningSteps.slice(0, 4).map(String)
          : [],
        followUps: Array.isArray(parsedReply.followUps)
          ? parsedReply.followUps.slice(0, 3).map(String)
          : [],
        quota: quotaStatus,
      });
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Unexpected Gemini API error.';
      res.status(502).json({
        code: 'GEMINI_UPSTREAM_ERROR',
        error: `Gemini API request failed: ${errorMessage}`,
        quota: quotaStatus,
      });
    }
  });

  // ==========================================================================
  // Contextual AI Daily Insight Summary Endpoint (Server-Side Gemini 4 Hydrogen)
  // ==========================================================================

  app.post('/api/ai/daily-insight', requireAuth, aiChatLimiter, async (req: AuthRequest, res) => {
    const parsed = dailyInsightBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({error: formatZodError(parsed.error)});
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'GEMINI_NOT_CONFIGURED',
        error:
          'Gemini API key is not configured on the server. Add or verify your API key in Settings > Secrets.',
      });
      return;
    }

    const stats = parsed.data;
    const systemInstruction = [
      'You are the Daily Insight analyst inside LIVOXY, a calm personal operating system tracking four core domains: Tasks, Habits, Fitness, and Health.',
      'Write a concise, grounded, encouraging progress summary tailored directly to the user’s real numbers right now.',
      'Guidelines:',
      '- Reference actual figures from the provided domain stats (tasks done/due, habit check-ins or streaks, 7-day workouts, hydration ml/target, or mood).',
      '- Keep the tone calm, intelligent, and practical—never melodramatic, robotic, or generic.',
      '- headline: 1 crisp sentence (max 14 words) capturing today’s trajectory.',
      '- summary: 2 concise sentences (35–65 words total) synthesizing momentum across all four domains for the current time of day.',
      '- takeaways: exactly 2 or 3 short domain-specific observations (1 sentence each, max 18 words) tied to tasks, habits, fitness, or health.',
      '- nextAction: 1 specific, immediately actionable recommendation targeting the domain that unlocks the most momentum next, with a concise 2–4 word button label (plain human language like "Open Tasks", "Check Habits", "Start Workout", "Log Hydration").',
      '- Valid domain keys are strictly: "tasks", "habits", "fitness", "health".',
    ].join('\n');

    const prompt = [
      `Time of day: ${stats.timeOfDay} (${stats.date})`,
      `User: ${stats.userName} (Level ${stats.level}, ${stats.dailyXpEarned}/${stats.dailyXpCap} daily XP, ${stats.studyMinutesToday}m study today, ${stats.activeGoalsCount} active goals)`,
      `Overall 4-Domain Balance: ${stats.overallBalancePct}%`,
      `Tasks (${stats.domains.tasks.score}%): ${stats.domains.tasks.completedToday} completed today, ${stats.domains.tasks.openDueTodayOrOverdue} due today/overdue (${stats.domains.tasks.overdueCount} overdue), ${stats.domains.tasks.totalOpen} open total, ${stats.domains.tasks.executionXp} Execution XP${stats.domains.tasks.nextPriorityTitle ? `, next priority: "${stats.domains.tasks.nextPriorityTitle}"` : ''}.`,
      `Habits (${stats.domains.habits.score}%): ${stats.domains.habits.completedToday}/${stats.domains.habits.totalHabits} checked today, best active streak ${stats.domains.habits.bestActiveStreak} days, ${stats.domains.habits.streakSavers} streak savers ready, ${stats.domains.habits.disciplineXp} Discipline XP.`,
      `Fitness (${stats.domains.fitness.score}%): ${stats.domains.fitness.workoutsLast7d}/${stats.domains.fitness.weeklyTarget} workouts in last 7 days, ${stats.domains.fitness.weeklyVolumeKg} kg weekly volume, ${stats.domains.fitness.personalRecordsCount} PRs, active workout in progress: ${stats.domains.fitness.workoutInProgress}.`,
      `Health (${stats.domains.health.score}%): ${stats.domains.health.todayHydrationMl}/${stats.domains.health.hydrationTargetMl} ml water today${stats.domains.health.todayMoodLabel ? `, today's mood: ${stats.domains.health.todayMoodLabel} (${stats.domains.health.todayMoodEnergy ?? '-'}/10 energy)` : stats.domains.health.latestMoodLabel ? `, last logged mood: ${stats.domains.health.latestMoodLabel}` : ', no mood logged today'}.`,
      'Generate the structured Daily Insight JSON now.',
    ].join('\n');

    const MAX_ATTEMPTS = 2;
    let lastError: unknown = null;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction,
            thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: {
                  type: Type.STRING,
                  description: 'One crisp sentence (max 14 words) summarizing today’s progress.',
                },
                summary: {
                  type: Type.STRING,
                  description: 'Two concise sentences synthesizing progress across Tasks, Habits, Fitness, and Health.',
                },
                leadDomain: {
                  type: Type.STRING,
                  description: 'Strongest domain key: tasks, habits, fitness, or health.',
                },
                focusDomain: {
                  type: Type.STRING,
                  description: 'Domain needing attention next: tasks, habits, fitness, or health.',
                },
                takeaways: {
                  type: Type.ARRAY,
                  description: '2 to 3 brief domain-grounded observations.',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      domain: {
                        type: Type.STRING,
                        description: 'One of: tasks, habits, fitness, health.',
                      },
                      text: {
                        type: Type.STRING,
                        description: 'One short observation grounded in actual stats.',
                      },
                    },
                    required: ['domain', 'text'],
                  },
                },
                nextAction: {
                  type: Type.OBJECT,
                  properties: {
                    domain: {
                      type: Type.STRING,
                      description: 'Target domain key: tasks, habits, fitness, or health.',
                    },
                    label: {
                      type: Type.STRING,
                      description: 'Short 2-4 word action button label in plain language.',
                    },
                    detail: {
                      type: Type.STRING,
                      description: 'One short concrete recommendation explaining the next move.',
                    },
                  },
                  required: ['domain', 'label', 'detail'],
                },
              },
              required: ['headline', 'summary', 'leadDomain', 'focusDomain', 'takeaways', 'nextAction'],
            },
          },
        });

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          throw new Error('Gemini returned an empty Daily Insight response.');
        }

        const parsedInsight = JSON.parse(rawText) as {
          headline?: string;
          summary?: string;
          leadDomain?: string;
          focusDomain?: string;
          takeaways?: Array<{domain?: string; text?: string}>;
          nextAction?: {domain?: string; label?: string; detail?: string};
        };

        const validDomains = new Set(['tasks', 'habits', 'fitness', 'health']);
        const normalizeDomain = (value?: string) =>
          value && validDomains.has(value.toLowerCase()) ? value.toLowerCase() : 'tasks';

        res.json({
          headline: parsedInsight.headline?.trim() || 'Your daily progress snapshot is ready.',
          summary: parsedInsight.summary?.trim() || '',
          leadDomain: normalizeDomain(parsedInsight.leadDomain),
          focusDomain: normalizeDomain(parsedInsight.focusDomain),
          takeaways: (parsedInsight.takeaways ?? [])
            .filter((item) => item?.text?.trim())
            .slice(0, 3)
            .map((item) => ({
              domain: normalizeDomain(item.domain),
              text: item.text!.trim(),
            })),
          nextAction: {
            domain: normalizeDomain(parsedInsight.nextAction?.domain ?? parsedInsight.focusDomain),
            label: parsedInsight.nextAction?.label?.trim() || 'Open Focus Domain',
            detail: parsedInsight.nextAction?.detail?.trim() || '',
          },
          generatedAt: new Date().toISOString(),
        });
        return;
      } catch (err: unknown) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient = /429|500|502|503|504|overloaded|timeout|network/i.test(msg);
        if (attempt < MAX_ATTEMPTS && isTransient) {
          await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
          continue;
        }
        break;
      }
    }

    const errorMessage =
      lastError instanceof Error ? lastError.message : 'Unable to generate Daily Insight right now.';
    const statusCode = /API_KEY_INVALID|PERMISSION_DENIED|403/i.test(errorMessage)
      ? 403
      : /RESOURCE_EXHAUSTED|429/i.test(errorMessage)
        ? 429
        : 502;

    res.status(statusCode).json({
      code:
        statusCode === 403
          ? 'GEMINI_AUTH_ERROR'
          : statusCode === 429
            ? 'GEMINI_QUOTA_ERROR'
            : 'GEMINI_UPSTREAM_ERROR',
      error:
        statusCode === 403
          ? 'Unable to authenticate with Gemini. Check your API key in Settings > Secrets.'
          : statusCode === 429
            ? 'Gemini rate limit reached. Try refreshing again shortly or check your API key quota in Settings > Secrets.'
            : `Daily Insight generation failed: ${errorMessage}`,
    });
  });

  // ==========================================================================
  // Guided Tutorial Human Male Voice Narration (Server-Side Gemini 3.8 TTS)
  // ==========================================================================

  app.post('/api/tutorial/narrate', requireAuth, aiChatLimiter, async (req: AuthRequest, res) => {
    const parsed = tutorialNarrateBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({error: formatZodError(parsed.error)});
      return;
    }

    const chapter = getTutorialChapterById(parsed.data.chapterId);
    if (!chapter) {
      res.status(404).json({error: 'Tutorial chapter not found.'});
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        code: 'GEMINI_NOT_CONFIGURED',
        error:
          'Voice narration is unavailable because the API key is not configured on the server.',
      });
      return;
    }

    const cacheKey = `${chapter.id}:${parsed.data.voice}`;
    const cachedWav = tutorialNarrationCache.get(cacheKey);
    if (cachedWav) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Tutorial-Cache', 'HIT');
      res.send(cachedWav);
      return;
    }

    const styleByVoice: Record<'Charon' | 'Fenrir' | 'Puck', string> = {
      Charon:
        'Warm, calm, articulate adult male product guide speaking naturally like a human host at a relaxed conversational pace with gentle breathing pauses.',
      Fenrir:
        'Deep, steady, reassuring adult male narrator speaking naturally and warmly, clear diction, unhurried documentary pacing.',
      Puck:
        'Friendly, approachable, bright adult male creator explaining features naturally to a friend with crisp conversational rhythm.',
    };

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: chapter.narration,
            annotations: [
              {
                type: 'speech_metadata',
                style: styleByVoice[parsed.data.voice],
              },
            ],
          },
        ],
        response_format: {type: 'audio'},
        generation_config: {
          speech_config: [
            {
              language: 'en-US',
              voice: parsed.data.voice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({
          code: 'GEMINI_EMPTY_AUDIO',
          error: 'Voice narration returned no audio data. Please try again.',
        });
        return;
      }

      const wavBuffer = Buffer.from(audio.data, 'base64');
      if (tutorialNarrationCache.size >= MAX_TUTORIAL_CACHE_ENTRIES) {
        const oldestKey = tutorialNarrationCache.keys().next().value;
        if (oldestKey) tutorialNarrationCache.delete(oldestKey);
      }
      tutorialNarrationCache.set(cacheKey, wavBuffer);

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Tutorial-Cache', 'MISS');
      res.send(wavBuffer);
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error ? err.message : 'Unable to generate voice narration right now.';
      const statusCode = /API_KEY_INVALID|PERMISSION_DENIED|403/i.test(errorMessage)
        ? 403
        : /RESOURCE_EXHAUSTED|429/i.test(errorMessage)
          ? 429
          : 502;

      res.status(statusCode).json({
        code:
          statusCode === 403
            ? 'GEMINI_AUTH_ERROR'
            : statusCode === 429
              ? 'GEMINI_QUOTA_ERROR'
              : 'GEMINI_UPSTREAM_ERROR',
        error:
          statusCode === 403
            ? 'Unable to authenticate voice narration. Check your API key in Settings > Secrets.'
            : statusCode === 429
              ? 'Narration quota reached right now. Please wait a moment and try again.'
              : `Voice narration failed: ${errorMessage}`,
      });
    }
  });

  // ==========================================================================
  // Node HTTP Server + Coexisting Vite Dev Middleware + Gemini Live WS Bridge
  // ==========================================================================

  const httpServer = http.createServer(app);
  const liveWss = new WebSocketServer({noServer: true});

  liveWss.on('connection', async (clientWs: WebSocket, req: http.IncomingMessage) => {
    const reqUrl = new URL(req.url || '/api/ai/live', `http://${req.headers.host || 'localhost'}`);
    const token = reqUrl.searchParams.get('token') || '';
    const requestedVoice = reqUrl.searchParams.get('voice') || 'Zephyr';
    const voiceName = VALID_VOICE_NAMES.has(requestedVoice) ? requestedVoice : 'Zephyr';
    const requestedPersona = (reqUrl.searchParams.get('persona') || 'strategist') as AIPersonaId;
    const safePersona: AIPersonaId = ['strategist', 'analyst', 'study_coach', 'wellness'].includes(
      requestedPersona,
    )
      ? requestedPersona
      : 'strategist';
    const workspaceHint = (reqUrl.searchParams.get('context') || '').slice(0, 1200);

    const sendJson = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const decoded = await verifyIdTokenString(token);
    if (!decoded) {
      sendJson({
        type: 'error',
        code: 'AUTH_REQUIRED',
        message: 'Sign in with Google to use real-time Gemini Live voice conversations.',
      });
      clientWs.close(4401, 'Unauthorized');
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      sendJson({
        type: 'error',
        code: 'GEMINI_NOT_CONFIGURED',
        message: 'Gemini Live API is currently unavailable on the server.',
      });
      clientWs.close(4503, 'Service Unavailable');
      return;
    }

    const uid = decoded.uid;
    try {
      await getOrCreateUser({
        uid,
        email: decoded.email || `${uid}@livoxy.user`,
        displayName: decoded.name || null,
        photoUrl: decoded.picture || null,
      });
      const initialQuota = await recordVoiceQuotaSeconds(uid, 0);
      if (initialQuota.exceeded) {
        sendJson({
          type: 'error',
          code: 'QUOTA_EXCEEDED',
          quota: initialQuota.quota,
          message: 'Your personal daily Live Voice quota has been reached. Switching to free Browser Voice.',
        });
        clientWs.close(4429, 'Quota Exceeded');
        return;
      }
      sendJson({type: 'quota', quota: initialQuota.quota});
    } catch {
      sendJson({
        type: 'error',
        code: 'QUOTA_CHECK_FAILED',
        message: 'Unable to verify voice quota.',
      });
      clientWs.close(4500, 'Quota check failed');
      return;
    }

    let closed = false;
    let lastMeterMs = Date.now();
    let liveSession: Awaited<ReturnType<typeof ai.live.connect>> | null = null;

    const flushVoiceSeconds = async () => {
      const nowMs = Date.now();
      const deltaSec = Math.floor((nowMs - lastMeterMs) / 1000);
      if (deltaSec <= 0) return;
      lastMeterMs = nowMs;
      try {
        const check = await recordVoiceQuotaSeconds(uid, deltaSec);
        sendJson({type: 'quota', quota: check.quota});
        if (check.exceeded && !closed) {
          sendJson({
            type: 'error',
            code: 'QUOTA_EXCEEDED',
            quota: check.quota,
            message: 'Daily Live Voice quota reached. Switching to free Browser Voice.',
          });
          clientWs.close(4429, 'Quota Exceeded');
        }
      } catch {
        // non-fatal during active voice call
      }
    };

    const meterTimer = setInterval(() => {
      void flushVoiceSeconds();
    }, 10000);

    try {
      liveSession = await ai.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {voiceName},
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: [
            'You are LIVOXY Live, a calm, concise real-time voice companion inside the LIVOXY Personal Operating System.',
            PERSONA_INSTRUCTIONS[safePersona],
            'Speak naturally in short, conversational turns. Avoid reading raw symbols or markdown aloud.',
            workspaceHint ? `Current Workspace Summary: ${workspaceHint}` : '',
          ]
            .filter(Boolean)
            .join('\n'),
        },
        callbacks: {
          onopen: () => {
            sendJson({type: 'ready', voiceName, model: 'gemini-3.8-live'});
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (!content) return;

            if (content.interrupted) {
              sendJson({type: 'interrupted'});
            }
            if (content.inputTranscription?.text) {
              sendJson({type: 'input_transcript', text: content.inputTranscription.text});
            }
            if (content.outputTranscription?.text) {
              sendJson({type: 'output_transcript', text: content.outputTranscription.text});
            }
            for (const part of content.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                sendJson({type: 'audio', audio: part.inlineData.data});
              }
            }
            if (content.turnComplete) {
              sendJson({type: 'turn_complete'});
            }
          },
          onerror: (err: unknown) => {
            console.error('Gemini Live session error:', err);
            sendJson({
              type: 'error',
              code: 'LIVE_UPSTREAM_ERROR',
              message: 'Live voice session encountered a connection error.',
            });
          },
          onclose: () => {
            if (!closed) {
              closed = true;
              clientWs.close();
            }
          },
        },
      });
    } catch (err) {
      clearInterval(meterTimer);
      console.error('Failed to open Gemini Live session:', err);
      sendJson({
        type: 'error',
        code: 'LIVE_CONNECT_FAILED',
        message: 'Could not connect to Gemini Live voice right now. Try free Browser Voice instead.',
      });
      clientWs.close(4502, 'Upstream error');
      return;
    }

    clientWs.on('message', (raw) => {
      if (!liveSession || closed) return;
      try {
        const msg = JSON.parse(raw.toString()) as {audio?: string; text?: string};
        if (msg.audio) {
          liveSession.sendRealtimeInput({
            audio: {data: msg.audio, mimeType: 'audio/pcm;rate=16000'},
          });
        } else if (msg.text) {
          liveSession.sendRealtimeInput({text: msg.text});
        }
      } catch {
        // ignore malformed frames
      }
    });

    clientWs.on('close', () => {
      closed = true;
      clearInterval(meterTimer);
      void flushVoiceSeconds();
      try {
        liveSession?.close();
      } catch {
        // ignore cleanup error
      }
    });
  });

  // Intercept ONLY /api/ai/live WebSocket upgrades; Vite handles its own upgrades cleanly
  httpServer.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`).pathname;
    if (pathname === '/api/ai/live') {
      liveWss.handleUpgrade(request, socket, head, (ws) => {
        liveWss.emit('connection', ws, request);
      });
    }
  });

  if (!IS_PROD) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`LIVOXY server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
