import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  AudioLines,
  CalendarClock,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Droplets,
  ExternalLink,
  Headphones,
  Moon,
  SlidersHorizontal,
  Sparkles,
  SquarePen,
  X,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {LiveVoiceDrawer} from '../components/LiveVoiceDrawer';
import {AISettingsDrawer, type AISettingsTab} from '../components/AISettingsDrawer';
import {AIComposerBar} from '../components/AIComposerBar';
import {formatActionLabel} from '../engines/appCommandEngine';
import type {AIProposedAction} from '../types/livoxy';

export type AssistantStudioTab = 'chat' | 'suggestions' | 'memories';

const STARTER_CARDS: Array<{
  title: string;
  subtitle: string;
  prompt: string;
  icon: React.ComponentType<{className?: string}>;
}> = [
  {
    title: 'Plan my day',
    subtitle: '2 hours free with a calm buffer',
    prompt: 'Plan my day with 2 hours free',
    icon: CalendarClock,
  },
  {
    title: 'Enter Deep Work',
    subtitle: 'Focus mode with soft rain audio',
    prompt: 'Start deep work mode with soft rain',
    icon: Headphones,
  },
  {
    title: 'Add task & log water',
    subtitle: 'Create a priority task and 500ml',
    prompt: 'Add high priority task review goals tomorrow and log 500ml water',
    icon: Droplets,
  },
  {
    title: 'Switch to OLED dark',
    subtitle: 'Instant appearance control',
    prompt: 'Switch to dark mode with oled true black and liquid glass',
    icon: Moon,
  },
];

