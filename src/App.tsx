import React, {useEffect, useMemo, useState} from 'react';
import {AnimatePresence, motion, MotionConfig} from 'motion/react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Bot,
  CheckSquare,
  ChevronRight,
  Coins,
  Dumbbell,
  Flame,
  HeartPulse,
  Home,
  LogIn,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PlayCircle,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Sun,
  Target,
  WifiOff,
  X,
} from 'lucide-react';
import {LivoxyProvider, useLivoxy} from './store/LivoxyContext';
import {getSearchShortcutLabel} from './hooks/useGlobalSearchShortcut';
import {todayIsoDate} from './engines/progressionEngine';
import {getMotionProfileSpec} from './engines/themeEngine';
import type {RouteId} from './types/livoxy';
import {
  AmbientKineticBackdrop,
  LevelUpCelebrationModal,
  LivoxyOrbit,
} from './components/KineticPrimitives';
import {CommandPaletteModal} from './components/CommandPaletteModal';
import {QuickAddModal} from './components/QuickAddModal';
import {ControlCenterSheet} from './components/ControlCenterSheet';
import {LiveSessionDock} from './components/LiveSessionDock';
import {ZenFocusSanctuary} from './components/ZenFocusSanctuary';
import {DailyRitualsModal} from './components/DailyRitualsModal';
import {KineticBurstOverlay} from './components/KineticChoreography';
import {SyncConflictBanner} from './components/SyncConflictBanner';
import {AuthView} from './views/AuthView';
import {DashboardView} from './views/DashboardView';
import {TasksView} from './views/TasksView';
import {GoalsView, HabitsView} from './views/HabitsGoalsView';
import {StudyView} from './views/StudyView';
import {FitnessView} from './views/FitnessView';
import {HealthView} from './views/HealthView';
import {AnalyticsView, EconomyView} from './views/EconomyAnalyticsView';
import {AIAssistantView} from './views/AIAssistantView';
import {ActivityView} from './views/ProactiveActivityView';
import {GovernanceView} from './views/GovernanceView';
import {SettingsView} from './views/SettingsView';
import {TutorialView} from './views/TutorialView';

interface NavItem {
  id: RouteId;
  label: string;
  section: 'Daily' | 'Growth' | 'Clarity';
  icon: React.ComponentType<{className?: string}>;
}

const NAV_ITEMS: NavItem[] = [
  {id: 'home', label: 'Dashboard', section: 'Daily', icon: Home},
  {id: 'tasks', label: 'Tasks', section: 'Daily', icon: CheckSquare},
  {id: 'habits', label: 'Habits', section: 'Daily', icon: Flame},
  {id: 'goals', label: 'Goals', section: 'Daily', icon: Target},
  {id: 'study', label: 'Study', section: 'Growth', icon: BookOpen},
  {id: 'fitness', label: 'Fitness', section: 'Growth', icon: Dumbbell},
  {id: 'health', label: 'Health', section: 'Growth', icon: HeartPulse},
  {id: 'economy', label: 'Rewards', section: 'Growth', icon: Coins},
  {id: 'ai', label: 'Assistant', section: 'Clarity', icon: Bot},
  {id: 'analytics', label: 'Analytics', section: 'Clarity', icon: BarChart3},
  {id: 'activity', label: 'Activity', section: 'Clarity', icon: Activity},
  {id: 'settings', label: 'Settings', section: 'Clarity', icon: Settings},
];

const NAV_SECTIONS: Array<NavItem['section']> = ['Daily', 'Growth', 'Clarity'];

const MOBILE_TABS: Array<{id: RouteId; label: string; icon: React.ComponentType<{className?: string}>}> = [
  {id: 'home', label: 'Home', icon: Home},
  {id: 'tasks', label: 'Tasks', icon: CheckSquare},
  {id: 'habits', label: 'Habits', icon: Flame},
  {id: 'ai', label: 'Assistant', icon: Bot},
];

