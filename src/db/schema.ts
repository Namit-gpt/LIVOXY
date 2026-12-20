import {relations} from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. Users (keyed directly by Firebase Auth UID string)
export const users = pgTable('users', {
  uid: text('uid').primaryKey(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('LIVOXY Member'),
  photoUrl: text('photo_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 2. Per-user Workspace Preferences, Bento Layout, and Domain Aggregates
export const userWorkspaces = pgTable('user_workspaces', {
  userUid: text('user_uid')
    .primaryKey()
    .references(() => users.uid, {onDelete: 'cascade'}),
  preferencesJson: jsonb('preferences_json').$type<Record<string, unknown>>().notNull(),
  progressionJson: jsonb('progression_json').$type<Record<string, unknown>>().notNull(),
  economyJson: jsonb('economy_json').$type<Record<string, unknown>>().notNull(),
  studyJson: jsonb('study_json').$type<Record<string, unknown>>().notNull(),
  fitnessJson: jsonb('fitness_json').$type<Record<string, unknown>>().notNull(),
  healthJson: jsonb('health_json').$type<Record<string, unknown>>().notNull(),
  recommendationsJson: jsonb('recommendations_json').$type<unknown[]>().notNull(),
  activePlanJson: jsonb('active_plan_json').$type<Record<string, unknown> | null>(),
  legalChecklistJson: jsonb('legal_checklist_json').$type<unknown[]>().notNull(),
  aiActionLedgerJson: jsonb('ai_action_ledger_json').$type<unknown[]>().notNull(),
  revision: integer('revision').notNull().default(1),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 3. Relational Tasks Table
export const tasks = pgTable('tasks', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, {onDelete: 'cascade'}),
  title: text('title').notNull(),
  notes: text('notes'),
  category: text('category').notNull().default('Personal'),
  priority: text('priority').notNull().default('medium'),
  dueDate: text('due_date').notNull(),
  estimatedMinutes: integer('estimated_minutes').notNull().default(25),
  completed: boolean('completed').notNull().default(false),
  completedAt: text('completed_at'),
  goalId: text('goal_id'),
  scheduledStartMinute: integer('scheduled_start_minute'),
  pinnedDate: text('pinned_date'),
  privacyLevel: text('privacy_level').notNull().default('standard'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

// 4. Relational Habits Table
export const habits = pgTable('habits', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, {onDelete: 'cascade'}),
  title: text('title').notNull(),
  category: text('category').notNull().default('Personal'),
  frequency: text('frequency').notNull().default('daily'),
  targetTime: text('target_time'),
  streak: integer('streak').notNull().default(0),
  bestStreak: integer('best_streak').notNull().default(0),
  completedDatesJson: jsonb('completed_dates_json').$type<string[]>().notNull().default([]),
  privacyLevel: text('privacy_level').notNull().default('standard'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

// 5. Relational Goals Table
export const goals = pgTable('goals', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, {onDelete: 'cascade'}),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  category: text('category').notNull().default('Goals'),
  targetDate: text('target_date').notNull(),
  status: text('status').notNull().default('active'),
  milestonesJson: jsonb('milestones_json').$type<unknown[]>().notNull().default([]),
  privacyLevel: text('privacy_level').notNull().default('standard'),
  createdAt: text('created_at').notNull(),
});

// 6. Multi-Turn AI Chat Messages Table
export const aiMessages = pgTable('ai_messages', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, {onDelete: 'cascade'}),
  role: text('role').notNull(),
  content: text('content').notNull(),
  model: text('model'),
  source: text('source'),
  provenance: text('provenance'),
  confidence: real('confidence'),
  contextWordCount: integer('context_word_count'),
  citationsJson: jsonb('citations_json').$type<Array<{title: string; uri: string}>>(),
  proposedActionsJson: jsonb('proposed_actions_json').$type<unknown[]>(),
  createdAt: text('created_at').notNull(),
});

// 7. Durable AI Memories Table
export const aiMemories = pgTable('ai_memories', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, {onDelete: 'cascade'}),
  category: text('category').notNull().default('Preference'),
  content: text('content').notNull(),
  durable: boolean('durable').notNull().default(true),
  privacyLevel: text('privacy_level').notNull().default('standard'),
  createdAt: text('created_at').notNull(),
});

// 8. Per-User Daily AI Quota Usage Ledger (Signed-in account quota enforcement)
export const aiQuotaUsage = pgTable(
  'ai_quota_usage',
  {
    id: text('id').primaryKey(),
    userUid: text('user_uid')
      .notNull()
      .references(() => users.uid, {onDelete: 'cascade'}),
    usageDate: text('usage_date').notNull(), // YYYY-MM-DD (UTC)
    standardChatsUsed: integer('standard_chats_used').notNull().default(0),
    deepChatsUsed: integer('deep_chats_used').notNull().default(0),
    webSearchesUsed: integer('web_searches_used').notNull().default(0),
    voiceSecondsUsed: integer('voice_seconds_used').notNull().default(0),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('ai_quota_user_date_idx').on(table.userUid, table.usageDate)],
);

// 9. PostgreSQL-Backed Idempotent Universal Event Ledger
export const syncUniversalEvents = pgTable(
  'sync_universal_events',
  {
    id: text('id').primaryKey(),
    userUid: text('user_uid')
      .notNull()
      .references(() => users.uid, {onDelete: 'cascade'}),
    idempotencyKey: text('idempotency_key').notNull(),
    eventType: text('event_type').notNull(),
    aggregateType: text('aggregate_type').notNull(),
    aggregateId: text('aggregate_id').notNull(),
    privacyLevel: text('privacy_level').notNull().default('standard'),
    summary: text('summary').notNull(),
    payloadJson: jsonb('payload_json').$type<Record<string, unknown> | null>(),
    occurredAt: text('occurred_at').notNull(),
  },
  (table) => [uniqueIndex('sync_universal_user_idem_idx').on(table.userUid, table.idempotencyKey)],
);

// 10. PostgreSQL-Backed Idempotent Economy Event Ledger
export const syncEconomyEvents = pgTable(
  'sync_economy_events',
  {
    id: text('id').primaryKey(),
    userUid: text('user_uid')
      .notNull()
      .references(() => users.uid, {onDelete: 'cascade'}),
    idempotencyKey: text('idempotency_key').notNull(),
    eventType: text('event_type').notNull(),
    domain: text('domain').notNull(),
    deltaXp: integer('delta_xp').notNull().default(0),
    deltaCoins: integer('delta_coins').notNull().default(0),
    referenceId: text('reference_id').notNull(),
    occurredAt: text('occurred_at').notNull(),
  },
  (table) => [uniqueIndex('sync_economy_user_idem_idx').on(table.userUid, table.idempotencyKey)],
);

// 11. Normalized Study Sessions Table
export const studySessions = pgTable('study_sessions', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, {onDelete: 'cascade'}),
  subjectId: text('subject_id').notNull(),
  subjectName: text('subject_name').notNull(),
  durationMinutes: integer('duration_minutes').notNull().default(25),
  sessionType: text('session_type').notNull().default('focus'),
  scorePercent: integer('score_percent'),
  completedAt: text('completed_at').notNull(),
});

