import {and, asc, desc, eq, gt, gte, ilike, or, sql} from 'drizzle-orm';
import {db} from './index.ts';
import {
  aiMemories,
  aiMessages,
  aiQuotaUsage,
  goals,
  habits,
  hydrationLogs,
  moodEntries,
  personalRecords,
  studySessions,
  syncEconomyEvents,
  syncUniversalEvents,
  tasks,
  users,
  userWorkspaces,
  workoutLogs,
} from './schema.ts';
import type {
  AIMemoryRecord,
  AIQuotaStatus,
  AppPreferences,
  CompletedWorkout,
  GoalItem,
  HabitItem,
  HydrationEntry,
  LivoxyAccountData,
  MoodEntry,
  PersonalRecord,
  ServerAnalyticsSummary,
  StudySession,
  TaskItem,
  UniversalEvent,
  WorkspaceSearchHit,
  XpDomain,
} from '../types/livoxy.ts';

export const DAILY_QUOTA_LIMITS = {
  standardChatsLimit: 40,
  deepChatsLimit: 12,
  webSearchesLimit: 15,
  voiceSecondsLimit: 600,
} as const;

export type QuotaBucket = 'standard_chat' | 'deep_chat' | 'web_search' | 'voice';

function utcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function nextUtcMidnightIso(): string {
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
  return next.toISOString();
}

function escapeLikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function formatQuotaRow(row?: {
  usageDate: string;
  standardChatsUsed: number;
  deepChatsUsed: number;
  webSearchesUsed: number;
  voiceSecondsUsed: number;
}): AIQuotaStatus {
  return {
    usageDate: row?.usageDate ?? utcDateKey(),
    standardChatsUsed: row?.standardChatsUsed ?? 0,
    standardChatsLimit: DAILY_QUOTA_LIMITS.standardChatsLimit,
    deepChatsUsed: row?.deepChatsUsed ?? 0,
    deepChatsLimit: DAILY_QUOTA_LIMITS.deepChatsLimit,
    webSearchesUsed: row?.webSearchesUsed ?? 0,
    webSearchesLimit: DAILY_QUOTA_LIMITS.webSearchesLimit,
    voiceSecondsUsed: row?.voiceSecondsUsed ?? 0,
    voiceSecondsLimit: DAILY_QUOTA_LIMITS.voiceSecondsLimit,
    resetAtIso: nextUtcMidnightIso(),
  };
}

