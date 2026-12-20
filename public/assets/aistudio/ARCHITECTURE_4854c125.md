# Livoxy — Architecture & System Design Document

## Architectural Overview

Livoxy is structured as a clean, scalable, layered Flutter application designed for offline-first resilience, multi-platform deployment (Android, Windows, iOS, Web), and clear separation of concerns.

```
┌─────────────────────────────────────────────────────────┐
│                      UI LAYER                           │
│   Screens, Widgets, LifeOSScaffold, Custom Components   │
└────────────────────────────┬────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────┐
│                 STATE MANAGEMENT LAYER                  │
│       Riverpod (Providers, Notifiers, StateNotifiers)    │
└────────────────────────────┬────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────┐
│                  DOMAIN / SERVICE LAYER                 │
│      Models (User, Task, Habit, Goal, EconomyState)     │
│          AppException, SyncService, AuthService          │
└────────────────────────────┬────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────┐
│                    REPOSITORY LAYER                     │
│    IUserRepository, ITaskRepository, IHabitRepository,   │
│         IGoalRepository, IEconomyRepository            │
└────────────────────────────┬────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────┐
│               LOCAL PERSISTENCE ENGINE                  │
│   LocalStorageService (JSON Objects over SharedPreferences)
└─────────────────────────────────────────────────────────┘
```

---

## Key Subsystems (Phase 2 Additions)

### 1. Local Storage Engine (`LocalStorageService`)
- **Location**: [`lib/core/storage/local_storage_service.dart`](lib/core/storage/local_storage_service.dart)
- **Role**: Provides type-safe JSON document storage (`saveObject`, `getObject`, `saveList`, `getList`) over cross-platform persistent `SharedPreferences`.
- **Key Namespaces**: `lifeos_user_profile`, `lifeos_tasks_collection`, `lifeos_habits_collection`, `lifeos_goals_collection`, `lifeos_economy_state`.

### 2. Repositories Layer
- **Location**: [`lib/core/repositories/`](lib/core/repositories)
- Interfaces (`IUserRepository`, `ITaskRepository`, `IHabitRepository`, `IGoalRepository`, `IEconomyRepository`) decoupled from persistent storage implementations (`LocalUserRepository`, `LocalTaskRepository`, etc.).

### 3. Domain Serialization
- All domain models (`User`, `TaskModel`, `HabitModel`, `GoalModel`, `EconomyState`) support immutable `copyWith()`, `toJson()`, `fromJson()`, and ISO-8601 timestamp representations.

### 4. Auth & Session Abstraction
- **Location**: [`lib/features/auth/domain/auth_state.dart`](lib/features/auth/domain/auth_state.dart) & [`lib/features/auth/presentation/auth_notifier.dart`](lib/features/auth/presentation/auth_notifier.dart)
- Manages `AuthStatus` (`unauthenticated`, `authenticating`, `authenticated`, `error`) and automatic session restoration.

### 5. Cloud Sync Abstraction
- **Location**: [`lib/core/services/sync_service.dart`](lib/core/services/sync_service.dart)
- Establishes `ISyncService` interface, `SyncStatus`, and `SyncNotifier` for future bi-directional cloud synchronization.

---

## Directory Structure

```
lib/
├── core/
│   ├── constants/       # App constants & storage keys
│   ├── errors/          # AppException, StorageException, AuthException
│   ├── navigation/      # NavigationModel — authoritative nav definition
│   ├── repositories/    # IUserRepository, ITaskRepository, IGoalRepository...
│   ├── routing/         # GoRouter configuration & routes (consumes NavigationModel)
│   ├── services/        # SyncService, AuthService abstractions
│   ├── storage/         # LocalStorageService & KeyValueStorage
│   ├── theme/           # AppColors, AppTheme, AppTypography, ThemeNotifier, AppLayout
├── shared/
│   ├── models/          # User, TaskModel, HabitModel, GoalModel, EconomyState
│   └── widgets/         # LifeOSCard, LifeOSButton, LifeOSScaffold, ScaleTap...
└── features/            # 16 Feature Modules (Home, Tasks, Habits, Economy, Auth...)
```