// 12. Normalized Workout Logs Table
export const workoutLogs = pgTable('workout_logs', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, {onDelete: 'cascade'}),
  dayNumber: integer('day_number').notNull().default(1),
  title: text('title').notNull(),
  durationSeconds: integer('duration_seconds').notNull().default(0),
  totalWorkingSets: integer('total_working_sets').notNull().default(0),
  totalVolumeKg: real('total_volume_kg').notNull().default(0),
  prsAchieved: integer('prs_achieved').notNull().default(0),
  feedback: text('feedback').notNull().default('optimal'),
  completedAt: text('completed_at').notNull(),
});

// 13. Normalized Personal Records Table
export const personalRecords = pgTable('personal_records', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, {onDelete: 'cascade'}),
  exerciseName: text('exercise_name').notNull(),
  weightKg: real('weight_kg').notNull().default(0),
  reps: integer('reps').notNull().default(1),
  estimated1RmKg: real('estimated_1rm_kg').notNull().default(0),
  achievedAt: text('achieved_at').notNull(),
});

// 14. Normalized Hydration Logs Table
export const hydrationLogs = pgTable('hydration_logs', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, {onDelete: 'cascade'}),
  amountMl: integer('amount_ml').notNull().default(250),
  date: text('date').notNull(),
  loggedAt: text('logged_at').notNull(),
});

// 15. Normalized Mood Entries Table
export const moodEntries = pgTable('mood_entries', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, {onDelete: 'cascade'}),
  date: text('date').notNull(),
  score: integer('score').notNull().default(3),
  label: text('label').notNull().default('Steady'),
  energy: integer('energy').notNull().default(5),
  note: text('note').notNull().default(''),
  privacyLevel: text('privacy_level').notNull().default('privateSensitive'),
  loggedAt: text('logged_at').notNull(),
});

// Relations
export const usersRelations = relations(users, ({one, many}) => ({
  workspace: one(userWorkspaces, {
    fields: [users.uid],
    references: [userWorkspaces.userUid],
  }),
  tasks: many(tasks),
  habits: many(habits),
  goals: many(goals),
  aiMessages: many(aiMessages),
  aiMemories: many(aiMemories),
  aiQuotaUsage: many(aiQuotaUsage),
  universalEvents: many(syncUniversalEvents),
  economyEvents: many(syncEconomyEvents),
  studySessions: many(studySessions),
  workoutLogs: many(workoutLogs),
  personalRecords: many(personalRecords),
  hydrationLogs: many(hydrationLogs),
  moodEntries: many(moodEntries),
}));
