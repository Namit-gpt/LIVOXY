import React, {useState} from 'react';
import {Check, Headphones, Lock, Sparkles, Volume2, VolumeX, X} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {
  resolveSoundscapeId,
  SOUNDSCAPE_CATALOG,
  SOUNDSCAPE_META,
} from '../engines/audioEngine';
import {BACKDROP_MOOD_CATALOG, resolveBackdropMood} from './LivingThemeShader';
import type {BackdropMoodId, SoundscapeId} from '../types/livoxy';

interface AmbienceStudioPopoverProps {
  variant?: 'popover' | 'embedded' | 'zen';
  onClose?: () => void;
}

/**
 * Reusable Ambience Studio for choosing Soundscapes (10 moods) and
 * Animated Visual Backdrops (8 scenes) completely independent of the active color theme.
 */
export const AmbienceStudioPopover: React.FC<AmbienceStudioPopoverProps> = ({
  variant = 'popover',
  onClose,
}) => {
  const {data, preferences, updatePreferences, toggleSoundscape, setActiveRoute, pushToast} = useLivoxy();
  const [tab, setTab] = useState<'sound' | 'visual'>('sound');

  const unlockedSet = new Set(data.economy.unlockedRewardIds || []);
  const resolvedSound = resolveSoundscapeId(preferences.soundscapeId, preferences.preset);
  const resolvedBackdrop = resolveBackdropMood(preferences.backdropMood, preferences.preset);
  const activeSoundInfo = SOUNDSCAPE_META[resolvedSound];

  const isOverlayDark = variant === 'zen';

  const selectSoundscape = (id: SoundscapeId, unlockRewardId?: string) => {
    if (unlockRewardId && !unlockedSet.has(unlockRewardId)) {
      pushToast({
        title: 'Unlock in Rewards Store',
        detail: 'Redeem earned coins in Rewards to unlock Celestial Chimes.',
        tone: 'accent',
      });
      onClose?.();
      setActiveRoute('economy');
      return;
    }
    updatePreferences({
      soundscapeId: id,
      soundscapeEnabled: true,
      onboardingVibePicked: true,
    });
  };

  const selectBackdrop = (id: BackdropMoodId, unlockRewardId?: string) => {
    if (unlockRewardId && !unlockedSet.has(unlockRewardId)) {
      pushToast({
        title: 'Unlock in Rewards Store',
        detail: 'Redeem earned coins in Rewards to unlock Midnight Nebula.',
        tone: 'accent',
      });
      onClose?.();
      setActiveRoute('economy');
      return;
    }
    updatePreferences({
      backdropMood: id,
      minimalAppearance: false,
      onboardingVibePicked: true,
    });
  };

  const containerClass =
    variant === 'embedded'
      ? 'space-y-4'
      : variant === 'zen'
        ? 'w-full max-w-2xl rounded-[26px] border border-white/18 bg-[rgba(10,14,24,0.92)] backdrop-blur-xl p-4 text-white shadow-2xl'
        : 'livoxy-glass-float w-[340px] sm:w-[410px] rounded-[26px] p-4 sm:p-5 text-[var(--text-primary)]';

  return (
    <div className={containerClass} onClick={(e) => e.stopPropagation()}>
      {/* Top Header & Master Audio Controls */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Headphones className={`h-4 w-4 ${isOverlayDark ? 'text-white/80' : 'text-[var(--accent)]'}`} />
            <h3 className="text-sm font-semibold">Ambience Studio</h3>
          </div>
          <p className={`mt-0.5 text-xs ${isOverlayDark ? 'text-white/60' : 'text-[var(--text-muted)]'}`}>
            Mix any soundscape &amp; living backdrop independent of your color theme.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleSoundscape}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
              preferences.soundscapeEnabled
                ? isOverlayDark
                  ? 'bg-white text-slate-900'
                  : 'bg-[var(--accent)] text-[var(--accent-fg)]'
                : isOverlayDark
                  ? 'border border-white/20 bg-white/10 text-white hover:bg-white/15'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            {preferences.soundscapeEnabled ? (
              <>
                <Volume2 className="h-3.5 w-3.5" /> Playing
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5" /> Muted
              </>
            )}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Ambience Studio"
              className={`rounded-lg p-1.5 transition ${
                isOverlayDark ? 'text-white/70 hover:bg-white/10' : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Volume Slider Bar */}
      <div
        className={`mt-3 flex items-center gap-3 rounded-xl px-3 py-2 ${
          isOverlayDark ? 'bg-white/[0.06]' : 'bg-[var(--bg-subtle)]/70'
        }`}
      >
        <span className={`text-[11px] font-medium ${isOverlayDark ? 'text-white/75' : 'text-[var(--text-secondary)]'}`}>
          {activeSoundInfo.title}
        </span>
        <input
          type="range"
          min={0.05}
          max={1}
          step={0.05}
          value={preferences.soundscapeVolume ?? 0.35}
          onChange={(e) => updatePreferences({soundscapeVolume: Number(e.target.value)})}
          aria-label="Ambience volume"
          className="h-1.5 flex-1 cursor-pointer accent-[var(--accent)]"
        />
        <span className={`w-9 text-right text-[11px] tabular-nums ${isOverlayDark ? 'text-white/60' : 'text-[var(--text-muted)]'}`}>
          {Math.round((preferences.soundscapeVolume ?? 0.35) * 100)}%
        </span>
      </div>

      {/* Mode Tabs (only in popover/zen; embedded shows both cleanly) */}
      {variant !== 'embedded' && (
        <div
          className={`mt-3 grid grid-cols-2 gap-1 rounded-xl p-1 text-xs font-medium ${
            isOverlayDark ? 'bg-white/[0.08]' : 'bg-[var(--bg-subtle)]'
          }`}
        >
          <button
            type="button"
            onClick={() => setTab('sound')}
            className={`rounded-lg py-1.5 transition ${
              tab === 'sound'
                ? isOverlayDark
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                : isOverlayDark
                  ? 'text-white/70 hover:text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Soundscapes ({SOUNDSCAPE_CATALOG.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('visual')}
            className={`rounded-lg py-1.5 transition ${
              tab === 'visual'
                ? isOverlayDark
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                : isOverlayDark
                  ? 'text-white/70 hover:text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Visual Backdrops ({BACKDROP_MOOD_CATALOG.length})
          </button>
        </div>
      )}

      {/* Soundscape Picker */}
      {(variant === 'embedded' || tab === 'sound') && (
        <div className="mt-3">
          {variant === 'embedded' && (
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Ambient Soundscapes ({SOUNDSCAPE_CATALOG.length})
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                Works offline · Zero downloads
              </span>
            </div>
          )}
          <div className={`grid gap-1.5 ${variant === 'embedded' ? 'sm:grid-cols-2 lg:grid-cols-3' : 'grid-cols-2 max-h-60 overflow-y-auto pr-0.5'}`}>
            <button
              type="button"
              onClick={() => selectSoundscape('match_theme')}
              className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 text-left transition ${
                preferences.soundscapeId === 'match_theme'
                  ? isOverlayDark
                    ? 'border-white/50 bg-white/15 text-white'
                    : 'border-[var(--accent)] bg-[var(--accent-soft)]/60 text-[var(--text-primary)]'
                  : isOverlayDark
                    ? 'border-white/10 bg-white/[0.04] text-white/85 hover:border-white/25'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">Match Theme</p>
                <p className={`mt-0.5 text-[11px] truncate ${isOverlayDark ? 'text-white/55' : 'text-[var(--text-muted)]'}`}>
                  Follows active color theme
                </p>
              </div>
              {preferences.soundscapeId === 'match_theme' && (
                <Check className={`h-3.5 w-3.5 shrink-0 ${isOverlayDark ? 'text-white' : 'text-[var(--accent)]'}`} />
              )}
            </button>

            {SOUNDSCAPE_CATALOG.map((item) => {
              const selected = preferences.soundscapeId === item.id;
              const locked = Boolean(item.unlockRewardId && !unlockedSet.has(item.unlockRewardId));
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectSoundscape(item.id, item.unlockRewardId)}
                  className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 text-left transition ${
                    locked
                      ? isOverlayDark
                        ? 'border-white/10 bg-white/[0.03] text-white/60 hover:border-white/25'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--text-secondary)] hover:border-[var(--accent)]'
                      : selected
                        ? isOverlayDark
                          ? 'border-white/50 bg-white/15 text-white'
                          : 'border-[var(--accent)] bg-[var(--accent-soft)]/60 text-[var(--text-primary)]'
                        : isOverlayDark
                          ? 'border-white/10 bg-white/[0.04] text-white/85 hover:border-white/25'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{item.title}</p>
                    <p className={`mt-0.5 text-[11px] truncate ${isOverlayDark ? 'text-white/55' : 'text-[var(--text-muted)]'}`}>
                      {locked ? 'Unlock in Rewards Store' : item.subtitle}
                    </p>
                  </div>
                  {locked ? (
                    <Lock className={`h-3.5 w-3.5 shrink-0 ${isOverlayDark ? 'text-white/60' : 'text-[var(--text-muted)]'}`} />
                  ) : selected ? (
                    <Check className={`h-3.5 w-3.5 shrink-0 ${isOverlayDark ? 'text-white' : 'text-[var(--accent)]'}`} />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Visual Mood Backdrop Picker */}
      {(variant === 'embedded' || tab === 'visual') && (
        <div className={variant === 'embedded' ? 'mt-5 pt-4 border-t border-[var(--border-hairline)]' : 'mt-3'}>
          {variant === 'embedded' && (
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" /> Animated Mood Backdrops (8)
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                Independent of color theme
              </span>
            </div>
          )}
          <div className={`grid gap-1.5 ${variant === 'embedded' ? 'sm:grid-cols-2 lg:grid-cols-3' : 'grid-cols-2 max-h-60 overflow-y-auto pr-0.5'}`}>
            <button
              type="button"
              onClick={() => selectBackdrop('match_theme')}
              className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                preferences.backdropMood === 'match_theme'
                  ? isOverlayDark
                    ? 'border-white/50 bg-white/15 text-white'
                    : 'border-[var(--accent)] bg-[var(--accent-soft)]/60'
                  : isOverlayDark
                    ? 'border-white/10 bg-white/[0.04] text-white/85 hover:border-white/25'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
              }`}
            >
              <span
                className="h-6 w-6 shrink-0 rounded-lg border border-white/20"
                style={{background: 'linear-gradient(135deg, var(--accent), var(--accent-soft))'}}
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold truncate">Match Theme</p>
                <p className={`text-[11px] truncate ${isOverlayDark ? 'text-white/55' : 'text-[var(--text-muted)]'}`}>
                  {BACKDROP_MOOD_CATALOG.find((b) => b.id === resolvedBackdrop)?.title}
                </p>
              </div>
              {preferences.backdropMood === 'match_theme' && (
                <Check className={`h-3.5 w-3.5 shrink-0 ${isOverlayDark ? 'text-white' : 'text-[var(--accent)]'}`} />
              )}
            </button>

            {BACKDROP_MOOD_CATALOG.map((mood) => {
              const selected = preferences.backdropMood === mood.id;
              const locked = Boolean(mood.unlockRewardId && !unlockedSet.has(mood.unlockRewardId));
              return (
                <button
                  key={mood.id}
                  type="button"
                  onClick={() => selectBackdrop(mood.id, mood.unlockRewardId)}
                  className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                    locked
                      ? isOverlayDark
                        ? 'border-white/10 bg-white/[0.03] text-white/60 hover:border-white/25'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--text-secondary)] hover:border-[var(--accent)]'
                      : selected
                        ? isOverlayDark
                          ? 'border-white/50 bg-white/15 text-white'
                          : 'border-[var(--accent)] bg-[var(--accent-soft)]/60'
                        : isOverlayDark
                          ? 'border-white/10 bg-white/[0.04] text-white/85 hover:border-white/25'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className="h-6 w-6 shrink-0 rounded-lg border border-white/20"
                    style={{background: mood.swatch}}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold truncate">{mood.title}</p>
                    <p className={`text-[11px] truncate ${isOverlayDark ? 'text-white/55' : 'text-[var(--text-muted)]'}`}>
                      {locked ? 'Unlock in Rewards Store' : mood.subtitle}
                    </p>
                  </div>
                  {locked ? (
                    <Lock className={`h-3.5 w-3.5 shrink-0 ${isOverlayDark ? 'text-white/60' : 'text-[var(--text-muted)]'}`} />
                  ) : selected ? (
                    <Check className={`h-3.5 w-3.5 shrink-0 ${isOverlayDark ? 'text-white' : 'text-[var(--accent)]'}`} />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