export async function getOrCreateUser(input: {
  uid: string;
  email: string;
  displayName?: string | null;
  photoUrl?: string | null;
}) {
  try {
    const safeEmail = input.email || `${input.uid}@livoxy.user`;
    const safeName = input.displayName?.trim() || safeEmail.split('@')[0] || 'LIVOXY Member';
    const result = await db
      .insert(users)
      .values({
        uid: input.uid,
        email: safeEmail,
        displayName: safeName,
        photoUrl: input.photoUrl ?? null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: safeEmail,
          displayName: safeName,
          photoUrl: input.photoUrl ?? null,
          updatedAt: new Date(),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Failed to upsert user:', error);
    throw new Error('Unable to synchronize user profile.', {cause: error});
  }
}

async function ensureQuotaRow(userUid: string, dateKey: string) {
  const id = `${userUid}_${dateKey}`;
  await db
    .insert(aiQuotaUsage)
    .values({
      id,
      userUid,
      usageDate: dateKey,
      standardChatsUsed: 0,
      deepChatsUsed: 0,
      webSearchesUsed: 0,
      voiceSecondsUsed: 0,
      updatedAt: new Date(),
    })
    .onConflictDoNothing();

  const rows = await db
    .select()
    .from(aiQuotaUsage)
    .where(and(eq(aiQuotaUsage.userUid, userUid), eq(aiQuotaUsage.usageDate, dateKey)))
    .limit(1);
  return rows[0];
}

export async function getUserQuotaStatus(userUid: string): Promise<AIQuotaStatus> {
  try {
    const row = await ensureQuotaRow(userUid, utcDateKey());
    return formatQuotaRow(row);
  } catch (error) {
    console.error('Failed to load AI quota status:', error);
    throw new Error('Unable to load account quota status.', {cause: error});
  }
}

export async function checkAndConsumeAiQuota(
  userUid: string,
  bucket: Exclude<QuotaBucket, 'voice'>,
): Promise<{allowed: boolean; quota: AIQuotaStatus}> {
  try {
    const dateKey = utcDateKey();
    const row = await ensureQuotaRow(userUid, dateKey);
    if (!row) {
      return {allowed: false, quota: formatQuotaRow()};
    }

    if (bucket === 'standard_chat' && row.standardChatsUsed >= DAILY_QUOTA_LIMITS.standardChatsLimit) {
      return {allowed: false, quota: formatQuotaRow(row)};
    }
    if (bucket === 'deep_chat' && row.deepChatsUsed >= DAILY_QUOTA_LIMITS.deepChatsLimit) {
      return {allowed: false, quota: formatQuotaRow(row)};
    }
    if (bucket === 'web_search' && row.webSearchesUsed >= DAILY_QUOTA_LIMITS.webSearchesLimit) {
      return {allowed: false, quota: formatQuotaRow(row)};
    }

    const updated = await db
      .update(aiQuotaUsage)
      .set({
        standardChatsUsed:
          bucket === 'standard_chat' ? sql`${aiQuotaUsage.standardChatsUsed} + 1` : row.standardChatsUsed,
        deepChatsUsed:
          bucket === 'deep_chat' ? sql`${aiQuotaUsage.deepChatsUsed} + 1` : row.deepChatsUsed,
        webSearchesUsed:
          bucket === 'web_search' ? sql`${aiQuotaUsage.webSearchesUsed} + 1` : row.webSearchesUsed,
        updatedAt: new Date(),
      })
      .where(and(eq(aiQuotaUsage.userUid, userUid), eq(aiQuotaUsage.usageDate, dateKey)))
      .returning();

    return {allowed: true, quota: formatQuotaRow(updated[0] ?? row)};
  } catch (error) {
    console.error('Failed to check/consume AI quota:', error);
    throw new Error('Unable to verify account quota.', {cause: error});
  }
}

export async function recordVoiceQuotaSeconds(
  userUid: string,
  deltaSeconds: number,
): Promise<{exceeded: boolean; quota: AIQuotaStatus}> {
  try {
    const safeDelta = Math.max(0, Math.min(300, Math.round(deltaSeconds)));
    const dateKey = utcDateKey();
    const row = await ensureQuotaRow(userUid, dateKey);
    if (!row) {
      return {exceeded: true, quota: formatQuotaRow()};
    }

    if (safeDelta === 0) {
      return {
        exceeded: row.voiceSecondsUsed >= DAILY_QUOTA_LIMITS.voiceSecondsLimit,
        quota: formatQuotaRow(row),
      };
    }

    const updated = await db
      .update(aiQuotaUsage)
      .set({
        voiceSecondsUsed: sql`${aiQuotaUsage.voiceSecondsUsed} + ${safeDelta}`,
        updatedAt: new Date(),
      })
      .where(and(eq(aiQuotaUsage.userUid, userUid), eq(aiQuotaUsage.usageDate, dateKey)))
      .returning();

    const finalRow = updated[0] ?? row;
    return {
      exceeded: finalRow.voiceSecondsUsed >= DAILY_QUOTA_LIMITS.voiceSecondsLimit,
      quota: formatQuotaRow(finalRow),
    };
  } catch (error) {
    console.error('Failed to record voice quota seconds:', error);
    throw new Error('Unable to update voice quota.', {cause: error});
  }
}

export type SaveWorkspaceResult =
  | {
      conflict: false;
      savedAt: string;
      revision: number;
    }
  | {
      conflict: true;
      serverRevision: number;
      serverData: LivoxyAccountData;
      serverPreferences: Partial<AppPreferences>;
      updatedAt: string;
    };

export async function saveWorkspaceSnapshot(
  userUid: string,
  workspaceData: LivoxyAccountData,
  preferences: AppPreferences,
  options?: {baseRevision?: number; force?: boolean},
): Promise<SaveWorkspaceResult> {
  try {
    const now = new Date();
    const txOutcome = await db.transaction(async (tx) => {
      const existingRows = await tx
        .select({revision: userWorkspaces.revision})
        .from(userWorkspaces)
        .where(eq(userWorkspaces.userUid, userUid))
        .limit(1);

      const existing = existingRows[0];
      if (
        existing &&
        !options?.force &&
        typeof options?.baseRevision === 'number' &&
        existing.revision > options.baseRevision
      ) {
        return {conflict: true as const, serverRevision: existing.revision};
      }

      const nextRevision = existing ? existing.revision + 1 : 1;

      await tx
        .insert(userWorkspaces)
        .values({
          userUid,
          preferencesJson: preferences as unknown as Record<string, unknown>,
          progressionJson: workspaceData.progression as unknown as Record<string, unknown>,
          economyJson: workspaceData.economy as unknown as Record<string, unknown>,
          studyJson: {
            studySubjects: workspaceData.studySubjects ?? [],
            activeStudyTimer: workspaceData.activeStudyTimer ?? null,
          },
          fitnessJson: {
            fitnessProgram: workspaceData.fitnessProgram ?? [],
            currentProgramDay: workspaceData.currentProgramDay ?? 1,
            activeWorkout: workspaceData.activeWorkout ?? null,
          },
          healthJson: {},
          recommendationsJson: (workspaceData.proactiveRecommendations ?? []) as unknown[],
          activePlanJson: (workspaceData.activePlan ?? null) as unknown as Record<string, unknown> | null,
          legalChecklistJson: (workspaceData.legalChecklist ?? []) as unknown[],
          aiActionLedgerJson: (workspaceData.aiActionLedger ?? []) as unknown[],
          revision: nextRevision,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: userWorkspaces.userUid,
          set: {
            preferencesJson: preferences as unknown as Record<string, unknown>,
            progressionJson: workspaceData.progression as unknown as Record<string, unknown>,
            economyJson: workspaceData.economy as unknown as Record<string, unknown>,
            studyJson: {
              studySubjects: workspaceData.studySubjects ?? [],
              activeStudyTimer: workspaceData.activeStudyTimer ?? null,
            },
            fitnessJson: {
              fitnessProgram: workspaceData.fitnessProgram ?? [],
              currentProgramDay: workspaceData.currentProgramDay ?? 1,
              activeWorkout: workspaceData.activeWorkout ?? null,
            },
            healthJson: {},
            recommendationsJson: (workspaceData.proactiveRecommendations ?? []) as unknown[],
            activePlanJson: (workspaceData.activePlan ?? null) as unknown as Record<string, unknown> | null,
            legalChecklistJson: (workspaceData.legalChecklist ?? []) as unknown[],
            aiActionLedgerJson: (workspaceData.aiActionLedger ?? []) as unknown[],
            revision: nextRevision,
            updatedAt: now,
          },
        });

      // Replace relational slices atomically for this userUid
      await tx.delete(tasks).where(eq(tasks.userUid, userUid));
      if (Array.isArray(workspaceData.tasks) && workspaceData.tasks.length > 0) {
        await tx
          .insert(tasks)
          .values(
            workspaceData.tasks.slice(0, 300).map((t, index) => ({
              id: t.id,
              userUid,
              title: String(t.title || '').slice(0, 240),
              notes: t.notes ? String(t.notes).slice(0, 2000) : null,
              category: t.category || 'Personal',
              priority: t.priority || 'medium',
              dueDate: t.dueDate || utcDateKey(),
              estimatedMinutes: Math.max(5, Math.min(480, Math.round(t.estimatedMinutes || 25))),
              completed: Boolean(t.completed),
              completedAt: t.completedAt ?? null,
              goalId: t.goalId ?? null,
              scheduledStartMinute:
                typeof t.scheduledStartMinute === 'number' ? Math.round(t.scheduledStartMinute) : null,
              pinnedDate: t.pinnedDate ?? null,
              privacyLevel: t.privacyLevel || 'standard',
              sortOrder: index,
              createdAt: t.createdAt || now.toISOString(),
            })),
          )
          .onConflictDoNothing();
      }

      await tx.delete(habits).where(eq(habits.userUid, userUid));
      if (Array.isArray(workspaceData.habits) && workspaceData.habits.length > 0) {
        await tx
          .insert(habits)
          .values(
            workspaceData.habits.slice(0, 120).map((h, index) => ({
              id: h.id,
              userUid,
              title: String(h.title || '').slice(0, 180),
              category: h.category || 'Personal',
              frequency: h.frequency || 'daily',
              targetTime: h.targetTime ?? null,
              streak: Math.max(0, Math.round(h.streak || 0)),
              bestStreak: Math.max(0, Math.round(h.bestStreak || 0)),
              completedDatesJson: Array.isArray(h.completedDates) ? h.completedDates.slice(-365) : [],
              privacyLevel: h.privacyLevel || 'standard',
              sortOrder: index,
              createdAt: h.createdAt || now.toISOString(),
            })),
          )
          .onConflictDoNothing();
      }

      await tx.delete(goals).where(eq(goals.userUid, userUid));
      if (Array.isArray(workspaceData.goals) && workspaceData.goals.length > 0) {
        await tx
          .insert(goals)
          .values(
            workspaceData.goals.slice(0, 100).map((g) => ({
              id: g.id,
              userUid,
              title: String(g.title || '').slice(0, 200),
              description: String(g.description || '').slice(0, 1500),
              category: g.category || 'Goals',
              targetDate: g.targetDate || utcDateKey(),
              status: g.status || 'active',
              milestonesJson: Array.isArray(g.milestones) ? g.milestones : [],
              privacyLevel: g.privacyLevel || 'standard',
              createdAt: g.createdAt || now.toISOString(),
            })),
          )
          .onConflictDoNothing();
      }

      await tx.delete(studySessions).where(eq(studySessions.userUid, userUid));
      if (Array.isArray(workspaceData.studySessions) && workspaceData.studySessions.length > 0) {
        await tx
          .insert(studySessions)
          .values(
            workspaceData.studySessions.slice(0, 300).map((s) => ({
              id: s.id,
              userUid,
              subjectId: String(s.subjectId || 'general_focus').slice(0, 120),
              subjectName: String(s.subjectName || 'Deep Focus').slice(0, 160),
              durationMinutes: Math.max(1, Math.min(600, Math.round(s.durationMinutes || 25))),
              sessionType: s.sessionType || 'focus',
              scorePercent: typeof s.scorePercent === 'number' ? Math.round(s.scorePercent) : null,
              completedAt: s.completedAt || now.toISOString(),
            })),
          )
          .onConflictDoNothing();
      }

      await tx.delete(workoutLogs).where(eq(workoutLogs.userUid, userUid));
      if (Array.isArray(workspaceData.completedWorkouts) && workspaceData.completedWorkouts.length > 0) {
        await tx
          .insert(workoutLogs)
          .values(
            workspaceData.completedWorkouts.slice(0, 300).map((w) => ({
              id: w.id,
              userUid,
              dayNumber: Math.max(1, Math.round(w.dayNumber || 1)),
              title: String(w.title || 'Workout').slice(0, 180),
              durationSeconds: Math.max(0, Math.round(w.durationSeconds || 0)),
              totalWorkingSets: Math.max(0, Math.round(w.totalWorkingSets || 0)),
              totalVolumeKg: Math.max(0, Number(w.totalVolumeKg || 0)),
              prsAchieved: Math.max(0, Math.round(w.prsAchieved || 0)),
              feedback: w.feedback || 'optimal',
              completedAt: w.completedAt || now.toISOString(),
            })),
          )
          .onConflictDoNothing();
      }

      await tx.delete(personalRecords).where(eq(personalRecords.userUid, userUid));
      if (Array.isArray(workspaceData.personalRecords) && workspaceData.personalRecords.length > 0) {
        await tx
          .insert(personalRecords)
          .values(
            workspaceData.personalRecords.slice(0, 200).map((pr) => ({
              id: pr.id,
              userUid,
              exerciseName: String(pr.exerciseName || '').slice(0, 160),
              weightKg: Math.max(0, Number(pr.weightKg || 0)),
              reps: Math.max(1, Math.round(pr.reps || 1)),
              estimated1RmKg: Math.max(0, Number(pr.estimated1RmKg || 0)),
              achievedAt: pr.achievedAt || now.toISOString(),
            })),
          )
          .onConflictDoNothing();
      }

      await tx.delete(hydrationLogs).where(eq(hydrationLogs.userUid, userUid));
      if (Array.isArray(workspaceData.hydrationLogs) && workspaceData.hydrationLogs.length > 0) {
        await tx
          .insert(hydrationLogs)
          .values(
            workspaceData.hydrationLogs.slice(0, 400).map((hl) => ({
              id: hl.id,
              userUid,
              amountMl: Math.max(10, Math.min(5000, Math.round(hl.amountMl || 250))),
              date: hl.date || utcDateKey(),
              loggedAt: hl.loggedAt || now.toISOString(),
            })),
          )
          .onConflictDoNothing();
      }

      await tx.delete(moodEntries).where(eq(moodEntries.userUid, userUid));
      if (Array.isArray(workspaceData.moodEntries) && workspaceData.moodEntries.length > 0) {
        await tx
          .insert(moodEntries)
          .values(
            workspaceData.moodEntries.slice(0, 300).map((me) => ({
              id: me.id,
              userUid,
              date: me.date || utcDateKey(),
              score: Math.max(1, Math.min(5, Math.round(me.score || 3))),
              label: me.label || 'Steady',
              energy: Math.max(1, Math.min(10, Math.round(me.energy || 5))),
              note: String(me.note || '').slice(0, 1000),
              privacyLevel: me.privacyLevel || 'privateSensitive',
              loggedAt: me.loggedAt || now.toISOString(),
            })),
          )
          .onConflictDoNothing();
      }

      await tx.delete(aiMessages).where(eq(aiMessages.userUid, userUid));
      if (Array.isArray(workspaceData.aiMessages) && workspaceData.aiMessages.length > 0) {
        await tx
          .insert(aiMessages)
          .values(
            workspaceData.aiMessages.slice(-120).map((m) => ({
              id: m.id,
              userUid,
              role: m.role,
              content: String(m.content || '').slice(0, 12000),
              model: m.model ?? null,
              source: m.source ?? null,
              provenance: m.provenance ?? null,
              confidence: typeof m.confidence === 'number' ? m.confidence : null,
              contextWordCount:
                typeof m.contextWordCount === 'number' ? Math.round(m.contextWordCount) : null,
              citationsJson: Array.isArray(m.citations) ? m.citations : null,
              proposedActionsJson: Array.isArray(m.proposedActions) ? m.proposedActions : null,
              createdAt: m.timestamp || now.toISOString(),
            })),
          )
          .onConflictDoNothing();
      }

      await tx.delete(aiMemories).where(eq(aiMemories.userUid, userUid));
      if (Array.isArray(workspaceData.aiMemories) && workspaceData.aiMemories.length > 0) {
        await tx
          .insert(aiMemories)
          .values(
            workspaceData.aiMemories.slice(0, 100).map((mem) => ({
              id: mem.id,
              userUid,
              category: mem.category || 'Preference',
              content: String(mem.content || '').slice(0, 600),
              durable: Boolean(mem.durable ?? true),
              privacyLevel: mem.privacyLevel || 'standard',
              createdAt: mem.createdAt || now.toISOString(),
            })),
          )
          .onConflictDoNothing();
      }

      return {conflict: false as const, revision: nextRevision};
    });

    if (txOutcome.conflict) {
      const latest = await loadWorkspaceSnapshot(userUid);
      if (latest.exists && latest.data) {
        return {
          conflict: true,
          serverRevision: latest.revision ?? txOutcome.serverRevision,
          serverData: latest.data,
          serverPreferences: latest.preferences ?? {},
          updatedAt: latest.updatedAt ?? now.toISOString(),
        };
      }
    }

    return {
      conflict: false,
      savedAt: now.toISOString(),
      revision: txOutcome.conflict ? txOutcome.serverRevision : txOutcome.revision,
    };
  } catch (error) {
    console.error('Failed to persist workspace snapshot:', error);
    throw new Error('Unable to save workspace to database.', {cause: error});
  }
}

export async function loadWorkspaceSnapshot(userUid: string): Promise<{
  exists: boolean;
  data?: LivoxyAccountData;
  preferences?: Partial<AppPreferences>;
  revision?: number;
  updatedAt?: string;
}> {
  try {
    const wsRows = await db
      .select()
      .from(userWorkspaces)
      .where(eq(userWorkspaces.userUid, userUid))
      .limit(1);

    if (wsRows.length === 0) {
      return {exists: false};
    }

    const ws = wsRows[0];
    const [
      taskRows,
      habitRows,
      goalRows,
      studySessionRows,
      workoutLogRows,
      prRows,
      hydrationRows,
      moodRows,
      msgRows,
      memRows,
      uniRows,
      ecoRows,
    ] = await Promise.all([
      db.select().from(tasks).where(eq(tasks.userUid, userUid)).orderBy(asc(tasks.sortOrder)),
      db.select().from(habits).where(eq(habits.userUid, userUid)).orderBy(asc(habits.sortOrder)),
      db.select().from(goals).where(eq(goals.userUid, userUid)).orderBy(desc(goals.createdAt)),
      db
        .select()
        .from(studySessions)
        .where(eq(studySessions.userUid, userUid))
        .orderBy(desc(studySessions.completedAt)),
      db
        .select()
        .from(workoutLogs)
        .where(eq(workoutLogs.userUid, userUid))
        .orderBy(desc(workoutLogs.completedAt)),
      db
        .select()
        .from(personalRecords)
        .where(eq(personalRecords.userUid, userUid))
        .orderBy(desc(personalRecords.achievedAt)),
      db
        .select()
        .from(hydrationLogs)
        .where(eq(hydrationLogs.userUid, userUid))
        .orderBy(desc(hydrationLogs.loggedAt)),
      db
        .select()
        .from(moodEntries)
        .where(eq(moodEntries.userUid, userUid))
        .orderBy(desc(moodEntries.loggedAt)),
      db.select().from(aiMessages).where(eq(aiMessages.userUid, userUid)).orderBy(asc(aiMessages.createdAt)),
      db.select().from(aiMemories).where(eq(aiMemories.userUid, userUid)).orderBy(desc(aiMemories.createdAt)),
      db
        .select()
        .from(syncUniversalEvents)
        .where(eq(syncUniversalEvents.userUid, userUid))
        .orderBy(desc(syncUniversalEvents.occurredAt))
        .limit(120),
      db
        .select()
        .from(syncEconomyEvents)
        .where(eq(syncEconomyEvents.userUid, userUid))
        .orderBy(desc(syncEconomyEvents.occurredAt))
        .limit(120),
    ]);

    const studyJson = (ws.studyJson ?? {}) as Record<string, unknown>;
    const fitnessJson = (ws.fitnessJson ?? {}) as Record<string, unknown>;
    const healthJson = (ws.healthJson ?? {}) as Record<string, unknown>;

    const resolvedStudySessions: StudySession[] =
      studySessionRows.length > 0
        ? studySessionRows.map((s) => ({
            id: s.id,
            subjectId: s.subjectId,
            subjectName: s.subjectName,
            durationMinutes: s.durationMinutes,
            sessionType: s.sessionType as StudySession['sessionType'],
            scorePercent: s.scorePercent ?? undefined,
            completedAt: s.completedAt,
          }))
        : ((studyJson.studySessions ?? []) as StudySession[]);

    const resolvedWorkouts: CompletedWorkout[] =
      workoutLogRows.length > 0
        ? workoutLogRows.map((w) => ({
            id: w.id,
            dayNumber: w.dayNumber,
            title: w.title,
            durationSeconds: w.durationSeconds,
            totalWorkingSets: w.totalWorkingSets,
            totalVolumeKg: w.totalVolumeKg,
            prsAchieved: w.prsAchieved,
            feedback: w.feedback as CompletedWorkout['feedback'],
            completedAt: w.completedAt,
          }))
        : ((fitnessJson.completedWorkouts ?? []) as CompletedWorkout[]);

    const resolvedPrs: PersonalRecord[] =
      prRows.length > 0
        ? prRows.map((pr) => ({
            id: pr.id,
            exerciseName: pr.exerciseName,
            weightKg: pr.weightKg,
            reps: pr.reps,
            estimated1RmKg: pr.estimated1RmKg,
            achievedAt: pr.achievedAt,
          }))
        : ((fitnessJson.personalRecords ?? []) as PersonalRecord[]);

    const resolvedHydration: HydrationEntry[] =
      hydrationRows.length > 0
        ? hydrationRows.map((h) => ({
            id: h.id,
            amountMl: h.amountMl,
            date: h.date,
            loggedAt: h.loggedAt,
          }))
        : ((healthJson.hydrationLogs ?? []) as HydrationEntry[]);

    const resolvedMoods: MoodEntry[] =
      moodRows.length > 0
        ? moodRows.map((m) => ({
            id: m.id,
            date: m.date,
            score: Math.max(1, Math.min(5, m.score)) as MoodEntry['score'],
            label: m.label as MoodEntry['label'],
            energy: m.energy,
            note: m.note,
            privacyLevel: m.privacyLevel as MoodEntry['privacyLevel'],
            loggedAt: m.loggedAt,
          }))
        : ((healthJson.moodEntries ?? []) as MoodEntry[]);

    const reconstructed: LivoxyAccountData = {
      accountId: `google_${userUid}`,
      tasks: taskRows.map((t) => ({
        id: t.id,
        title: t.title,
        notes: t.notes ?? undefined,
        category: t.category as TaskItem['category'],
        priority: t.priority as TaskItem['priority'],
        dueDate: t.dueDate,
        estimatedMinutes: t.estimatedMinutes,
        completed: t.completed,
        completedAt: t.completedAt ?? undefined,
        goalId: t.goalId ?? undefined,
        scheduledStartMinute: t.scheduledStartMinute ?? undefined,
        pinnedDate: t.pinnedDate ?? undefined,
        privacyLevel: t.privacyLevel as TaskItem['privacyLevel'],
        createdAt: t.createdAt,
      })),
      habits: habitRows.map((h) => ({
        id: h.id,
        title: h.title,
        category: h.category as HabitItem['category'],
        frequency: h.frequency as HabitItem['frequency'],
        targetTime: h.targetTime ?? undefined,
        streak: h.streak,
        bestStreak: h.bestStreak,
        completedDates: Array.isArray(h.completedDatesJson) ? h.completedDatesJson : [],
        privacyLevel: h.privacyLevel as HabitItem['privacyLevel'],
        createdAt: h.createdAt,
      })),
      goals: goalRows.map((g) => ({
        id: g.id,
        title: g.title,
        description: g.description,
        category: g.category as GoalItem['category'],
        targetDate: g.targetDate,
        status: g.status as GoalItem['status'],
        milestones: (g.milestonesJson ?? []) as GoalItem['milestones'],
        privacyLevel: g.privacyLevel as GoalItem['privacyLevel'],
        createdAt: g.createdAt,
      })),
      studySubjects: (studyJson.studySubjects ?? []) as LivoxyAccountData['studySubjects'],
      studySessions: resolvedStudySessions,
      activeStudyTimer: (studyJson.activeStudyTimer ?? null) as LivoxyAccountData['activeStudyTimer'],
      fitnessProgram: (fitnessJson.fitnessProgram ?? []) as LivoxyAccountData['fitnessProgram'],
      currentProgramDay: Number(fitnessJson.currentProgramDay ?? 1),
      activeWorkout: (fitnessJson.activeWorkout ?? null) as LivoxyAccountData['activeWorkout'],
      completedWorkouts: resolvedWorkouts,
      personalRecords: resolvedPrs,
      hydrationLogs: resolvedHydration,
      moodEntries: resolvedMoods,
      progression: ws.progressionJson as unknown as LivoxyAccountData['progression'],
      economy: ws.economyJson as unknown as LivoxyAccountData['economy'],
      universalEvents: uniRows.map((e) => ({
        id: e.id,
        accountId: `google_${userUid}`,
        eventType: e.eventType,
        aggregateType: e.aggregateType as UniversalEvent['aggregateType'],
        aggregateId: e.aggregateId,
        occurredAt: e.occurredAt,
        idempotencyKey: e.idempotencyKey,
        privacyLevel: e.privacyLevel as UniversalEvent['privacyLevel'],
        summary: e.summary,
        syncStatus: 'synced',
      })),
      economyEvents: ecoRows.map((e) => ({
        id: e.id,
        accountId: `google_${userUid}`,
        eventType: e.eventType as LivoxyAccountData['economyEvents'][number]['eventType'],
        domain: e.domain as LivoxyAccountData['economyEvents'][number]['domain'],
        deltaXp: e.deltaXp,
        deltaCoins: e.deltaCoins,
        referenceId: e.referenceId,
        idempotencyKey: e.idempotencyKey,
        occurredAt: e.occurredAt,
        syncStatus: 'synced',
      })),
      aiMessages: msgRows.map((m) => ({
        id: m.id,
        role: m.role as 'user' | 'assistant',
        content: m.content,
        timestamp: m.createdAt,
        model: m.model ?? undefined,
        source: (m.source as LivoxyAccountData['aiMessages'][number]['source']) ?? undefined,
        provenance: (m.provenance as LivoxyAccountData['aiMessages'][number]['provenance']) ?? undefined,
        confidence: m.confidence ?? undefined,
        contextWordCount: m.contextWordCount ?? undefined,
        citations: m.citationsJson ?? undefined,
        proposedActions: (m.proposedActionsJson ?? undefined) as LivoxyAccountData['aiMessages'][number]['proposedActions'],
      })),
      aiMemories: memRows.map((mem) => ({
        id: mem.id,
        category: mem.category as AIMemoryRecord['category'],
        content: mem.content,
        durable: mem.durable,
        privacyLevel: mem.privacyLevel as AIMemoryRecord['privacyLevel'],
        createdAt: mem.createdAt,
      })),
      aiActionLedger: (ws.aiActionLedgerJson ?? []) as LivoxyAccountData['aiActionLedger'],
      activePlan: (ws.activePlanJson ?? null) as unknown as LivoxyAccountData['activePlan'],
      proactiveRecommendations: (ws.recommendationsJson ?? []) as LivoxyAccountData['proactiveRecommendations'],
      legalChecklist: (ws.legalChecklistJson ?? []) as LivoxyAccountData['legalChecklist'],
      lastSyncedAt: ws.updatedAt.toISOString(),
    };

    return {
      exists: true,
      data: reconstructed,
      preferences: ws.preferencesJson as Partial<AppPreferences>,
      revision: ws.revision ?? 1,
      updatedAt: ws.updatedAt.toISOString(),
    };
  } catch (error) {
    console.error('Failed to load workspace snapshot:', error);
    throw new Error('Unable to load workspace from database.', {cause: error});
  }
}

// ============================================================================
// Granular Relational CRUD (strict per-UID ownership verification)
// ============================================================================

export async function listUserTasks(userUid: string) {
  return db.select().from(tasks).where(eq(tasks.userUid, userUid)).orderBy(asc(tasks.sortOrder));
}

export async function upsertUserTask(userUid: string, t: TaskItem, sortOrder = 0) {
  const existing = await db
    .select({userUid: tasks.userUid})
    .from(tasks)
    .where(eq(tasks.id, t.id))
    .limit(1);
  if (existing[0] && existing[0].userUid !== userUid) {
    throw new Error('Forbidden: task belongs to another account.');
  }

  const res = await db
    .insert(tasks)
    .values({
      id: t.id,
      userUid,
      title: String(t.title || '').slice(0, 240),
      notes: t.notes ? String(t.notes).slice(0, 2000) : null,
      category: t.category || 'Personal',
      priority: t.priority || 'medium',
      dueDate: t.dueDate || utcDateKey(),
      estimatedMinutes: Math.max(5, Math.min(480, Math.round(t.estimatedMinutes || 25))),
      completed: Boolean(t.completed),
      completedAt: t.completedAt ?? null,
      goalId: t.goalId ?? null,
      scheduledStartMinute:
        typeof t.scheduledStartMinute === 'number' ? Math.round(t.scheduledStartMinute) : null,
      pinnedDate: t.pinnedDate ?? null,
      privacyLevel: t.privacyLevel || 'standard',
      sortOrder,
      createdAt: t.createdAt || new Date().toISOString(),
    })
    .onConflictDoUpdate({
      target: tasks.id,
      set: {
        title: String(t.title || '').slice(0, 240),
        notes: t.notes ? String(t.notes).slice(0, 2000) : null,
        category: t.category || 'Personal',
        priority: t.priority || 'medium',
        dueDate: t.dueDate || utcDateKey(),
        estimatedMinutes: Math.max(5, Math.min(480, Math.round(t.estimatedMinutes || 25))),
        completed: Boolean(t.completed),
        completedAt: t.completedAt ?? null,
        goalId: t.goalId ?? null,
        scheduledStartMinute:
          typeof t.scheduledStartMinute === 'number' ? Math.round(t.scheduledStartMinute) : null,
        pinnedDate: t.pinnedDate ?? null,
        privacyLevel: t.privacyLevel || 'standard',
        sortOrder,
      },
    })
    .returning();
  return res[0];
}

export async function deleteUserTask(userUid: string, taskId: string) {
  await db.delete(tasks).where(and(eq(tasks.userUid, userUid), eq(tasks.id, taskId)));
}

export async function listUserHabits(userUid: string) {
  return db.select().from(habits).where(eq(habits.userUid, userUid)).orderBy(asc(habits.sortOrder));
}

export async function upsertUserHabit(userUid: string, h: HabitItem, sortOrder = 0) {
  const existing = await db
    .select({userUid: habits.userUid})
    .from(habits)
    .where(eq(habits.id, h.id))
    .limit(1);
  if (existing[0] && existing[0].userUid !== userUid) {
    throw new Error('Forbidden: habit belongs to another account.');
  }

  const res = await db
    .insert(habits)
    .values({
      id: h.id,
      userUid,
      title: String(h.title || '').slice(0, 180),
      category: h.category || 'Personal',
      frequency: h.frequency || 'daily',
      targetTime: h.targetTime ?? null,
      streak: Math.max(0, Math.round(h.streak || 0)),
      bestStreak: Math.max(0, Math.round(h.bestStreak || 0)),
      completedDatesJson: Array.isArray(h.completedDates) ? h.completedDates.slice(-365) : [],
      privacyLevel: h.privacyLevel || 'standard',
      sortOrder,
      createdAt: h.createdAt || new Date().toISOString(),
    })
    .onConflictDoUpdate({
      target: habits.id,
      set: {
        title: String(h.title || '').slice(0, 180),
        category: h.category || 'Personal',
        frequency: h.frequency || 'daily',
        targetTime: h.targetTime ?? null,
        streak: Math.max(0, Math.round(h.streak || 0)),
        bestStreak: Math.max(0, Math.round(h.bestStreak || 0)),
        completedDatesJson: Array.isArray(h.completedDates) ? h.completedDates.slice(-365) : [],
        privacyLevel: h.privacyLevel || 'standard',
        sortOrder,
      },
    })
    .returning();
  return res[0];
}

export async function deleteUserHabit(userUid: string, habitId: string) {
  await db.delete(habits).where(and(eq(habits.userUid, userUid), eq(habits.id, habitId)));
}

export async function listUserGoals(userUid: string) {
  return db.select().from(goals).where(eq(goals.userUid, userUid)).orderBy(desc(goals.createdAt));
}

export async function upsertUserGoal(userUid: string, g: GoalItem) {
  const existing = await db
    .select({userUid: goals.userUid})
    .from(goals)
    .where(eq(goals.id, g.id))
    .limit(1);
  if (existing[0] && existing[0].userUid !== userUid) {
    throw new Error('Forbidden: goal belongs to another account.');
  }

  const res = await db
    .insert(goals)
    .values({
      id: g.id,
      userUid,
      title: String(g.title || '').slice(0, 200),
      description: String(g.description || '').slice(0, 1500),
      category: g.category || 'Goals',
      targetDate: g.targetDate || utcDateKey(),
      status: g.status || 'active',
      milestonesJson: Array.isArray(g.milestones) ? g.milestones : [],
      privacyLevel: g.privacyLevel || 'standard',
      createdAt: g.createdAt || new Date().toISOString(),
    })
    .onConflictDoUpdate({
      target: goals.id,
      set: {
        title: String(g.title || '').slice(0, 200),
        description: String(g.description || '').slice(0, 1500),
        category: g.category || 'Goals',
        targetDate: g.targetDate || utcDateKey(),
        status: g.status || 'active',
        milestonesJson: Array.isArray(g.milestones) ? g.milestones : [],
        privacyLevel: g.privacyLevel || 'standard',
      },
    })
    .returning();
  return res[0];
}

export async function deleteUserGoal(userUid: string, goalId: string) {
  await db.delete(goals).where(and(eq(goals.userUid, userUid), eq(goals.id, goalId)));
}

export async function listUserMemories(userUid: string) {
  return db.select().from(aiMemories).where(eq(aiMemories.userUid, userUid)).orderBy(desc(aiMemories.createdAt));
}

export async function upsertUserMemory(userUid: string, mem: AIMemoryRecord) {
  const existing = await db
    .select({userUid: aiMemories.userUid})
    .from(aiMemories)
    .where(eq(aiMemories.id, mem.id))
    .limit(1);
  if (existing[0] && existing[0].userUid !== userUid) {
    throw new Error('Forbidden: memory belongs to another account.');
  }

  const res = await db
    .insert(aiMemories)
    .values({
      id: mem.id,
      userUid,
      category: mem.category || 'Preference',
      content: String(mem.content || '').slice(0, 600),
      durable: Boolean(mem.durable ?? true),
      privacyLevel: mem.privacyLevel || 'standard',
      createdAt: mem.createdAt || new Date().toISOString(),
    })
    .onConflictDoUpdate({
      target: aiMemories.id,
      set: {
        category: mem.category || 'Preference',
        content: String(mem.content || '').slice(0, 600),
        durable: Boolean(mem.durable ?? true),
        privacyLevel: mem.privacyLevel || 'standard',
      },
    })
    .returning();
  return res[0];
}

export async function deleteUserMemory(userUid: string, memoryId: string) {
  await db.delete(aiMemories).where(and(eq(aiMemories.userUid, userUid), eq(aiMemories.id, memoryId)));
}

export async function listStudySessions(userUid: string) {
  return db
    .select()
    .from(studySessions)
    .where(eq(studySessions.userUid, userUid))
    .orderBy(desc(studySessions.completedAt))
    .limit(200);
}

export async function insertStudySession(userUid: string, s: StudySession) {
  const existing = await db
    .select({userUid: studySessions.userUid})
    .from(studySessions)
    .where(eq(studySessions.id, s.id))
    .limit(1);
  if (existing[0] && existing[0].userUid !== userUid) {
    throw new Error('Forbidden: session belongs to another account.');
  }

  const res = await db
    .insert(studySessions)
    .values({
      id: s.id,
      userUid,
      subjectId: s.subjectId,
      subjectName: s.subjectName,
      durationMinutes: Math.max(1, Math.min(600, Math.round(s.durationMinutes))),
      sessionType: s.sessionType || 'focus',
      scorePercent: typeof s.scorePercent === 'number' ? Math.round(s.scorePercent) : null,
      completedAt: s.completedAt || new Date().toISOString(),
    })
    .onConflictDoNothing()
    .returning();
  return res[0] ?? s;
}

export async function listWorkoutLogs(userUid: string) {
  const [workouts, prs] = await Promise.all([
    db
      .select()
      .from(workoutLogs)
      .where(eq(workoutLogs.userUid, userUid))
      .orderBy(desc(workoutLogs.completedAt))
      .limit(200),
    db
      .select()
      .from(personalRecords)
      .where(eq(personalRecords.userUid, userUid))
      .orderBy(desc(personalRecords.achievedAt))
      .limit(150),
  ]);
  return {workouts, personalRecords: prs};
}

export async function insertWorkoutLog(
  userUid: string,
  w: CompletedWorkout,
  newPrs: PersonalRecord[] = [],
) {
  const existing = await db
    .select({userUid: workoutLogs.userUid})
    .from(workoutLogs)
    .where(eq(workoutLogs.id, w.id))
    .limit(1);
  if (existing[0] && existing[0].userUid !== userUid) {
    throw new Error('Forbidden: workout belongs to another account.');
  }

  const inserted = await db
    .insert(workoutLogs)
    .values({
      id: w.id,
      userUid,
      dayNumber: Math.max(1, Math.round(w.dayNumber || 1)),
      title: String(w.title || 'Workout').slice(0, 180),
      durationSeconds: Math.max(0, Math.round(w.durationSeconds || 0)),
      totalWorkingSets: Math.max(0, Math.round(w.totalWorkingSets || 0)),
      totalVolumeKg: Math.max(0, Number(w.totalVolumeKg || 0)),
      prsAchieved: Math.max(0, Math.round(w.prsAchieved || 0)),
      feedback: w.feedback || 'optimal',
      completedAt: w.completedAt || new Date().toISOString(),
    })
    .onConflictDoNothing()
    .returning();

  for (const pr of newPrs) {
    await db
      .insert(personalRecords)
      .values({
        id: pr.id,
        userUid,
        exerciseName: String(pr.exerciseName || '').slice(0, 160),
        weightKg: Math.max(0, Number(pr.weightKg || 0)),
        reps: Math.max(1, Math.round(pr.reps || 1)),
        estimated1RmKg: Math.max(0, Number(pr.estimated1RmKg || 0)),
        achievedAt: pr.achievedAt || new Date().toISOString(),
      })
      .onConflictDoNothing();
  }

  return inserted[0] ?? w;
}

export async function listHydrationLogs(userUid: string) {
  return db
    .select()
    .from(hydrationLogs)
    .where(eq(hydrationLogs.userUid, userUid))
    .orderBy(desc(hydrationLogs.loggedAt))
    .limit(300);
}

export async function insertHydrationLog(userUid: string, entry: HydrationEntry) {
  const existing = await db
    .select({userUid: hydrationLogs.userUid})
    .from(hydrationLogs)
    .where(eq(hydrationLogs.id, entry.id))
    .limit(1);
  if (existing[0] && existing[0].userUid !== userUid) {
    throw new Error('Forbidden: hydration entry belongs to another account.');
  }

  const res = await db
    .insert(hydrationLogs)
    .values({
      id: entry.id,
      userUid,
      amountMl: Math.max(10, Math.min(5000, Math.round(entry.amountMl))),
      date: entry.date || utcDateKey(),
      loggedAt: entry.loggedAt || new Date().toISOString(),
    })
    .onConflictDoNothing()
    .returning();
  return res[0] ?? entry;
}

export async function listMoodEntries(userUid: string) {
  return db
    .select()
    .from(moodEntries)
    .where(eq(moodEntries.userUid, userUid))
    .orderBy(desc(moodEntries.loggedAt))
    .limit(200);
}

export async function insertMoodEntry(userUid: string, entry: MoodEntry) {
  const existing = await db
    .select({userUid: moodEntries.userUid})
    .from(moodEntries)
    .where(eq(moodEntries.id, entry.id))
    .limit(1);
  if (existing[0] && existing[0].userUid !== userUid) {
    throw new Error('Forbidden: mood entry belongs to another account.');
  }

  const res = await db
    .insert(moodEntries)
    .values({
      id: entry.id,
      userUid,
      date: entry.date || utcDateKey(),
      score: Math.max(1, Math.min(5, Math.round(entry.score))),
      label: entry.label || 'Steady',
      energy: Math.max(1, Math.min(10, Math.round(entry.energy))),
      note: String(entry.note || '').slice(0, 1000),
      privacyLevel: entry.privacyLevel || 'privateSensitive',
      loggedAt: entry.loggedAt || new Date().toISOString(),
    })
    .onConflictDoNothing()
    .returning();
  return res[0] ?? entry;
}

// ============================================================================
// Server-Side SQL Analytics, Full-Text Search & Paginated Activity
// ============================================================================

export async function getAnalyticsSummary(
  userUid: string,
  period: 'daily' | 'weekly' | 'monthly',
): Promise<ServerAnalyticsSummary> {
  const now = new Date();
  const todayKey = utcDateKey(now);
  const windowDays = period === 'daily' ? 1 : period === 'weekly' ? 7 : 30;
  const startDate = new Date(now.getTime() - (windowDays - 1) * 86_400_000);
  startDate.setUTCHours(0, 0, 0, 0);
  const windowStartIso = startDate.toISOString();
  const windowStartKey = utcDateKey(startDate);

  const [
    taskRows,
    habitRows,
    studyRows,
    workoutRows,
    prCountRows,
    hydrationRows,
    moodRows,
    ecoRows,
  ] = await Promise.all([
    db.select().from(tasks).where(eq(tasks.userUid, userUid)),
    db.select().from(habits).where(eq(habits.userUid, userUid)),
    db
      .select()
      .from(studySessions)
      .where(and(eq(studySessions.userUid, userUid), gte(studySessions.completedAt, windowStartIso))),
    db
      .select()
      .from(workoutLogs)
      .where(and(eq(workoutLogs.userUid, userUid), gte(workoutLogs.completedAt, windowStartIso))),
    db
      .select({count: sql<number>`count(*)::int`})
      .from(personalRecords)
      .where(eq(personalRecords.userUid, userUid)),
    db
      .select()
      .from(hydrationLogs)
      .where(and(eq(hydrationLogs.userUid, userUid), gte(hydrationLogs.date, windowStartKey))),
    db
      .select()
      .from(moodEntries)
      .where(and(eq(moodEntries.userUid, userUid), gte(moodEntries.date, windowStartKey))),
    db
      .select()
      .from(syncEconomyEvents)
      .where(and(eq(syncEconomyEvents.userUid, userUid), gte(syncEconomyEvents.occurredAt, windowStartIso))),
  ]);

  const tasksTotal = taskRows.length;
  const tasksCompleted = taskRows.filter((t) => t.completed).length;
  const tasksCompletedInPeriod = taskRows.filter(
    (t) => t.completed && t.completedAt && t.completedAt >= windowStartIso,
  ).length;

  const habitsCount = habitRows.length;
  const habitsCompletedToday = habitRows.filter(
    (h) => Array.isArray(h.completedDatesJson) && h.completedDatesJson.includes(todayKey),
  ).length;

  const studyMinutesInPeriod = studyRows.reduce((sum, s) => sum + (s.durationMinutes || 0), 0);
  const workoutsInPeriod = workoutRows.length;
  const workoutVolumeKgInPeriod = Math.round(
    workoutRows.reduce((sum, w) => sum + Number(w.totalVolumeKg || 0), 0),
  );

  const hydrationByDate = new Map<string, number>();
  let hydrationTodayMl = 0;
  for (const h of hydrationRows) {
    hydrationByDate.set(h.date, (hydrationByDate.get(h.date) ?? 0) + h.amountMl);
    if (h.date === todayKey) hydrationTodayMl += h.amountMl;
  }
  const hydrationDaysLogged = hydrationByDate.size;
  const hydrationTotalMl = Array.from(hydrationByDate.values()).reduce((a, b) => a + b, 0);
  const hydrationAvgDailyMl =
    hydrationDaysLogged > 0 ? Math.round(hydrationTotalMl / hydrationDaysLogged) : 0;

  const moodAvgScore =
    moodRows.length > 0
      ? Number((moodRows.reduce((s, m) => s + m.score, 0) / moodRows.length).toFixed(1))
      : null;
  const moodAvgEnergy =
    moodRows.length > 0
      ? Number((moodRows.reduce((s, m) => s + m.energy, 0) / moodRows.length).toFixed(1))
      : null;

  const domainXpBreakdown: Record<XpDomain, number> = {
    execution: 0,
    discipline: 0,
    intellect: 0,
    vitality: 0,
  };
  let xpEarnedInPeriod = 0;
  let coinsEarnedInPeriod = 0;
  for (const e of ecoRows) {
    if (e.deltaXp > 0) xpEarnedInPeriod += e.deltaXp;
    if (e.deltaCoins > 0) coinsEarnedInPeriod += e.deltaCoins;
    if (
      e.domain === 'execution' ||
      e.domain === 'discipline' ||
      e.domain === 'intellect' ||
      e.domain === 'vitality'
    ) {
      domainXpBreakdown[e.domain] += Math.max(0, e.deltaXp);
    }
  }

  // Build daily trend buckets (7 days for daily/weekly, 14 days for monthly)
  const trendDays = period === 'monthly' ? 14 : 7;
  const dailyTrend: ServerAnalyticsSummary['dailyTrend'] = [];
  for (let i = trendDays - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86_400_000);
    const key = utcDateKey(d);
    const dayTasks = taskRows.filter((t) => t.completed && t.completedAt?.startsWith(key)).length;
    const dayStudy = studyRows
      .filter((s) => s.completedAt.startsWith(key))
      .reduce((sum, s) => sum + s.durationMinutes, 0);
    const dayXp = ecoRows
      .filter((e) => e.occurredAt.startsWith(key) && e.deltaXp > 0)
      .reduce((sum, e) => sum + e.deltaXp, 0);
    dailyTrend.push({
      date: key,
      tasksCompleted: dayTasks,
      studyMinutes: dayStudy,
      xpEarned: dayXp,
    });
  }

  return {
    period,
    windowStartIso,
    tasksTotal,
    tasksCompleted,
    tasksCompletedInPeriod,
    habitsCount,
    habitsCompletedToday,
    studyMinutesInPeriod,
    studySessionsInPeriod: studyRows.length,
    workoutsInPeriod,
    workoutVolumeKgInPeriod,
    personalRecordsTotal: prCountRows[0]?.count ?? 0,
    hydrationAvgDailyMl,
    hydrationTodayMl,
    moodAvgScore,
    moodAvgEnergy,
    xpEarnedInPeriod,
    coinsEarnedInPeriod,
    domainXpBreakdown,
    dailyTrend,
    generatedAt: now.toISOString(),
  };
}

export async function searchWorkspace(
  userUid: string,
  query: string,
  scope: 'all' | 'tasks' | 'habits' | 'goals' | 'memories' | 'activity' | 'chat' = 'all',
  limit = 20,
  offset = 0,
): Promise<{hits: WorkspaceSearchHit[]; total: number; hasMore: boolean}> {
  const pattern = `%${escapeLikePattern(query.trim())}%`;
  const hits: WorkspaceSearchHit[] = [];

  const runTasks = scope === 'all' || scope === 'tasks';
  const runHabits = scope === 'all' || scope === 'habits';
  const runGoals = scope === 'all' || scope === 'goals';
  const runMemories = scope === 'all' || scope === 'memories';
  const runActivity = scope === 'all' || scope === 'activity';
  const runChat = scope === 'all' || scope === 'chat';

  const [tRows, hRows, gRows, mRows, aRows, cRows] = await Promise.all([
    runTasks
      ? db
          .select()
          .from(tasks)
          .where(
            and(
              eq(tasks.userUid, userUid),
              or(ilike(tasks.title, pattern), ilike(tasks.notes, pattern), ilike(tasks.category, pattern)),
            ),
          )
          .orderBy(desc(tasks.createdAt))
          .limit(25)
      : Promise.resolve([]),
    runHabits
      ? db
          .select()
          .from(habits)
          .where(and(eq(habits.userUid, userUid), or(ilike(habits.title, pattern), ilike(habits.category, pattern))))
          .orderBy(desc(habits.createdAt))
          .limit(20)
      : Promise.resolve([]),
    runGoals
      ? db
          .select()
          .from(goals)
          .where(
            and(
              eq(goals.userUid, userUid),
              or(ilike(goals.title, pattern), ilike(goals.description, pattern)),
            ),
          )
          .orderBy(desc(goals.createdAt))
          .limit(20)
      : Promise.resolve([]),
    runMemories
      ? db
          .select()
          .from(aiMemories)
          .where(
            and(
              eq(aiMemories.userUid, userUid),
              or(ilike(aiMemories.content, pattern), ilike(aiMemories.category, pattern)),
            ),
          )
          .orderBy(desc(aiMemories.createdAt))
          .limit(20)
      : Promise.resolve([]),
    runActivity
      ? db
          .select()
          .from(syncUniversalEvents)
          .where(
            and(
              eq(syncUniversalEvents.userUid, userUid),
              or(
                ilike(syncUniversalEvents.summary, pattern),
                ilike(syncUniversalEvents.eventType, pattern),
              ),
            ),
          )
          .orderBy(desc(syncUniversalEvents.occurredAt))
          .limit(25)
      : Promise.resolve([]),
    runChat
      ? db
          .select()
          .from(aiMessages)
          .where(and(eq(aiMessages.userUid, userUid), ilike(aiMessages.content, pattern)))
          .orderBy(desc(aiMessages.createdAt))
          .limit(20)
      : Promise.resolve([]),
  ]);

  for (const t of tRows) {
    hits.push({
      id: t.id,
      kind: 'task',
      title: t.title,
      subtitle: `${t.category} · ${t.completed ? 'Done' : `Due ${t.dueDate}`}`,
      route: 'tasks',
      timestamp: t.createdAt,
      badge: t.priority,
    });
  }
  for (const h of hRows) {
    hits.push({
      id: h.id,
      kind: 'habit',
      title: h.title,
      subtitle: `${h.category} · ${h.streak} day streak`,
      route: 'habits',
      timestamp: h.createdAt,
      badge: h.frequency,
    });
  }
  for (const g of gRows) {
    hits.push({
      id: g.id,
      kind: 'goal',
      title: g.title,
      subtitle: g.description ? g.description.slice(0, 90) : `Target ${g.targetDate}`,
      route: 'goals',
      timestamp: g.createdAt,
      badge: g.status,
    });
  }
  for (const m of mRows) {
    hits.push({
      id: m.id,
      kind: 'memory',
      title: m.content.slice(0, 100),
      subtitle: `Assistant Memory · ${m.category}`,
      route: 'ai',
      timestamp: m.createdAt,
      badge: m.category,
    });
  }
  for (const a of aRows) {
    hits.push({
      id: a.id,
      kind: 'activity',
      title: a.summary,
      subtitle: `${a.aggregateType} · ${a.occurredAt.slice(0, 10)}`,
      route: 'activity',
      timestamp: a.occurredAt,
      badge: a.aggregateType,
    });
  }
  for (const c of cRows) {
    hits.push({
      id: c.id,
      kind: 'chat',
      title: c.content.replace(/\s+/g, ' ').slice(0, 110),
      subtitle: c.role === 'user' ? 'You in Assistant' : 'LIVOXY Assistant',
      route: 'ai',
      timestamp: c.createdAt,
      badge: c.role,
    });
  }

  const total = hits.length;
  const sliced = hits.slice(offset, offset + limit);
  return {
    hits: sliced,
    total,
    hasMore: offset + sliced.length < total,
  };
}

export async function listActivityPaginated(
  userUid: string,
  opts: {aggregateType?: string; query?: string; limit?: number; offset?: number},
): Promise<{items: UniversalEvent[]; total: number; hasMore: boolean}> {
  const limit = Math.max(1, Math.min(100, opts.limit ?? 30));
  const offset = Math.max(0, opts.offset ?? 0);

  const conditions = [eq(syncUniversalEvents.userUid, userUid)];
  if (opts.aggregateType && opts.aggregateType !== 'all') {
    conditions.push(eq(syncUniversalEvents.aggregateType, opts.aggregateType));
  }
  if (opts.query && opts.query.trim()) {
    const pattern = `%${escapeLikePattern(opts.query.trim())}%`;
    const searchCond = or(
      ilike(syncUniversalEvents.summary, pattern),
      ilike(syncUniversalEvents.eventType, pattern),
    );
    if (searchCond) conditions.push(searchCond);
  }

  const whereClause = and(...conditions);

  const [countRes, rows] = await Promise.all([
    db
      .select({count: sql<number>`count(*)::int`})
      .from(syncUniversalEvents)
      .where(whereClause),
    db
      .select()
      .from(syncUniversalEvents)
      .where(whereClause)
      .orderBy(desc(syncUniversalEvents.occurredAt))
      .limit(limit)
      .offset(offset),
  ]);

  const total = countRes[0]?.count ?? 0;
  const items: UniversalEvent[] = rows.map((e) => ({
    id: e.id,
    accountId: `google_${userUid}`,
    eventType: e.eventType,
    aggregateType: e.aggregateType as UniversalEvent['aggregateType'],
    aggregateId: e.aggregateId,
    occurredAt: e.occurredAt,
    idempotencyKey: e.idempotencyKey,
    privacyLevel: e.privacyLevel as UniversalEvent['privacyLevel'],
    summary: e.summary,
    syncStatus: 'synced',
  }));

  return {
    items,
    total,
    hasMore: offset + items.length < total,
  };
}

export async function exportFullWorkspace(userUid: string) {
  const snapshot = await loadWorkspaceSnapshot(userUid);
  if (!snapshot.exists || !snapshot.data) {
    return null;
  }
  return {
    product: 'LIVOXY',
    backupVersion: 2,
    exportedAt: new Date().toISOString(),
    revision: snapshot.revision ?? 1,
    data: snapshot.data,
    preferences: snapshot.preferences ?? {},
  };
}

export async function restoreFullWorkspace(
  userUid: string,
  data: LivoxyAccountData,
  preferences: AppPreferences,
) {
  const result = await saveWorkspaceSnapshot(userUid, data, preferences, {force: true});
  if (result.conflict) {
    throw new Error('Unexpected restore conflict.');
  }
  return {
    savedAt: result.savedAt,
    revision: result.revision,
  };
}

// ============================================================================
// Idempotent Event Sync Push / Pull
// ============================================================================

export async function pushDbSyncEvents(
  userUid: string,
  universalEvts: Array<{
    id: string;
    eventType: string;
    aggregateType: string;
    aggregateId: string;
    occurredAt: string;
    idempotencyKey: string;
    privacyLevel?: string;
    summary: string;
    payload?: Record<string, unknown>;
  }>,
  economyEvts: Array<{
    id: string;
    eventType: string;
    domain: string;
    deltaXp: number;
    deltaCoins: number;
    referenceId: string;
    idempotencyKey: string;
    occurredAt: string;
  }>,
) {
  try {
    const syncedUniversalIds: string[] = [];
    const duplicateUniversalIds: string[] = [];
    const syncedEconomyIds: string[] = [];
    const duplicateEconomyIds: string[] = [];

    for (const evt of universalEvts) {
      if (!evt?.idempotencyKey) continue;
      const inserted = await db
        .insert(syncUniversalEvents)
        .values({
          id: evt.id,
          userUid,
          idempotencyKey: evt.idempotencyKey,
          eventType: evt.eventType,
          aggregateType: evt.aggregateType,
          aggregateId: evt.aggregateId,
          privacyLevel: evt.privacyLevel || 'standard',
          summary: evt.summary,
          payloadJson: evt.payload ?? null,
          occurredAt: evt.occurredAt,
        })
        .onConflictDoNothing()
        .returning({id: syncUniversalEvents.id});

      if (inserted.length > 0) syncedUniversalIds.push(evt.id);
      else duplicateUniversalIds.push(evt.id);
    }

    for (const eco of economyEvts) {
      if (!eco?.idempotencyKey) continue;
      const inserted = await db
        .insert(syncEconomyEvents)
        .values({
          id: eco.id,
          userUid,
          idempotencyKey: eco.idempotencyKey,
          eventType: eco.eventType,
          domain: eco.domain,
          deltaXp: Math.round(eco.deltaXp || 0),
          deltaCoins: Math.round(eco.deltaCoins || 0),
          referenceId: eco.referenceId,
          occurredAt: eco.occurredAt,
        })
        .onConflictDoNothing()
        .returning({id: syncEconomyEvents.id});

      if (inserted.length > 0) syncedEconomyIds.push(eco.id);
      else duplicateEconomyIds.push(eco.id);
    }

    return {
      syncedUniversalIds,
      duplicateUniversalIds,
      syncedEconomyIds,
      duplicateEconomyIds,
      serverTimestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error('Failed to push sync events to PostgreSQL:', error);
    throw new Error('Unable to synchronize event ledger.', {cause: error});
  }
}

export async function pullDbSyncEvents(userUid: string, since?: string) {
  try {
    const uniWhere = since
      ? and(eq(syncUniversalEvents.userUid, userUid), gt(syncUniversalEvents.occurredAt, since))
      : eq(syncUniversalEvents.userUid, userUid);
    const ecoWhere = since
      ? and(eq(syncEconomyEvents.userUid, userUid), gt(syncEconomyEvents.occurredAt, since))
      : eq(syncEconomyEvents.userUid, userUid);

    const [universalEvents, economyEvents] = await Promise.all([
      db.select().from(syncUniversalEvents).where(uniWhere).orderBy(asc(syncUniversalEvents.occurredAt)),
      db.select().from(syncEconomyEvents).where(ecoWhere).orderBy(asc(syncEconomyEvents.occurredAt)),
    ]);

    return {
      universalEvents,
      economyEvents,
      serverTimestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error('Failed to pull sync events from PostgreSQL:', error);
    throw new Error('Unable to fetch event ledger.', {cause: error});
  }
}
