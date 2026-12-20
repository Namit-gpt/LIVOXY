# Changelog — LIVOXY Personal Operating System

All notable changes to the LIVOXY Personal Operating System are documented in this file.
The project adheres strictly to Semantic Versioning (`MAJOR.MINOR.PATCH`).

---

## [2.0.0] — 2026-09-09: Production Release Freeze

### Added
- **Canonical Invariant Registry (`I01`–`I25`)**: Formally unified and verified all system invariants into an authoritative registry with explicit automated test coverage in `final_certification_master_test.dart`.
- **Phase 11 Whole-System Integration**: Comprehensive end-to-end integration wiring across Notifiers, Event Dispatcher, Proactive Pipeline, AI Context Fusion, and Session boundaries.
- **Phase 10 Universal Personal OS**: Whole-life deterministic planning engine, dynamic capacity modeling, workload balancing, and user sovereignty plan adoption gates.
- **Phase 9 Automation & Proactive Intelligence**: Opportunity detection engine, recommendation ranking, cooldown management, and action revalidation with rollback safety.
- **Phase 8 Historical Intelligence & Temporal Reasoning**: Long-term longitudinal metrics, streak and momentum analysis, and timezone/midnight boundary wrapping.
- **Phase 7 Universal Event & Activity Architecture**: Append-only immutable `universal_events` SQLite ledger with idempotency keys, causation/correlation tracking, and activity timeline stream.
- **Phase 6 Universal Account & Cloud Sync**: Multi-tenant row-level partitioning by `accountId`, local-to-cloud migration pipeline, and sync queue state machine.
- **Phase 5 AI Intelligence & Bounded Context**: Bounded `StructuredContext` serializer with $\le 450$-word budget, non-authoritative advisory markers, and BYOK Gemini integration.
- **Phase 4 Fitness 2.0 & Strength Architecture**: Advanced workout templates, set logging tables, RPE tracking, volume calculations, and personal records.
- **Phase 3 Core Feature Hardening**: Tasks, habits, goals, milestones, and habit check-in streak tracking.
- **Phase 2 Progression 2.0 Engine**: Quad-domain XP tracking (Execution, Discipline, Intellect, Vitality), prestige leveling curves, and anti-grind economy protection.
- **Phase 1 SQLite Storage Engine**: High-performance SQLite engine with Write-Ahead Logging (WAL), foreign key cascade constraints, and Schema V1–V9 sequential migrations.

### Changed
- Synchronized application version across `pubspec.yaml`, `AndroidManifest.xml`, and Windows `Runner.rc` to `2.0.0+1`.
- Standardized product display name to `LIVOXY`.
- Reconciled database schema version definitively to Schema Version 9.

### Removed
- Excised deprecated legacy serialization methods (`serializeLegacy`) in `ContextSerializer`.
- Removed development scratch scripts (`test.py`, `scratch/`) from release packaging.
- Eliminated all unused imports across domain services and test suites.

### Security & Hardening
- Defeated 20 zero-day adversarial attack scenarios (SQL injection, prompt injection, idempotency replay, cross-tenant leaks, extreme integers).
- Ensured 100% of runnable automated tests pass (1,427 tests green, 0 failures, 1 hardware-dependent skip).
- Achieved 0 static analysis issues across all packages (`flutter analyze`).
- Verified zero secret leakage in git tracking and build configurations.

---

## [1.0.0] — 2026-08-01: Initial Architecture Baseline
- Initial SQLite database setup and local persistence.
- Basic Task, Habit, and Goal tracking capabilities.
- Initial UI layout and GoRouter navigation scaffolding.