const LivoxyShell: React.FC = () => {
  const {
    activeRoute,
    setActiveRoute,
    activeAccount,
    authUser,
    authReady,
    authLoading,
    authScreenOpen,
    openLoginScreen,
    signOutAccount,
    data,
    preferences,
    effectiveThemeMode,
    updatePreferences,
    isOnline,
    toasts,
    dismissToast,
    levelUpTo,
    dismissLevelUp,
    openAndFocusSearch,
    setQuickAddOpen,
    controlCenterOpen,
    setControlCenterOpen,
  } = useLivoxy();

  const motionSpec = useMemo(
    () => getMotionProfileSpec(preferences.motionProfile),
    [preferences.motionProfile],
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const searchShortcutLabel = getSearchShortcutLabel();
  const today = todayIsoDate();

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const openTasksCount = data.tasks.filter((t) => !t.completed).length;
  const remainingHabitsCount = data.habits.filter((h) => !h.completedDates.includes(today)).length;

  const getBadgeCount = (id: RouteId): number => {
    if (id === 'tasks') return openTasksCount;
    if (id === 'habits') return remainingHabitsCount;
    return 0;
  };

  if (authReady && !authUser && authScreenOpen) {
    return <AuthView />;
  }

  const currentNav =
    activeRoute === 'governance'
      ? {label: 'System & Export', section: 'Settings'}
      : activeRoute === 'tutorial'
        ? {label: 'Guided Tour', section: 'Clarity'}
        : activeRoute === 'proactive'
          ? {label: 'Assistant', section: 'Clarity'}
          : NAV_ITEMS.find((n) => n.id === activeRoute) ?? NAV_ITEMS[0];

  const isCollapsedDesktop = preferences.sidebarCollapsed;

  const renderView = () => {
    switch (activeRoute) {
      case 'home':
        return <DashboardView />;
      case 'tasks':
        return <TasksView />;
      case 'habits':
        return <HabitsView />;
      case 'goals':
        return <GoalsView />;
      case 'study':
        return <StudyView />;
      case 'fitness':
        return <FitnessView />;
      case 'health':
        return <HealthView />;
      case 'economy':
        return <EconomyView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'ai':
        return <AIAssistantView />;
      case 'proactive':
        return <AIAssistantView initialTab="suggestions" />;
      case 'activity':
        return <ActivityView />;
      case 'governance':
        return <GovernanceView />;
      case 'tutorial':
        return <TutorialView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <MotionConfig
      reducedMotion={preferences.motionProfile === 'reduced' ? 'always' : 'user'}
      transition={motionSpec.spring}
    >
      <div className="relative flex h-dvh w-full overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-300">
        <AmbientKineticBackdrop
          minimal={preferences.minimalAppearance}
          preset={preferences.preset}
        />

      {/* Adaptive Sidebar: Slim Icon Rail on Tablet (md), Collapsible Full Sidebar on Laptop/PC (lg+) */}
      <aside
        className={`relative z-20 hidden h-full shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] backdrop-blur-xl transition-[width] duration-200 md:flex md:w-[72px] ${
          isCollapsedDesktop ? 'lg:w-[72px]' : 'lg:w-60'
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-3 md:h-16 lg:h-14">
          <button
            type="button"
            onClick={() => setActiveRoute('home')}
            className={`flex items-center gap-2.5 text-left md:mx-auto ${
              isCollapsedDesktop ? 'lg:mx-auto' : 'lg:mx-0'
            }`}
            aria-label="LIVOXY Dashboard"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] font-display text-sm font-bold text-[var(--accent-fg)] shadow-xs">
              L
            </span>
            <span
              className={`hidden font-display text-[15px] font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap ${
                isCollapsedDesktop ? 'lg:hidden' : 'lg:inline'
              }`}
            >
              LIVOXY
            </span>
          </button>

          {/* Desktop collapse/expand toggle */}
          <button
            type="button"
            onClick={() => updatePreferences({sidebarCollapsed: !isCollapsedDesktop})}
            className="hidden h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] lg:flex"
            aria-label={isCollapsedDesktop ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsedDesktop ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsedDesktop ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Tablet Expand Drawer Button (only shown on md..lg) */}
        <div className="flex justify-center pt-2 md:flex lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open full navigation menu"
            title="All sections"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav
          aria-label="Primary navigation"
          className="no-scrollbar flex-1 space-y-2 overflow-y-auto px-2.5 py-2"
        >
          {NAV_SECTIONS.map((section) => {
            const items = NAV_ITEMS.filter((i) => i.section === section);
            return (
              <div key={section}>
                <p
                  className={`mb-1 hidden px-2.5 text-[11px] font-medium text-[var(--text-muted)] ${
                    isCollapsedDesktop ? 'lg:hidden' : 'lg:block'
                  }`}
                >
                  {section}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = activeRoute === item.id;
                    const badge = getBadgeCount(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveRoute(item.id)}
                        title={item.label}
                        aria-label={item.label}
                        aria-current={active ? 'page' : undefined}
                        className={`relative flex min-h-9 w-full items-center justify-center gap-2.5 rounded-xl px-2.5 text-[13px] font-medium transition-colors ${
                          isCollapsedDesktop ? 'lg:justify-center' : 'lg:justify-start'
                        } ${
                          active
                            ? 'text-[var(--accent)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="sidebar-active-indicator"
                            transition={{type: 'spring', stiffness: 420, damping: 32}}
                            className="absolute inset-0 rounded-xl bg-[var(--accent-soft)]"
                          />
                        )}
                        <Icon className="relative z-10 h-[18px] w-[18px] shrink-0" />
                        <span
                          className={`relative z-10 hidden flex-1 truncate text-left ${
                            isCollapsedDesktop ? 'lg:hidden' : 'lg:inline'
                          }`}
                        >
                          {item.label}
                        </span>
                        {badge > 0 && (
                          <span
                            className={`relative z-10 hidden font-mono-tabular text-[11px] font-medium ${
                              active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                            } ${isCollapsedDesktop ? 'lg:hidden' : 'lg:inline'}`}
                          >
                            {badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Quiet Account Footer */}
        <div className="shrink-0 border-t border-[var(--border-hairline)] p-2">
          {/* Expanded Desktop Footer */}
          <div className={`hidden space-y-1.5 ${isCollapsedDesktop ? 'lg:hidden' : 'lg:block'}`}>
            {authUser ? (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-subtle)] px-2.5 py-2">
                <button
                  type="button"
                  onClick={() => setActiveRoute('settings')}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  {authUser.photoURL ? (
                    <img
                      src={authUser.photoURL}
                      alt={authUser.displayName || 'Account avatar'}
                      referrerPolicy="no-referrer"
                      className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-[var(--border-hairline)]"
                    />
                  ) : (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-bold text-[var(--accent-fg)]">
                      {(authUser.displayName || authUser.email || 'L')[0].toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {authUser.displayName || activeAccount.displayName}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      Lv {data.progression.level} · {data.economy.coins}c
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void signOutAccount()}
                  title="Sign out"
                  aria-label="Sign out"
                  className="rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setActiveRoute('settings')}
                  className="flex w-full items-center justify-between rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-left transition-colors hover:bg-[var(--accent-soft)]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {activeAccount.displayName}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      Lv {data.progression.level} · {data.economy.coins} coins
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={openLoginScreen}
                  className="flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] px-3 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Sign In / Sync</span>
                </button>
              </>
            )}
          </div>

          {/* Icon-Rail Footer (Tablet & Collapsed Desktop) */}
          <div className={`flex justify-center ${isCollapsedDesktop ? 'lg:flex' : 'lg:hidden'}`}>
            <button
              type="button"
              disabled={authLoading}
              onClick={() => (authUser ? setActiveRoute('settings') : openLoginScreen())}
              title={authUser ? authUser.displayName || 'Account settings' : 'Sign in to LIVOXY'}
              aria-label={authUser ? 'Account settings' : 'Sign in to LIVOXY'}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
            >
              {authUser?.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt={authUser.displayName || 'Account'}
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-full object-cover"
                />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Offline Banner */}
        {!isOnline && (
          <div className="flex items-center justify-center gap-2 bg-[var(--warning)] px-4 py-1.5 text-xs font-medium text-white">
            <WifiOff className="h-3.5 w-3.5" />
            <span>Working offline — your changes stay saved on this device.</span>
          </div>
        )}

        {/* Calm Single-Row Top Bar (minimal 2-action phone bar, full controls on tablet/desktop) */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/82 px-4 backdrop-blur-xl sm:px-6 md:h-16 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            {activeRoute === 'home' && (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] font-display text-xs font-bold text-[var(--accent-fg)] md:hidden">
                L
              </span>
            )}
            <div className="flex min-w-0 items-baseline gap-2.5">
              <span className="truncate font-display text-[17px] font-bold tracking-tight text-[var(--text-primary)] sm:text-base sm:font-semibold">
                {currentNav.label}
              </span>
              <span className="hidden text-xs text-[var(--text-muted)] md:inline whitespace-nowrap">
                {currentNav.section}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveRoute('tutorial')}
              aria-label="Open Guided Tour"
              aria-current={activeRoute === 'tutorial' ? 'page' : undefined}
              title="Guided Tour (3-min narrated walkthrough)"
              className={`hidden h-10 items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition-colors sm:inline-flex sm:px-3 whitespace-nowrap ${
                activeRoute === 'tutorial'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]'
              }`}
            >
              <PlayCircle className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Tour</span>
            </button>

            <button
              type="button"
              onClick={openAndFocusSearch}
              aria-keyshortcuts="Meta+K Control+K"
              aria-label="Search workspace"
              title={`Search (${searchShortcutLabel})`}
              className="hidden h-10 items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)] sm:inline-flex sm:px-3 whitespace-nowrap"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search</span>
              <kbd className="hidden rounded border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--text-muted)] lg:inline">
                {searchShortcutLabel}
              </kbd>
            </button>

            <button
              type="button"
              onClick={() =>
                updatePreferences({
                  themeMode: effectiveThemeMode === 'dark' ? 'light' : 'dark',
                  autoThemeMode: 'manual',
                })
              }
              aria-label={effectiveThemeMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={effectiveThemeMode === 'dark' ? 'Light mode' : 'Dark mode'}
              className="hidden h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)] sm:inline-flex"
            >
              {effectiveThemeMode === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setControlCenterOpen(!controlCenterOpen)}
              aria-label="Open Control Center"
              aria-expanded={controlCenterOpen}
              title="Control Center (Themes, Focus Modes, Glass)"
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full border text-xs font-medium transition-colors sm:rounded-xl ${
                controlCenterOpen || (preferences.focusMode && preferences.focusMode !== 'none')
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              aria-label="Quick Add"
              className="inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-full bg-[var(--accent)] text-xs font-semibold text-[var(--accent-fg)] shadow-sm transition-transform active:scale-95 hover:opacity-95 sm:w-auto sm:rounded-xl sm:px-4 whitespace-nowrap"
            >
              <Plus className="h-[18px] w-[18px] sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Quick Add</span>
            </button>
          </div>
        </header>

        {/* Calm Multi-Device Conflict Resolution Banner (only shown on real conflicts) */}
        <SyncConflictBanner />

        {/* Scrollable Route Viewport */}
        <main className="flex-1 overflow-y-auto px-3.5 pb-28 pt-3.5 sm:px-6 sm:pt-5 md:pb-24 lg:px-8 lg:pt-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeRoute}
              initial={{opacity: 0, y: 6}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0, y: -4}}
              transition={{duration: 0.15, ease: [0.16, 1, 0.3, 1]}}
              className="min-h-full"
            >
              {renderView()}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Floating iOS-26 Liquid Glass Mobile Tab Dock */}
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-3 bottom-3 z-30 mb-[env(safe-area-inset-bottom)] md:hidden"
        >
          <div className="livoxy-glass-float grid h-[62px] grid-cols-5 items-center rounded-[26px] px-1.5">
            {MOBILE_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeRoute === tab.id;
              const badge = getBadgeCount(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveRoute(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex h-12 flex-col items-center justify-center gap-0.5 rounded-[20px] text-[11px] font-medium transition-colors active:scale-95 ${
                    active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-tab-indicator"
                      transition={{type: 'spring', stiffness: 420, damping: 32}}
                      className="absolute inset-0 rounded-[20px] bg-[var(--accent-soft)]"
                    />
                  )}
                  <span className="relative z-10">
                    <Icon className="h-[19px] w-[19px]" />
                    {badge > 0 && !active && (
                      <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-[var(--accent)] ring-2 ring-[var(--bg-surface-solid)]" />
                    )}
                  </span>
                  <span className="relative z-10 leading-none">{tab.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="More navigation options"
              className={`relative flex h-12 flex-col items-center justify-center gap-0.5 rounded-[20px] text-[11px] font-medium transition-colors active:scale-95 ${
                !MOBILE_TABS.some((t) => t.id === activeRoute)
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {!MOBILE_TABS.some((t) => t.id === activeRoute) && (
                <motion.span
                  layoutId="mobile-tab-indicator"
                  transition={{type: 'spring', stiffness: 420, damping: 32}}
                  className="absolute inset-0 rounded-[20px] bg-[var(--accent-soft)]"
                />
              )}
              <Menu className="relative z-10 h-[19px] w-[19px]" />
              <span className="relative z-10 leading-none">More</span>
            </button>
          </div>
        </nav>
      </div>

      {/* Unified Mobile Bottom Sheet & Tablet Full-Menu Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            className="fixed inset-0 z-50 flex items-end bg-black/45 backdrop-blur-xs md:items-stretch md:justify-start lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.div
              initial={{y: '100%'}}
              animate={{y: 0}}
              exit={{y: '100%'}}
              transition={{type: 'spring', stiffness: 360, damping: 34}}
              onClick={(e) => e.stopPropagation()}
              className="livoxy-glass-float pb-safe max-h-[86dvh] w-full overflow-y-auto rounded-t-[30px] px-4 pb-6 pt-3 text-[var(--text-primary)] md:max-h-full md:w-80 md:rounded-none md:border-r md:border-t-0 md:px-5 md:pt-5"
            >
              {/* Mobile drag handle */}
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border-strong)] md:hidden" />

              <div className="mb-3.5 flex items-center justify-between px-1">
                <div>
                  <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                    Menu
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    {activeAccount.displayName} · Lv {data.progression.level} · {data.economy.coins}c
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label="Close navigation menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Compact Search & Guided Tour bar inside drawer */}
              <div className="mb-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAndFocusSearch();
                  }}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--text-muted)]"
                >
                  <Search className="h-4 w-4 shrink-0" />
                  <span className="truncate">Search workspace...</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveRoute('tutorial');
                    setMobileMenuOpen(false);
                  }}
                  aria-label="Open Guided Audio Tour"
                  className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-[var(--accent-soft)] px-3.5 text-xs font-semibold text-[var(--accent)] whitespace-nowrap"
                >
                  <PlayCircle className="h-4 w-4" />
                  <span>Tour</span>
                </button>
              </div>

              {/* Calm iOS-style grouped inset sections */}
              <div className="space-y-4">
                {NAV_SECTIONS.map((section) => {
                  const items = NAV_ITEMS.filter((i) => i.section === section);
                  return (
                    <div key={section}>
                      <p className="mb-1.5 px-2 text-[11px] font-medium text-[var(--text-muted)]">
                        {section}
                      </p>
                      <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65">
                        {items.map((item) => {
                          const Icon = item.icon;
                          const active = activeRoute === item.id;
                          const badge = getBadgeCount(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setActiveRoute(item.id);
                                setMobileMenuOpen(false);
                              }}
                              className={`flex min-h-12 w-full items-center justify-between gap-3 px-3.5 text-left text-sm font-medium transition-colors ${
                                active
                                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                  : 'text-[var(--text-primary)] active:bg-[var(--bg-subtle)]'
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-3">
                                <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'}`} />
                                <span className="truncate">{item.label}</span>
                              </span>
                              <span className="flex shrink-0 items-center gap-1.5">
                                {badge > 0 && (
                                  <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-[var(--accent)]">
                                    {badge}
                                  </span>
                                )}
                                <ChevronRight className="h-4 w-4 text-[var(--text-muted)]/60" />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 border-t border-[var(--border-hairline)] pt-4">
                {authUser ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-subtle)] p-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {authUser.displayName || authUser.email}
                      </p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">
                        {authUser.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={() => {
                        setMobileMenuOpen(false);
                        void signOutAccount();
                      }}
                      className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] px-3 text-xs font-medium text-[var(--text-secondary)]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign out
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      openLoginScreen();
                    }}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-50"
                  >
                    <LogIn className="h-4 w-4" />
                    Sign In / Sync Account
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Persistent Cross-View Focus / Workout Session Dock */}
      <LiveSessionDock />

      {/* Opt-In Spring-Fanned Livoxy Orbit Radial Launcher */}
      {preferences.orbitEnabled && (
        <LivoxyOrbit activeRoute={activeRoute} onNavigate={setActiveRoute} />
      )}

      {/* Full-Bleed Zen Focus Sanctuary & Guided Daily Rituals */}
      <ZenFocusSanctuary />
      <DailyRitualsModal />

      {/* Global Kinetic Particle Bursts & +XP Ribbons */}
      <KineticBurstOverlay minimal={preferences.minimalAppearance} />

      {/* Flagship OS Liquid Glass Control Center */}
      <ControlCenterSheet />

      {/* Spotlight Command Palette & Quick Add Modals */}
      <CommandPaletteModal />
      <QuickAddModal />

      {/* Level-Up Celebration Modal */}
      <LevelUpCelebrationModal
        level={levelUpTo}
        prestigeRank={data.progression.prestigeRank}
        onClose={dismissLevelUp}
      />

      {/* Floating iOS-Style Toast Banner Stack (above floating tab dock on mobile, top-center on desktop) */}
      <div className="pointer-events-none fixed inset-x-3 bottom-[88px] z-[60] flex flex-col items-center gap-2 sm:inset-x-4 sm:bottom-auto sm:top-4 md:left-60 md:right-0 md:px-6">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{opacity: 0, y: -14, scale: 0.96}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={{opacity: 0, y: -10, scale: 0.96}}
              className="livoxy-glass-float pointer-events-auto flex w-full max-w-sm items-center justify-between gap-3 rounded-2xl px-4 py-2.5"
            >
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">{toast.title}</p>
                {toast.detail && (
                  <p className="text-[11px] text-[var(--text-secondary)]">{toast.detail}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {toast.undoAction && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.undoAction?.();
                      dismissToast(toast.id);
                    }}
                    className="text-xs font-semibold text-[var(--accent)] hover:underline"
                  >
                    Undo
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label="Dismiss notification"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      </div>
    </MotionConfig>
  );
};

export default function App() {
  return (
    <LivoxyProvider>
      <LivoxyShell />
    </LivoxyProvider>
  );
}
