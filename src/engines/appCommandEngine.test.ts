import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {
  detectMassDestructiveIntent,
  extractAppControlActions,
  formatActionLabel,
  isActionPermittedByPolicy,
  shouldAutoApplyAction,
} from './appCommandEngine.ts';
import type {AppPreferences, LivoxyAccountData} from '../types/livoxy.ts';

const baseData = {
  accountId: 'test',
  tasks: [
    {
      id: 'task_1',
      title: 'Finish pitch deck',
      category: 'Work',
      priority: 'high',
      dueDate: '2026-12-20',
      estimatedMinutes: 45,
      completed: false,
      privacyLevel: 'standard',
      createdAt: '2026-12-19T00:00:00Z',
    },
  ],
  habits: [],
  goals: [
    {
      id: 'goal_1',
      title: 'Launch v2',
      description: 'Ship redesign',
      category: 'Goals',
      targetDate: '2026-12-31',
      status: 'active',
      milestones: [
        {id: 'ms_1', title: 'Polish AI screen', completed: false},
      ],
      privacyLevel: 'standard',
      createdAt: '2026-12-19T00:00:00Z',
    },
  ],
  studySubjects: [],
  studySessions: [],
  activeStudyTimer: null,
  fitnessProgram: [{dayNumber: 1, title: 'Push', focus: 'Chest', estimatedMinutes: 45, exercises: []}],
  currentProgramDay: 1,
  activeWorkout: null,
  completedWorkouts: [],
  personalRecords: [],
  hydrationLogs: [],
  moodEntries: [],
  progression: {
    domains: {execution: 0, discipline: 0, intellect: 0, vitality: 0},
    totalXp: 0,
    level: 1,
    prestigeRank: 'Initiate',
    dailyXpEarned: 0,
    dailyXpCap: 500,
    lastXpDate: '2026-12-19',
  },
  economy: {coins: 0, streakSavers: 0, rewards: [], achievements: []},
  economyEvents: [],
  universalEvents: [],
  aiMessages: [],
  aiActionLedger: [],
  aiMemories: [],
  activePlan: null,
  proactiveRecommendations: [],
  legalChecklist: [],
  lastSyncedAt: null,
} as unknown as LivoxyAccountData;

const defaultPolicy: AppPreferences['aiPolicy'] = {
  readOnlyMode: false,
  allowTaskMutations: true,
  allowHabitMutations: true,
  allowHydrationMutations: true,
  allowPlanningAdoption: true,
  allowMemoryWrites: true,
};

