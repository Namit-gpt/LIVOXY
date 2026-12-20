import type {
  EconomyEvent,
  EconomyState,
  ProgressionState,
  XpDomain,
} from '../types/livoxy';

/**
 * Single-Authority Progression 2.0 & Economy Pipeline
 * Enforces non-linear prestige curves, quad-domain XP tracking,
 * daily anti-grind caps, and idempotent event-sourced rewards (I04, I24).
 */

export const PRESTIGE_RANKS = [
  {minLevel: 1, title: 'Initiate'},
  {minLevel: 4, title: 'Operator'},
  {minLevel: 8, title: 'Architect'},
  {minLevel: 14, title: 'Vanguard'},
  {minLevel: 22, title: 'Sovereign'},
  {minLevel: 32, title: 'Apex Systems'},
];

export function xpRequiredForLevel(level: number): number {
  if (level <= 1) return 0;
  // Non-linear prestige curve: 180 * (L-1)^1.42
  return Math.round(180 * Math.pow(level - 1, 1.42));
}

export function computeLevelFromTotalXp(totalXp: number): {
  level: number;
  currentLevelFloor: number;
  nextLevelCeiling: number;
  progressRatio: number;
  prestigeRank: string;
} {
  let level = 1;
  while (xpRequiredForLevel(level + 1) <= totalXp && level < 99) {
    level++;
  }
  const currentLevelFloor = xpRequiredForLevel(level);
  const nextLevelCeiling = xpRequiredForLevel(level + 1);
  const span = Math.max(1, nextLevelCeiling - currentLevelFloor);
  const progressRatio = Math.min(1, Math.max(0, (totalXp - currentLevelFloor) / span));

  let prestigeRank = PRESTIGE_RANKS[0].title;
  for (const rank of PRESTIGE_RANKS) {
    if (level >= rank.minLevel) prestigeRank = rank.title;
  }

  return {level, currentLevelFloor, nextLevelCeiling, progressRatio, prestigeRank};
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface RewardAwardResult {
  progression: ProgressionState;
  economy: EconomyState;
  economyEvent: EconomyEvent | null;
  awardedXp: number;
  awardedCoins: number;
  leveledUpTo: number | null;
  cappedByAntiGrind: boolean;
  wasDuplicate: boolean;
}

export function applyProgressionReward(params: {
  accountId: string;
  progression: ProgressionState;
  economy: EconomyState;
  existingEconomyEvents: EconomyEvent[];
  domain: XpDomain;
  baseXp: number;
  baseCoins: number;
  referenceId: string;
  idempotencyKey: string;
}): RewardAwardResult {
  const {
    accountId,
    progression,
    economy,
    existingEconomyEvents,
    domain,
    baseXp,
    baseCoins,
    referenceId,
    idempotencyKey,
  } = params;

  // Invariant I04 & I24: strict idempotency key deduplication (zero double-award)
  if (existingEconomyEvents.some((e) => e.idempotencyKey === idempotencyKey)) {
    return {
      progression,
      economy,
      economyEvent: null,
      awardedXp: 0,
      awardedCoins: 0,
      leveledUpTo: null,
      cappedByAntiGrind: false,
      wasDuplicate: true,
    };
  }

  const today = todayIsoDate();
  const isXpBoostActive = Boolean(
    economy.xpBoostUntil && new Date(economy.xpBoostUntil).getTime() > Date.now(),
  );
  const effectiveBaseXp = isXpBoostActive ? baseXp * 2 : baseXp;
  const effectiveDailyCap = isXpBoostActive ? progression.dailyXpCap * 2 : progression.dailyXpCap;
  const currentDailyEarned = progression.lastXpDate === today ? progression.dailyXpEarned : 0;
  const remainingCap = Math.max(0, effectiveDailyCap - currentDailyEarned);
  const awardedXp = Math.min(effectiveBaseXp, remainingCap);
  const cappedByAntiGrind = awardedXp < effectiveBaseXp;
  const awardedCoins = cappedByAntiGrind ? Math.max(2, Math.round(baseCoins * 0.4)) : baseCoins;

  const nextDomains = {
    ...progression.domains,
    [domain]: progression.domains[domain] + awardedXp,
  };
  const nextTotalXp = progression.totalXp + awardedXp;
  const levelInfo = computeLevelFromTotalXp(nextTotalXp);
  const leveledUpTo = levelInfo.level > progression.level ? levelInfo.level : null;

  const nextProgression: ProgressionState = {
    ...progression,
    domains: nextDomains,
    totalXp: nextTotalXp,
    level: levelInfo.level,
    prestigeRank: levelInfo.prestigeRank,
    dailyXpEarned: currentDailyEarned + awardedXp,
    lastXpDate: today,
  };

  const levelUpBonusCoins = leveledUpTo ? 50 : 0;
  const finalCoinsDelta = awardedCoins + levelUpBonusCoins;

  const nextEconomy: EconomyState = {
    ...economy,
    coins: economy.coins + finalCoinsDelta,
  };

  const economyEvent: EconomyEvent = {
    id: `eco_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    accountId,
    eventType: 'rewardGranted',
    domain,
    deltaXp: awardedXp,
    deltaCoins: finalCoinsDelta,
    referenceId,
    idempotencyKey,
    occurredAt: new Date().toISOString(),
    syncStatus: 'pending',
  };

  return {
    progression: nextProgression,
    economy: nextEconomy,
    economyEvent,
    awardedXp,
    awardedCoins: finalCoinsDelta,
    leveledUpTo,
    cappedByAntiGrind,
    wasDuplicate: false,
  };
}
