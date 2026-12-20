import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  AudioLines,
  LogIn,
  MessageSquarePlus,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Send,
  Volume2,
  X,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {buildMinimizedAiContext, runLocalDeterministicNLU} from '../engines/intelligenceEngine';
import type {AIPersonaId, AIQuotaStatus} from '../types/livoxy';

interface VoiceTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const VOICE_OPTIONS = ['Zephyr', 'Kore', 'Puck', 'Charon', 'Fenrir'] as const;
type VoiceOption = (typeof VOICE_OPTIONS)[number];

interface LiveVoiceDrawerProps {
  open: boolean;
  onClose: () => void;
  persona: AIPersonaId;
}

// Browser Web Speech API lightweight typing
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: {transcript: string};
    };
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: {error: string}) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function float32ToInt16Base64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function int16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 0x8000;
  }
  return float32;
}

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/•|·/g, ', ')
    .replace(/\n+/g, '. ')
    .trim();
}

export const LiveVoiceDrawer: React.FC<LiveVoiceDrawerProps> = ({open, onClose, persona}) => {
  const {
    data,
    preferences,
    authUser,
    authLoading,
    signInWithGoogle,
    getAuthToken,
    aiQuota,
    setAiQuota,
    isOnline,
    backendHealth,
    appendVoiceTranscript,
    pushToast,
  } = useLivoxy();

  const voiceQuotaExhausted = Boolean(
    aiQuota && aiQuota.voiceSecondsUsed >= aiQuota.voiceSecondsLimit,
  );
  const canUseGeminiLive = Boolean(
    authUser && isOnline && backendHealth.geminiConfigured && !voiceQuotaExhausted,
  );

  const [engineMode, setEngineMode] = useState<'gemini_live' | 'browser_voice'>(
    canUseGeminiLive ? 'gemini_live' : 'browser_voice',
  );
  const [selectedVoice, setSelectedVoice] = useState<VoiceOption>('Zephyr');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'listening' | 'speaking' | 'error'>('idle');
  const [statusNote, setStatusNote] = useState<string>('');
  const [muted, setMuted] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [turns, setTurns] = useState<VoiceTurn[]>([]);
  const [interimText, setInterimText] = useState('');
  const [fallbackInput, setFallbackInput] = useState('');

  // Refs to prevent stale closures inside AudioContext & WebSocket callbacks
  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const nextStartTimeRef = useRef<number>(0);
  const mutedRef = useRef(false);
  const sessionActiveRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;
  const policyRef = useRef(preferences.aiPolicy);
  policyRef.current = preferences.aiPolicy;
  const personaRef = useRef(persona);
  personaRef.current = persona;
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  // Keep default engine mode synced when auth or quota state changes while idle
  useEffect(() => {
    if (status === 'idle') {
      setEngineMode(canUseGeminiLive ? 'gemini_live' : 'browser_voice');
    }
  }, [canUseGeminiLive, status]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [turns, interimText]);

  const flushPlaybackQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // already stopped
      }
    }
    activeSourcesRef.current = [];
    nextStartTimeRef.current = 0;
  }, []);

  const stopAllSessions = useCallback(() => {
    sessionActiveRef.current = false;
    setAudioLevel(0);
    setInterimText('');

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }

    flushPlaybackQueue();

    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      void outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }

    setStatus('idle');
  }, [flushPlaybackQueue]);

  // Cleanup whenever drawer closes or unmounts
  useEffect(() => {
    if (!open) {
      stopAllSessions();
    }
    return () => {
      stopAllSessions();
    };
  }, [open, stopAllSessions]);

  const appendOrMergeTurn = useCallback((role: 'user' | 'assistant', chunkText: string) => {
    const clean = chunkText.trim();
    if (!clean) return;
    setTurns((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role) {
        const spacer = last.text.endsWith(' ') || clean.startsWith(' ') ? '' : ' ';
        return [...prev.slice(0, -1), {...last, text: `${last.text}${spacer}${clean}`}];
      }
      return [...prev, {id: `vt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, role, text: clean}];
    });
  }, []);

  const schedulePcmOutput = useCallback((base64Pcm: string) => {
    const outCtx = outputCtxRef.current;
    if (!outCtx) return;
    if (outCtx.state === 'suspended') {
      void outCtx.resume();
    }
    const samples = int16Base64ToFloat32(base64Pcm);
    const buffer = outCtx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);

    const source = outCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(outCtx.destination);

    const now = outCtx.currentTime;
    const startAt = Math.max(now + 0.015, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;
    activeSourcesRef.current.push(source);
    setStatus('speaking');

    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
      if (activeSourcesRef.current.length === 0 && sessionActiveRef.current) {
        setStatus('listening');
      }
    };
  }, []);

  // ==================== GEMINI LIVE (gemini-3.8-live via /api/ai/live) ====================
  const startGeminiLiveSession = useCallback(async () => {
    stopAllSessions();
    setStatus('connecting');
    setStatusNote('Connecting to Gemini Live...');

    const token = await getAuthToken();
    if (!token) {
      setEngineMode('browser_voice');
      setStatus('idle');
      setStatusNote('Sign in with Google to use Gemini Live, or start Free Browser Voice below.');
      return;
    }

    try {
      // Request microphone and initialize dedicated 16kHz input + 24kHz output AudioContexts
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      const inputCtx = new AudioCtx({sampleRate: 16000});
      const outputCtx = new AudioCtx({sampleRate: 24000});
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;

      const summary = buildMinimizedAiContext(dataRef.current).text.slice(0, 900);
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({
        token,
        voice: selectedVoice,
        persona: personaRef.current,
        context: summary,
      });
      const wsUrl = `${protocol}//${window.location.host}/api/ai/live?${params.toString()}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        sessionActiveRef.current = true;
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (ev) => {
          if (!sessionActiveRef.current || mutedRef.current) {
            setAudioLevel(0);
            return;
          }
          const sock = wsRef.current;
          if (!sock || sock.readyState !== WebSocket.OPEN) return;

          const inputData = ev.inputBuffer.getChannelData(0);
          let sumSq = 0;
          for (let i = 0; i < inputData.length; i++) {
            sumSq += inputData[i] * inputData[i];
          }
          const rms = Math.sqrt(sumSq / inputData.length);
          setAudioLevel(Math.min(1, rms * 6));

          const b64 = float32ToInt16Base64(inputData);
          sock.send(JSON.stringify({audio: b64}));
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type: string;
            audio?: string;
            text?: string;
            code?: string;
            message?: string;
            quota?: AIQuotaStatus;
          };

          if (msg.type === 'ready') {
            setStatus('listening');
            setStatusNote(`Gemini Live active · ${selectedVoice} voice · Speak naturally or interrupt anytime`);
          } else if (msg.type === 'audio' && msg.audio) {
            schedulePcmOutput(msg.audio);
          } else if (msg.type === 'interrupted') {
            flushPlaybackQueue();
            setStatus('listening');
          } else if (msg.type === 'input_transcript' && msg.text) {
            appendOrMergeTurn('user', msg.text);
          } else if (msg.type === 'output_transcript' && msg.text) {
            appendOrMergeTurn('assistant', msg.text);
          } else if (msg.type === 'turn_complete') {
            if (activeSourcesRef.current.length === 0 && sessionActiveRef.current) {
              setStatus('listening');
            }
          } else if (msg.type === 'quota' && msg.quota) {
            setAiQuota(msg.quota);
          } else if (msg.type === 'error') {
            if (msg.quota) setAiQuota(msg.quota);
            if (msg.code === 'QUOTA_EXCEEDED') {
              pushToast({
                title: 'Daily Live Voice quota reached',
                detail: 'Switched automatically to free Browser Voice until daily reset.',
                tone: 'accent',
              });
              stopAllSessions();
              setEngineMode('browser_voice');
              setStatusNote('Daily Gemini Live quota reached — Free Browser Voice is ready below.');
            } else {
              setStatusNote(msg.message || 'Live voice connection interrupted.');
              stopAllSessions();
            }
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        setStatusNote('Could not connect to Gemini Live. You can use Free Browser Voice anytime.');
        stopAllSessions();
      };

      ws.onclose = () => {
        if (sessionActiveRef.current) {
          stopAllSessions();
        }
      };
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission was blocked. Please allow microphone access and try again.'
          : 'Unable to access microphone for Live Voice.';
      setStatusNote(msg);
      setStatus('error');
    }
  }, [
    appendOrMergeTurn,
    flushPlaybackQueue,
    getAuthToken,
    pushToast,
    schedulePcmOutput,
    selectedVoice,
    setAiQuota,
    stopAllSessions,
  ]);

  // ==================== FREE BROWSER VOICE (Web Speech API + Local AI) ====================
  const respondWithBrowserVoice = useCallback(
    (spokenText: string) => {
      const clean = spokenText.trim();
      if (!clean) return;
      setTurns((prev) => [
        ...prev,
        {id: `vt_u_${Date.now()}`, role: 'user', text: clean},
      ]);

      const local = runLocalDeterministicNLU(clean, dataRef.current, policyRef.current, personaRef.current);
      const replyText = local.reply;
      setTurns((prev) => [
        ...prev,
        {id: `vt_a_${Date.now()}`, role: 'assistant', text: replyText},
      ]);

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(stripMarkdownForSpeech(replyText));
          utterance.rate = 1.02;
          utterance.onstart = () => {
            setStatus('speaking');
            setAudioLevel(0.6);
          };
          utterance.onend = () => {
            setAudioLevel(0);
            if (sessionActiveRef.current) {
              setStatus('listening');
            } else {
              setStatus('idle');
            }
          };
          window.speechSynthesis.speak(utterance);
        } catch {
          setStatus(sessionActiveRef.current ? 'listening' : 'idle');
        }
      }
    },
    [],
  );

  const startBrowserVoiceSession = useCallback(() => {
    stopAllSessions();
    const SpeechRecCtor =
      (window as unknown as {SpeechRecognition?: new () => SpeechRecognitionLike}).SpeechRecognition ||
      (window as unknown as {webkitSpeechRecognition?: new () => SpeechRecognitionLike}).webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      setStatusNote(
        'Your browser does not support built-in speech recognition. Use the voice prompt box below to talk with Local AI.',
      );
      setStatus('idle');
      return;
    }

    try {
      const recognition = new SpeechRecCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      recognitionRef.current = recognition;
      sessionActiveRef.current = true;
      setStatus('listening');
      setStatusNote('Free Browser Voice active · Runs 100% on-device with LIVOXY Local AI');

      recognition.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalText += piece;
          } else {
            interim += piece;
          }
        }
        setInterimText(interim);
        setAudioLevel(interim ? 0.5 : 0.15);
        if (finalText.trim()) {
          setInterimText('');
          respondWithBrowserVoice(finalText.trim());
        }
      };

      recognition.onerror = (ev) => {
        if (ev.error === 'not-allowed') {
          setStatusNote('Microphone permission denied. Enable microphone access or type below.');
          stopAllSessions();
        }
      };

      recognition.onend = () => {
        if (sessionActiveRef.current && recognitionRef.current === recognition) {
          try {
            recognition.start();
          } catch {
            stopAllSessions();
          }
        }
      };

      recognition.start();
    } catch {
      setStatusNote('Could not start Browser Voice recognition. Use the quick prompt input below.');
      stopAllSessions();
    }
  }, [respondWithBrowserVoice, stopAllSessions]);

  const handleStart = () => {
    if (engineMode === 'gemini_live') {
      void startGeminiLiveSession();
    } else {
      startBrowserVoiceSession();
    }
  };

  const handleFallbackTextSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = fallbackInput.trim();
    if (!trimmed) return;
    setFallbackInput('');

    if (engineMode === 'gemini_live' && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      setTurns((prev) => [...prev, {id: `vt_u_${Date.now()}`, role: 'user', text: trimmed}]);
      wsRef.current.send(JSON.stringify({text: trimmed}));
    } else {
      respondWithBrowserVoice(trimmed);
    }
  };

  const handleSaveToChat = () => {
    if (turns.length === 0) return;
    appendVoiceTranscript(
      turns.map((t) => ({role: t.role, text: t.text})),
      engineMode,
    );
    setTurns([]);
  };

  const remainingVoiceMins = aiQuota
    ? Math.max(0, Math.ceil((aiQuota.voiceSecondsLimit - aiQuota.voiceSecondsUsed) / 60))
    : null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.aside
            initial={{x: '100%'}}
            animate={{x: 0}}
            exit={{x: '100%'}}
            transition={{type: 'spring', stiffness: 360, damping: 32}}
            onClick={(e) => e.stopPropagation()}
            className="livoxy-glass-float flex h-full w-full max-w-md flex-col sm:rounded-l-[28px]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] p-5">
              <div>
                <div className="flex items-center gap-2">
                  <AudioLines className="h-5 w-5 text-[var(--accent)]" />
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">Voice Studio</h2>
                </div>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {engineMode === 'gemini_live'
                    ? 'Real-time Gemini Live voice with natural interruption.'
                    : 'Free on-device Browser Voice powered by LIVOXY Local AI.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                aria-label="Close voice studio"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Engine & Voice Selector */}
            <div className="space-y-3 border-b border-[var(--border-hairline)] px-5 py-3.5">
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
                <button
                  type="button"
                  onClick={() => {
                    if (status !== 'idle') stopAllSessions();
                    if (!authUser) {
                      setStatusNote('Sign in with Google below to unlock real-time Gemini Live voice.');
                      return;
                    }
                    if (voiceQuotaExhausted) {
                      setStatusNote('Daily Gemini Live voice quota reached. Free Browser Voice is active.');
                      return;
                    }
                    setEngineMode('gemini_live');
                  }}
                  className={`flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                    engineMode === 'gemini_live'
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Radio className="h-3.5 w-3.5" />
                  Gemini Live
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (status !== 'idle') stopAllSessions();
                    setEngineMode('browser_voice');
                    setStatusNote('');
                  }}
                  className={`flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                    engineMode === 'browser_voice'
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Browser Voice (Free)
                </button>
              </div>

              {!authUser && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Sign in with Google to use your personal quota for real-time Gemini Live voice.
                  </p>
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => void signInWithGoogle()}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-fg)] disabled:opacity-50"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Sign in
                  </button>
                </div>
              )}

              {engineMode === 'gemini_live' && authUser && (
                <div className="flex items-center justify-between gap-3 text-xs">
                  <label className="flex items-center gap-2 text-[var(--text-secondary)]">
                    <span>Voice</span>
                    <select
                      value={selectedVoice}
                      disabled={status !== 'idle'}
                      onChange={(e) => setSelectedVoice(e.target.value as VoiceOption)}
                      className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] disabled:opacity-60"
                    >
                      {VOICE_OPTIONS.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  {remainingVoiceMins !== null && (
                    <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      {remainingVoiceMins} min left today
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Live Acoustic Visualizer Orb & Controls */}
            <div className="flex flex-col items-center justify-center px-5 py-6">
              <div className="relative flex h-28 w-28 items-center justify-center">
                <motion.div
                  animate={{
                    scale:
                      status === 'listening' || status === 'speaking'
                        ? 1 + audioLevel * 0.42
                        : 1,
                    opacity: status === 'idle' ? 0.18 : 0.36,
                  }}
                  transition={{type: 'spring', stiffness: 260, damping: 20}}
                  className="absolute inset-0 rounded-full bg-[var(--accent)]"
                />
                <motion.div
                  animate={{
                    scale: status === 'speaking' ? [1, 1.12, 1] : 1,
                  }}
                  transition={{repeat: status === 'speaking' ? Infinity : 0, duration: 1.2}}
                  className={`relative z-10 flex h-20 w-20 items-center justify-center rounded-full border-2 transition-colors ${
                    status === 'listening' || status === 'speaking'
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] shadow-lg'
                      : 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  {status === 'listening' || status === 'speaking' ? (
                    <AudioLines className="h-8 w-8" />
                  ) : (
                    <Mic className="h-8 w-8" />
                  )}
                </motion.div>
              </div>

              <p className="mt-3 text-xs font-semibold text-[var(--text-primary)]">
                {status === 'idle' && 'Ready to talk'}
                {status === 'connecting' && 'Connecting...'}
                {status === 'listening' && (muted ? 'Microphone muted' : 'Listening...')}
                {status === 'speaking' && 'LIVOXY is speaking...'}
                {status === 'error' && 'Microphone unavailable'}
              </p>
              {statusNote && (
                <p className="mt-1 text-center text-[11px] leading-relaxed text-[var(--text-muted)]">
                  {statusNote}
                </p>
              )}

              <div className="mt-4 flex items-center gap-2.5">
                {status === 'idle' || status === 'error' ? (
                  <button
                    type="button"
                    onClick={handleStart}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-fg)] shadow-sm transition-opacity hover:opacity-95"
                  >
                    <Mic className="h-4 w-4" />
                    {engineMode === 'gemini_live' ? 'Start Gemini Live' : 'Start Browser Voice'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setMuted((m) => !m)}
                      className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-4 text-xs font-medium transition-colors ${
                        muted
                          ? 'border-[var(--warning)] bg-[var(--bg-subtle)] text-[var(--warning)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                      }`}
                    >
                      {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                      {muted ? 'Unmute' : 'Mute'}
                    </button>
                    <button
                      type="button"
                      onClick={stopAllSessions}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--danger)] px-4 text-xs font-semibold text-white"
                    >
                      <PhoneOff className="h-4 w-4" />
                      End Call
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Live Transcript Feed */}
            <div className="flex-1 space-y-2.5 overflow-y-auto border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 p-4">
              {turns.length === 0 && !interimText ? (
                <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                  Your live transcript appears here. Try saying &ldquo;Plan my next 90 minutes&rdquo; or &ldquo;What are my top priorities today?&rdquo;
                </p>
              ) : (
                <>
                  {turns.map((turn) => (
                    <div
                      key={turn.id}
                      className={`flex flex-col ${turn.role === 'user' ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                          turn.role === 'user'
                            ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                            : 'border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] text-[var(--text-primary)]'
                        }`}
                      >
                        {turn.text}
                      </div>
                    </div>
                  ))}
                  {interimText && (
                    <div className="flex justify-end">
                      <div className="max-w-[88%] rounded-2xl border border-dashed border-[var(--accent)]/50 px-3.5 py-2 text-xs italic text-[var(--text-muted)]">
                        {interimText}...
                      </div>
                    </div>
                  )}
                </>
              )}
              <div ref={transcriptEndRef} />
            </div>

            {/* Footer: Quick Text Turn + Save Transcript to Main Chat */}
            <div className="space-y-2.5 border-t border-[var(--border-hairline)] p-4">
              <form onSubmit={handleFallbackTextSend} className="flex items-center gap-2">
                <input
                  type="text"
                  value={fallbackInput}
                  onChange={(e) => setFallbackInput(e.target.value)}
                  placeholder="Or type a spoken prompt..."
                  className="min-h-10 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!fallbackInput.trim()}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] disabled:opacity-45"
                  aria-label="Send voice prompt"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>

              {turns.length > 0 && (
                <button
                  type="button"
                  onClick={handleSaveToChat}
                  className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <MessageSquarePlus className="h-4 w-4" />
                  Save Transcript to Assistant Chat ({turns.length})
                </button>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