describe('appCommandEngine', () => {
  it('parses theme, OLED, glass style, and accent tint commands', () => {
    const actions = extractAppControlActions(
      'Switch to dark mode with oled true black, liquid glass, and amethyst accent',
      baseData,
    );
    const theme = actions.find((a) => a.actionType === 'set_theme');
    assert.ok(theme, 'expected set_theme action');
    assert.equal(theme.riskLevel, 'R0');
    assert.equal(theme.payload.oledDark, true);
    assert.equal(theme.payload.glassStyle, 'liquid');
    assert.equal(theme.payload.accentTint, 'amethyst');
  });

  it('parses Focus Mode and soundscape together', () => {
    const actions = extractAppControlActions('Start deep work mode with soft rain', baseData);
    assert.ok(actions.some((a) => a.actionType === 'set_focus_mode' && a.payload.mode === 'deep_work'));
    assert.ok(actions.some((a) => a.actionType === 'set_soundscape' && a.payload.soundscapeId === 'soft_rain'));
  });

  it('parses soundscape mute and volume control', () => {
    const mute = extractAppControlActions('Mute the ambience', baseData);
    assert.ok(mute.some((a) => a.actionType === 'set_soundscape' && a.payload.enabled === false));

    const vol = extractAppControlActions('Set volume to 40%', baseData);
    assert.ok(vol.some((a) => a.actionType === 'set_soundscape' && a.payload.volume === 0.4));
  });

  it('parses navigation to app routes without stealing theme commands', () => {
    const nav = extractAppControlActions('Open analytics', baseData);
    assert.equal(nav.length, 1);
    assert.equal(nav[0].actionType, 'navigate');
    assert.equal(nav[0].payload.route, 'analytics');

    const darkNav = extractAppControlActions('Switch to dark mode', baseData);
    assert.equal(darkNav.some((a) => a.actionType === 'navigate'), false);
    assert.equal(darkNav.some((a) => a.actionType === 'set_theme'), true);
  });

  it('parses single task deletion and goal milestone completion safely', () => {
    const del = extractAppControlActions('Delete task finish pitch deck', baseData);
    assert.equal(del.length, 1);
    assert.equal(del[0].actionType, 'delete_task');
    assert.equal(del[0].riskLevel, 'R2');
    assert.equal(del[0].payload.taskId, 'task_1');

    const ms = extractAppControlActions('Complete milestone polish ai screen', baseData);
    assert.equal(ms.length, 1);
    assert.equal(ms[0].actionType, 'toggle_goal_milestone');
    assert.equal(ms[0].payload.milestoneId, 'ms_1');
  });

  it('parses ritual, control center, workout, and AI setting commands', () => {
    assert.ok(
      extractAppControlActions('Open morning brief', baseData).some(
        (a) => a.actionType === 'open_ritual' && a.payload.mode === 'morning',
      ),
    );
    assert.ok(
      extractAppControlActions('Open control center', baseData).some(
        (a) => a.actionType === 'open_control_center' && a.payload.open === true,
      ),
    );
    assert.ok(
      extractAppControlActions('Start workout day 1', baseData).some(
        (a) => a.actionType === 'start_workout' && a.payload.dayNumber === 1,
      ),
    );
    assert.ok(
      extractAppControlActions('Switch to local ai', baseData).some(
        (a) => a.actionType === 'update_ai_settings' && a.payload.aiEngineMode === 'local',
      ),
    );
  });

  it('detects mass-destructive requests and respects auto-apply policies', () => {
    assert.equal(detectMassDestructiveIntent('Delete all my tasks'), true);
    assert.equal(detectMassDestructiveIntent('Wipe everything now'), true);
    assert.equal(detectMassDestructiveIntent('Delete task finish pitch deck'), false);

    assert.equal(isActionPermittedByPolicy('create_task', {...defaultPolicy, allowTaskMutations: false}), false);
    assert.equal(isActionPermittedByPolicy('set_theme', {...defaultPolicy, readOnlyMode: true}), false);

    // UI control auto-applies by default
    assert.equal(
      shouldAutoApplyAction(
        {actionType: 'set_theme', riskLevel: 'R0'},
        {aiPolicy: defaultPolicy, aiAutoApplyUiControls: true, aiAutoApplyLowRisk: false},
      ),
      true,
    );
    // Low-risk data action waits unless user opts in
    assert.equal(
      shouldAutoApplyAction(
        {actionType: 'create_task', riskLevel: 'R1'},
        {aiPolicy: defaultPolicy, aiAutoApplyUiControls: true, aiAutoApplyLowRisk: false},
      ),
      false,
    );
    assert.equal(
      shouldAutoApplyAction(
        {actionType: 'create_task', riskLevel: 'R1'},
        {aiPolicy: defaultPolicy, aiAutoApplyUiControls: true, aiAutoApplyLowRisk: true},
      ),
      true,
    );
    // R4 never auto-applies
    assert.equal(
      shouldAutoApplyAction(
        {actionType: 'delete_task', riskLevel: 'R4'},
        {aiPolicy: defaultPolicy, aiAutoApplyUiControls: true, aiAutoApplyLowRisk: true},
      ),
      false,
    );
    assert.equal(formatActionLabel('log_hydration', {amountMl: 500}), 'Log 500ml water');

    const chainedTask = extractAppControlActions(
      'add a high priority task finish demo tomorrow',
      baseData,
    );
    const addTask = chainedTask.find((a) => a.actionType === 'create_task');
    assert.ok(addTask, 'expected create_task action');
    assert.equal(addTask.payload.title, 'Finish demo');
    assert.equal(addTask.payload.priority, 'high');
  });
});
