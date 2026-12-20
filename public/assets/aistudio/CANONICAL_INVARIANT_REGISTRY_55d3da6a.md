# Canonical Invariant Registry — LIVOXY 2.0 (`I01` — `I25`)
## Authoritative Architecture Invariant Specification & Verification Matrix

**Product:** LIVOXY Personal Operating System  
**Version:** `2.0.0`  
**Authority:** LIVOXY 2.0 Final Release Engineering & Archival Authority  
**Verification Suite:** `test/unit/final_certification_master_test.dart`  
**Status:** **100% VERIFIED (25/25 PASS)**  

---

## 1. Authoritative Invariant Definitions

```mermaid
graph TD
    subgraph Data Layer
        I01[I01 Canonical Authority]
        I04[I04 Event Immutability]
        I09[I09 State Reconstructability]
        I10[I10 Migration Safety]
        I13[I13 Crash Atomicity]
    end

    subgraph Security & Tenancy
        I05[I05 Tenant Isolation]
        I11[I11 Sync Idempotency]
        I17[I17 Privacy Propagation]
    end

    subgraph Intelligence & Planning
        I02[I02 Cross-Phase Determinism]
        I06[I06 AI Non-Authority]
        I07[I07 Automation Integrity]
        I08[I08 Capacity Reserve >=10%]
        I18[I18 Explainability]
        I19[I19 User Sovereignty]
    end

    subgraph System & Runtime
        I12[I12 Concurrency Safety]
        I14[I14 Temporal Correctness]
        I15[I15 Mobile Bounded Resource]
        I16[I16 Offline Continuity]
        I20[I20 Graceful Degradation]
        I21[I21 Zero Parallel Architecture]
        I22[I22 Lifecycle Integrity]
        I23[I23 Navigation Integrity]
        I24[I24 Integration Idempotency]
        I25[I25 Whole-System Recovery]
    end
```

---

## 2. Invariant Specifications & Verification Evidence

### I01: Single Canonical Authority
* **Specification:** SQLite repositories are the sole source of truth; all in-memory state models are derived and disposable.
* **Enforcement:** Primary domain operations execute direct SQLite transactions. Memory caches can be purged without loss.
* **Automated Test:** `final_certification_master_test.dart` (Test I01)
* **Status:** **PASS**

### I02: Cross-Phase Determinism
* **Specification:** Identical domain inputs into the planning engine produce bit-exact identical schedules, slots, and decision IDs.
* **Enforcement:** `PlanningEngine.generatePlan()` uses pure algorithmic scheduling without non-deterministic random factors.
* **Automated Test:** `final_certification_master_test.dart` (Test I02)
* **Status:** **PASS**

### I03: Event Completeness
* **Specification:** Every domain mutation (Task, Habit, Goal, Milestone) emits an immutable `UniversalEvent` into the SQLite ledger.
* **Enforcement:** Notifier mutation methods route through `EventDispatcher.dispatch()`.
* **Automated Test:** `final_certification_master_test.dart` (Test I03)
* **Status:** **PASS**

### I04: Event Integrity & Immutability
* **Specification:** The event ledger is strictly append-only; duplicate event IDs are rejected via unique idempotency constraints.
* **Enforcement:** Unique index `idx_universal_events_idempotency` and database-level duplicate rejection.
* **Automated Test:** `final_certification_master_test.dart` (Test I04)
* **Status:** **PASS**

### I05: Tenant / Account Isolation
* **Specification:** All queries, mutations, and event streams partition strictly by `accountId`. Zero cross-tenant data leakage.
* **Enforcement:** Strict parameterized queries with `WHERE account_id = ?`.
* **Automated Test:** `final_certification_master_test.dart` (Test I05)
* **Status:** **PASS**

### I06: AI Non-Authority
* **Specification:** AI prompts, context serializations, and LLM responses are strictly advisory-only and non-authoritative.
* **Enforcement:** `ContextSerializer` injects explicit advisory tags; LLM has zero write access to SQLite databases.
* **Automated Test:** `final_certification_master_test.dart` (Test I06)
* **Status:** **PASS**

### I07: Automation Pipeline Integrity
* **Specification:** Proactive opportunities must pass strict schema validation, priority ranking, and cooldown windows before dispatch.
* **Enforcement:** `RecommendationValidator` and `RecommendationCooldown` reject duplicate or expired suggestions.
* **Automated Test:** `final_certification_master_test.dart` (Test I07)
* **Status:** **PASS**

