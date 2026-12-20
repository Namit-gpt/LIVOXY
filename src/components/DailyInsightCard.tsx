import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpenText,
  RefreshCw,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {todayIsoDate} from '../engines/progressionEngine';
import {
  computeDomainStats,
  type LivoxyDomainKey,
} from '../engines/domainStats';
import {LuminousSurface} from './LuminousSurface';

interface DailyInsightTakeaway {
  domain: LivoxyDomainKey;
  text: string;
}

interface DailyInsightResponse {
  headline: string;
  summary: string;
  leadDomain: LivoxyDomainKey;
  focusDomain: LivoxyDomainKey;
  takeaways: DailyInsightTakeaway[];
  nextAction: {
    domain: LivoxyDomainKey;
    label: string;
    detail: string;
  };
  generatedAt: string;
}

interface CachedInsightEntry {
  fingerprint: string;
  insight: DailyInsightResponse;
}

const DOMAIN_LABELS: Record<LivoxyDomainKey, string> = {
  tasks: 'Tasks',
  habits: 'Habits',
  fitness: 'Fitness',
  health: 'Health',
};

const DOMAIN_COLORS: Record<LivoxyDomainKey, string> = {
  tasks: '#3B82F6',
  habits: '#10B981',
  fitness: '#F59E0B',
  health: '#8B5CF6',
};

function cacheStorageKey(accountId: string): string {
  return `livoxy_daily_insight_v1_${accountId}`;
}

