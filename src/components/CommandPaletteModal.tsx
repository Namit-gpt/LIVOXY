import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Bot,
  CalendarClock,
  CheckSquare,
  Coins,
  Droplets,
  Dumbbell,
  Flame,
  Headphones,
  Heart,
  Home,
  LayoutGrid,
  Maximize2,
  Moon,
  Palette,
  Play,
  PlayCircle,
  RefreshCw,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Target,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {FOCUS_MODE_PRESETS} from '../engines/themeEngine';
import {getSearchShortcutLabel} from '../hooks/useGlobalSearchShortcut';
import type {RouteId, ThemePreset, WorkspaceSearchHit} from '../types/livoxy';

interface CommandAction {
  id: string;
  label: string;
  subtitle?: string;
  section: 'Match' | 'Navigate' | 'Quick Action' | 'Theme' | 'Ambience';
  icon: React.ComponentType<{className?: string}>;
  run: () => void;
}

export const CommandPaletteModal: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    commandPaletteFocusNonce,
    setActiveRoute,
    setQuickAddOpen,
    setZenFocusOpen,
    setControlCenterOpen,
    setRitualModal,
    setTasksViewMode,
    toggleSoundscape,
    preferences,
    updatePreferences,
    applyFocusMode,
    logHydration,
    startStudyTimer,
    startWorkoutDay,
    data,
    authUser,
    syncNow,
    sendAiMessage,
    searchWorkspaceServer,
  } = useLivoxy();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [workspaceHits, setWorkspaceHits] = useState<WorkspaceSearchHit[]>([]);
  const [searchingServer, setSearchingServer] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const shortcutLabel = useMemo(() => getSearchShortcutLabel(), []);

  useEffect(() => {
    if (!commandPaletteOpen) return;
    setQuery('');
    setWorkspaceHits([]);
    setSelectedIndex(0);
  }, [commandPaletteOpen]);

  // Deterministically focus the search bar whenever opened or re-triggered via Cmd+K / Ctrl+K
  useEffect(() => {
    if (!commandPaletteOpen) return;
    let raf2 = 0;
    const focusNow = () => {
      const el = inputRef.current;
      if (!el) return;
      el.focus({preventScroll: true});
      if (el.value.length > 0) {
        el.select();
      }
    };
    focusNow();
    const raf1 = window.requestAnimationFrame(() => {
      focusNow();
      raf2 = window.requestAnimationFrame(focusNow);
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [commandPaletteOpen, commandPaletteFocusNonce]);

  // Debounced Full-Text Workspace Search (PostgreSQL /api/search when signed in, instant local match when guest)
  useEffect(() => {
    if (!commandPaletteOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setWorkspaceHits([]);
      setSearchingServer(false);
      return;
    }

    const qLower = trimmed.toLowerCase();
    const buildLocalHits = (): WorkspaceSearchHit[] => {
      const hits: WorkspaceSearchHit[] = [];
      for (const t of data.tasks) {
        if (t.title.toLowerCase().includes(qLower) || t.category.toLowerCase().includes(qLower)) {
          hits.push({
            id: `task_${t.id}`,
            kind: 'task',
            title: t.title,
            subtitle: `${t.category} · ${t.completed ? 'Done' : t.dueDate}`,
            route: 'tasks',
          });
        }
      }
      for (const h of data.habits) {
        if (h.title.toLowerCase().includes(qLower) || h.category.toLowerCase().includes(qLower)) {
          hits.push({
            id: `habit_${h.id}`,
            kind: 'habit',
            title: h.title,
            subtitle: `${h.category} · ${h.streak}d streak`,
            route: 'habits',
          });
        }
      }
      for (const g of data.goals) {
        if (g.title.toLowerCase().includes(qLower) || g.category.toLowerCase().includes(qLower)) {
          hits.push({
            id: `goal_${g.id}`,
            kind: 'goal',
            title: g.title,
            subtitle: `${g.category} · Target ${g.targetDate}`,
            route: 'goals',
          });
        }
      }
      for (const m of data.aiMemories) {
        if (m.content.toLowerCase().includes(qLower)) {
          hits.push({
            id: `mem_${m.id}`,
            kind: 'memory',
            title: m.content,
            subtitle: `Assistant memory · ${m.category}`,
            route: 'ai',
          });
        }
      }
      for (const e of data.universalEvents) {
        if (e.summary.toLowerCase().includes(qLower)) {
          hits.push({
            id: `evt_${e.id}`,
            kind: 'activity',
            title: e.summary,
            subtitle: `Activity · ${e.aggregateType}`,
            route: 'activity',
          });
        }
      }
      return hits.slice(0, 8);
    };

    if (!authUser) {
      setWorkspaceHits(buildLocalHits());
      return;
    }

    let cancelled = false;
    setSearchingServer(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchWorkspaceServer(trimmed);
        if (!cancelled) {
          setWorkspaceHits(res && res.length > 0 ? res.slice(0, 8) : buildLocalHits());
        }
      } finally {
        if (!cancelled) setSearchingServer(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    authUser,
    commandPaletteOpen,
    data.aiMemories,
    data.goals,
    data.habits,
    data.tasks,
    data.universalEvents,
    query,
    searchWorkspaceServer,
  ]);

  const actions = useMemo<CommandAction[]>(() => {
    const navItems: Array<{id: RouteId; label: string; icon: React.ComponentType<{className?: string}>}> = [
      {id: 'home', label: 'Dashboard', icon: Home},
      {id: 'tasks', label: 'Tasks', icon: CheckSquare},
      {id: 'habits', label: 'Habits & Streaks', icon: Flame},
      {id: 'goals', label: 'Goals & Milestones', icon: Target},
      {id: 'study', label: 'Study & Focus Timer', icon: BookOpen},
      {id: 'fitness', label: 'Fitness & Workout Player', icon: Dumbbell},
      {id: 'health', label: 'Health, Hydration & Mood', icon: Heart},
      {id: 'economy', label: 'Progress & Rewards', icon: Coins},
      {id: 'analytics', label: 'Analytics & Reviews', icon: BarChart3},
      {id: 'ai', label: 'Assistant & Memory', icon: Bot},
      {id: 'proactive', label: 'Suggestions', icon: Zap},
      {id: 'activity', label: 'Activity History', icon: Activity},
      {id: 'tutorial', label: 'Guided Audio Tour (Tutorial)', icon: PlayCircle},
      {id: 'settings', label: 'Settings & Theme Studio', icon: Settings},
    ];

    const quick: CommandAction[] = [
      {
        id: 'qa_zen',
        label: 'Enter Zen Focus Mode',
        section: 'Quick Action',
        icon: Maximize2,
        run: () => setZenFocusOpen(true),
      },
      {
        id: 'qa_control_center',
        label: 'Open Control Center (Themes, Glass & Focus Modes)',
        section: 'Quick Action',
        icon: SlidersHorizontal,
        run: () => setControlCenterOpen(true),
      },
      {
        id: 'qa_morning',
        label: 'Start Morning Brief Ritual',
        section: 'Quick Action',
        icon: Sun,
        run: () => setRitualModal('morning'),
      },
      {
        id: 'qa_evening',
        label: 'Start Evening Wind-Down Ritual',
        section: 'Quick Action',
        icon: Moon,
        run: () => setRitualModal('evening'),
      },
      {
        id: 'qa_timeline',
        label: 'Open Hourly Day Timeline Canvas',
        section: 'Quick Action',
        icon: CalendarClock,
        run: () => {
          setTasksViewMode('timeline');
          setActiveRoute('tasks');
        },
      },
      {
        id: 'qa_soundscape',
        label: preferences.soundscapeEnabled
          ? 'Mute Ambient Soundscape'
          : 'Play Ambient Soundscape',
        section: 'Quick Action',
        icon: preferences.soundscapeEnabled ? VolumeX : Volume2,
        run: () => toggleSoundscape(),
      },
      {
        id: 'qa_add',
        label: 'Quick Add Task, Habit, or Goal',
        section: 'Quick Action',
        icon: Sparkles,
        run: () => setQuickAddOpen(true),
      },
      {
        id: 'qa_replan',
        label: 'Smart Replan My Day (90 min)',
        section: 'Quick Action',
        icon: Bot,
        run: () => {
          setActiveRoute('ai');
          void sendAiMessage('Replan my day with 90 minutes free');
        },
      },
      {
        id: 'qa_water',
        label: 'Log +350 ml Water',
        section: 'Quick Action',
        icon: Droplets,
        run: () => logHydration(350),
      },
      {
        id: 'qa_focus',
        label: 'Start 25-Minute Focus Timer',
        section: 'Quick Action',
        icon: Play,
        run: () => {
          const firstSubject = data.studySubjects[0];
          startStudyTimer(
            firstSubject?.id ?? 'general_focus',
            25,
            firstSubject?.name ?? 'Deep Focus',
          );
          setZenFocusOpen(true);
        },
      },
      {
        id: 'qa_workout',
        label:
          data.fitnessProgram.length > 0
            ? `Start Day ${data.currentProgramDay} Workout`
            : 'Open Adaptive Fitness',
        section: 'Quick Action',
        icon: Dumbbell,
        run: () => {
          if (data.fitnessProgram.length > 0) {
            startWorkoutDay(data.currentProgramDay);
          }
          setActiveRoute('fitness');
        },
      },
      {
        id: 'qa_sync',
        label: 'Sync Workspace Now',
        section: 'Quick Action',
        icon: RefreshCw,
        run: () => void syncNow(),
      },
    ];

    const themes: CommandAction[] = [
      {
        id: 'th_mode',
        label: `Switch to ${preferences.themeMode === 'dark' ? 'Light' : 'Dark'} Mode`,
        section: 'Theme',
        icon: preferences.themeMode === 'dark' ? Sun : Moon,
        run: () => updatePreferences({themeMode: preferences.themeMode === 'dark' ? 'light' : 'dark'}),
      },
      {
        id: 'th_density',
        label: `Switch to ${preferences.density === 'compact' ? 'Comfortable' : 'Compact'} Density`,
        section: 'Theme',
        icon: LayoutGrid,
        run: () =>
          updatePreferences({
            density: preferences.density === 'compact' ? 'comfortable' : 'compact',
          }),
      },
      ...(['balance', 'still', 'ascend', 'noir'] as ThemePreset[]).map((preset) => ({
        id: `th_${preset}`,
        label: `Switch Theme to ${preset.charAt(0).toUpperCase() + preset.slice(1)}`,
        section: 'Theme' as const,
        icon: Palette,
        run: () => updatePreferences({preset}),
      })),
      {
        id: 'theme_oled_toggle',
        label: preferences.oledDark ? 'OLED Dark: Disable True Black' : 'OLED Dark: Enable True Black',
        section: 'Theme' as const,
        icon: Moon,
        run: () =>
          updatePreferences({
            oledDark: !preferences.oledDark,
            ...(!preferences.oledDark ? {themeMode: 'dark', autoThemeMode: 'manual'} : {}),
          }),
      },
      ...FOCUS_MODE_PRESETS.map((mode) => ({
        id: `focus_${mode.id}`,
        label: `Focus Mode: ${mode.name} (${mode.tagline})`,
        section: 'Theme' as const,
        icon: SlidersHorizontal,
        run: () => applyFocusMode(mode.id),
      })),
    ];

    const ambiences: CommandAction[] = [
      {
        id: 'amb_rain',
        label: 'Ambience: Rain on Glass (Sound + Backdrop)',
        section: 'Ambience',
        icon: Headphones,
        run: () =>
          updatePreferences({
            soundscapeId: 'soft_rain',
            backdropMood: 'rain_glass',
            soundscapeEnabled: true,
            minimalAppearance: false,
          }),
      },
      {
        id: 'amb_aurora',
        label: 'Ambience: Aurora Drift (Forest Dawn + Northern Lights)',
        section: 'Ambience',
        icon: Headphones,
        run: () =>
          updatePreferences({
            soundscapeId: 'forest_dawn',
            backdropMood: 'aurora_drift',
            soundscapeEnabled: true,
            minimalAppearance: false,
          }),
      },
      {
        id: 'amb_hearth',
        label: 'Ambience: Cozy Hearth (Fireplace + Ember Glow)',
        section: 'Ambience',
        icon: Headphones,
        run: () =>
          updatePreferences({
            soundscapeId: 'hearth_fire',
            backdropMood: 'ember_glow',
            soundscapeEnabled: true,
            minimalAppearance: false,
          }),
      },
      {
        id: 'amb_ocean',
        label: 'Ambience: Ocean Tide (Waves + Jade Ripples)',
        section: 'Ambience',
        icon: Headphones,
        run: () =>
          updatePreferences({
            soundscapeId: 'ocean_tide',
            backdropMood: 'jade_ripples',
            soundscapeEnabled: true,
            minimalAppearance: false,
          }),
      },
    ];

    return [
      ...quick,
      ...navItems.map((n) => ({
        id: `nav_${n.id}`,
        label: n.label,
        section: 'Navigate' as const,
        icon: n.icon,
        run: () => setActiveRoute(n.id),
      })),
      ...themes,
      ...ambiences,
    ];
  }, [
    data.currentProgramDay,
    data.fitnessProgram.length,
    data.studySubjects,
    logHydration,
    preferences.density,
    preferences.soundscapeEnabled,
    preferences.themeMode,
    sendAiMessage,
    setActiveRoute,
    setQuickAddOpen,
    setRitualModal,
    setTasksViewMode,
    setZenFocusOpen,
    startStudyTimer,
    startWorkoutDay,
    syncNow,
    toggleSoundscape,
    updatePreferences,
  ]);

  const filtered = useMemo<CommandAction[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions.slice(0, 12);

    const hitIconMap: Record<WorkspaceSearchHit['kind'], React.ComponentType<{className?: string}>> = {
      task: CheckSquare,
      habit: Flame,
      goal: Target,
      memory: Bot,
      activity: Activity,
      chat: Bot,
    };

    const hitActions: CommandAction[] = workspaceHits.map((hit) => ({
      id: `hit_${hit.id}`,
      label: hit.title,
      subtitle: hit.subtitle,
      section: 'Match',
      icon: hitIconMap[hit.kind] ?? Search,
      run: () => setActiveRoute(hit.route),
    }));

    const cmdMatches = actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.section.toLowerCase().includes(q),
    );
    return [...hitActions, ...cmdMatches];
  }, [actions, query, setActiveRoute, workspaceHits]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const execute = (action?: CommandAction) => {
    if (!action) return;
    setCommandPaletteOpen(false);
    action.run();
  };

  return (
    <AnimatePresence>
      {commandPaletteOpen && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          className="fixed inset-0 z-[60] flex items-start justify-center bg-black/50 px-4 pt-[12vh] backdrop-blur-xs"
          onClick={() => setCommandPaletteOpen(false)}
        >
          <motion.div
            initial={{opacity: 0, scale: 0.96, y: -8}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={{opacity: 0, scale: 0.96, y: -8}}
            transition={{type: 'spring', stiffness: 420, damping: 32}}
            className="livoxy-glass-float w-full max-w-xl overflow-hidden rounded-[26px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-[var(--border-hairline)] px-4 py-3.5">
              <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              <input
                ref={inputRef}
                type="search"
                autoFocus
                data-global-search-input="true"
                aria-label="Global workspace search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSelectedIndex((i) => Math.min(filtered.length - 1, i + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSelectedIndex((i) => Math.max(0, i - 1));
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    execute(filtered[selectedIndex]);
                  }
                }}
                placeholder="Search tasks, habits, goals, ambience, or commands..."
                className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              {searchingServer && (
                <span className="shrink-0 text-[11px] text-[var(--text-muted)]">Searching…</span>
              )}
              <kbd className="hidden shrink-0 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--text-muted)] sm:inline">
                {shortcutLabel}
              </kbd>
              <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                ESC
              </span>
            </div>

            <div className="max-h-80 overflow-y-auto py-2">
              {filtered.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-[var(--text-muted)]">
                  No matching items or commands for &ldquo;{query}&rdquo;.
                </div>
              ) : (
                filtered.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => execute(item)}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition-colors ${
                        active
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Icon className="h-4 w-4 shrink-0 opacity-85" />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{item.label}</span>
                          {item.subtitle && (
                            <span className="block truncate text-[11px] text-[var(--text-muted)]">
                              {item.subtitle}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs text-[var(--text-muted)]">
                        {item.section}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