### I08: Intelligence Consistency
* **Specification:** Capacity models enforce a mandatory $\ge 10\%$ buffer reserve and reject overcommitted schedules.
* **Enforcement:** `CapacityModel.evaluate()` validates `bufferMinutes >= totalCapacity * 0.10`.
* **Automated Test:** `final_certification_master_test.dart` (Test I08)
* **Status:** **PASS**

### I09: State Reconstructability
* **Specification:** Entire application state can be completely reconstructed from persistent SQLite records following cache destruction.
* **Enforcement:** Rebuilding notifiers and state coordinators from database queries reproduces authentic state.
* **Automated Test:** `final_certification_master_test.dart` (Test I09)
* **Status:** **PASS**

### I10: Migration Safety
* **Specification:** Schema upgrades execute sequentially (V1 through V9); legacy data is preserved without loss or corruption.
* **Enforcement:** `LifeOSDatabase._applyUpgrade()` executes sequential version migration blocks in a single transaction.
* **Automated Test:** `final_certification_master_test.dart` (Test I10)
* **Status:** **PASS**

### I11: Sync Idempotency
* **Specification:** Cloud sync state machine transitions safely (`pending` $\to$ `synced`); replaying sync calls creates no duplicates.
* **Enforcement:** Upsert logic with `onConflict` resolution on idempotency keys.
* **Automated Test:** `final_certification_master_test.dart` (Test I11)
* **Status:** **PASS**

### I12: Concurrency Safety
* **Specification:** High-volume concurrent asynchronous database operations execute without race conditions, deadlocks, or locks.
* **Enforcement:** SQLite WAL mode and connection pooling handle concurrent async tasks.
* **Automated Test:** `final_certification_master_test.dart` (Test I12)
* **Status:** **PASS**

### I13: Crash Safety & Atomicity
* **Specification:** Mid-flight transaction failures roll back completely; `PRAGMA integrity_check` passes with zero orphaned rows.
* **Enforcement:** SQLite transactional rollback (`ROLLBACK`) on uncaught exceptions.
* **Automated Test:** `final_certification_master_test.dart` (Test I13)
* **Status:** **PASS**

### I14: Temporal Correctness
* **Specification:** Quiet hours, circadian windows, and temporal calculations compute accurately across midnight and timezone shifts.
* **Enforcement:** Normalization of time ranges to UTC timestamps and circular 24-hour window arithmetic.
* **Automated Test:** `final_certification_master_test.dart` (Test I14)
* **Status:** **PASS**

### I15: Mobile Resource Bounds
* **Specification:** Context synthesized for AI consumption adheres strictly to bounded token and word budgets ($\le 450$ words).
* **Enforcement:** `ContextMinimizer` enforces truncation and compact domain summaries.
* **Automated Test:** `final_certification_master_test.dart` (Test I15)
* **Status:** **PASS**

### I16: Offline Continuity
* **Specification:** 100% of core domain operations operate locally in SQLite with zero network access or remote API calls.
* **Enforcement:** Repositories, planning engines, and event dispatchers require zero network sockets.
* **Automated Test:** `final_certification_master_test.dart` (Test I16)
* **Status:** **PASS**

### I17: Privacy Propagation
* **Specification:** Events tagged `neverAi` or `privateSensitive` are strictly excluded from AI context serialization.
* **Enforcement:** Context extraction filters out all entries tagged with sensitive privacy levels.
* **Automated Test:** `final_certification_master_test.dart` (Test I17)
* **Status:** **PASS**

### I18: Explainability
* **Specification:** All automated and intelligence decisions generate structured `DecisionExplanation` objects with rationale and evidence.
* **Enforcement:** `DecisionExplanation` provides title, objective, evidence, contributing factors, and confidence level.
* **Automated Test:** `final_certification_master_test.dart` (Test I18)
* **Status:** **PASS**

### I19: User Sovereignty
* **Specification:** Intelligence outputs and personal plans require explicit user confirmation before commitment.
* **Enforcement:** `PersonalPlan` requires `isAdopted: true` before applying scheduled commitments to user schedules.
* **Automated Test:** `final_certification_master_test.dart` (Test I19)
* **Status:** **PASS**

### I20: Graceful Degradation
* **Specification:** Core domain features continue uninterrupted when AI or advanced intelligence services are unconfigured or null.
* **Enforcement:** Null-safe context fallback across all UI screens and notifiers.
* **Automated Test:** `final_certification_master_test.dart` (Test I20)
* **Status:** **PASS**

