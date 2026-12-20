import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  ArrowRight,
  Captions,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {
  formatTutorialClock,
  getActiveCaption,
  getChapterStartOffset,
  TOTAL_TUTORIAL_SECONDS,
  TUTORIAL_CHAPTERS,
  TUTORIAL_VOICES,
  type TutorialVoiceId,
} from '../data/tutorialChapters';
import {TutorialSceneStage} from '../components/TutorialSceneStage';

const PLAYBACK_SPEEDS = [0.9, 1, 1.15, 1.25] as const;

export const TutorialView: React.FC = () => {
  const {setActiveRoute, getAuthToken} = useLivoxy();

  const [chapterIndex, setChapterIndex] = useState(0);
  const [voice, setVoice] = useState<TutorialVoiceId>('Charon');
  const [speed, setSpeed] = useState<number>(1);
  const [muted, setMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [chapterProgress, setChapterProgress] = useState(0); // 0..1
  const [actualDuration, setActualDuration] = useState<number>(
    TUTORIAL_CHAPTERS[0].estimatedSeconds,
  );
  const [autoAdvance, setAutoAdvance] = useState(true);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlCacheRef = useRef<Map<string, string>>(new Map());
  const inFlightRef = useRef<Map<string, Promise<string>>>(new Map());
  const activeRequestIdRef = useRef(0);
  const playingDesiredRef = useRef(false);
  playingDesiredRef.current = isPlaying;

  const currentChapter = TUTORIAL_CHAPTERS[chapterIndex];
  const chapterStartOffset = useMemo(
    () => getChapterStartOffset(chapterIndex),
    [chapterIndex],
  );
  const overallElapsed = useMemo(() => {
    const insideChapter = chapterProgress * currentChapter.estimatedSeconds;
    return Math.min(TOTAL_TUTORIAL_SECONDS, chapterStartOffset + insideChapter);
  }, [chapterProgress, chapterStartOffset, currentChapter.estimatedSeconds]);

  const activeCaption = useMemo(
    () => getActiveCaption(currentChapter, chapterProgress),
    [currentChapter, chapterProgress],
  );

  // Clean up object URLs on unmount
  useEffect(() => {
    const cache = blobUrlCacheRef.current;
    return () => {
      audioRef.current?.pause();
      for (const url of cache.values()) {
        URL.revokeObjectURL(url);
      }
      cache.clear();
    };
  }, []);

  const fetchNarrationUrl = useCallback(
    async (targetChapterId: string, targetVoice: TutorialVoiceId): Promise<string> => {
      const cacheKey = `${targetChapterId}:${targetVoice}`;
      const cached = blobUrlCacheRef.current.get(cacheKey);
      if (cached) return cached;

      const existingPromise = inFlightRef.current.get(cacheKey);
      if (existingPromise) return existingPromise;

      const promise = (async () => {
        const token = await getAuthToken();
        if (!token) {
          throw new Error('Sign in with your account to play studio voice narration.');
        }

        const res = await fetch('/api/tutorial/narrate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({chapterId: targetChapterId, voice: targetVoice}),
        });

        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as {error?: string};
          throw new Error(
            errBody.error || `Unable to generate narration (HTTP ${res.status}).`,
          );
        }

        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        blobUrlCacheRef.current.set(cacheKey, url);
        return url;
      })();

      inFlightRef.current.set(cacheKey, promise);
      try {
        return await promise;
      } finally {
        inFlightRef.current.delete(cacheKey);
      }
    },
    [getAuthToken],
  );

  // Sync audio rate & mute when user tweaks them
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;
    audio.muted = muted;
  }, [muted, speed]);

  // Load & play a specific chapter
  const loadAndMaybePlay = useCallback(
    async (targetIdx: number, shouldPlay: boolean, targetVoice: TutorialVoiceId = voice) => {
      const chapter = TUTORIAL_CHAPTERS[targetIdx];
      if (!chapter) return;

      const requestId = ++activeRequestIdRef.current;
      setChapterIndex(targetIdx);
      setChapterProgress(0);
      setActualDuration(chapter.estimatedSeconds);
      setErrorMessage(null);

      const audio = audioRef.current;
      if (audio) {
        audio.pause();
      }

      if (!shouldPlay) {
        setIsPlaying(false);
        setIsLoadingAudio(false);
        return;
      }

      setIsPlaying(true);
      setIsLoadingAudio(true);

      try {
        const url = await fetchNarrationUrl(chapter.id, targetVoice);
        if (requestId !== activeRequestIdRef.current) return;

        const el = audioRef.current;
        if (!el) return;

        el.src = url;
        el.currentTime = 0;
        el.playbackRate = speed;
        el.muted = muted;
        await el.play();
        setIsLoadingAudio(false);

        // Pre-fetch the next chapter silently so playback transitions seamlessly
        const nextChapter = TUTORIAL_CHAPTERS[targetIdx + 1];
        if (nextChapter) {
          void fetchNarrationUrl(nextChapter.id, targetVoice).catch(() => {
            // Best-effort prefetch; errors are surfaced when user reaches that chapter.
          });
        }
      } catch (err: unknown) {
        if (requestId !== activeRequestIdRef.current) return;
        setIsLoadingAudio(false);
        setIsPlaying(false);
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to play voice narration right now.';
        setErrorMessage(msg);
      }
    },
    [fetchNarrationUrl, muted, speed, voice],
  );

  const handleTogglePlay = async () => {
    const audio = audioRef.current;
    if (isPlaying) {
      audio?.pause();
      setIsPlaying(false);
      return;
    }

    const cacheKey = `${currentChapter.id}:${voice}`;
    const hasLoadedSource =
      audio && audio.src && blobUrlCacheRef.current.get(cacheKey) === audio.src;

    if (hasLoadedSource && audio) {
      try {
        setErrorMessage(null);
        if (audio.ended || chapterProgress >= 0.995) {
          audio.currentTime = 0;
          setChapterProgress(0);
        }
        await audio.play();
        setIsPlaying(true);
        return;
      } catch {
        // Fall through to fresh load
      }
    }

    await loadAndMaybePlay(chapterIndex, true, voice);
  };

  const handleVoiceChange = (nextVoice: TutorialVoiceId) => {
    if (nextVoice === voice) return;
    setVoice(nextVoice);
    if (isPlaying) {
      void loadAndMaybePlay(chapterIndex, true, nextVoice);
    } else {
      setErrorMessage(null);
    }
  };

  const handleRestart = () => {
    void loadAndMaybePlay(0, true, voice);
  };

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextOverall = Number(e.target.value);
    let acc = 0;
    for (let i = 0; i < TUTORIAL_CHAPTERS.length; i++) {
      const ch = TUTORIAL_CHAPTERS[i];
      if (nextOverall <= acc + ch.estimatedSeconds || i === TUTORIAL_CHAPTERS.length - 1) {
        const localRatio = Math.max(0, Math.min(1, (nextOverall - acc) / ch.estimatedSeconds));
        if (i !== chapterIndex) {
          void loadAndMaybePlay(i, isPlaying, voice);
        } else {
          setChapterProgress(localRatio);
          const audio = audioRef.current;
          if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
            audio.currentTime = localRatio * audio.duration;
          }
        }
        return;
      }
      acc += ch.estimatedSeconds;
    }
  };

  const handleAudioTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    setActualDuration(audio.duration);
    setChapterProgress(Math.min(1, audio.currentTime / audio.duration));
  };

  const handleAudioEnded = () => {
    setChapterProgress(1);
    if (autoAdvance && chapterIndex < TUTORIAL_CHAPTERS.length - 1) {
      void loadAndMaybePlay(chapterIndex + 1, true, voice);
    } else {
      setIsPlaying(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1360px] space-y-5">
      {/* Hidden native audio element for real WAV narration */}
      <audio
        ref={audioRef}
        preload="auto"
        onTimeUpdate={handleAudioTimeUpdate}
        onEnded={handleAudioEnded}
        onLoadedMetadata={() => {
          const el = audioRef.current;
          if (el && Number.isFinite(el.duration) && el.duration > 0) {
            setActualDuration(el.duration);
          }
        }}
      />

      {/* Quiet Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Guided Walkthrough
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {TUTORIAL_CHAPTERS.length} chapters · ~{formatTutorialClock(TOTAL_TUTORIAL_SECONDS)} · Natural male voice narration
          </p>
        </div>

        {/* Voice selector */}
        <div className="flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1">
          {TUTORIAL_VOICES.map((v) => {
            const active = v.id === voice;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => handleVoiceChange(v.id)}
                title={v.description}
                className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {v.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Theater Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Visual Stage + Transport Controls + Transcript */}
        <div className="space-y-4 xl:col-span-8">
          <div className="livoxy-surface overflow-hidden p-3 sm:p-4">
            <TutorialSceneStage
              chapter={currentChapter}
              chapterProgress={chapterProgress}
              isPlaying={isPlaying && !isLoadingAudio}
            />

            {/* Live Closed Captions Bar */}
            {showCaptions && (
              <div className="mt-3 rounded-xl bg-[var(--bg-subtle)] px-4 py-2.5 text-center text-xs leading-relaxed text-[var(--text-primary)] sm:text-sm">
                {activeCaption}
              </div>
            )}

            {/* Honest Error Feedback (never silently fakes voice) */}
            {errorMessage && (
              <div
                role="alert"
                className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3.5 py-2.5 text-xs text-[var(--danger)]"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span className="truncate sm:whitespace-normal">{errorMessage}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void loadAndMaybePlay(chapterIndex, true, voice)}
                  className="shrink-0 rounded-lg bg-[var(--danger)] px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Full-Tutorial Timeline Scrubber */}
            <div className="mt-4">
              <div className="relative flex items-center">
                <input
                  type="range"
                  aria-label="Tutorial timeline"
                  min={0}
                  max={TOTAL_TUTORIAL_SECONDS}
                  step={0.5}
                  value={overallElapsed}
                  onChange={handleScrub}
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent)]"
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between font-mono-tabular text-[11px] text-[var(--text-muted)]">
                <span>
                  {formatTutorialClock(overallElapsed)} · Ch {currentChapter.index}/{TUTORIAL_CHAPTERS.length}
                </span>
                <span>{formatTutorialClock(TOTAL_TUTORIAL_SECONDS)}</span>
              </div>
            </div>

            {/* Primary Transport Controls */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void loadAndMaybePlay(Math.max(0, chapterIndex - 1), isPlaying, voice)
                  }
                  disabled={chapterIndex === 0}
                  aria-label="Previous chapter"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)] disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleTogglePlay()}
                  className="inline-flex h-10 min-w-[116px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-fg)] transition-opacity hover:opacity-95 whitespace-nowrap"
                >
                  {isLoadingAudio ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Loading</span>
                    </>
                  ) : isPlaying ? (
                    <>
                      <Pause className="h-4 w-4" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 fill-current" />
                      <span>{chapterProgress > 0.02 ? 'Resume' : 'Play Tour'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void loadAndMaybePlay(
                      Math.min(TUTORIAL_CHAPTERS.length - 1, chapterIndex + 1),
                      isPlaying,
                      voice,
                    )
                  }
                  disabled={chapterIndex === TUTORIAL_CHAPTERS.length - 1}
                  aria-label="Next chapter"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)] disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={handleRestart}
                  title="Restart tutorial from Chapter 1"
                  aria-label="Restart tutorial"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? 'Unmute narration' : 'Mute narration'}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => setShowCaptions((c) => !c)}
                  aria-pressed={showCaptions}
                  aria-label="Toggle captions"
                  title="Toggle closed captions"
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
                    showCaptions
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Captions className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const idx = PLAYBACK_SPEEDS.indexOf(
                      speed as (typeof PLAYBACK_SPEEDS)[number],
                    );
                    const next = PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
                    setSpeed(next);
                  }}
                  title="Change playback speed"
                  className="h-9 min-w-[48px] rounded-xl border border-[var(--border-hairline)] px-2 font-mono-tabular text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                >
                  {speed}×
                </button>
              </div>
            </div>
          </div>

          {/* Current Chapter Details & Direct Navigation */}
          <div className="livoxy-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)] sm:text-lg">
                  {currentChapter.index}. {currentChapter.title}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)] sm:text-sm">
                  {currentChapter.subtitle} · ~{Math.round(actualDuration)}s
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveRoute(currentChapter.route)}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--accent-soft)] px-3.5 text-xs font-semibold text-[var(--accent)] transition-opacity hover:opacity-90 whitespace-nowrap"
              >
                <span>{currentChapter.actionLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[var(--border-hairline)] pt-3 sm:grid-cols-3">
              {currentChapter.highlights.map((h) => (
                <p key={h} className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  · {h}
                </p>
              ))}
            </div>

            <p className="mt-3 border-t border-[var(--border-hairline)] pt-3 text-sm leading-relaxed text-[var(--text-primary)]">
              {currentChapter.narration}
            </p>
          </div>
        </div>

        {/* Right: Interactive Chapter Playlist */}
        <aside className="livoxy-surface p-3.5 sm:p-4 xl:col-span-4">
          <div className="mb-3 flex items-center justify-between gap-2 px-1">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Chapters</h2>
            <button
              type="button"
              onClick={() => setAutoAdvance((v) => !v)}
              aria-pressed={autoAdvance}
              className="text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--accent)]"
            >
              Auto-play: {autoAdvance ? 'On' : 'Off'}
            </button>
          </div>

          <div className="space-y-1">
            {TUTORIAL_CHAPTERS.map((ch, idx) => {
              const active = idx === chapterIndex;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => void loadAndMaybePlay(idx, true, voice)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono-tabular text-[11px] font-semibold ${
                        active
                          ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {active && isPlaying && !isLoadingAudio ? (
                        <Pause className="h-3 w-3" />
                      ) : (
                        ch.index
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold sm:text-[13px]">{ch.title}</p>
                      <p className="truncate text-[11px] opacity-75">{ch.shortTitle}</p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono-tabular text-[11px] opacity-75">
                    {formatTutorialClock(ch.estimatedSeconds)}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
};
