import React, {useMemo, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {ArrowUp, AudioLines, Globe, Slash} from 'lucide-react';
import {LOCAL_AI_SLASH_COMMANDS} from '../engines/intelligenceEngine';

interface AIComposerBarProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: (override?: string) => void;
  loading: boolean;
  webSearchActive: boolean;
  webSearchAvailable: boolean;
  onToggleWebSearch: () => void;
  onOpenVoice: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

export const AIComposerBar: React.FC<AIComposerBarProps> = ({
  value,
  onChange,
  onSubmit,
  loading,
  webSearchActive,
  webSearchAvailable,
  onToggleWebSearch,
  onOpenVoice,
  inputRef,
}) => {
  const [forceSlashMenu, setForceSlashMenu] = useState(false);
  const [slashIndex, setSlashIndex] = useState(0);

  const slashQuery = value.startsWith('/') ? value.slice(1).split(/\s+/)[0].toLowerCase() : '';
  const showSlashMenu = forceSlashMenu || (value.startsWith('/') && !value.includes(' '));

  const filteredCommands = useMemo(() => {
    if (!showSlashMenu) return [];
    if (!slashQuery) return LOCAL_AI_SLASH_COMMANDS;
    return LOCAL_AI_SLASH_COMMANDS.filter(
      (c) =>
        c.command.toLowerCase().includes(slashQuery) ||
        c.label.toLowerCase().includes(slashQuery),
    );
  }, [showSlashMenu, slashQuery]);

  const selectCommand = (usage: string) => {
    const clean = usage.includes('[') || usage.includes('<') ? `${usage.split(' ')[0]} ` : usage;
    onChange(clean);
    setForceSlashMenu(false);
    setSlashIndex(0);
    inputRef.current?.focus();
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim() || loading) return;
    setForceSlashMenu(false);
    onSubmit();
  };

  return (
    <div className="relative mx-auto w-full max-w-3xl">
      {/* Floating Slash Command Menu */}
      <AnimatePresence>
        {showSlashMenu && filteredCommands.length > 0 && (
          <motion.div
            initial={{opacity: 0, y: 8, scale: 0.99}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: 8, scale: 0.99}}
            transition={{duration: 0.14}}
            className="livoxy-glass-float absolute right-0 bottom-full left-0 z-30 mb-2.5 max-h-64 overflow-y-auto rounded-2xl p-1.5"
          >
            <div className="flex items-center justify-between px-3 py-1.5 text-[11px] font-medium text-[var(--text-muted)]">
              <span>Quick Commands</span>
              <span>↑↓ · Enter · Esc</span>
            </div>
            {filteredCommands.map((cmd, idx) => (
              <button
                key={cmd.command}
                type="button"
                onClick={() => selectCommand(cmd.usage)}
                onMouseEnter={() => setSlashIndex(idx)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                  idx === slashIndex
                    ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[var(--accent)]">
                      {cmd.usage}
                    </span>
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      {cmd.label}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-[var(--text-muted)]">{cmd.description}</p>
                </div>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Flagship Floating Liquid Glass Composer Capsule */}
      <form
        onSubmit={handleFormSubmit}
        className="livoxy-glass-float flex items-center gap-1.5 rounded-[28px] p-1.5 pl-2 transition-shadow focus-within:border-[var(--accent)]/60"
      >
        <button
          type="button"
          onClick={() => {
            setForceSlashMenu((prev) => !prev);
            inputRef.current?.focus();
          }}
          aria-label="Quick commands"
          title="Quick commands (/)"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors ${
            showSlashMenu
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Slash className="h-4 w-4" />
        </button>

        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            if (!e.target.value.startsWith('/')) setForceSlashMenu(false);
          }}
          onKeyDown={(e) => {
            if (!showSlashMenu || filteredCommands.length === 0) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setSlashIndex((i) => (i + 1) % filteredCommands.length);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setSlashIndex((i) => (i - 1 + filteredCommands.length) % filteredCommands.length);
            } else if (e.key === 'Tab' || (e.key === 'Enter' && value === '/')) {
              e.preventDefault();
              selectCommand(filteredCommands[slashIndex].usage);
            } else if (e.key === 'Escape') {
              setForceSlashMenu(false);
            }
          }}
          placeholder={
            webSearchActive
              ? 'Search the web...'
              : 'Ask or command LIVOXY...'
          }
          className="h-10 min-w-0 flex-1 bg-transparent px-1.5 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none sm:text-sm"
        />

        {webSearchAvailable && (
          <button
            type="button"
            onClick={onToggleWebSearch}
            aria-label={webSearchActive ? 'Disable web search' : 'Enable web search'}
            title={webSearchActive ? 'Web search on' : 'Search the web'}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors ${
              webSearchActive
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Globe className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={onOpenVoice}
          aria-label="Open voice mode"
          title="Voice conversation"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          <AudioLines className="h-4 w-4" />
        </button>

        <button
          type="submit"
          disabled={loading || !value.trim()}
          aria-label="Send message"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm transition-transform active:scale-95 disabled:opacity-35"
        >
          <ArrowUp className="h-4 w-4 stroke-[2.4]" />
        </button>
      </form>
    </div>
  );
};
