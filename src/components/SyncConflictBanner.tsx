import React, {useState} from 'react';
import {CloudDownload, GitMerge, Laptop, RefreshCw} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';

/**
 * Calm inline multi-device sync conflict resolution bar.
 * Appears ONLY when two devices edited the exact same record simultaneously
 * (additive edits across devices auto-merge silently).
 */
export const SyncConflictBanner: React.FC = () => {
  const {syncConflict, resolveSyncConflict} = useLivoxy();
  const [resolving, setResolving] = useState<'merge' | 'local' | 'cloud' | null>(null);

  if (!syncConflict) return null;

  const handleResolve = async (strategy: 'merge' | 'local' | 'cloud') => {
    setResolving(strategy);
    try {
      await resolveSyncConflict(strategy);
    } finally {
      setResolving(null);
    }
  };

  return (
    <div
      role="status"
      className="livoxy-glass-float mx-4 mt-3 sm:mx-6 rounded-2xl border-amber-500/35 p-3.5 text-[var(--text-primary)]"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300">
            <RefreshCw className={`h-4 w-4 ${resolving ? 'animate-spin' : ''}`} />
          </span>
          <div>
            <p className="text-xs font-semibold">
              Updated on another device
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {syncConflict.conflictSummary}
              {syncConflict.conflictingFields.length > 0 && (
                <span className="ml-1 text-[var(--text-muted)]">
                  ({syncConflict.conflictingFields.join(', ')})
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={resolving !== null}
            onClick={() => handleResolve('merge')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-fg)] transition hover:opacity-95 disabled:opacity-60"
          >
            <GitMerge className="h-3.5 w-3.5" />
            {resolving === 'merge' ? 'Merging…' : 'Use Smart Merge'}
          </button>
          <button
            type="button"
            disabled={resolving !== null}
            onClick={() => handleResolve('local')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--border-strong)] disabled:opacity-60"
          >
            <Laptop className="h-3.5 w-3.5" />
            Keep This Device
          </button>
          <button
            type="button"
            disabled={resolving !== null}
            onClick={() => handleResolve('cloud')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--border-strong)] disabled:opacity-60"
          >
            <CloudDownload className="h-3.5 w-3.5" />
            Load Latest Cloud
          </button>
        </div>
      </div>
    </div>
  );
};
