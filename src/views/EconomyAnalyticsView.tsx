import React, {useEffect, useMemo, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  Coins,
  Crown,
  Headphones,
  Shield,
  ShoppingBag,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {computeLevelFromTotalXp, todayIsoDate} from '../engines/progressionEngine';
import {AnimatedCounter} from '../components/KineticPrimitives';
import {LuminousSurface} from '../components/LuminousSurface';
import {ActivityHeatmap} from '../components/ActivityHeatmap';
import {DomainRadarChart} from '../components/DomainRadarChart';
import {MomentumSplineChart, PillarCadenceChart} from '../components/AnalyticsCharts';
import {OdometerNumber} from '../components/KineticChoreography';
import type {
  BackdropMoodId,
  RewardCategory,
  RewardItem,
  ServerAnalyticsSummary,
  SoundscapeId,
} from '../types/livoxy';

const REWARD_CATEGORIES: Array<'All' | RewardCategory> = [
  'All',
  'Protection',
  'Boosters',
  'Identity',
  'Ambience',
];

function categoryIcon(cat: RewardCategory) {
  switch (cat) {
    case 'Protection':
      return Shield;
    case 'Boosters':
      return Zap;
    case 'Identity':
      return Crown;
    case 'Ambience':
      return Headphones;
  }
}

export const EconomyView: React.FC = () => {
  const {
    data,
    preferences,
    updatePreferences,
    purchaseReward,
    equipTitle,
    equipBadge,
  } = useLivoxy();

  const [activeCategory, setActiveCategory] = useState<'All' | RewardCategory>('All');
  const [confirmRewardId, setConfirmRewardId] = useState<string | null>(null);

  const today = todayIsoDate();
  const levelInfo = computeLevelFromTotalXp(data.progression.totalXp);
  const unlockedSet = useMemo(
    () => new Set(data.economy.unlockedRewardIds ?? []),
    [data.economy.unlockedRewardIds],
  );

  const xpBoostHoursLeft = useMemo(() => {
    if (!data.economy.xpBoostUntil) return 0;
    const diff = Date.parse(data.economy.xpBoostUntil) - Date.now();
    return diff > 0 ? Math.max(1, Math.ceil(diff / 3600000)) : 0;
  }, [data.economy.xpBoostUntil]);

  const restDayActive = data.economy.restDayPassDate === today;

  const filteredRewards = useMemo(() => {
    if (activeCategory === 'All') return data.economy.rewards;
    return data.economy.rewards.filter((r) => r.category === activeCategory);
  }, [activeCategory, data.economy.rewards]);

  const rewardToConfirm = data.economy.rewards.find((r) => r.id === confirmRewardId);

  const renderRewardAction = (reward: RewardItem) => {
    const canAfford = data.economy.coins >= reward.costCoins;
    const isOneTime = reward.repeatable === false;
    const isUnlocked = isOneTime && unlockedSet.has(reward.id);

    if (isUnlocked) {
      if (reward.effectType === 'title') {
        const titleVal = String(reward.effectValue || reward.title);
        const equipped = data.economy.equippedTitle === titleVal;
        return (
          <button
            type="button"
            onClick={() => equipTitle(equipped ? null : titleVal)}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
              equipped
                ? 'border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'bg-[var(--accent)] text-[var(--accent-fg)]'
            }`}
          >
            {equipped && <Check className="h-3.5 w-3.5" />}
            {equipped ? 'Equipped' : 'Equip Title'}
          </button>
        );
      }

      if (reward.effectType === 'badge') {
        const badgeVal = String(reward.effectValue || reward.title);
        const equipped = data.economy.equippedBadge === badgeVal;
        return (
          <button
            type="button"
            onClick={() => equipBadge(equipped ? null : badgeVal)}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
              equipped
                ? 'border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'bg-[var(--accent)] text-[var(--accent-fg)]'
            }`}
          >
            {equipped && <Check className="h-3.5 w-3.5" />}
            {equipped ? 'Equipped' : 'Equip Emblem'}
          </button>
        );
      }

      if (reward.effectType === 'soundscape' && reward.effectValue) {
        const soundId = String(reward.effectValue) as SoundscapeId;
        const active = preferences.soundscapeEnabled && preferences.soundscapeId === soundId;
        return (
          <button
            type="button"
            onClick={() =>
              updatePreferences({
                soundscapeId: soundId,
                soundscapeEnabled: !active,
              })
            }
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
              active
                ? 'border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'bg-[var(--accent)] text-[var(--accent-fg)]'
            }`}
          >
            <Headphones className="h-3.5 w-3.5" />
            {active ? 'Playing' : 'Play Sound'}
          </button>
        );
      }

      if (reward.effectType === 'backdrop' && reward.effectValue) {
        const moodId = String(reward.effectValue) as BackdropMoodId;
        const active = preferences.backdropMood === moodId;
        return (
          <button
            type="button"
            onClick={() => updatePreferences({backdropMood: active ? 'match_theme' : moodId})}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
              active
                ? 'border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'bg-[var(--accent)] text-[var(--accent-fg)]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {active ? 'Active' : 'Apply Shader'}
          </button>
        );
      }
    }

    if (reward.effectType === 'rest_day_pass' && restDayActive) {
      return (
        <span className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-[var(--success)]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Active Today
        </span>
      );
    }

    const needed = Math.max(0, reward.costCoins - data.economy.coins);
    return (
      <div className="flex items-center gap-2">
        {!canAfford && (
          <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
            {needed} more
          </span>
        )}
        <button
          type="button"
          disabled={!canAfford}
          onClick={() => setConfirmRewardId(reward.id)}
          className="min-h-9 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] transition-opacity hover:opacity-95 disabled:opacity-40"
        >
          {reward.effectType === 'xp_boost_24h' && xpBoostHoursLeft > 0 ? 'Extend +24h' : 'Redeem'}
        </button>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header & Live Wallet Balance */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Digital Rewards Store</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Spend coins you earn from tasks, habits, and focus sessions on in-app shields, boosters,
            prestige identity, and studio ambience. Zero real money required.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <span className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <Coins className="h-4 w-4 text-[var(--accent)]" />
            <AnimatedCounter value={data.economy.coins} suffix=" coins" />
          </span>
          <span className="text-[var(--text-muted)]">·</span>
          <span className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <Shield className="h-4 w-4 text-[var(--accent)]" />
            <AnimatedCounter value={data.economy.streakSavers} suffix=" shields" />
          </span>
        </div>
      </div>

      {/* Active Perks & Identity Overview Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <LuminousSurface>
          <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Shield className="h-3.5 w-3.5 text-[var(--accent)]" />
            Streak Protection
          </p>
          <p className="mt-1 font-mono-tabular text-xl font-bold text-[var(--text-primary)]">
            {data.economy.streakSavers} Shield{data.economy.streakSavers === 1 ? '' : 's'}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {restDayActive
              ? 'Guilt-Free Rest Day Pass active today'
              : 'Apply directly on any Daily Habit'}
          </p>
        </LuminousSurface>

        <LuminousSurface>
          <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Zap className="h-3.5 w-3.5 text-[var(--accent)]" />
            XP Multiplier
          </p>
          <p className="mt-1 font-mono-tabular text-xl font-bold text-[var(--text-primary)]">
            {xpBoostHoursLeft > 0 ? '2× Active' : '1× Standard'}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {xpBoostHoursLeft > 0
              ? `${xpBoostHoursLeft}h remaining · Daily XP cap doubled`
              : `Today: ${data.progression.dailyXpEarned}/${data.progression.dailyXpCap} XP`}
          </p>
        </LuminousSurface>

        <LuminousSurface>
          <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Crown className="h-3.5 w-3.5 text-[var(--accent)]" />
            Equipped Identity
          </p>
          <p className="mt-1 truncate text-base font-bold text-[var(--text-primary)]">
            {data.economy.equippedTitle || levelInfo.prestigeRank}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {data.economy.equippedBadge
              ? `Emblem: ${data.economy.equippedBadge}`
              : `Level ${levelInfo.level} · ${data.progression.totalXp.toLocaleString()} XP`}
          </p>
        </LuminousSurface>
      </div>

      {/* Interactive 4-Category Digital Rewards Store */}
      <LuminousSurface className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">In-App Catalog</h2>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
            {REWARD_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`min-h-8 shrink-0 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeCategory === cat
                    ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredRewards.map((reward) => {
            const Icon = categoryIcon(reward.category);
            const isUnlocked = reward.repeatable === false && unlockedSet.has(reward.id);
            return (
              <div
                key={reward.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 p-4 transition-colors hover:border-[var(--border-strong)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--accent)]">
                      <Icon className="h-3.5 w-3.5" />
                      {reward.category}
                    </span>
                    <span className="font-mono-tabular">
                      {isUnlocked
                        ? 'Unlocked'
                        : reward.repeatable === false
                          ? 'One-time unlock'
                          : `Redeemed ${reward.purchasedCount}×`}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                    {reward.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {reward.description}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
                  <span className="font-mono-tabular text-sm font-bold text-[var(--text-primary)]">
                    {isUnlocked ? 'Owned' : `${reward.costCoins} coins`}
                  </span>
                  {renderRewardAction(reward)}
                </div>
              </div>
            );
          })}
        </div>
      </LuminousSurface>

      {/* Achievements & Recent Rewards Ledger */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <LuminousSurface>
          <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
            <Award className="h-4 w-4 text-[var(--accent)]" /> Achievements
          </h2>
          <div className="mt-3 divide-y divide-[var(--border-hairline)]">
            {data.economy.achievements.map((ach) => (
              <div key={ach.id} className="flex items-start justify-between gap-3 py-3">
                <div>
                  <p className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                    {ach.unlocked && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />
                    )}
                    {ach.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">{ach.description}</p>
                </div>
                <span className="shrink-0 font-mono-tabular text-xs font-semibold text-[var(--text-secondary)]">
                  +{ach.rewardCoins}c
                </span>
              </div>
            ))}
          </div>
        </LuminousSurface>

        <LuminousSurface>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Recent Rewards</h2>
          {data.economyEvents.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--text-muted)]">
              Complete a task, habit, workout, or focus session to earn your first XP and coins.
            </p>
          ) : (
            <div className="mt-3 max-h-72 divide-y divide-[var(--border-hairline)] overflow-y-auto text-xs">
              {data.economyEvents.slice(0, 14).map((evt) => (
                <div key={evt.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium capitalize text-[var(--text-primary)]">
                      {evt.eventType === 'rewardPurchased'
                        ? 'Digital reward redeemed'
                        : evt.eventType === 'achievementUnlocked'
                          ? 'Achievement unlocked'
                          : `${evt.domain} milestone`}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      {new Date(evt.occurredAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono-tabular font-semibold text-[var(--text-primary)]">
                    {evt.deltaXp > 0 ? `+${evt.deltaXp} XP ` : ''}
                    {evt.deltaCoins >= 0 ? `+${evt.deltaCoins}c` : `${evt.deltaCoins}c`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </LuminousSurface>
      </div>

      {/* Purchase Confirmation Modal */}
      <AnimatePresence>
        {rewardToConfirm && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
            onClick={() => setConfirmRewardId(null)}
          >
            <motion.div
              initial={{scale: 0.95, opacity: 0}}
              animate={{scale: 1, opacity: 1}}
              exit={{scale: 0.95, opacity: 0}}
              className="livoxy-glass-float w-full max-w-sm rounded-[26px] p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                Confirm Digital Redemption
              </h3>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Redeem <strong>{rewardToConfirm.title}</strong> for{' '}
                <strong className="font-mono-tabular">{rewardToConfirm.costCoins} coins</strong>?
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {rewardToConfirm.description}
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmRewardId(null)}
                  className="rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    purchaseReward(rewardToConfirm.id);
                    setConfirmRewardId(null);
                  }}
                  className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)]"
                >
                  Confirm &amp; Redeem
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const AnalyticsView: React.FC = () => {
  const {data, authUser, fetchAnalyticsSummary} = useLivoxy();
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [serverSummary, setServerSummary] = useState<ServerAnalyticsSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);

  useEffect(() => {
    if (!authUser) {
      setServerSummary(null);
      setLoadingSummary(false);
      return;
    }
    let cancelled = false;
    setLoadingSummary(true);
    void fetchAnalyticsSummary(period)
      .then((summary) => {
        if (!cancelled) setServerSummary(summary);
      })
      .finally(() => {
        if (!cancelled) setLoadingSummary(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser, data.universalEvents.length, fetchAnalyticsSummary, period]);

  const today = todayIsoDate();
  const periodDays = period === 'daily' ? 1 : period === 'weekly' ? 7 : 30;
  const periodCutoffIso = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - (periodDays - 1));
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }, [periodDays]);

  const localCompletedInPeriod = useMemo(
    () =>
      data.tasks.filter(
        (t) => t.completed && (!t.completedAt || t.completedAt >= periodCutoffIso),
      ).length,
    [data.tasks, periodCutoffIso],
  );
  const localOpenTasks = useMemo(
    () => data.tasks.filter((t) => !t.completed).length,
    [data.tasks],
  );
  const localStudyMins = useMemo(
    () =>
      data.studySessions
        .filter((s) => s.completedAt >= periodCutoffIso)
        .reduce((s, x) => s + x.durationMinutes, 0),
    [data.studySessions, periodCutoffIso],
  );
  const localWorkouts = useMemo(
    () => data.completedWorkouts.filter((w) => w.completedAt >= periodCutoffIso),
    [data.completedWorkouts, periodCutoffIso],
  );
  const localVolumeKg = useMemo(
    () => localWorkouts.reduce((sum, w) => sum + w.totalVolumeKg, 0),
    [localWorkouts],
  );

  const completedTasksCount = serverSummary?.tasksCompletedInPeriod ?? localCompletedInPeriod;
  const openTasksCount = serverSummary
    ? Math.max(0, serverSummary.tasksTotal - serverSummary.tasksCompleted)
    : localOpenTasks;
  const habitCompliancePct =
    data.habits.length === 0
      ? 0
      : Math.round(
          (data.habits.filter((h) => h.completedDates.includes(today)).length / data.habits.length) *
            100,
        );
  const totalStudyMins = serverSummary?.studyMinutesInPeriod ?? localStudyMins;
  const totalWorkouts = serverSummary?.workoutsInPeriod ?? localWorkouts.length;
  const periodVolumeKg = serverSummary?.workoutVolumeKgInPeriod ?? localVolumeKg;

  const strongestDomain = useMemo(() => {
    const entries = Object.entries(data.progression.domains) as Array<[string, number]>;
    entries.sort((a, b) => b[1] - a[1]);
    return entries[0];
  }, [data.progression.domains]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header & Period Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Analytics &amp; Insights</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Interactive velocity curves, 4-domain balance geometry, and consistency heatmaps.
          </p>
        </div>

        <div className="flex items-center gap-1 self-start rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
          {(['daily', 'weekly', 'monthly'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`relative rounded-lg px-3.5 py-2 text-xs font-semibold capitalize transition-colors ${
                period === p ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {period === p && (
                <motion.span
                  layoutId="analyticsPeriodHighlight"
                  transition={{type: 'spring', stiffness: 420, damping: 32}}
                  className="absolute inset-0 rounded-lg bg-[var(--bg-surface-solid)] shadow-xs"
                />
              )}
              <span className="relative z-10">{p} Review</span>
            </button>
          ))}
        </div>
      </div>

      {/* Executive 4-KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <LuminousSurface tilt>
          <p className="text-xs text-[var(--text-muted)]">Tasks Completed</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-[var(--text-primary)]">
            <OdometerNumber value={completedTasksCount} />
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {openTasksCount} open · {loadingSummary ? 'Updating…' : `${period} window`}
          </p>
        </LuminousSurface>
        <LuminousSurface tilt>
          <p className="text-xs text-[var(--text-muted)]">Habit Consistency</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-[var(--text-primary)]">
            <OdometerNumber value={habitCompliancePct} suffix="%" />
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {data.habits.length === 0 ? 'No habits yet' : 'Today’s check-ins'}
          </p>
        </LuminousSurface>
        <LuminousSurface tilt>
          <p className="text-xs text-[var(--text-muted)]">Study Time</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-[var(--text-primary)]">
            <OdometerNumber value={totalStudyMins} suffix="m" />
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {serverSummary
              ? `${serverSummary.xpEarnedInPeriod} XP earned`
              : `${data.studySessions.length} session(s)`}
          </p>
        </LuminousSurface>
        <LuminousSurface tilt>
          <p className="text-xs text-[var(--text-muted)]">Workouts</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-[var(--text-primary)]">
            <OdometerNumber value={totalWorkouts} />
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {periodVolumeKg > 0
              ? `${periodVolumeKg.toLocaleString()} kg lifted`
              : `${data.personalRecords.length} PRs tracked`}
          </p>
        </LuminousSurface>
      </div>

      {/* Primary Hero Graph: Interactive Smooth Bezier Momentum Velocity Spline */}
      <MomentumSplineChart serverSummary={serverSummary} />

      {/* Secondary Graphs: Upgraded 4-Domain Radar + Pillar Cadence Gauges */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <DomainRadarChart />
        </div>
        <div className="lg:col-span-6">
          <PillarCadenceChart />
        </div>
      </div>

      {/* Consistency Heatmap & Executive Period Summary */}
      <ActivityHeatmap />

      <LuminousSurface className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold capitalize text-[var(--text-primary)]">
            <BarChart3 className="h-4 w-4 text-[var(--accent)]" /> {period} Snapshot
          </h2>
          <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs text-[var(--text-muted)]">
            <Sun className="h-3.5 w-3.5 text-[var(--accent)]" />
            {data.universalEvents.length} tracked milestones
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-4 md:grid-cols-3">
          <div>
            <p className="text-xs font-semibold text-[var(--text-primary)]">Leading Pillar</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              {data.progression.totalXp === 0
                ? 'Complete a task, habit, study block, or workout to begin illuminating your four pillars.'
                : `${strongestDomain[0].charAt(0).toUpperCase() + strongestDomain[0].slice(1)} leads with ${strongestDomain[1].toLocaleString()} XP. Keep the opposite axis active to raise your Harmony score.`}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Consistency &amp; Protection
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              You hold{' '}
              <strong className="font-mono-tabular text-[var(--text-primary)]">
                {data.economy.streakSavers} Streak Saver shield
                {data.economy.streakSavers === 1 ? '' : 's'}
              </strong>{' '}
              ready to safeguard your longest streaks on hectic days.
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Hydration &amp; Wellbeing
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              {serverSummary &&
              (serverSummary.hydrationAvgDailyMl > 0 || serverSummary.moodAvgScore !== null)
                ? `Averaging ${serverSummary.hydrationAvgDailyMl} ml/day${
                    serverSummary.moodAvgScore !== null
                      ? ` with an average mood of ${serverSummary.moodAvgScore}/5`
                      : ''
                  } across this ${period} window.`
                : 'Log daily water intake and private mood check-ins in Health to track recovery trends.'}
            </p>
          </div>
        </div>
      </LuminousSurface>
    </div>
  );
};
