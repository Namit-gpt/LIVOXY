# 🫡 Livoxy Workspace Configuration

This directory (`D:\LIFE_OS`) is the official primary workspace for the **Livoxy** application ecosystem.

> **Brand note**: The product is branded **Livoxy** (Android `applicationId`/namespace `com.livoxy.app`,
> Windows `livoxy.exe`, display name "Livoxy"). Internal identifiers are intentionally kept as-is for
> persistence/DB compatibility: Dart package id `lifeos`, `lifeos_*` SharedPreferences/SQLite keys,
> `LifeOS*` class/file names (e.g. `LifeOSCard`, `LifeOSDatabase`), and the `D:\LIFE_OS` workspace path.

## Environment Requirements
- **Primary Workspace Root**: `D:\LIFE_OS`
- **Pub Cache**: `$env:PUB_CACHE="D:\pub_cache"`
- **Architecture**: Flutter, Riverpod, GoRouter, SharedPreferences Local Persistence

## Active Modules (Phases 0 → 10)
- **Phase 0/1**: Architecture, Material 3 Dark/Light Theme, Responsive Layouts
- **Phase 2**: Local Persistence, User Session, Sync Abstraction
- **Phase 3**: Task Management & Categorization
- **Phase 4/4.1**: Habits, Streaks, Category Filtering
- **Phase 5/5.1**: Goals, Milestones, Task & Habit Linking
- **Phase 6**: Economy, XP, Leveling, Coins, Rewards, Anti-Exploit Ledger
- **Phase 7**: Study System, Focus Timers, Subjects, Chapters, Practice Logs, Revision
- **Phase 9**: Adaptive Fitness 30-Day Programs, Active Workout Runner, Feedback Engine, Hydration & Mood Check-In
- **Phase 10**: Life Intelligence Analytics Engine, Deterministic Insights, Workload Balance Detection, Daily/Weekly/Monthly Reviews, Upgraded Command Center