function readCachedInsight(accountId: string, fingerprint: string): DailyInsightResponse | null {
  try {
    const raw = sessionStorage.getItem(cacheStorageKey(accountId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedInsightEntry;
    if (parsed && parsed.fingerprint === fingerprint && parsed.insight?.headline) {
      return parsed.insight;
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedInsight(
  accountId: string,
  fingerprint: string,
  insight: DailyInsightResponse,
): void {
  try {
    const entry: CachedInsightEntry = {fingerprint, insight};
    sessionStorage.setItem(cacheStorageKey(accountId), JSON.stringify(entry));
  } catch {
    // ignore storage quota failures
  }
}

function formatGeneratedClock(iso: string): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return '';
  return new Date(parsed).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const DailyInsightCard: React.FC = () => {
  const {data, preferences, activeAccount, setActiveRoute, getAuthToken} = useLivoxy();
  const today = todayIsoDate();

  const stats = useMemo(
    () => computeDomainStats(data, preferences, today),
    [data, preferences, today],
  );

  const scoreByDomain = useMemo<Record<LivoxyDomainKey, number>>(() => {
    const map: Record<LivoxyDomainKey, number> = {
      tasks: 0,
      habits: 0,
      fitness: 0,
      health: 0,
    };
    for (const item of stats.metrics) {
      map[item.key] = item.score;
    }
    return map;
  }, [stats.metrics]);

  const [insight, setInsight] = useState<DailyInsightResponse | null>(() =>
    readCachedInsight(activeAccount.id, stats.fingerprint),
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastFetchedFingerprintRef = useRef<string | null>(
    readCachedInsight(activeAccount.id, stats.fingerprint) ? stats.fingerprint : null,
  );

  const fetchInsight = useCallback(
    async (forceRefresh = false) => {
      if (!forceRefresh) {
        const cached = readCachedInsight(activeAccount.id, stats.fingerprint);
        if (cached) {
          setInsight(cached);
          setErrorMessage(null);
          lastFetchedFingerprintRef.current = stats.fingerprint;
          return;
        }
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setErrorMessage(null);

      try {
        const token = await getAuthToken();
        if (!token) {
          const localResult: DailyInsightResponse = {
            headline:
              stats.strongest.score >= 70
                ? `${stats.strongest.domain} is leading today`
                : `Focus on ${stats.needsFocus.domain} next`,
            summary: `${stats.strongest.domain} is at ${stats.strongest.score}%, while ${stats.needsFocus.domain} (${stats.needsFocus.score}%) has the clearest opportunity right now. ${stats.needsFocus.summary}`,
            leadDomain: stats.strongest.key,
            focusDomain: stats.needsFocus.key,
            takeaways: [
              {domain: stats.strongest.key, text: stats.strongest.summary},
              {domain: stats.needsFocus.key, text: stats.needsFocus.summary},
            ],
            nextAction: {
              domain: stats.needsFocus.key,
              label: `Open ${stats.needsFocus.domain}`,
              detail: stats.needsFocus.summary,
            },
            generatedAt: new Date().toISOString(),
          };
          lastFetchedFingerprintRef.current = stats.fingerprint;
          setInsight(localResult);
          setErrorMessage(null);
          return;
        }

        const payload = stats.buildInsightPayload(activeAccount.displayName);
        const res = await fetch('/api/ai/daily-insight', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        const body = (await res.json().catch(() => ({}))) as Partial<DailyInsightResponse> & {
          error?: string;
        };

        if (!res.ok) {
          throw new Error(
            body.error || `Unable to generate Daily Insight (HTTP ${res.status}).`,
          );
        }

        if (!body.headline || !body.summary) {
          throw new Error('Daily Insight returned an incomplete summary.');
        }

        const result: DailyInsightResponse = {
          headline: body.headline,
          summary: body.summary,
          leadDomain: body.leadDomain ?? stats.strongest.key,
          focusDomain: body.focusDomain ?? stats.needsFocus.key,
          takeaways: Array.isArray(body.takeaways) ? body.takeaways : [],
          nextAction: body.nextAction ?? {
            domain: stats.needsFocus.key,
            label: `Open ${stats.needsFocus.domain}`,
            detail: stats.needsFocus.summary,
          },
          generatedAt: body.generatedAt ?? new Date().toISOString(),
        };

        writeCachedInsight(activeAccount.id, stats.fingerprint, result);
        lastFetchedFingerprintRef.current = stats.fingerprint;
        setInsight(result);
        setErrorMessage(null);
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to load your Daily Insight right now.';
        setErrorMessage(msg);
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    [activeAccount.displayName, activeAccount.id, getAuthToken, stats],
  );

  const hasInsightRef = useRef<boolean>(Boolean(insight));
  hasInsightRef.current = Boolean(insight);

  // Fetch automatically on first mount and smoothly debounce refreshes when domain stats change
  useEffect(() => {
    const fingerprint = stats.fingerprint;
    if (lastFetchedFingerprintRef.current === fingerprint && hasInsightRef.current) {
      return;
    }

    const cached = readCachedInsight(activeAccount.id, fingerprint);
    if (cached) {
      lastFetchedFingerprintRef.current = fingerprint;
      setInsight(cached);
      setErrorMessage(null);
      return;
    }

    if (lastFetchedFingerprintRef.current === fingerprint) {
      return;
    }

    const delayMs = hasInsightRef.current ? 900 : 120;
    const timer = window.setTimeout(() => {
      void fetchInsight(false);
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [activeAccount.id, fetchInsight, stats.fingerprint]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const updatedLabel = insight?.generatedAt ? formatGeneratedClock(insight.generatedAt) : '';

  return (
    <LuminousSurface tilt className="flex h-full flex-col justify-between">
      <div>
        {/* Card Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <BookOpenText className="h-4 w-4 shrink-0 text-[var(--accent)]" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Daily Insight
              </h2>
              <p className="truncate text-[11px] text-[var(--text-muted)]">
                Balance{' '}
                <span className="font-mono-tabular font-semibold text-[var(--text-secondary)]">
                  {stats.overallBalancePct}%
                </span>{' '}
                · Lead: {stats.strongest.domain} · Focus: {stats.needsFocus.domain}
                {updatedLabel && !loading ? ` · Updated ${updatedLabel}` : ''}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchInsight(true)}
              disabled={loading}
              aria-label="Refresh Daily Insight"
              title="Regenerate insight from current domain stats"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-55 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Updating' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Live 4-Domain Inline Context Strip (Zero-Pill Typography) */}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--border-hairline)] pb-3 text-xs text-[var(--text-muted)]">
          {stats.metrics.map((metric, idx) => (
            <React.Fragment key={metric.key}>
              {idx > 0 && <span aria-hidden="true">·</span>}
              <button
                type="button"
                onClick={() => setActiveRoute(metric.route)}
                className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--text-primary)] whitespace-nowrap"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{backgroundColor: metric.color}}
                />
                <span>{metric.domain}</span>
                <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                  {metric.score}%
                </span>
              </button>
            </React.Fragment>
          ))}
        </div>

        {/* Body Content: Loading Skeleton / Error State / Populated AI Summary */}
        {loading && !insight ? (
          <div
            className="mt-4 space-y-3"
            aria-busy="true"
            aria-label="Generating Daily Insight"
          >
            <div className="h-5 w-4/5 rounded-md bg-[var(--bg-subtle)] opacity-80" />
            <div className="space-y-2">
              <div className="h-3.5 w-full rounded-md bg-[var(--bg-subtle)] opacity-70" />
              <div className="h-3.5 w-11/12 rounded-md bg-[var(--bg-subtle)] opacity-60" />
            </div>
            <div className="space-y-2.5 border-t border-[var(--border-hairline)] pt-3">
              <div className="h-4 w-5/6 rounded-md bg-[var(--bg-subtle)] opacity-70" />
              <div className="h-4 w-3/4 rounded-md bg-[var(--bg-subtle)] opacity-60" />
            </div>
          </div>
        ) : errorMessage && !insight ? (
          <div className="mt-4 space-y-3 py-2">
            <div className="flex items-start gap-2.5 text-sm text-[var(--text-primary)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
              <div>
                <p className="font-medium">Unable to generate Daily Insight</p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {errorMessage}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchInsight(true)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-fg)] transition-opacity hover:opacity-95 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Try again
            </button>
          </div>
        ) : insight ? (
          <div className={`mt-4 transition-opacity duration-200 ${loading ? 'opacity-65' : 'opacity-100'}`}>
            <h3 className="text-[15px] font-semibold leading-snug text-[var(--text-primary)] [text-wrap:balance]">
              {insight.headline}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {insight.summary}
            </p>

            {errorMessage && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-[var(--danger)]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{errorMessage}</span>
              </p>
            )}

            {insight.takeaways.length > 0 && (
              <ul className="mt-4 divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
                {insight.takeaways.map((item, idx) => (
                  <li
                    key={`${item.domain}-${idx}`}
                    className="flex items-baseline justify-between gap-3 py-2.5 first:pt-3"
                  >
                    <div className="min-w-0 flex-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      <span
                        className="mr-1.5 font-semibold"
                        style={{color: DOMAIN_COLORS[item.domain]}}
                      >
                        {DOMAIN_LABELS[item.domain]}
                      </span>
                      <span className="font-mono-tabular mr-1.5 text-[11px] text-[var(--text-muted)]">
                        {scoreByDomain[item.domain]}%
                      </span>
                      <span className="text-[var(--text-primary)]">{item.text}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveRoute(item.domain)}
                      className="shrink-0 text-[11px] font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
                    >
                      View
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>

      {/* Footer Next-Move Bar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3.5">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-[var(--text-primary)]">
            {insight?.nextAction.detail ||
              `Focus on ${stats.needsFocus.domain} next to lift your 4-domain balance.`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveRoute('ai')}
            className="text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--accent)] whitespace-nowrap"
          >
            Ask Assistant
          </button>
          <button
            type="button"
            onClick={() =>
              setActiveRoute(insight?.nextAction.domain ?? stats.needsFocus.route)
            }
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-fg)] transition-opacity hover:opacity-95 whitespace-nowrap"
          >
            <span>
              {insight?.nextAction.label || `Open ${stats.needsFocus.domain}`}
            </span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </LuminousSurface>
  );
};