### I21: Clean Architecture
* **Specification:** Exactly one authoritative repository implementation exists per domain; zero parallel legacy code or dead paths.
* **Enforcement:** Excised deprecated `serializeLegacy` method; single production repository per domain.
* **Automated Test:** `final_certification_master_test.dart` (Test I21)
* **Status:** **PASS**

### I22: Lifecycle Integrity
* **Specification:** End-to-end task, habit, and milestone journeys preserve full referential integrity and valid status transitions.
* **Enforcement:** Foreign key constraints (`ON DELETE CASCADE`) and transactional lifecycle methods.
* **Automated Test:** `final_certification_master_test.dart` (Test I22)
* **Status:** **PASS**

### I23: Navigation Integrity
* **Specification:** All defined routes in `AppRoutes` are non-null and valid in the GoRouter application graph.
* **Enforcement:** Validation of `AppRoutes` constants against route definitions.
* **Automated Test:** `final_certification_master_test.dart` (Test I23)
* **Status:** **PASS**

### I24: Integration Idempotency
* **Specification:** Replaying the event ledger yields bit-exact state matching live application state.
* **Enforcement:** Event projection math is deterministic and idempotent.
* **Automated Test:** `final_certification_master_test.dart` (Test I24)
* **Status:** **PASS**

### I25: Whole-System Recoverability
* **Specification:** Closing and re-opening the database instance restores 100% of state with zero corruption or loss.
* **Enforcement:** Persistent disk writes and verified PRAGMA checks upon reconnection.
* **Automated Test:** `final_certification_master_test.dart` (Test I25)
* **Status:** **PASS**

---

## 3. Historical Phase Invariant Reconciliation Matrix

| Domain | Historical Tag | Canonical ID | Reconciled Definition |
|:---|:---|:---:|:---|
| Storage Core | Phase 1 INV-1 | **I01** | SQLite canonical source of truth |
| Planning | Phase 10 INV-POS1 | **I02** | Deterministic scheduling loop |
| Event Architecture | Phase 7 INV-E1 | **I03** | Domain mutations emit UniversalEvents |
| Event Ledger | Phase 7 INV-E2, E3 | **I04** | Append-only immutability & duplicate rejection |
| Multi-Tenancy | Phase 6 INV-A1 | **I05** | Strict account_id query partitioning |
| AI Boundary | Phase 5 INV-5.1 | **I06** | Advisory-only, non-authoritative AI context |
| Proactive | Phase 9 INV-P1, P2 | **I07** | Proactive recommendation validation & cooldown |
| Capacity | Phase 10 INV-POS3 | **I08** | Mandatory >=10% buffer reserve |
| State Recovery | Phase 1 INV-2 | **I09** | Reconstructable state from SQLite |
| Schema Upgrades | Stage 18 INV-M1..M12 | **I10** | Safe sequential migrations V1 through V9 |
| Sync Engine | Phase 6 INV-S1..S4 | **I11** | Idempotent sync queue lifecycle |
| Concurrency | Phase 11 INV-12 | **I12** | Deadlock-free async operations under load |
| Durability | Phase 11 INV-13 | **I13** | Transaction rollback & PRAGMA integrity |
| Temporal | Phase 8 INV-H1..H6 | **I14** | Quiet hours & midnight wrapping |
| Context Bounds | Phase 5 INV-5.3 | **I15** | Mobile resource limit (<=450 words) |
| Offline | Phase 11 INV-16 | **I16** | Full local SQLite offline operability |
| Privacy | Phase 7 INV-E9 | **I17** | Exclusion of neverAi & privateSensitive |
| Explainability | Phase 9 INV-P4 | **I18** | Structured DecisionExplanation generation |
| User Control | Phase 10 INV-POS5 | **I19** | Explicit plan adoption requirement |
| Resilience | Phase 11 INV-20 | **I20** | Graceful degradation with null AI context |
| Clean Code | Phase 11 INV-21 | **I21** | Single repository, zero dead parallel architecture |
| Lifecycles | Phase 11 INV-22 | **I22** | Complete domain lifecycle integrity |
| Routing | Phase 11 INV-23 | **I23** | Complete non-null navigation graph |
| Projection | Phase 11 INV-24 | **I24** | Idempotent event ledger replay |
| Continuity | Phase 11 INV-25 | **I25** | Total state recovery on DB reconnect |
