# Livoxy

Livoxy is a Flutter personal operating system for productivity, consistency,
study, fitness, wellbeing, analytics, and a subtle game-like progression system.
It targets Android and Windows with an offline-first product engine.

## Current status

Architecture stabilization is in progress. The existing product modules are
being prepared for a structured local database, real user identity, cloud sync,
and production hardening. Livoxy is not yet release-frozen.

The current implementation includes:

- Tasks, daily planning, habits, streaks, goals, and milestones
- XP, levels, coins, rewards, achievements, and an anti-duplicate reward ledger
- Study subjects, chapters, timers, sessions, and practice records
- Adaptive fitness programs, workout sessions, hydration, and mood tracking
- Deterministic analytics, reviews, and an AI assistant with local and Gemini BYOK paths
- Responsive Material 3 UI, Riverpod state, GoRouter navigation, and local persistence

Read the active [architecture stabilization baseline](docs/ARCHITECTURE_STABILIZATION.md)
before making substantial changes. The older
[project status checkpoint](docs/PROJECT_STATUS.md) remains as historical context.

## Technology

- Flutter / Dart
- Riverpod
- GoRouter
- SharedPreferences for the current legacy structured-data store
- flutter_secure_storage for sensitive BYOK credentials

## Run locally

```bash
flutter run
```

## Test

```bash
flutter test
```

## Planned implementation order

1. Phase 11 — Architecture Stabilization (in progress)
2. Phase 12 — Local Database
3. Phase 13 — Authentication
4. Phase 14 — Cloud Backend
5. Phase 15 — Sync Engine
6. Production security, onboarding, notifications, test expansion, and release hardening
