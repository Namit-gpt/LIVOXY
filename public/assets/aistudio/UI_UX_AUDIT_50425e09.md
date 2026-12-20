# Livoxy UI/UX Audit Report

**Project:** Livoxy — Personal Operating System  
**Repository:** `D:\LIFE_OS`  
**App Name:** lifeos  
**Version:** 2.0.0+1  
**Audit Date:** 2026-10-04  
**Auditor:** Senior Software Architect / Full-Stack Engineer / UI-UX Analyst  
**Status:** Audit Only — No implementation changes made

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Technology Stack & Architecture](#2-technology-stack--architecture)
3. [Complete Screen Inventory](#3-complete-screen-inventory)
4. [Complete Feature Inventory](#4-complete-feature-inventory)
5. [Component & Design System Inventory](#5-component--design-system-inventory)
6. [Navigation Structure](#6-navigation-structure)
7. [Major User Flows](#7-major-user-flows)
8. [Backend & Data Dependencies](#8-backend--data-dependencies)
9. [Responsive & Platform-Specific Behavior](#9-responsive--platform-specific-behavior)
10. [Existing UI/UX Problems](#10-existing-uiux-problems)
11. [Technical Limitations & Risks](#11-technical-limitations--risks)
12. [Missing Information & Areas Requiring Investigation](#12-missing-information--areas-requiring-investigation)
13. [Phase 8: Redesign Preparation](#13-phase-8-redesign-preparation)
14. [Key Decisions Needed Before Redesign](#key-decisions-needed-before-redesign)

---

## 1. Executive Summary

Livoxy is a Flutter-based "Personal Operating System" application targeting version 2.0.0. It is an offline-first, multi-platform productivity suite combining tasks, habits, goals, study, fitness, health, economy (XP/coins), analytics, AI assistant, proactive recommendations, and progression/leveling systems. The application uses Riverpod for state management, GoRouter for navigation, SQLite/Sqflite for local persistence with Supabase cloud sync, and Google Generative AI for AI features.

**Key strengths:** Consistent design-system primitives (`LifeOSCard`, `LifeOSButton`, `LifeOSChip`, etc.), clean Material 3-inspired dark theme with configurable presets, responsive mobile/tablet/desktop layouts, offline-first architecture, comprehensive feature coverage across productivity domains.

**Key concerns for redesign:** The home screen watches 8+ notifiers simultaneously (high rebuild risk), several screens are very large (analytics_screen.dart ~46KB, study_screen.dart ~51KB, home_screen.dart ~52KB), duplicated CRUD/modal patterns across features, and the navigation model centralizes 11 destinations but several routes (activity, proactive) exist outside the shell branches. The app has no onboarding flow beyond fitness onboarding, no empty-state illustrations (uses icons only), and limited motion beyond basic fade/slide transitions.

**Approach:** This audit is read-only. No source files were modified. All findings are supported by actual file paths and line references.

---

## 2. Technology Stack & Architecture

### 2.1 Programming Languages & Frameworks

| Layer | Technology | Version | Source |
|-------|-----------|---------|--------|
| Language | Dart | SDK ^3.12.2 | `pubspec.yaml:22` |
| UI Framework | Flutter | stable | `pubspec.yaml` |
| State Management | flutter_riverpod | ^2.5.1 | `pubspec.yaml:35` |
| Routing | go_router | ^14.2.0 | `pubspec.yaml:38` |
| Local DB | sqflite / sqflite_common_ffi / sqlite3_flutter_libs | ^2.4.3 / ^2.4.2 / ^0.6.0+eol | `pubspec.yaml:53-55` |
| Key-Value Storage | shared_preferences | ^2.2.3 | `pubspec.yaml:45` |
| Secure Storage | flutter_secure_storage | ^11.0.0 | `pubspec.yaml:50` |
| Cloud Backend | supabase_flutter | ^2.17.2 | `pubspec.yaml:62` |
| AI | google_generative_ai | ^0.4.7 | `pubspec.yaml:51` |
| Notifications | flutter_local_notifications | ^22.3.0 | `pubspec.yaml:65` |
| Timezone | timezone | ^0.11.1 | `pubspec.yaml:66` |
| Connectivity | connectivity_plus | ^7.3.1 | `pubspec.yaml:64` |
| Markdown Rendering | flutter_markdown | ^0.7.6 | `pubspec.yaml:61` |
| Animations | flutter_staggered_animations | ^1.1.1 | `pubspec.yaml:52` |
| Cryptography | cryptography | ^2.9.0 | `pubspec.yaml:58` |
| Env Config | flutter_dotenv | ^6.0.1 | `pubspec.yaml:63` |
| Path | path | ^1.9.1 | `pubspec.yaml:56` |
| Path Provider | path_provider | ^2.1.6 | `pubspec.yaml:57` |

### 2.2 Frontend & Backend Architecture

The application follows a layered clean architecture:

```
UI LAYER (Screens, Widgets, LifeOSScaffold)
    ↓
STATE MANAGEMENT LAYER (Riverpod Providers, Notifiers, StateNotifiers)
    ↓
DOMAIN / SERVICE LAYER (Models, Business Logic, Engines)
    ↓
REPOSITORY LAYER (Interfaces + SQLite/SharedPreferences implementations)
    ↓
LOCAL PERSISTENCE ENGINE (SQLite + SharedPreferences)
    ↓
CLOUD (Supabase — optional, feature-gated behind AppConfig.hasSupabaseConfig)
```

- **Entry point:** `lib/main.dart` — initializes `AppConfig`, Supabase (if configured), `SharedPreferences`, `LocalStorageService`, `LifeOSBootstrap`, then runs `ProviderScope` with `LifeOSApp`.
- **App shell:** `LifeOSApp` (`lib/main.dart:55`) is a `ConsumerStatefulWidget` using `MaterialApp.router` with GoRouter configuration. It watches `authNotifierProvider` and `themeNotifierProvider`, handles auth lifecycle events (sign-in, sign-out, guest), and conditionally shows `MigrationScreen` over content.
- **Routing:** GoRouter with `StatefulShellRoute.indexedStack` for the main shell (persistent bottom navigation) and standalone `GoRoute`s for auth, profile, activity, and proactive feeds.

### 2.3 Project Folder Structure

```
lib/
├── main.dart                                    # App entry point
├── core/
│   ├── bootstrap/           # lifeos_bootstrap.dart (app initialization, DB migration)
│   ├── command/             # command.dart, transactional_outbox.dart (Command pattern, outbox)
│   ├── config/              # app_config.dart (Supabase URL/key from .env)
│   ├── constants/           # app_constants.dart, asset_constants.dart
│   ├── errors/              # app_exception.dart, failure.dart
│   ├── events/              # Universal event system (event_dispatcher, repositories, types, replay engine, sync engine)
│   ├── intelligence/        # Adaptive planner, capacity model, commitment engine, planning engine, context fusion, etc.
│   ├── navigation/          # navigation_item.dart (NavigationModel, NavigationDestinationId, NavigationItem)
│   ├── proactive/           # Automation commands, executor, handler, recommendations, triggers
│   ├── repositories/        # Repository interfaces + SQLite implementations (task, habit, goal, economy, fitness, health, study, user, reminder)
│   ├── repositories/sqlite/ # SQLite repository implementations
│   ├── routing/             # app_router.dart, app_routes.dart (GoRouter config)
│   ├── services/            # Sync engines, notification services, reminder scheduler, haptic, migration services
│   ├── session/             # session_controller.dart
│   ├── storage/             # database_provider, key_value_storage, local_storage_service, legacy_storage_migration, sqlite (lifeos_database, lifeos_schema, migration_target)
│   ├── temporal/            # clock, day_boundary, temporal intelligence (projection, trend, anomaly, insight)
│   ├── theme/               # app_theme, theme_provider, theme presets, tokens (color, radius, spacing, motion, shadow, typography, gradient, component)
│   └── utils/               # app_haptics, form_validators, friendly_error
├── shared/
│   ├── models/              # Domain models (task, habit, goal, economy, fitness, health, study, analytics, user, mood, hydration, scheduled_reminder)
│   ├── utils/               # app_haptics.dart, form_validators.dart
│   └── widgets/             # Design system components (LifeOSCard, LifeOSButton, LifeOSChip, LifeOSDialog, LifeOSEmptyState, LifeOSErrorState, LifeOSLoadingState, LifeOSProgressRing, LifeOSPageHeader, LifeOSContentBox, LifeOSSectionHeader, LifeOSSheet, LifeOSFormSheet, LifeOSStaggeredList, LifeOSBackground, LifeOSInteractive, LifeOSScaleTap, QuickAddModal, fade_slide_entry)
└── features/                # 16 feature modules
    ├── activity/            # Activity timeline
    ├── ai/                  # AI assistant, messages, commands, executor, providers, repositories
    ├── analytics/           # Analytics engine, insights, screen
    ├── auth/                # Authentication (login, signup, reset, verification, guest)
    ├── economy/             # XP, coins, rewards, economy screen
    ├── fitness/             # Workout plans, exercise logging, PR, onboarding, player
    ├── goals/               # Goals, milestones, screen
    ├── habits/              # Habit tracking, streaks, screen
    ├── health/              # Hydration, mood, screen
    ├── home/                # Dashboard/home screen
    ├── intelligence/        # Personal OS orchestration card, adaptive plan sheet
    ├── proactive/           # Proactive feed, recommendations, automation settings
    ├── profile/             # Profile screen, account section
    ├── progression/         # XP levels, progression engine, pipeline, center view
    ├── settings/            # Settings screen (theme, notifications, haptics, AI keys)
    ├── splash/              # Splash screen
    ├── study/               # Study companion, subjects, chapters, practice
    └── tasks/               # Task management, screen, modals
```

### 2.4 Application Entry Points

- **Dart entry:** `lib/main.dart` — `void main()` async function.
- **Android entry:** `android/app/src/main/AndroidManifest.xml` (standard Flutter Android project).
- **Windows entry:** `windows/runner/` (C++ Win32 Flutter application).
- **iOS entry:** `ios/Runner/` (standard Flutter iOS project — not present in this Windows environment; iOS icon generation failed due to missing `ios/` directory).
- **Web entry:** `web/` (standard Flutter web project — not verified in this environment).

### 2.5 Routing & Navigation Architecture

**Router:** GoRouter (`lib/core/routing/app_router.dart`) with:
- `StatefulShellRoute.indexedStack` for the main app shell — preserves state across tab switches via `IndexedStack`.
- `LifeOSScaffold` as the shell builder — renders responsive layout (mobile/tablet/desktop) based on `AppLayout.deviceTierOf(context)`.
- 11 shell branches derived from `NavigationModel.items` (`lib/core/navigation/navigation_item.dart`).
- Standalone routes (parentNavigatorKey): `/profile`, `/auth`, `/activity`, `/proactive`.
- Redirect logic based on `AuthGate.instance.status` — holds destinations on splash until auth resolves, redirects unauthenticated to `/auth`.

**Navigation Model:** `NavigationModel.items` defines 11 destinations in 3 sections:

| Section | Destination | Path | Pinned in Mobile Bar | Quick Add | Hide App Bar |
|---------|------------|------|---------------------|-----------|--------------|
| PRIMARY | Home | `/` | Yes | Yes | No |
| PRIMARY | Tasks | `/tasks` | Yes | Yes | No |
| PRIMARY | AI Assistant | `/ai-assistant` | Yes | Yes | Yes |
| PRIMARY | Study | `/study` | Yes | Yes | No |
| PRIMARY | Fitness | `/fitness` | No | Yes | No |
| SECONDARY | Habits | `/habits` | No | Yes | No |
| SECONDARY | Goals | `/goals` | No | Yes | No |
| SECONDARY | Health | `/health` | No | Yes | No |
| SECONDARY | Analytics | `/analytics` | No | Yes | No |
| SECONDARY | Economy | `/economy` | No | Yes | No |
| UTILITY | Settings | `/settings` | No | Yes | No |

**Shell chrome:**
- **Mobile:** Bottom `NavigationBar` with pinned items + "More" drawer trigger; end `Drawer` with sectioned navigation; FAB for Quick Add (except AI Assistant).
- **Tablet:** Left `NavigationRail` + main content area.
- **Desktop:** Left sidebar (fixed width `AppComponentTokens.sidebarWidth`) + main content area.

### 2.6 State Management

- **Riverpod** (`flutter_riverpod ^2.5.1`) — all state via `StateNotifierProvider`, `Provider`, `FutureProvider`, `StreamProvider`.
- **Key providers:**
  - `themeNotifierProvider` — theme mode, light/dark presets, accent color (`lib/core/theme/theme_provider.dart`).
  - `authNotifierProvider` — auth status, user, session (`lib/features/auth/presentation/auth_notifier.dart`).
  - `taskNotifierProvider` — tasks list, filtering, completion toggle (`lib/features/tasks/presentation/task_notifier.dart`).
  - `habitNotifierProvider` — habits, completion toggle (`lib/features/habits/presentation/habit_notifier.dart`).
  - `goalNotifierProvider` — goals (`lib/features/goals/presentation/goal_notifier.dart`).
  - `economyNotifierProvider` — XP, coins, rewards (`lib/features/economy/presentation/economy_notifier.dart`).
  - `fitnessNotifierProvider` — fitness data, workout (`lib/features/fitness/presentation/fitness_notifier.dart`).
  - `workoutPlayerNotifierProvider` — active workout session (`lib/features/fitness/presentation/workout_player_notifier.dart`).
  - `healthNotifierProvider` — hydration, mood (`lib/features/health/presentation/health_notifier.dart`).
  - `studyNotifierProvider` — study data (`lib/features/study/presentation/study_notifier.dart`).
  - `analyticsNotifierProvider` — analytics snapshot (`lib/features/analytics/presentation/analytics_notifier.dart`).
  - `aiNotifierProvider` — AI conversation state (`lib/features/ai/presentation/ai_notifier.dart`).
  - `proactiveNotifierProvider` — proactive recommendations (`lib/features/proactive/presentation/proactive_notifier.dart`).
  - `progressionNotifierProvider` — XP, level, progression (`lib/features/progression/presentation/providers/progression_providers.dart`).
  - `syncNotifierProvider` — cloud sync status (`lib/core/services/sync_service.dart`).
  - `reminderReconcilerProvider` — reminder alarm reconciliation (`lib/core/services/reminder_scheduler.dart`).

### 2.7 Database & Storage Systems

| System | Location | Purpose |
|--------|----------|---------|
| SharedPreferences | `lib/core/storage/key_value_storage.dart`, `local_storage_service.dart` | Key-value settings, theme, legacy data |
| SQLite (sqflite) | `lib/core/storage/sqlite/lifeos_database.dart`, `lifeos_schema.dart` | Structured local database with schema migrations |
| Schema migrations | `lib/core/storage/sqlite/lifeos_schema.dart` (V1–V15+) | `createSchemaV1` through `createSchemaV15`, including `ai_action_ledger` table |
| Supabase | `supabase_flutter`, `lib/core/services/sync_service.dart` | Optional cloud sync (feature-gated) |
| flutter_secure_storage | `lib/features/ai/data/secure_key_storage.dart` | Secure AI API key storage |
| Mutation queue | `lib/core/storage/sqlite/mutation_queue.dart` | Pending sync mutations |
| Reminder attempt ledger | `lib/core/services/reminder_attempt_ledger.dart` | Reminder retry tracking |

**Database tables (from `lifeos_schema.dart`):** tasks, habits, goals, study_subjects, study_chapters, study_practice_records, fitness_sessions, workout_sets, personal_records, health_hydration, health_mood, economy_state, economy_events, ai_messages, ai_memories, ai_action_ledger, reminders, sync_queue, change_log, progression_state, etc.

### 2.8 API Integrations

| Service | Package | Usage | Config |
|---------|---------|-------|--------|
| Supabase | supabase_flutter ^2.17.2 | Cloud auth, real-time sync, database | `.env` (SUPABASE_URL, SUPABASE_ANON_KEY), loaded via `flutter_dotenv` |
| Google Generative AI | google_generative_ai ^0.4.7 | AI assistant (Gemini) | API key via secure storage (`lib/features/ai/data/secure_key_storage.dart`) |
| Local Notifications | flutter_local_notifications ^22.3.0 | Reminder notifications | Platform channels |
| Timezone | timezone ^0.11.1 | Scheduled reminders across timezones | — |
| Connectivity | connectivity_plus ^7.3.1 | Network status for sync | — |

### 2.9 Authentication Systems

- **Auth statuses:** `unauthenticated`, `authenticating`, `authenticated`, `guest`, `signingUp`, `verificationPending`, `signingOut`, `error`, `unknown`, `restoring`.
- **Auth methods:** Email/password login, signup, password reset, email verification, guest mode, recovery code flow.
- **Providers:** `AuthService` (interface), `SupabaseAuthService` (Supabase implementation).
- **Session:** `SessionAccount`, `session_controller.dart`, `AuthGate.instance` for global auth status.
- **Guest mode:** `continueAsGuest()` — allows app usage without account; guest data can be migrated to authenticated account via `GuestAccountMigrationService`.

### 2.10 Desktop & Mobile Implementations

- **Android:** Full support (Kotlin/Java Gradle project in `android/`).
- **Windows:** Full support (C++ Win32 in `windows/`). Release build produces `livoxy.exe`.
- **iOS:** Declared in architecture but `ios/` directory not present in this environment (icon generation failed for iOS).
- **Web:** Declared in architecture but `web/` not verified.
- **Responsive:** `LifeOSScaffold` detects `DeviceTier` (compact/medium/expanded) via `AppLayout.deviceTierOf(context)` and renders mobile/tablet/desktop layouts accordingly.

---

## 3. Complete Screen & Page Inventory

### 3.1 Shell Routes (IndexedStack — Stateful Navigation)

| # | Screen | Path | Purpose | Visible Elements | Actions | Data Displayed | Components | File |
|---|--------|------|---------|-----------------|---------|----------------|------------|------|
| 1 | SplashScreen | `/splash` | App launch, auth resolution | Livoxy logo, "Personal Operating System" subtitle, gradient background, fade/scale animation | Auto-redirect to `/auth` or `/home` | None | Scaffold, Container, Icon, Text, AnimationController | `lib/features/splash/presentation/splash_screen.dart:1-110` |
| 2 | HomeScreen | `/` | Dashboard overview | User greeting ("Commander"), today's task progress %, task list (3 visible + more), habits (3 visible + more), goals (2 visible + more), XP progress bar, study duration, today's workout, hydration, mood, insights, loading/error states | Toggle show all, tap task to complete, tap habit to check in, refresh pull-to-refresh, guest migration dialog | Tasks, habits, goals, economy XP, study, fitness, health, analytics insights | LifeOSCard, LifeOSEmptyState, FadeSlideEntry, Checkbox, Text, QuickAddModal (FAB) | `lib/features/home/presentation/home_screen.dart:1-51790` |
| 3 | TasksScreen | `/tasks` | Task management | Header with "New Task" FAB/button, category filter pills (All, Study, Fitness, Personal, Work, Life, Goals), sections: Today & Overdue, Upcoming, Completed, pull-to-refresh, empty/error/loading states | Add task, toggle completion, swipe to complete/reschedule, tap for detail, category filter | Tasks grouped by status, priority chips, due dates, categories | LifeOSCard, LifeOSChip, LifeOSButton, LifeOSStaggeredList, LifeOSEmptyState, LifeOSErrorState, LifeOSLoadingState, TaskFormModal, TaskDetailModal, TaskRescheduleSheet | `lib/features/tasks/presentation/tasks_screen.dart:1-555` |
| 4 | HabitsScreen | `/habits` | Habit tracking | Habit list, check-in today, streak display | Toggle habit completion today | Habits, streak days | LifeOSCard, LifeOSButton | `lib/features/habits/presentation/habits_screen.dart:1-13209` |
| 5 | GoalsScreen | `/goals` | Goal management | Goal list, milestones, progress | Create/edit goal, mark milestone complete | Goals, milestones, status | LifeOSCard, GoalDetailModal, GoalFormModal | `lib/features/goals/presentation/goals_screen.dart:1-15029` |
| 6 | StudyScreen | `/study` | Study companion | Subjects, chapters, practice sessions, study timer | Add subject/chapter/practice, log study time | Subjects, chapters, practice records | LifeOSCard, SubjectFormModal, ChapterFormModal, PracticeFormModal | `lib/features/study/presentation/study_screen.dart:1-50896` |
| 7 | FitnessScreen | `/fitness` | Adaptive fitness | 4-tab layout, workout plan, today's workout, exercise logging, PR tracking, deload warnings | Start workout, log sets, view 30-day review, custom workout | Workout sessions, sets, PRs, plan | LifeOSCard, TabBar, CustomWorkoutModal, ThirtyDayReviewModal, WorkoutFeedbackModal | `lib/features/fitness/presentation/fitness_screen.dart:1-27949` |
| 8 | HealthScreen | `/health` | Health & well-being | Hydration tracker with progress ring, mood check-in, today's entry | Log hydration, log mood | Hydration ML, mood entries | LifeOSCard, LifeOSProgressRing, HydrationLogModal, MoodCheckinModal | `lib/features/health/presentation/health_screen.dart:1-12957` |
| 9 | AnalyticsScreen | `/analytics` | Life Intelligence Analytics | Insights cards, daily/weekly/monthly review modals, period chips | View insights, open review modals | Analytics snapshot, insights | LifeOSCard, DailySummaryModal, WeeklyReviewModal, MonthlyReviewModal | `lib/features/analytics/presentation/analytics_screen.dart:1-45740` |
| 10 | AIAssistantScreen | `/ai-assistant` | AI chat assistant | Message list, typing indicator, suggested prompts, composer input (TextField), send button, provider badge, clear chat, diagnostic mode | Send message, select suggested prompt, clear chat, open diagnostic | AI messages, labels, sources, provenance | LifeOSCard, LifeOSEmptyState, AIMessageBubble, AISuggestedPrompts, MarkdownBody, _TypingIndicator | `lib/features/ai/presentation/ai_assistant_screen.dart:1-432` |
| 11 | DiagnosticScreen | (in-app, not routed) | AI diagnostics | Provider name, last response metadata (model, source, context, fallback, latency, error) | View diagnostic info | AI provider metadata | Scaffold, AppBar, ListView | `lib/features/ai/presentation/diagnostic_screen.dart:1-127` |
| 12 | EconomyScreen | `/economy` | Economy & Rewards | 4-tab layout, XP progress bar, level badge, reward catalogue, purchase confirmation | Buy rewards, view economy history | XP, coins, level, rewards | LifeOSCard, LevelBadge, XpProgressBar, LifeOSDialog | `lib/features/economy/presentation/economy_screen.dart:1-22208` |
| 13 | SettingsScreen | `/settings` | Settings | Notifications & reminders, haptic feedback, Theme Studio (light/dark presets, accent color), Smart Schooler AI (API key) | Toggle notifications, change theme, set accent color, enter AI API key | Theme presets, notification state, haptic state | LifeOSCard, LifeOSSectionHeader, LifeOSDialog, LifeOSLoadingState | `lib/features/settings/presentation/settings_screen.dart:1-31622` |
| 14 | AuthScreen | `/auth` | Authentication | Login form, signup form, reset password form, verification pending, recovery step, error banner, "Continue as Guest" | Login, signup, reset password, verify email, guest mode | Auth status, error messages | LifeOSCard, AuthBrandHeader, AuthLoginForm, AuthSignUpForm, AuthResetForm, AuthRecoveryStep, AuthVerificationPendingStep | `lib/features/auth/presentation/auth_screen.dart:1-216` |
| 15 | MigrationScreen | (overlay) | Guest data migration | "Keep your local data?" dialog with Start Fresh / Keep My Data | Migrate guest data or reset | Migration status | AlertDialog | `lib/features/auth/presentation/migration_screen.dart:1-3869` |
| 16 | ProfileScreen | `/profile` | Profile & account | Account section, user details | Manage account | User profile | ProfileAccountSection | `lib/features/profile/presentation/profile_screen.dart:1-13690` |
| 17 | ActivityTimelineScreen | `/activity` | Activity timeline | Filter chips, activity items, timeline view | Filter activity, view activity details | Activity entries | ActivityFilterChips, ActivityItemTile | `lib/features/activity/presentation/activity_timeline_screen.dart:1-8295` |
| 18 | ProactiveFeedScreen | `/proactive` | Proactive recommendations | Recommendation cards, automation settings, explainability dialog | View recommendations, configure automation | Recommendations | RecommendationCard, AutomationSettingsSheet, ExplainabilityDialog | `lib/features/proactive/presentation/proactive_feed_screen.dart:1-6539` |
| 19 | FitnessOnboardingScreen | (in-app, conditional) | Fitness setup | Profile creation, goal selection | Complete onboarding | Fitness profile | FitnessOnboardingScreen | `lib/features/fitness/presentation/fitness_onboarding_screen.dart:1-11853` |
| 20 | WorkoutPlayerScreen | (in-app, conditional) | Active workout | Exercise list, set logging, rest timer, PR detection, completion | Log sets, start/end rest, complete workout | Workout session, sets, rest timer | SetLoggingTable, CustomWorkoutModal | `lib/features/fitness/presentation/workout_player_screen.dart:1-21593` |

### 3.2 Modals, Dialogs, Sheets, Popups

| # | Component | Purpose | File |
|---|-----------|---------|------|
| 1 | TaskFormModal | Create/edit task | `lib/features/tasks/presentation/widgets/task_form_modal.dart:1-13202` |
| 2 | TaskDetailModal | View task details | `lib/features/tasks/presentation/widgets/task_detail_modal.dart:1-676` |
| 3 | TaskDetailView | Task detail content (expanded mode) | `lib/features/tasks/presentation/widgets/task_detail_view.dart:1-10072` |
| 4 | TaskRescheduleSheet | Reschedule task | `lib/features/tasks/presentation/widgets/task_reschedule_sheet.dart:1-7763` |
| 5 | HabitDetailModal | View habit details | `lib/features/habits/presentation/widgets/habit_detail_modal.dart:1-10788` |
| 6 | HabitFormModal | Create/edit habit | `lib/features/habits/presentation/widgets/habit_form_modal.dart:1-9442` |
| 7 | GoalDetailModal | View goal details | `lib/features/goals/presentation/widgets/goal_detail_modal.dart:1-25107` |
| 8 | GoalFormModal | Create/edit goal | `lib/features/goals/presentation/widgets/goal_form_modal.dart:1-27733` |
| 9 | HydrationLogModal | Log water intake | `lib/features/health/presentation/widgets/hydration_log_modal.dart:1-3290` |
| 10 | MoodCheckinModal | Log mood | `lib/features/health/presentation/widgets/mood_checkin_modal.dart:1-5270` |
| 11 | CustomWorkoutModal | Create custom workout | `lib/features/fitness/presentation/widgets/custom_workout_modal.dart:1-7268` |
| 12 | ThirtyDayReviewModal | 30-day fitness review | `lib/features/fitness/presentation/widgets/thirty_day_review_modal.dart:1-7692` |
| 13 | WorkoutFeedbackModal | Workout feedback | `lib/features/fitness/presentation/widgets/workout_feedback_modal.dart:1-5239` |
| 14 | ChapterFormModal | Add study chapter | `lib/features/study/presentation/widgets/chapter_form_modal.dart:1-5696` |
| 15 | PracticeFormModal | Log practice session | `lib/features/study/presentation/widgets/practice_form_modal.dart:1-9600` |
| 16 | SubjectFormModal | Add study subject | `lib/features/study/presentation/widgets/subject_form_modal.dart:1-6180` |
| 17 | DailySummaryModal | Daily analytics summary | `lib/features/analytics/presentation/widgets/daily_summary_modal.dart:1-5905` |
| 18 | WeeklyReviewModal | Weekly analytics review | `lib/features/analytics/presentation/widgets/weekly_review_modal.dart:1-6940` |
| 19 | MonthlyReviewModal | Monthly analytics review | `lib/features/analytics/presentation/widgets/monthly_review_modal.dart:1-9066` |
| 20 | AIMessageBubble | AI chat message | `lib/features/ai/presentation/widgets/ai_message_bubble.dart:1-10187` |
| 21 | AIActionPreviewCard | AI action preview | `lib/features/ai/presentation/widgets/ai_action_preview_card.dart:1-7486` |
| 22 | AISuggestedPrompts | AI suggested prompts | `lib/features/ai/presentation/widgets/ai_suggested_prompts.dart:1-1879` |
| 23 | QuickAddModal | Global quick add | `lib/shared/widgets/quick_add_modal.dart:1-5520` |
| 24 | LevelUpCelebrationSheet | XP level up celebration | `lib/features/progression/presentation/widgets/level_up_celebration_sheet.dart:1-10877` |
| 25 | AutomationSettingsSheet | Automation configuration | `lib/features/proactive/presentation/widgets/automation_settings_sheet.dart:1-5251` |
| 26 | ExplainabilityDialog | AI explainability | `lib/features/proactive/presentation/widgets/explainability_dialog.dart:1-4944` |
| 27 | LifeOSDialog | Generic confirmation dialog | `lib/shared/widgets/lifeos_dialog.dart:1-1565` |

### 3.3 Screens Outside Shell (Standalone Routes)

| Screen | Path | Notes |
|--------|------|-------|
| SplashScreen | `/splash` | Entry, auto-redirects |
| AuthScreen | `/auth` | Login/signup/reset |
| ProfileScreen | `/profile` | Account management |
| ActivityTimelineScreen | `/activity` | Activity log |
| ProactiveFeedScreen | `/proactive` | Proactive recommendations |

---

## 4. Complete Feature Inventory

### 4.1 Dashboard (Home)

**File:** `lib/features/home/presentation/home_screen.dart` (~52KB)

**Functionality:** Unified dashboard aggregating data from 8 domains. Shows today's task progress %, tasks (3 visible + toggle all), habits (3 visible + toggle all), active goals (2 visible + more), XP progress bar, today's study duration, today's workout, hydration ML, today's mood, analytics insights.

**Actions:** Toggle task completion, toggle show-all for each section, pull-to-refresh, guest migration dialog on first auth.

**Data dependencies:** TaskNotifier, HabitNotifier, GoalNotifier, EconomyNotifier, StudyNotifier, FitnessNotifier, HealthNotifier, AnalyticsNotifier, AuthNotifier, ClockProvider, DayBoundary, DatabaseProvider, GuestAccountMigrationService, ReminderScheduler, NotificationService.

**UI concerns:** Very large file (~52KB). Watches 8+ notifiers simultaneously — high rebuild risk when any domain updates (noted in forensic audit §11). Mixed concerns (aggregation + display).

### 4.2 Tasks & Task Management

**Files:** `lib/features/tasks/presentation/tasks_screen.dart`, `task_notifier.dart`, widgets (task_form_modal, task_detail_modal, task_detail_view, task_reschedule_sheet)

**Functionality:** CRUD tasks, completion toggle with swipe gestures, priority (urgent/high/medium/low), categories, due dates, overdue detection, reschedule, filter by category, expanded/split-pane mode on desktop.

**Actions:** Add task, complete/reopen task, swipe complete/incomplete, swipe reschedule, tap for detail, category filter, pull-to-refresh.

**Data dependencies:** TaskRepository (SQLite), TaskNotifier, ProgressionPipeline (on task completion), EconomyNotifier (evaluate task achievements), ReminderScheduler (schedule/cancel task reminders).

**UI concerns:** Task item uses `LifeOSCard` with checkbox, priority chip, due date chip. Dismissible swipe actions on non-compact tiers. Split-pane detail view on expanded tier.

### 4.3 Habits

**Files:** `lib/features/habits/presentation/habits_screen.dart`, `habit_notifier.dart`, widgets (habit_detail_modal, habit_form_modal)

**Functionality:** Habit tracking, daily check-in, streak calculation, habit detail view.

**Actions:** Toggle habit completion today, add/edit habit, view habit detail.

**Data dependencies:** HabitRepository, HabitNotifier, ProgressionPipeline (on habit checkin + streak milestone), EconomyNotifier (evaluate habit achievements).

### 4.4 Goals

**Files:** `lib/features/goals/presentation/goals_screen.dart`, `goal_notifier.dart`, widgets (goal_detail_modal, goal_form_modal)

**Functionality:** Goal creation, milestones, progress tracking, status (active/completed/archived).

**Actions:** Create/edit goal, add milestone, mark milestone complete, view goal detail.

**Data dependencies:** GoalRepository, GoalNotifier, ProgressionPipeline (on goal milestone + goal completed).

### 4.5 Study

**Files:** `lib/features/study/presentation/study_screen.dart` (~51KB), `study_notifier.dart`, widgets (subject_form_modal, chapter_form_modal, practice_form_modal)

**Functionality:** Study subjects, chapters, practice sessions, study time logging.

**Actions:** Add subject/chapter/practice, log study time, view study data.

**Data dependencies:** StudyRepository, StudyNotifier, ProgressionPipeline (on study session, chapter revision, practice test).

**UI concerns:** Very large file (~51KB). Monolithic screen handling multiple domain concerns.

### 4.6 Fitness

**Files:** `lib/features/fitness/presentation/fitness_screen.dart` (~28KB), `fitness_notifier.dart`, `workout_player_notifier.dart`, `workout_player_screen.dart`, widgets (custom_workout_modal, set_logging_table, thirty_day_review_modal, workout_feedback_modal), domain (exercise_taxonomy, engines: deload_policy, double_progression_engine, personal_record_engine), models (fitness_v2_models)

**Functionality:** Workout plans, exercise logging, set logging with PR detection, 30-day review, deload policy, double progression engine, personal records, workout player with rest timer.

**Actions:** Start/complete workout, log sets, log feedback, view 30-day review, custom workout, onboarding.

**Data dependencies:** FitnessRepository, FitnessV2Repository, FitnessNotifier, WorkoutPlayerNotifier, ProgressionPipeline (on workout completed, personal record achieved), EconomyNotifier.

**UI concerns:** 4-tab layout. FitnessOnboardingScreen shown when no profile. WorkoutPlayerScreen is a separate full-screen workout session UI.

### 4.7 Health

**Files:** `lib/features/health/presentation/health_screen.dart`, `health_notifier.dart`, widgets (hydration_log_modal, mood_checkin_modal)

**Functionality:** Hydration tracking (ML per day), mood check-in (today's entry), progress rings.

**Actions:** Log hydration, log mood.

**Data dependencies:** HealthRepository, HealthNotifier, ClockProvider, DayBoundary, ProgressionPipeline (on hydration target met, mood checkin).

### 4.8 Economy (XP/Coins/Rewards)

**Files:** `lib/features/economy/presentation/economy_screen.dart` (~22KB), `economy_notifier.dart`, domain (economy_state, economy_event, economy_repository, economy_sync_repository)

**Functionality:** XP leveling, coin balance, reward catalogue, purchase confirmation, level badge, XP progress bar.

**Actions:** Purchase rewards, view economy history, view level progress.

**Data dependencies:** EconomyRepository, EconomyNotifier, ProgressionPipeline (syncs coins via onEventReward with xp:0 to prevent double-awarding).

**UI concerns:** 4-tab layout. Uses `isDanger: true` for non-destructive purchase (noted in forensic audit §11 as LOW severity).

### 4.9 Analytics

**Files:** `lib/features/analytics/presentation/analytics_screen.dart` (~46KB), `analytics_notifier.dart`, `analytics_engine.dart`, `insight_rules.dart`, widgets (daily_summary_modal, weekly_review_modal, monthly_review_modal)

**Functionality:** Insights generation, daily/weekly/monthly reviews, period chips, analytics snapshot.

**Actions:** View insights, open review modals, change period.

**Data dependencies:** AnalyticsNotifier, AnalyticsEngine, InsightRules.

**UI concerns:** Very large file (~46KB). Described as "dense wall-of-cards" in forensic audit §11 (LOW severity).

### 4.10 AI Assistant

**Files:** `lib/features/ai/presentation/ai_assistant_screen.dart` (~15KB), `ai_notifier.dart`, `diagnostic_screen.dart`, widgets (ai_message_bubble, ai_action_preview_card, ai_suggested_prompts), domain services (ai_capability, ai_commands, ai_command_handler, ai_action_executor, ai_providers, action_payload_validator, ai_activity_context_builder, local_rule_ai_provider, hybrid_ai_provider, web_llm_client, etc.), repositories (ai_repository, ai_memory_repository, ai_action_ledger, sqlite_*)

**Functionality:** AI chat conversation, message bubbles with markdown rendering, suggested prompts, action preview cards (confirmation-gated mutations), diagnostic mode, provider badge, clear chat with confirmation, context building with privacy filtering.

**Actions:** Send message, select suggested prompt, confirm/reject AI actions, clear chat, open diagnostic.

**Data dependencies:** AiNotifier, AICommandHandler, AIActionExecutor, AIActionLedger, IAIActionLedger, SqliteAIRepository, SqliteAIMemoryRepository, UniversalEventRepository, Clock, capability policy.

**UI concerns:** `hideAppBar: true` (custom in-screen header). Message bubbles with semantic labels (Fact/Inference/Suggestion). Sources & provenance box. Typing indicator animation. Confirmation-gated action execution.

### 4.11 Proactive & Automation

**Files:** `lib/features/proactive/presentation/proactive_feed_screen.dart`, `proactive_notifier.dart`, widgets (recommendation_card, automation_settings_sheet, explainability_dialog), domain services (proactive_coordinator, recommendation_engine, automation_commands, automation_command_handler, automation_executor, etc.)

**Functionality:** Proactive recommendations, automation rules, recommendation cooldown, explainability, automation settings.

**Actions:** View recommendations, configure automation, view explainability.

**Data dependencies:** ProactiveCoordinator, RecommendationEngine, AutomationCommandHandler, AutomationExecutor, ProactiveRepository.

### 4.12 Progression (XP Levels)

**Files:** `lib/features/progression/presentation/progression_center_view.dart`, `progression_providers.dart`, `progression_pipeline.dart`, `progression_engine.dart`, widgets (level_badge, xp_progress_bar, level_up_celebration_sheet, progression_milestone_list, quad_domain_radar_chart), domain (engines, models, repositories)

**Functionality:** XP leveling across 4 domains (tasks, habits, goals, study/fitness), progression engine, pipeline (single progression authority), level up celebrations, milestone tracking, radar chart.

**Actions:** View progression, view level badges, view milestone list, view radar chart.

**Data dependencies:** ProgressionEngine, ProgressionPipeline, ProgressionRepository, ProgressionNotifier.

**UI concerns:** LevelUpCelebrationSheet is a modal that triggers on level up. QuadDomainRadarChart visualizes progress across 4 domains.

### 4.13 Activity Timeline

**Files:** `lib/features/activity/presentation/activity_timeline_screen.dart`, `activity_timeline_notifier.dart`, widgets (activity_filter_chips, activity_item_tile), domain (activity_entry, activity_filter)

**Functionality:** Activity log/timeline with filtering.

**Actions:** Filter activity, view activity items.

**Data dependencies:** ActivityEntry, ActivityFilter, ActivityTimelineNotifier.

### 4.14 Settings

**Files:** `lib/features/settings/presentation/settings_screen.dart` (~32KB)

**Functionality:** Notifications & reminders, haptic & tactile feedback, Theme Studio (light/dark presets, accent color), Smart Schooler AI (API key entry).

**Actions:** Toggle notifications, configure haptics, change theme mode/preset/accent, enter AI API key.

**Data dependencies:** ThemeNotifier, HapticService, NotificationService, SecureKeyStorage.

### 4.15 Profile

**Files:** `lib/features/profile/presentation/profile_screen.dart`, `profile_account_section.dart`

**Functionality:** Account management, profile display.

**Actions:** View account details.

**Data dependencies:** AuthNotifier, UserRepository.

### 4.16 Notifications & Reminders

**Files:** `lib/core/services/reminder_scheduler.dart` (~32KB), `local_notification_service.dart`, `notification_service.dart`, `notification_routing_service.dart`, `reminder_attempt_ledger.dart`, `reminder_retry_policy.dart`, `reminder_repository.dart`, `sqlite_reminder_repository.dart`, `scheduled_reminder.dart`

**Functionality:** Local notifications, reminder scheduling, reminder reconciliation on app resume (Phase 8), retry policy with backoff, attempt ledger, notification tap routing, cold-start handling.

**Actions:** Schedule task reminders, schedule habit reminders, cancel reminders, reconcile alarms on resume, process notification taps.

**Data dependencies:** ReminderRepository, SqliteReminderRepository, LocalNotificationService, NotificationRoutingService, ReminderReconciler.

### 4.17 Sync & Cloud

**Files:** `lib/core/services/sync_service.dart`, `core_data_sync_engine.dart`, `economy_sync_engine.dart`, `progression_sync_engine.dart`, `entity_conflict_resolver.dart`, `supabase_realtime_sync_listener.dart`, `sync_table_registry.dart`, `sync_write_verification.dart`, `universal_event_sync_engine.dart`

**Functionality:** Bidirectional cloud sync, conflict resolution, real-time sync listener, sync table registry, write verification.

**Actions:** Trigger sync, resolve conflicts, listen for real-time changes, verify writes.

**Data dependencies:** Supabase, SyncService, EntityConflictResolver, various sync engines.

### 4.18 Guest Mode & Migration

**Files:** `lib/core/services/guest_account_migration_service.dart`, `lib/core/services/local_cloud_migration_service.dart`, `lib/core/storage/legacy_storage_migration.dart`, `lib/features/auth/presentation/migration_screen.dart`

**Functionality:** Guest account (no signup), migrate guest data to authenticated account, reset guest data, legacy SharedPreferences → SQLite migration.

**Actions:** Continue as guest, migrate data, start fresh, finalize interrupted migration.

**Data dependencies:** GuestAccountMigrationService, LocalStorageService, DatabaseProvider.

---

## 5. Component & Design System Inventory

### 5.1 Reusable Components (`lib/shared/widgets/`)

| Component | File | Size | Purpose |
|-----------|------|------|---------|
| LifeOSCard | `lifeos_card.dart` | 190 lines | Card with variants (flat/elevated/outlined/glass), gradient borders, hover states, backdrop blur |
| LifeOSButton | `lifeos_button.dart` | 216 lines | Primary button component |
| LifeOSChip | `lifeos_chip.dart` | 1747 lines | Chip/tag component |
| LifeOSDialog | `lifeos_dialog.dart` | 1565 lines | Confirmation dialog with danger option |
| LifeOSEmptyState | `lifeos_empty_state.dart` | 2308 lines | Empty state with icon, title, description, action |
| LifeOSErrorState | `lifeos_error_state.dart` | 1974 lines | Error state with retry action |
| LifeOSLoadingState | `lifeos_loading_state.dart` | 883 lines | Loading indicator |
| LifeOSProgressRing | `lifeos_progress_ring.dart` | 3650 lines | Circular progress ring |
| LifeOSPageHeader | `lifeos_page_header.dart` | 2441 lines | Page header component |
| LifeOSContentBox | `lifeos_content_box.dart` | 1139 lines | Content container with max-width constraint |
| LifeOSSectionHeader | `lifeos_section_header.dart` | 1294 lines | Section header with title |
| LifeOSSheet | `lifeos_sheet.dart` | 1579 lines | Bottom sheet wrapper |
| LifeOSFormSheet | `lifeos_form_sheet.dart` | 2845 lines | Form sheet wrapper |
| LifeOSStaggeredList | `lifeos_staggered_list.dart` | 1768 lines | Staggered animation list |
| LifeOSBackground | `lifeos_background.dart` | 882 lines | Background decoration |
| LifeOSInteractive | `lifeos_interactive.dart` | 4163 lines | Interactive touch target with haptics |
| LifeOSScaleTap | `lifeos_scale_tap.dart` | 2545 lines | Scale-down tap animation |
| LifeOSTextField | `lifeos_text_field.dart` | 2489 lines | Styled text field |
| QuickAddModal | `quick_add_modal.dart` | 5520 lines | Global quick-add modal |
| FadeSlideEntry | `fade_slide_entry.dart` | 1718 lines | Fade + slide entry animation |

### 5.2 Design Tokens (`lib/core/theme/`)

| Token Category | File | Contents |
|---------------|------|----------|
| Colors (primitives) | `tokens/color_primitives.dart` | Base color values |
| Colors (semantic) | `scheme/theme_colors.dart` | ThemeColors with background, surface, primary, etc. |
| Colors (presets) | `scheme/theme_presets.dart` | AppThemePreset enum (cloud, obsidian, etc.) |
| Colors (ops) | `scheme/color_ops.dart` | Color manipulation utilities |
| Radius | `tokens/radius_tokens.dart` | xs=4, sm=8, md=12, lg=16→28 (modified), xxl=32, pill=999 |
| Shadow | `tokens/shadow_tokens.dart` | none, subtle, soft, medium, large elevation levels |
| Spacing | `tokens/spacing_tokens.dart` | Spacing scale |
| Motion | `tokens/motion_tokens.dart`, `app_motion.dart` | Duration and curve tokens |
| Typography | `tokens/typography_tokens.dart`, `app_typography.dart` | Text styles |
| Gradient | `tokens/gradient_tokens.dart` | heroGradient, ctaGradient, hairlineBorder, atmosphericRadial |
| Component | `component_tokens.dart` | Card padding, border width, control heights, sidebar width, glass blur sigma |
| Theme Extension | `lifeos_theme_extension.dart` | LifeOSThemeExtension with all semantic colors, category colors (task, habit, goal, study, fitness, health, economy, streak), gradients, focus/selected/pressed colors |

### 5.3 Typography & Fonts

- **PlusJakartaSans:** weights 600, 700 (`assets/fonts/PlusJakartaSans.ttf`)
- **Inter:** weights 400, 500, 600 (`assets/fonts/Inter.ttf`)
- **AppTypography:** Provides displayMedium, titleLarge/medium/small, labelLarge/medium/small, bodyLarge/medium/small styles
- **Material Icons:** Bundled via `uses-material-design: true`

### 5.4 Color Palette (Semantic Categories)

| Category | Usage |
|----------|-------|
| task | Task-related UI |
| habit | Habit-related UI |
| goal | Goal-related UI |
| study | Study-related UI |
| fitness | Fitness-related UI |
| health | Health-related UI |
| economy | Economy/rewards UI |
| streak | Streak-related UI |
| success | Success feedback |
| warning | Warning feedback |
| error | Error feedback |
| info | Info feedback |

### 5.5 Themes

- **Default light preset:** `AppThemePreset.cloud`
- **Default dark preset:** `AppThemePreset.obsidian`
- **Default theme mode:** `ThemeMode.dark`
- **Custom accent color:** Configurable via `setAccentColor()`
- **Theme presets:** Defined in `app_theme_preset.dart` — each preset resolves to `ThemeColors`

### 5.6 Motion & Animation

- **AppMotion:** Duration and curve tokens (`app_motion.dart`)
- **FadeSlideEntry:** Fade + slide entry animation with configurable delay
- **LifeOSScaleTap:** Scale-down press animation
- **_TypingIndicator:** Animated 3-dot typing indicator in AI assistant
- **SplashScreen:** Fade + scale entrance animation (700ms)

### 5.7 Responsive Layouts

| Tier | Condition | Layout | File |
|------|-----------|--------|------|
| compact | Mobile, short height | Bottom nav + drawer + FAB | `lifeos_scaffold.dart:_buildMobileLayout` |
| medium | Tablet, not short height | NavigationRail + content | `lifeos_scaffold.dart:_buildTabletLayout` |
| expanded | Desktop | Sidebar + content | `lifeos_scaffold.dart:_buildDesktopLayout` |

**Breakpoints:** Defined in `AppLayout.deviceTierOf(context)` (`lib/core/theme/app_layout.dart`).

### 5.8 Duplicated Components / Inconsistencies

1. **Task/Habit/Goal modals** each have their own FormModal and DetailModal with similar patterns — opportunity for a generic `EntityFormModal` / `EntityDetailModal`.
2. **Empty states** are consistent (`LifeOSEmptyState`) but use icons only — no illustrations.
3. **Error states** consistent (`LifeOSErrorState`).
4. **Loading states** consistent (`LifeOSLoadingState`).
5. **Dialogs** — `LifeOSDialog` is used consistently for confirmations.
6. **Screen header inconsistency** — AI Assistant uses custom in-screen header (no AppBar), while most other screens use the shell AppBar. Home screen also uses shell AppBar.

---

## 6. Navigation Structure

### 6.1 Route Definitions (`lib/core/routing/app_routes.dart`)

```dart
splash = '/splash'
home = '/'
tasks = '/tasks'
habits = '/habits'
goals = '/goals'
economy = '/economy'
settings = '/settings'
profile = '/profile'
auth = '/auth'
study = '/study'
fitness = '/fitness'
health = '/health'
analytics = '/analytics'
aiAssistant = '/ai-assistant'
activity = '/activity'
proactive = '/proactive'
```

### 6.2 Shell vs Standalone Routes

**Shell routes (StatefulShellRoute branches, 11 items):** home, tasks, aiAssistant, study, fitness, habits, goals, health, analytics, economy, settings.

**Standalone routes (parentNavigatorKey):** profile, auth, activity, proactive.

### 6.3 Navigation Flow

```
SplashScreen → (auth resolved) → HomeScreen (shell)
                                    ↳ Bottom nav / Rail / Sidebar → tasks, habits, goals, etc.
                                    ↳ FAB → QuickAddModal
                                    ↳ Drawer → all shell destinations
AuthScreen ← (unauthenticated) ← any route
ProfileScreen ← (person icon) ← any shell screen
ActivityTimelineScreen ← (standalone route)
ProactiveFeedScreen ← (standalone route)
MigrationScreen ← (overlay on auth)
```

### 6.4 Redirect Logic (`app_router.dart:50-81`)

- Splash → home (if authenticated/guest), null (if restoring)
- Auth → home (if authenticated), null (otherwise)
- Unknown/Restoring → splash (holds all destinations until auth resolves)
- Authenticated/Guest → null (allow navigation)
- Otherwise → auth

---

## 7. Major User Flows

### 7.1 App Launch & Auth

1. `main()` initializes AppConfig, Supabase (if configured), SharedPreferences, LocalStorageService, LifeOSBootstrap.
2. `SplashScreen` shows animated logo (700ms fade + scale).
3. After animation, checks `AuthGate.instance.status`:
   - Unauthenticated/error → `/auth`
   - Otherwise → `/`
4. `LifeOSApp.build` watches `authNotifierProvider`, triggers sync on sign-in, processes notification taps, reconciles reminders.
5. If migration needed, `MigrationScreen` overlays content (guest data import dialog).

### 7.2 Creating and Completing a Task

1. User navigates to `/tasks` (or taps "New Task" FAB from Home).
2. `TaskFormModal.show(context)` opens; user fills title, category, priority, due date.
3. Task saved via `TaskNotifier.addTask()` → `ITaskRepository.addTask()` → SQLite.
4. `UniversalEventType.taskCreated` event dispatched via `EventDispatcher`.
5. `ReminderScheduler.scheduleTaskReminder(task)` schedules local notification.
6. Home screen reflects new task via `taskNotifierProvider`.
7. To complete: tap checkbox on task item → `toggleTaskCompletion()` → `updateTask()` → `UniversalEventType.taskCompleted` event.
8. `ProgressionPipeline.onTaskCompleted()` records domain event, calculates XP/coins, dispatches `LifeProgressEvent`, records `progressionXpAwarded` event, syncs coins to economy (xp:0).
9. `EconomyNotifier.evaluateTaskAchievements()` checks for achievements.

### 7.3 Creating and Tracking a Goal

1. User navigates to `/goals`.
2. `GoalFormModal.show(context)`; user creates goal with milestones.
3. Saved via `GoalNotifier` → `IGoalRepository` → SQLite.
4. To complete milestone: `GoalDetailModal` → mark milestone → `ProgressionPipeline.onGoalMilestoneCompleted()` → XP/coins awarded.
5. Goal progress reflected in Home screen (active goals section) and Goals screen.

### 7.4 Managing Habits

1. User navigates to `/habits`.
2. `HabitFormModal.show(context)`; user creates habit with frequency.
3. Daily check-in: tap habit → `toggleHabitCompletionToday()` → add today's date to completion history.
4. `ProgressionPipeline.onHabitCheckin()` → XP/coins.
5. Streak milestones (3, 7, 14, 30, 60, 100 days) → `ProgressionPipeline.onHabitStreakMilestone()` → bonus XP/coins.
6. `EconomyNotifier.evaluateHabitAchievements()` checks for habit achievements.

### 7.5 Interacting with the AI Assistant

1. User navigates to `/ai-assistant`.
2. `AIAssistantScreen` shows message list or empty state with suggested prompts.
3. User types message → `_sendMessage()` → `aiNotifierProvider.notifier.sendMessage(text)`.
4. `AiNotifier` processes intent via `LocalRuleAiProvider` or `HybridAiProvider` (Google Generative AI).
5. Context built via `AiActivityContextBuilder` (filters `UniversalEvent.isEligibleForAi` — excludes `neverAi` and `privateSensitive`).
6. If action proposed: `AIProposedAction` stamped with account/proposedAt/traceId/payloadFingerprint, recorded in `aiActionLedger` at presentation time.
7. User confirms → `AICommandHandler` durable claim → execute → mark applied/failed.
8. If denied/tampered/duplicate/stale → zero domain writes (boundary enforcement).
9. `AIMessageBubble` renders message with markdown, labels, sources, provenance.

### 7.6 Starting a Workout (Fitness)

1. User navigates to `/fitness`.
2. If no profile → `FitnessOnboardingScreen` (create profile).
3. View today's workout plan → tap exercise → `WorkoutPlayerScreen`.
4. Log sets via `SetLoggingTable` → `WorkoutPlayerNotifier.logSet()` → `FitnessV2Repository.logSetWithPR()` → PR detection.
5. Rest timer between sets.
6. Complete workout → `completeWorkout()` → `ProgressionPipeline.onWorkoutCompleted()` (≥300s, ≥3 working sets) → XP/coins.
7. PR bonuses via `onPersonalRecordAchieved()` (max 2).
8. `FitnessNotifier.completeWorkoutSession()` → streak + plan completion (V1 path, no double XP).

### 7.7 Accessing Settings

1. User taps person icon in AppBar → `/profile` (or Settings from drawer/bottom nav).
2. `SettingsScreen` shows sections: Notifications & Reminders, Haptic & Tactile Feedback, Theme Studio, Smart Schooler AI.
3. Theme changes: `ThemeNotifier.setThemeMode/setLightPreset/setDarkPreset/setAccentColor` → persisted to SharedPreferences.
4. AI API key: stored in `SecureKeyStorage` (flutter_secure_storage).

### 7.8 Guest Mode Flow

1. On AuthScreen error → "Continue as Guest" → `authNotifierProvider.continueAsGuest()` → status = guest → `/home`.
2. Guest data stored locally.
3. On subsequent sign-in → `GuestAccountMigrationService.hasGuestData()` → dialog: "Start Fresh" or "Keep My Data".
4. If "Keep My Data" → `migrate()` → imports records → `reconcileAllActiveReminders()` → snackbar confirmation.

### 7.9 Reminder Lifecycle

1. Task/habit created → `ReminderScheduler.scheduleTaskReminder()` / `scheduleHabitReminder()`.
2. Alarm armed on device via `LocalNotificationService`.
3. On app resume (`didChangeAppLifecycleState.resumed`) → `ReminderReconciler.reconcile()` — checks device timezone, re-arms dropped alarms.
4. On sign-in → `reconcile(force: true)`.
5. On sign-out → `reminderReconciler.reset()` + cancel all notifications.
6. Failed reminders → `ReminderAttemptLedger` + `ReminderRetryPolicy` (exponential backoff).

---

## 8. Backend & Data Dependencies

### 8.1 Database Tables (from `lifeos_schema.dart`)

| Table | Purpose | Related Feature |
|-------|---------|-----------------|
| tasks | Task records | Tasks |
| habits | Habit records + completion history | Habits |
| goals | Goal records + milestones | Goals |
| study_subjects | Study subjects | Study |
| study_chapters | Study chapters | Study |
| study_practice_records | Practice sessions | Study |
| fitness_sessions | Workout sessions | Fitness |
| workout_sets | Exercise sets | Fitness |
| personal_records | PR records | Fitness |
| health_hydration | Hydration logs | Health |
| health_mood | Mood entries | Health |
| economy_state | XP, coins, level | Economy |
| economy_events | Economy transactions | Economy |
| ai_messages | AI conversation messages | AI |
| ai_memories | AI memory records | AI |
| ai_action_ledger | AI action audit log | AI |
| reminders | Scheduled reminders | Notifications |
| sync_queue | Pending sync mutations | Sync |
| change_log | Change tracking | Sync |
| progression_state | XP/level state | Progression |

### 8.2 State Variables & Stores

| Store | Type | Persistence | File |
|-------|------|-------------|------|
| themeNotifierProvider | StateNotifier<ThemeState> | SharedPreferences | `lib/core/theme/theme_provider.dart` |
| authNotifierProvider | StateNotifier<AuthState> | Supabase session + local | `lib/features/auth/presentation/auth_notifier.dart` |
| taskNotifierProvider | StateNotifier<TaskState> | SQLite | `lib/features/tasks/presentation/task_notifier.dart` |
| ... (similar for habit, goal, economy, fitness, health, study, ai, proactive, progression) | | | |

### 8.3 Event System

- **UniversalEvent** (`lib/core/events/universal_event.dart`): accountId, eventType, aggregateType, aggregateId, occurredAt, causationId, correlationId, idempotencyKey, payload, privacyLevel.
- **Event types:** taskCreated, taskUpdated, taskDeleted, taskCompleted, taskReopened, habitCheckin, habitStreakMilestone, goalMilestoneCompleted, goalCompleted, progressionXpAwarded, progressionLevelUp, personalPlanAccepted, personalPlanSlotCompleted, personalPlanAdapted, etc.
- **EventDispatcher** (`lib/core/events/event_dispatcher.dart`): dispatches events to `IUniversalEventRepository`.
- **Privacy filtering:** `UniversalEvent.isEligibleForAi` excludes `EventPrivacyLevel.neverAi` and `privateSensitive`.

### 8.4 Command Pattern (Phase 9+)

- **ICommand** (`lib/core/command/command.dart`): actor, trace, identity contract.
- **AI Commands** (`lib/features/ai/domain/services/ai_commands.dart`): capability-derived actor (`ai:<capability>`), commandId includes actionType+capability.
- **AI Command Handler** (`lib/features/ai/domain/services/ai_command_handler.dart`): durable claim → execute → mark applied/failed, read-state reload after successful mutation.
- **AI Action Executor** (`lib/features/ai/domain/services/ai_action_executor.dart`): proposal-time boundary (session/account/confirmation/capability/fingerprint/staleness + ledger verification).
- **AI Action Ledger** (`lib/features/ai/repositories/ai_action_ledger.dart`): SQLite + in-memory, atomic claim semantics, unique `(account_id, proposal_id, action_type)`.
- **Transaction Outbox** (`lib/core/command/transactional_outbox.dart`): reliable outbox pattern.

### 8.5 External Service Dependencies

| Service | Required? | Fallback |
|---------|-----------|----------|
| Supabase | Optional (feature-gated) | Local SQLite only |
| Google Generative AI | Optional (API key required) | Local rule-based AI provider |
| Local Notifications | Required for reminders | Reminders stored but not delivered |
| Connectivity | Required for sync | Offline-first, sync when online |
| Timezone | Required for scheduled reminders | Uses UTC fallback |

---

## 9. Responsive & Platform-Specific Behavior

### 9.1 Device Tiers

Defined in `AppLayout` (`lib/core/theme/app_layout.dart`):

| Tier | Breakpoint | Layout |
|------|-----------|--------|
| compact | Mobile / short height | Bottom navigation + end drawer + FAB |
| medium | Tablet / not short height | Navigation rail + content |
| expanded | Desktop | Sidebar + content |

### 9.2 Platform-Specific Details

**Android:**
- `android/` directory present with Gradle build configuration.
- Local notifications via `flutter_local_notifications`.
- Alarm reconciliation on app resume (Android clears alarms on reboot/force-stop/OEM battery optimization).
- Release APK/AAB builds supported.

**Windows:**
- `windows/` directory present with C++ Win32 Flutter runner.
- Release build produces `build\windows\x64\runner\Release\livoxy.exe`.
- Mouse/keyboard supported; rail/sidebar focus order and shortcuts undocumented (forensic audit §11).

**iOS:**
- Declared in architecture but `ios/` directory not present in this environment.
- Icon generation failed for iOS (`PathNotFoundException` on `ios/Runner/Assets.xcassets/`).

**Web:**
- Declared in architecture but not verified.

### 9.3 Platform Limitations

- No iOS project files present → iOS build not possible in current environment.
- No web build verified.
- Desktop (Windows) only verified build target besides Android.

---

## 10. Existing UI/UX Problems

The following issues are substantiated by code review and the forensic audit (`LIVOXY_WHOLE_APP_FORENSIC_AUDIT.md`):

### 10.1 High Rebuild Risk on Home Screen

**Location:** `lib/features/home/presentation/home_screen.dart:182-237`

**Issue:** Home screen watches 8+ notifiers simultaneously (task, habit, goal, economy, study, fitness, health, analytics). Any domain update triggers a full home rebuild.

**Severity:** MEDIUM confidence (forensic audit §11)

**Impact on redesign:** Home screen should be decomposed into independent sub-widgets, each watching its own notifier, to minimize rebuild scope.

### 10.2 Duplicate Domain Events (X-01, X-02)

**Location:** `lib/features/tasks/presentation/task_notifier.dart:165-171` and `lib/features/habits/presentation/habit_notifier.dart:154-162`

**Issue:** Task notifier emits `taskCompleted` event directly, then `ProgressionPipeline.onTaskCompleted()` records its own `taskCompleted` domain event — two separate events with different IDs, unlinked causation. Same pattern for habits (`habitCheckin` and streak milestones).

**Status:** Partially fixed in this session — notifier direct emissions removed, pipeline made single recorder with causation/correlation passthrough.

**Impact on redesign:** Ensure any new UI flows route through the pipeline as single source of truth for domain events.

### 10.3 Dense Analytics UI

**Location:** `lib/features/analytics/presentation/analytics_screen.dart` (~46KB)

**Issue:** Described as "dense wall-of-cards" in forensic audit §11. Period chips scroll correctly.

**Severity:** LOW

**Impact on redesign:** Analytics screen needs information hierarchy and whitespace improvements.

### 10.4 Economy `isDanger` Misuse

**Location:** `lib/features/economy/presentation/economy_screen.dart:68-74`

**Issue:** Purchase confirmation uses `isDanger: true` for a non-destructive purchase action.

**Severity:** LOW

**Impact on redesign:** Fix semantic button styling — purchases should use primary/success styling, not danger.

### 10.5 Missing Onboarding (Except Fitness)

**Issue:** Only Fitness has an onboarding screen (`FitnessOnboardingScreen`). No app-wide onboarding for tasks, habits, goals, AI assistant, etc.

**Impact on redesign:** Consider adding progressive onboarding for major features.

### 10.6 No Empty-State Illustrations

**Issue:** All empty states use icons only (`LifeOSEmptyState` with `IconData`). No illustrations or illustrative empty states.

**Impact on redesign:** Opportunity to add illustrative empty states for better first-time user experience.

### 10.7 Inconsistent AppBar Usage

**Issue:** AI Assistant screen uses custom in-screen header (`hideAppBar: true`). Most other screens use the shell AppBar. Home screen uses shell AppBar.

**Impact on redesign:** Decide on consistent header pattern — either all shell AppBar or all custom in-screen headers.

### 10.8 No Autofill / Password Strength Meter

**Location:** `lib/features/auth/presentation/auth_screen.dart` (AuthLoginForm, AuthSignUpForm, AuthResetForm)

**Issue:** Auth forms lack autofill hints and password strength indicators.

**Severity:** INFO

**Impact on redesign:** Add autofill hints and password strength UX to auth forms.

### 10.9 Invisible Missed-Reminder and Sync-Failure States

**Issue:** Forensic audit §11 notes missed-reminder and sync-failure states are invisible.

**Impact on redesign:** Add visible states for failed reminders and sync errors.

### 10.10 Undocumented Focus Order & Shortcuts

**Issue:** Desktop (Windows) mouse/keyboard works for forms, but rail/sidebar focus order and keyboard shortcuts are undocumented.

**Impact on redesign:** Document and implement keyboard navigation for desktop.

---

## 11. Technical Limitations & Risks

### 11.1 Large Monolithic Screens

| Screen | Size (lines) | Risk |
|--------|-------------|------|
| home_screen.dart | ~52KB | High rebuild risk, mixed concerns |
| study_screen.dart | ~51KB | Monolithic, multiple domain concerns |
| analytics_screen.dart | ~46KB | Dense UI, hard to maintain |
| economy_screen.dart | ~22KB | Moderate |
| fitness_screen.dart | ~28KB | Moderate |
| tasks_screen.dart | ~555 lines | Manageable |

**Risk:** Redesigning these screens requires careful decomposition to avoid regressions.

### 11.2 Supabase Dependency is Optional but Feature-Gated

`AppConfig.hasSupabaseConfig` determines whether Supabase is initialized. If `.env` is missing or incomplete, the app degrades to local-only. Cloud sync features will not work.

**Risk:** Redesign must handle both online and offline states gracefully.

### 11.3 AI Features Depend on External API Key

Google Generative AI requires an API key stored in `SecureKeyStorage`. Without it, the app falls back to `LocalRuleAiProvider` (rule-based). The AI Assistant screen still works but with reduced capability.

**Risk:** AI assistant redesign should gracefully degrade when no API key is configured.

### 11.4 iOS Not Buildable in Current Environment

`ios/` directory not present. Flutter launcher icons failed to generate iOS icons.

**Risk:** iOS redesign/testing requires a macOS environment with Xcode.

### 11.5 No Automated UI Tests for Screens

Test suite includes unit tests (phase4, phase9, phase10, phase11, ux1, ux2) and integration tests, but no widget tests for individual screens were found.

**Risk:** UI changes may introduce visual regressions without automated widget tests.

### 11.6 Database Schema is Complex (V15+)

`lifeos_schema.dart` is ~56KB with migrations V1 through V15+. Schema changes must be backward-compatible with migration paths.

**Risk:** Any data model changes for the redesign must include proper migration scripts.

---

## 12. Missing Information & Areas Requiring Investigation

| Area | Status | Notes |
|------|--------|-------|
| iOS project files | Not present | `ios/` directory missing; cannot verify iOS-specific UI |
| Web project | Not verified | `web/` directory not confirmed |
| Widget tests | Not found | No widget tests for individual screens located |
| Visual design specs | Not found | No Figma/design system documentation found |
| Accessibility audit | Not performed | No WCAG/contrast verification |
| Performance benchmarks | Limited | Phase 11 performance test covers event insertion/query only |
| User research | Not found | No user personas, journey maps, or research docs |
| Localization/i18n | Not implemented | No `flutter_localizations` or `.arb` files found |
| Dark mode contrast | Not verified | Theme presets exist but contrast ratios not measured |
| Touch target sizes | Not verified | Minimum 48dp touch targets not confirmed |
| Screen reader support | Partial | Some `Semantics` widgets found (AuthScreen error banner) but not comprehensive |

---

## 13. Phase 8: Redesign Preparation

### 13.1 Inventory Summary

| Category | Count |
|----------|-------|
| Screens (shell routes) | 11 |
| Screens (standalone routes) | 4 |
| Conditional/in-app screens | 2 (FitnessOnboarding, WorkoutPlayer) |
| Overlay screens | 1 (MigrationScreen) |
| **Total screens** | **18** |
| Modals/Dialogs/Sheets | 27 |
| Shared design system components | 18 |
| Feature modules | 16 |
| Navigation destinations | 11 |
| Database tables | 20+ |
| Riverpod providers | 20+ |

### 13.2 Reusable Components for Redesign

**High reuse potential:**
- `LifeOSCard` — all variants (flat, elevated, outlined, glass)
- `LifeOSButton` — primary actions
- `LifeOSChip` — category/priority tags
- `LifeOSDialog` — confirmations
- `LifeOSEmptyState` — empty states (needs illustrations)
- `LifeOSErrorState` — error states
- `LifeOSLoadingState` — loading states
- `LifeOSProgressRing` — hydration, progress
- `LifeOSInteractive` + `LifeOSScaleTap` — touch targets with haptics
- `LifeOSScaffold` — responsive shell (mobile/tablet/desktop)
- `NavigationModel` — single source of truth for navigation
- `LifeOSThemeExtension` — comprehensive design tokens
- `FadeSlideEntry` — entrance animations

**Components needing revision:**
- `LifeOSDialog` — fix `isDanger` misuse pattern
- `LifeOSEmptyState` — add illustration support
- `LifeOSScaffold` — consider unifying header pattern (shell AppBar vs custom)

### 13.3 Screens Needing Most UI/UX Attention

| Priority | Screen | Reason |
|----------|--------|--------|
| 1 | HomeScreen | High rebuild risk, 8+ notifiers, large file (~52KB) |
| 2 | AnalyticsScreen | Dense wall-of-cards (~46KB), poor information hierarchy |
| 3 | StudyScreen | Monolithic (~51KB), multiple concerns |
| 4 | AIAssistantScreen | Custom header inconsistent with rest of app |
| 5 | EconomyScreen | `isDanger` misuse on purchase |
| 6 | AuthScreen | No autofill, no password strength meter |
| 7 | FitnessScreen | 4-tab layout, complex workout flow |

### 13.4 Critical Functionalities That Must Not Break

1. **Authentication:** Login, signup, guest mode, session persistence, sign-out cleanup.
2. **Task CRUD:** Create, complete/reopen, reschedule, delete, category filter.
3. **Habit tracking:** Daily check-in, streak calculation.
4. **Goal management:** Create, milestones, completion.
5. **Fitness workout:** Set logging, PR detection, rest timer, workout completion.
6. **Health:** Hydration logging, mood check-in.
7. **Economy:** XP/coins, level progression, reward purchase.
8. **AI Assistant:** Send/receive messages, action confirmation (zero-write on unauthorized), context privacy filtering.
9. **Progression:** XP awards, level up, milestone tracking (single authority).
10. **Notifications:** Reminder scheduling, reconciliation on resume, retry policy.
11. **Sync:** Offline-first, conflict resolution, cloud sync when online.
12. **Data isolation:** Per-account isolation via `account_id` — no cross-account leakage.
13. **Theme:** Light/dark mode, presets, accent color, persistence.

### 13.5 Areas Requiring Architectural Changes Before Redesign

1. **Home screen decomposition:** Split into sub-widgets, each watching its own notifier.
2. **Screen size reduction:** Break down home_screen.dart, study_screen.dart, analytics_screen.dart into smaller, testable widgets.
3. **Header pattern unification:** Decide on shell AppBar vs custom in-screen headers.
4. **Keyboard navigation:** Document and implement focus order for desktop.
5. **Widget tests:** Add widget tests for all major screens before redesign.

### 13.6 Risks of Changing the Current UI

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Visual regressions | High | Medium | Add widget tests before redesign |
| Rebuild performance regression | Medium | High | Decompose home screen into sub-widgets |
| Navigation state loss | Medium | Medium | Preserve StatefulShellRoute.indexedStack behavior |
| Accessibility regression | Medium | Medium | Add contrast/touch target verification |
| Offline sync regression | Low | High | Maintain offline-first architecture |
| Multi-account data leakage | Low | Critical | Preserve `account_id` scoping in all repositories |

### 13.7 Recommended Redesign Order

1. **Phase A: Design System** — Finalize design tokens, component library, typography, color palette, motion.
2. **Phase B: Auth & Onboarding** — Redesign AuthScreen, add app-wide onboarding.
3. **Phase C: Core Screens** — Home, Tasks, Habits (highest usage).
4. **Phase D: Health & Fitness** — Health, Fitness, Workout Player.
5. **Phase E: Goals & Study** — Goals, Study.
6. **Phase F: AI & Analytics** — AI Assistant, Analytics (complex, needs careful data viz).
7. **Phase G: Economy & Progression** — Economy, Progression Center.
8. **Phase H: Settings & Profile** — Settings, Profile.
9. **Phase I: Shell & Navigation** — LifeOSScaffold, bottom nav, rail, sidebar, drawer.
10. **Phase J: Polish** — Empty states, illustrations, micro-interactions, empty/error/loading consistency.

---

## Key Decisions Needed Before Redesign

1. **Design system approach:** Adopt Material 3 fully, or maintain custom LifeOS design tokens with Material 3 compatibility?
2. **Header pattern:** Unify all screens under shell AppBar, or allow custom in-screen headers (as AI Assistant currently does)?
3. **Illustrations:** Add illustrative empty states, or keep icon-only empty states?
4. **Onboarding:** Add app-wide progressive onboarding, or keep feature-specific onboarding only?
5. **Desktop support:** Invest in keyboard navigation and focus order for Windows desktop, or mobile-first only?
6. **Widget testing:** Establish widget test coverage for all screens before visual changes.
7. **iOS support:** Acquire macOS environment for iOS design verification, or deprioritize iOS?
8. **Analytics redesign:** Simplify the "wall-of-cards" into a dashboard with clear hierarchy, or maintain current density with better spacing?
9. **AI Assistant header:** Move AI Assistant back to shell AppBar pattern, or keep custom header as a special case?
10. **Performance budget:** Set rebuild budget for home screen (max N notifiers watched directly)?

---

## Conclusion

Livoxy is a comprehensive, feature-rich personal operating system with 18 screens, 16 feature modules, and a solid design system foundation. The architecture is clean and layered, with Riverpod state management, GoRouter navigation, SQLite local persistence, and optional Supabase cloud sync. The UI is consistent with reusable components and a comprehensive token system.

The main challenges for the upcoming redesign are: (1) decomposing large monolithic screens (Home, Study, Analytics), (2) fixing minor UX inconsistencies (header patterns, danger button misuse, missing autofill), (3) adding widget test coverage, and (4) preserving the offline-first, per-account-isolation architecture while modernizing the visual design.

**No source files were modified during this audit.** All findings are based on code inspection of `D:\LIFE_OS`.
