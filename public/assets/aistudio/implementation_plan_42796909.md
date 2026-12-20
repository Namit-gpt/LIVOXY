# Batch 4 Implementation Plan: Economy Synchronization Engine

## Overview
The goal of this batch is to implement the real synchronization engine to sync EconomyEvents between SQLite and Supabase, supporting both push (uploading pending events) and pull (downloading and applying missing events). It handles offline support, idempotent event application, and correct UI state reporting.

## 1. Local Event Data Access (Phase C)
Add operations to the SQLite database interface to:
- getPendingEvents()
- markEventsSynced(List<String> eventIds)
- insertAndReconcileRemoteEvent(EconomyEvent event): This method will insert the event if the idempotency_key doesn't exist. If it's a new event, it will atomically apply its corresponding deltas (deltaCoins, deltaXp, etc.) to the local UserEconomy aggregate in the same SQLite transaction. 
Since IEconomyRepository is implemented by SqliteEconomyRepository, we can add an interface IEconomySyncDataSource and implement it in a new file lib/core/repositories/sqlite/sqlite_economy_sync_data_source.dart that just takes the Database and performs the necessary SQL queries and transactions.

## 2. Sync Service / Engine (Phase D, E, H)
Create lib/core/services/economy_sync_engine.dart.
- Inject SupabaseClient? and IEconomySyncDataSource.
- **Upload Engine:** 
  1. Fetch pending events (up to a batch size, e.g., 100).
  2. If none, return.
  3. Validate account ID.
  4. Perform supabase.from('economy_events').upsert(events, onConflict: 'account_id, idempotency_key'). Wait, Supabase allows array insertions. 
  5. Upon success, call dataSource.markEventsSynced(ids).
  6. Repeat if there are more pending.
- **Download Engine:**
  1. Fetch remote events where('account_id', isEqualTo: auth.uid).gt('created_at', lastSyncTime).order('created_at'). (Or just fetch all not present locally, but to avoid huge queries, rely on last_sync_timestamp).
  2. For each downloaded event, call dataSource.insertAndReconcileRemoteEvent(event). If it already exists (duplicate), SQLite will ignore it safely due to UNIQUE constraints.
- **Retry Policy & Offline Resilience:**
  Wrapped in 	ry-catch. If network fails, the sync state becomes error, but events remain pending. We log the error but don't crash.

## 3. Reconciliation Strategy (Phase F)
In insertAndReconcileRemoteEvent:
- Check if event exists by idempotencyKey. If yes, early return.
- Decode event type.
- Apply mutations to current UserEconomy (e.g. coinBalance += event.deltaCoins, update history with transactions).
- Persist both the new UserEconomy and the EconomyEvent in _db.transaction().
- This ensures Approach A (Apply previously unseen remote events and atomically update).

## 4. Sync State Machine & Triggers (Phase G, K)
Update SyncNotifier (or create EconomySyncNotifier) to maintain standard SyncResult states (idle, syncing, success, error).
Trigger sync:
- Expose syncNow().
- Trigger automatically upon AuthNotifier restoring a session or logging in (by listening to AuthState).

## 5. Security & Isolation (Phase J)
Sync only runs if uth.currentUser != null.
Events are uploaded with the user's ccountId, strictly matching uth.uid().
Supabase schema enforces uth.uid() = account_id.

## 6. Tests
Add comprehensive tests in 	est/unit/economy_sync_engine_test.dart to cover all Phase P criteria.