function renderInlineTokens(line: string): React.ReactNode {
  const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-[var(--text-primary)]">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*')) {
      return (
        <em key={i} className="italic text-[var(--text-secondary)]">
          {tok.slice(1, -1)}
        </em>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return (
        <code
          key={i}
          className="rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[12px] text-[var(--accent)]"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

function renderFormattedText(text: string): React.ReactNode {
  return text.split('\n').map((line, lineIdx) => {
    const trimmed = line.trim();
    if (trimmed === '') {
      return <div key={lineIdx} className="h-2" />;
    }
    if (trimmed.startsWith('### ')) {
      return (
        <h3 key={lineIdx} className="pt-1.5 text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
          {renderInlineTokens(trimmed.slice(4))}
        </h3>
      );
    }
    if (trimmed.startsWith('## ')) {
      return (
        <h2 key={lineIdx} className="pt-2 text-base font-semibold tracking-tight text-[var(--text-primary)]">
          {renderInlineTokens(trimmed.slice(3))}
        </h2>
      );
    }
    if (trimmed.startsWith('- ')) {
      return (
        <div key={lineIdx} className="flex items-start gap-2.5 pl-0.5 leading-relaxed">
          <span
            aria-hidden="true"
            className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]/80"
          />
          <span>{renderInlineTokens(trimmed.slice(2))}</span>
        </div>
      );
    }
    const numbered = trimmed.match(/^(\d+)\.\s+(.*)$/);
    if (numbered) {
      return (
        <div key={lineIdx} className="flex items-start gap-2.5 pl-0.5 leading-relaxed">
          <span className="font-mono-tabular min-w-[1.25rem] pt-0.5 text-xs font-semibold text-[var(--text-muted)]">
            {numbered[1]}.
          </span>
          <span>{renderInlineTokens(numbered[2])}</span>
        </div>
      );
    }
    return (
      <p key={lineIdx} className="leading-relaxed">
        {renderInlineTokens(line)}
      </p>
    );
  });
}

const ActionCard: React.FC<{
  proposal: AIProposedAction;
  readOnlyMode: boolean;
  onApprove: () => void;
  onReject: () => void;
}> = ({proposal, readOnlyMode, onApprove, onReject}) => {
  const isApplied = proposal.status === 'applied';
  const isPending = proposal.status === 'pending';

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 px-3.5 py-2.5 transition-colors">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {isApplied && (
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--success)]/15 text-[var(--success)]">
              <Check className="h-3 w-3 stroke-[2.5]" />
            </span>
          )}
          <p className="truncate text-[13px] font-medium text-[var(--text-primary)]">
            {proposal.title || formatActionLabel(proposal.actionType, proposal.payload)}
          </p>
        </div>
        <p className="mt-0.5 truncate pl-0 text-[11px] text-[var(--text-muted)]">
          {isApplied
            ? proposal.autoApplied
              ? 'Done automatically'
              : 'Done'
            : proposal.status === 'rejected'
              ? 'Skipped'
              : proposal.status === 'refused'
                ? 'Blocked by safety policy'
                : proposal.rationale}
        </p>
      </div>

      {isPending && !readOnlyMode && proposal.riskLevel !== 'R4' && (
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onApprove}
            className="min-h-8 rounded-xl bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-fg)] transition-transform active:scale-95"
          >
            Run
          </button>
          <button
            type="button"
            onClick={onReject}
            aria-label="Skip action"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export const AIAssistantView: React.FC<{initialTab?: AssistantStudioTab}> = ({
  initialTab = 'chat',
}) => {
  const {
    data,
    preferences,
    updatePreferences,
    authUser,
    isOnline,
    aiLoading,
    sendAiMessage,
    approveAiAction,
    approveAllAiActions,
    rejectAiAction,
    clearAiChat,
  } = useLivoxy();

  const [input, setInput] = useState('');
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<AISettingsTab>('model');
  const [expandedReasoning, setExpandedReasoning] = useState<Record<string, boolean>>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialTab === 'memories') {
      setSettingsTab('memory');
      setSettingsOpen(true);
    } else if (initialTab === 'suggestions') {
      setSettingsTab('plan');
      setSettingsOpen(true);
    }
  }, [initialTab]);

  const persona = preferences.aiPersona ?? 'strategist';
  const modelTier = preferences.aiModelTier ?? 'balanced';
  const useWebSearch = Boolean(preferences.aiUseWebSearch);
  const usingCloud = Boolean(authUser) && isOnline && preferences.aiEngineMode === 'gemini';

  const statusSubtitle = useMemo(() => {
    const tierLabel = modelTier.charAt(0).toUpperCase() + modelTier.slice(1);
    if (usingCloud) {
      return useWebSearch ? `Gemini · Web Search` : `Gemini · ${tierLabel}`;
    }
    return `On-device · ${tierLabel}`;
  }, [modelTier, useWebSearch, usingCloud]);

  const conversationMessages = useMemo(() => data.aiMessages, [data.aiMessages]);
  const isFreshConversation = conversationMessages.length <= 1;

  useEffect(() => {
    if (!isFreshConversation) {
      endRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
    }
  }, [conversationMessages.length, aiLoading, isFreshConversation]);

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || aiLoading) return;
    if (!overrideText) setInput('');
    await sendAiMessage(text, {
      persona,
      modelTier,
      useWebSearch: usingCloud && useWebSearch,
    });
  };

  const handleNewChat = () => {
    clearAiChat();
    setInput('');
    inputRef.current?.focus();
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-9.5rem)] max-w-4xl flex-col sm:h-[calc(100dvh-8.25rem)] md:h-[calc(100dvh-6.25rem)]">
      {/* Ultra-Clean Single-Row Assistant Header */}
      <header className="flex items-center justify-between gap-3 px-1 pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Sparkles className="h-[18px] w-[18px]" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Assistant
            </h1>
            <p className="truncate text-xs text-[var(--text-muted)]">
              {statusSubtitle}
              {preferences.aiPolicy.readOnlyMode ? ' · Read-only' : ''}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!isFreshConversation && (
            <button
              type="button"
              onClick={handleNewChat}
              title="New conversation"
              aria-label="New conversation"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <SquarePen className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setVoiceOpen(true)}
            title="Voice conversation"
            aria-label="Open voice conversation"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <AudioLines className="h-4 w-4" />
          </button>

          {/* Dedicated AI Settings Button (separate from main app Settings) */}
          <button
            type="button"
            onClick={() => {
              setSettingsTab('model');
              setSettingsOpen(true);
            }}
            aria-label="AI Settings"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]/60 hover:bg-[var(--bg-subtle)]"
          >
            <SlidersHorizontal className="h-4 w-4 text-[var(--accent)]" />
            <span className="hidden sm:inline">AI Settings</span>
          </button>
        </div>
      </header>

      {/* Main Serene Conversation Canvas */}
      <div className="flex-1 overflow-y-auto px-1 pb-4">
        {isFreshConversation ? (
          <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center py-6 text-center">
            <motion.div
              initial={{opacity: 0, y: 10}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.28}}
              className="flex h-14 w-14 items-center justify-center rounded-[20px] bg-[var(--accent-soft)] text-[var(--accent)] shadow-inner"
            >
              <Sparkles className="h-6 w-6" />
            </motion.div>

            <motion.h2
              initial={{opacity: 0, y: 10}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.3, delay: 0.04}}
              className="mt-5 text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl"
            >
              What can I handle for you?
            </motion.h2>

            <motion.p
              initial={{opacity: 0, y: 10}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.3, delay: 0.08}}
              className="mt-2 max-w-md text-sm leading-relaxed text-[var(--text-muted)]"
            >
              Ask for advice, plan your day, or control anything inside LIVOXY in plain language.
            </motion.p>

            {/* 4 Clean Interactive Starter Cards */}
            <motion.div
              initial={{opacity: 0, y: 12}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.32, delay: 0.12}}
              className="mt-8 grid w-full grid-cols-1 gap-2.5 text-left sm:grid-cols-2"
            >
              {STARTER_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.title}
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void handleSend(card.prompt)}
                    className="livoxy-surface group flex items-start gap-3 rounded-2xl p-4 text-left transition-all hover:border-[var(--accent)]/45 active:scale-[0.99]"
                  >
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--accent)] transition-colors group-hover:bg-[var(--accent-soft)]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)]">{card.title}</p>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">{card.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </motion.div>
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 py-2">
            {conversationMessages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const isLatestAssistant = !isUser && idx === conversationMessages.length - 1;
              const pendingActions =
                msg.proposedActions?.filter((a) => a.status === 'pending' && a.riskLevel !== 'R4') ?? [];
              const hasReasoning = Boolean(msg.reasoningSteps && msg.reasoningSteps.length > 0);
              const reasoningOpen = Boolean(expandedReasoning[msg.id]);

              if (isUser) {
                return (
                  <motion.div
                    key={msg.id}
                    initial={{opacity: 0, y: 6}}
                    animate={{opacity: 1, y: 0}}
                    className="flex justify-end"
                  >
                    <div className="max-w-[85%] rounded-[22px] rounded-br-md bg-[var(--accent)] px-4 py-2.5 text-[14.5px] leading-relaxed text-[var(--accent-fg)] shadow-sm sm:max-w-[74%]">
                      {msg.content}
                    </div>
                  </motion.div>
                );
              }

              return (
                <motion.div
                  key={msg.id}
                  initial={{opacity: 0, y: 6}}
                  animate={{opacity: 1, y: 0}}
                  className="flex flex-col items-start gap-2.5"
                >
                  {/* Clean Uncluttered Assistant Response */}
                  <div className="livoxy-surface w-full max-w-full rounded-[24px] rounded-tl-md px-4 py-3.5 text-[14.5px] text-[var(--text-primary)] sm:max-w-[94%] sm:px-5 sm:py-4">
                    <div className="space-y-1.5 text-[var(--text-secondary)]">
                      {renderFormattedText(msg.content)}
                    </div>

                    {/* Citations (Web Search Grounding) */}
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="mt-3.5 flex flex-wrap gap-1.5 border-t border-[var(--border-hairline)] pt-3">
                        {msg.citations.map((cite) => (
                          <a
                            key={cite.uri}
                            href={cite.uri}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                          >
                            <span className="max-w-[180px] truncate">{cite.title}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    )}

                    {/* Proposed / Auto-Applied Actions */}
                    {msg.proposedActions && msg.proposedActions.length > 0 && (
                      <div className="mt-3.5 space-y-2 border-t border-[var(--border-hairline)] pt-3">
                        {pendingActions.length > 1 && !preferences.aiPolicy.readOnlyMode && (
                          <div className="flex items-center justify-between px-0.5 pb-0.5">
                            <span className="text-[11px] font-medium text-[var(--text-muted)]">
                              {pendingActions.length} actions ready
                            </span>
                            <button
                              type="button"
                              onClick={() => approveAllAiActions(msg.id)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                            >
                              <CheckCheck className="h-3.5 w-3.5" />
                              Run all
                            </button>
                          </div>
                        )}
                        {msg.proposedActions.map((proposal) => (
                          <ActionCard
                            key={proposal.proposalId}
                            proposal={proposal}
                            readOnlyMode={preferences.aiPolicy.readOnlyMode}
                            onApprove={() => approveAiAction(msg.id, proposal.proposalId)}
                            onReject={() => rejectAiAction(msg.id, proposal.proposalId)}
                          />
                        ))}
                      </div>
                    )}

                    {/* Subtle Collapsible Reasoning Disclosure */}
                    {hasReasoning && (
                      <div className="mt-3 border-t border-[var(--border-hairline)] pt-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedReasoning((prev) => ({
                              ...prev,
                              [msg.id]: !prev[msg.id],
                            }))
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                        >
                          {reasoningOpen ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                          <span>Reasoning</span>
                        </button>
                        <AnimatePresence>
                          {reasoningOpen && (
                            <motion.ul
                              initial={{opacity: 0, height: 0}}
                              animate={{opacity: 1, height: 'auto'}}
                              exit={{opacity: 0, height: 0}}
                              className="mt-1.5 space-y-1 overflow-hidden pl-4 text-xs text-[var(--text-muted)]"
                            >
                              {msg.reasoningSteps?.map((step, sIdx) => (
                                <li key={sIdx} className="list-disc leading-relaxed">
                                  {step}
                                </li>
                              ))}
                            </motion.ul>
                          )}
                        </AnimatePresence>
                      </div>
                    )}
                  </div>

                  {/* Quiet Metadata Line */}
                  <span className="px-1.5 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    {new Date(msg.timestamp).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                    {msg.model ? ` · ${msg.model}` : ''}
                  </span>

                  {/* Clean Follow-Up Chips on Latest Assistant Reply */}
                  {isLatestAssistant && msg.followUps && msg.followUps.length > 0 && !aiLoading && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {msg.followUps.map((followUp) => (
                        <button
                          key={followUp}
                          type="button"
                          onClick={() => void handleSend(followUp)}
                          className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)]/60 hover:text-[var(--text-primary)]"
                        >
                          {followUp}
                        </button>
                      ))}
                    </div>
                  )}
                </motion.div>
              );
            })}

            {aiLoading && (
              <div className="flex items-center gap-2.5 px-2 py-1 text-xs text-[var(--text-muted)]">
                <Sparkles className="h-4 w-4 animate-spin text-[var(--accent)]" />
                <span>
                  {usingCloud && useWebSearch
                    ? 'Searching the web...'
                    : usingCloud && modelTier === 'deep'
                      ? 'Thinking deeply...'
                      : 'Thinking...'}
                </span>
              </div>
            )}

            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Floating Bottom Composer */}
      <div className="pt-2">
        <AIComposerBar
          value={input}
          onChange={setInput}
          onSubmit={(override) => void handleSend(override)}
          loading={aiLoading}
          webSearchActive={usingCloud && useWebSearch}
          webSearchAvailable={usingCloud}
          onToggleWebSearch={() => updatePreferences({aiUseWebSearch: !useWebSearch})}
          onOpenVoice={() => setVoiceOpen(true)}
          inputRef={inputRef}
        />
      </div>

      {/* Dedicated AI Settings Drawer */}
      <AISettingsDrawer
        open={settingsOpen}
        initialTab={settingsTab}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Voice Studio Drawer */}
      <LiveVoiceDrawer open={voiceOpen} onClose={() => setVoiceOpen(false)} persona={persona} />
    </div>
  );
};
