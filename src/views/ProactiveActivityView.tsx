import React, {useEffect, useMemo, useState} from 'react';
import {motion, AnimatePresence} from 'motion/react';
import {
  Activity,
  Check,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Lock,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {LuminousSurface} from '../components/LuminousSurface';
import type {UniversalEvent} from '../types/livoxy';

export const ProactiveView: React.FC = () => {
  const {data, acceptRecommendation, dismissRecommendation} = useLivoxy();
  const [expandedId, setExpandedId] = useState<string | null>(
    data.proactiveRecommendations[0]?.id ?? null,
  );

  const activeRecs = data.proactiveRecommendations.filter((r) => r.status === 'active');
  const handledRecs = data.proactiveRecommendations.filter((r) => r.status !== 'active');

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-[var(--accent)]" />
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Suggestions</h1>
        </div>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Timely recommendations to keep your workload, streaks, and energy in balance.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Active ({activeRecs.length})
        </h2>

        {activeRecs.length === 0 ? (
          <LuminousSurface className="py-10 text-center">
            <Lightbulb className="mx-auto h-6 w-6 text-[var(--accent)] opacity-80" />
            <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">All suggestions reviewed</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Your workload, streaks, and recovery time are balanced right now.
            </p>
          </LuminousSurface>
        ) : (
          activeRecs.map((rec) => {
            const expanded = expandedId === rec.id;
            return (
              <LuminousSurface key={rec.id} as="article">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[var(--text-muted)]">
                      {rec.category} · {rec.priority} priority
                    </p>
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">{rec.title}</h3>
                    <p className="text-sm text-[var(--text-secondary)]">{rec.summary}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => acceptRecommendation(rec.id)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-fg)]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissRecommendation(rec.id)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <X className="h-3.5 w-3.5" />
                      Dismiss
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : rec.id)}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                >
                  {expanded ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" />
                      Hide reasoning
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" />
                      Why LIVOXY suggested this
                    </>
                  )}
                </button>

                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div
                      initial={{opacity: 0, height: 0}}
                      animate={{opacity: 1, height: 'auto'}}
                      exit={{opacity: 0, height: 0}}
                      className="overflow-hidden"
                    >
                      <div className="mt-3 space-y-2.5 border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--text-secondary)]">
                        <p>
                          <strong className="text-[var(--text-primary)]">Goal:</strong>{' '}
                          {rec.explanation.objective}
                        </p>
                        <ul className="list-disc space-y-1 pl-4">
                          {rec.explanation.evidence.map((ev, idx) => (
                            <li key={idx}>{ev}</li>
                          ))}
                        </ul>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </LuminousSurface>
            );
          })
        )}
      </section>

      {handledRecs.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-semibold text-[var(--text-secondary)]">
            Previously Reviewed ({handledRecs.length})
          </h2>
          <LuminousSurface padded={false} className="divide-y divide-[var(--border-hairline)]">
            {handledRecs.map((rec) => (
              <div key={rec.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                <div>
                  <p className="font-medium text-[var(--text-primary)]">{rec.title}</p>
                  <p className="text-[var(--text-muted)]">{rec.category}</p>
                </div>
                <span
                  className={`font-medium capitalize ${
                    rec.status === 'accepted' ? 'text-[var(--success)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {rec.status}
                </span>
              </div>
            ))}
          </LuminousSurface>
        </section>
      )}
    </div>
  );
};

const AGGREGATE_FILTERS: Array<'all' | UniversalEvent['aggregateType']> = [
  'all',
  'task',
  'habit',
  'goal',
  'study',
  'fitness',
  'health',
  'economy',
  'ai',
  'plan',
];

export const ActivityView: React.FC = () => {
  const {data, authUser, syncState, syncNow, fetchActivityPage} = useLivoxy();
  const [filter, setFilter] = useState<'all' | UniversalEvent['aggregateType']>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [localLimit, setLocalLimit] = useState(30);

  const [serverItems, setServerItems] = useState<UniversalEvent[] | null>(null);
  const [serverTotal, setServerTotal] = useState(0);
  const [serverHasMore, setServerHasMore] = useState(false);
  const [loadingPage, setLoadingPage] = useState(false);

  // Load initial page from PostgreSQL /api/activity when signed in
  useEffect(() => {
    setLocalLimit(30);
    if (!authUser) {
      setServerItems(null);
      setServerTotal(0);
      setServerHasMore(false);
      return;
    }

    let cancelled = false;
    setLoadingPage(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetchActivityPage({
          type: filter,
          q: searchQuery.trim() || undefined,
          limit: 30,
          offset: 0,
        });
        if (!cancelled) {
          if (res) {
            setServerItems(res.items);
            setServerTotal(res.total);
            setServerHasMore(res.hasMore);
          } else {
            setServerItems(null);
          }
        }
      } finally {
        if (!cancelled) setLoadingPage(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [authUser, data.universalEvents.length, fetchActivityPage, filter, searchQuery]);

  const handleLoadMoreServer = async () => {
    if (!authUser || !serverItems || loadingPage) return;
    setLoadingPage(true);
    try {
      const res = await fetchActivityPage({
        type: filter,
        q: searchQuery.trim() || undefined,
        limit: 30,
        offset: serverItems.length,
      });
      if (res) {
        setServerItems((prev) => {
          const existing = new Set((prev ?? []).map((e) => e.id));
          const merged = [...(prev ?? [])];
          for (const item of res.items) {
            if (!existing.has(item.id)) merged.push(item);
          }
          return merged;
        });
        setServerTotal(res.total);
        setServerHasMore(res.hasMore);
      }
    } finally {
      setLoadingPage(false);
    }
  };

  const localFilteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.universalEvents.filter((e) => {
      if (filter !== 'all' && e.aggregateType !== filter) return false;
      if (q && !e.summary.toLowerCase().includes(q) && !e.aggregateType.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [data.universalEvents, filter, searchQuery]);

  const useServerFeed = Boolean(authUser && serverItems !== null);
  const displayedEvents = useServerFeed
    ? serverItems ?? []
    : localFilteredEvents.slice(0, localLimit);
  const totalCount = useServerFeed ? serverTotal : localFilteredEvents.length;
  const canLoadMore = useServerFeed ? serverHasMore : localFilteredEvents.length > localLimit;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-[var(--accent)]" />
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">Activity</h1>
          </div>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            A clean timeline of your completed tasks, habits, workouts, and study sessions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => syncNow()}
          disabled={syncState.status === 'syncing'}
          className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-60 ${
            authUser
              ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
              : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]'
          }`}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncState.status === 'syncing' ? 'animate-spin' : ''}`} />
          <span>{syncState.status === 'syncing' ? 'Syncing...' : authUser ? 'Sync Now' : 'Refresh'}</span>
        </button>
      </div>

      {/* Search & Single-Line Scrollable Filter Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
          {AGGREGATE_FILTERS.map((agg) => (
            <button
              key={agg}
              type="button"
              onClick={() => setFilter(agg)}
              className={`min-h-8 shrink-0 rounded-lg px-3 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                filter === agg
                  ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {agg}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter activity..."
            className="min-h-9 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
      </div>

      {/* Activity Timeline */}
      <LuminousSurface padded={false} className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3 text-xs text-[var(--text-muted)]">
          <span>
            <strong className="font-mono-tabular text-[var(--text-primary)]">{totalCount}</strong>{' '}
            {totalCount === 1 ? 'entry' : 'entries'}
            {loadingPage ? ' · Loading…' : ''}
          </span>
          <span>
            {data.lastSyncedAt
              ? `Synced ${new Date(data.lastSyncedAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}`
              : 'Saved on this device'}
          </span>
        </div>

        {displayedEvents.length === 0 ? (
          <div className="p-10 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Activity className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
              {searchQuery.trim()
                ? 'No matching activity entries'
                : 'Your activity timeline starts fresh'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {searchQuery.trim()
                ? 'Try clearing your filter or switching categories.'
                : 'Completed tasks, habits, workouts, and focus sessions will appear here automatically.'}
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-[var(--border-hairline)]">
              {displayedEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)]">{evt.summary}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[var(--text-muted)]">
                      <span className="capitalize">{evt.aggregateType}</span>
                      {evt.privacyLevel !== 'standard' && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                            <Lock className="h-3 w-3" /> Private
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    {new Date(evt.occurredAt).toLocaleDateString()} ·{' '}
                    {new Date(evt.occurredAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                  </span>
                </div>
              ))}
            </div>

            {canLoadMore && (
              <div className="border-t border-[var(--border-hairline)] p-3 text-center">
                <button
                  type="button"
                  disabled={loadingPage}
                  onClick={() =>
                    useServerFeed
                      ? void handleLoadMoreServer()
                      : setLocalLimit((n) => n + 30)
                  }
                  className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50"
                >
                  {loadingPage ? 'Loading more…' : 'Load More Activity'}
                </button>
              </div>
            )}
          </>
        )}
      </LuminousSurface>
    </div>
  );
};
