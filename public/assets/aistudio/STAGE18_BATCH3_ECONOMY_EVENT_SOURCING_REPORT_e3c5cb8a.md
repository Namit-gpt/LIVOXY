# Stage 18 / Batch 3: Economy Event Sourcing Foundation Report

## Overview
This batch establishes the architectural foundation required for future cloud synchronization of the economy system by introducing durable, idempotent event sourcing. The local economy balance is now backed by an atomic event log, and the Supabase schema is prepared to enforce cross-device idempotency.

## Accomplishments

### 1. Economy Event Architecture
Created the EconomyEvent model in lib/shared/models/economy_event.dart with a strictly typed vocabulary mapping every possible economy mutation:
- coinAdjusted (from ddCoins)
- xpAdjusted (from ddXp)
- ewardGranted (from wardEventReward)
- ewardPurchased (from purchaseReward)
- streakSaverConsumed (from consumeStreakSaver)
- chievementUnlocked (from unlockAchievement)

The event object strictly includes an idempotencyKey, deltaCoins, deltaXp, eferenceId, and a syncStatus.

### 2. Local Event Log (SQLite Migration V2)
- Upgraded the local LifeOSDatabase schema version from 1 to 2.
- Added the economy_events table to the SQLite database.
- Added indexes on syncStatus (to rapidly identify pending events for the background sync engine) and idempotencyKey (for local deduplication if needed).

### 3. Atomic Read-Modify-Write Persistence
Audited the SqliteEconomyRepository and verified that its re-entrant _executor correctly serializes mutations in Dart. However, to guarantee atomicity of the event log, the repository's internal _persist method was updated to accept the generated EconomyEvent.
- Every economy mutation now generates an EconomyEvent *before* persistence.
- The economy_events table is UPSERT-ed within the **exact same SQLite transaction** that updates the economy table and legacy ledger.
- This enforces the strict rule: an economy balance update can never exist without its corresponding event, and vice versa.

### 4. Supabase Schema Preparation
Drafted the cloud equivalent of the economy_events table in docs/supabase_economy_events.sql.
- Includes UNIQUE(account_id, idempotency_key) to enforce idempotency at the database level.
- Row Level Security (RLS) policies strict lockdown: Users can only insert and select their own events. Updates and Deletes are completely denied (USING (false)), enforcing an append-only event-sourcing design.

### 5. Verified Constraints
- **Preserved Existing Behavior:** The local singleton economy row is still updated natively. No existing UI or game logic was broken.
- **Partitioning Compatibility:** Because the events are written to the provided Database instance, they automatically inherit the Batch 2 partitioning rules (writing to lifeos_<userId>.db).

## Next Steps
The foundation is now laid. Livoxy is ready for Stage 18 Batch 4, which will introduce the background synchronization engine to upload these pending events to Supabase and pull down remote events to recalculate the local balance.
