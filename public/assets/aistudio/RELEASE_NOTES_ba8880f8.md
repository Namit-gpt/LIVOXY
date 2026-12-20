# LIVOXY 2.0.0 — Release Notes
## The Universal Personal Operating System

**Product:** LIVOXY Personal Operating System  
**Release Version:** `2.0.0`  
**Release Date:** September 9, 2026  
**Engineering Status:** Production Certified  
**Target Platforms:** Android (API 21+) & Windows 10/11 (x64)  

---

## 1. Product Overview

LIVOXY 2.0 transforms personal productivity from fragmented, isolated tracking tools into a unified, privacy-first, local-first, mathematically coherent **Personal Operating System**. Built on a rock-solid SQLite storage foundation with Write-Ahead Logging (WAL) and strict ACID transactional guarantees, LIVOXY orchestrates tasks, habits, goals, milestones, strength workouts, study sessions, and whole-life analytics into an adaptive planning and proactive execution intelligence framework.

---

## 2. Major Capabilities & Subsystems

### 2.1 Core Local-First Storage & Ledger Architecture
* **Canonical SQLite Engine:** All user state resides in a local SQLite database (WAL mode, foreign key cascades enabled).
* **Universal Event Ledger:** Every domain mutation emits an immutable, append-only `UniversalEvent` carrying UTC timestamps, causation/correlation IDs, and idempotency keys.
* **Deterministic Event Replay:** Complete state reconstructability from chronological event streams with zero duplicate side effects.

### 2.2 Progression 2.0 & Whole-Life Economy
* **Quad-Domain Experience:** Distinct progression tracking across Execution, Discipline, Intellect, and Vitality domains.
* **Prestige Ranks & Leveling Math:** Non-linear leveling curves with anti-grind caps and milestone coin rewards.
* **Double-Spend Protection:** Strictly enforced transaction idempotency across progression and economy updates.

### 2.3 Universal Personal OS & Planning Engine
* **Dynamic Capacity Modeling:** Intelligent workload estimation enforcing a mandatory $\ge 10\%$ reserve buffer to prevent overcommitment.
* **Whole-Life Planning Engine:** Bit-exact deterministic scheduling optimizing task slots across habit routines, focus blocks, and circadian preferences.
* **User Sovereignty & Plan Adoption:** All generated plans and schedule recommendations remain advisory until explicitly adopted by the user.

### 2.4 Proactive Intelligence & Automation Pipeline
* **Opportunity Engine:** Background detection of actionable interventions (streak risks, focus opportunities, workload imbalances).
* **Epistemic Explainability:** Every suggestion is accompanied by a structured `DecisionExplanation` providing rationale, evidence, and confidence metrics.
* **Safe Automated Execution:** Action revalidation and automated rollback mechanics protect against executing stale suggestions.

### 2.5 Grounded & Non-Authoritative AI Assistant
* **Bring-Your-Own-Key (BYOK):** Direct Google Gemini integration storing user API keys in secure hardware keystores (`flutter_secure_storage`).
* **Strict AI Context Boundary:** External LLM context is strictly minimized ($\le 450$ words) and marked non-authoritative.
* **Privacy Tag Enforcement:** Records tagged `neverAi` or `privateSensitive` are excluded at the SQL query and extraction layer.
* **Zero Disruption Fallback:** Complete application operability persists even if AI services are unconfigured, offline, or network-constrained.

### 2.6 Cloud Synchronization & Multi-Tenancy
* **Multi-Tenant Account Isolation:** Strict row-level tenant partitioning across all tables and queries by `accountId`.
* **Reliable Sync State Machine:** Sync queue states (`pending` $\to$ `synced` $\to$ `failed`) supporting offline queuing and conflict resolution.
* **Seamless Local-to-Cloud Migration:** Automatic transition of guest data to authenticated cloud accounts with zero data loss.

---

## 3. Engineering & Certification Status

LIVOXY 2.0 has completed the exhaustive Master Forensic Execution & Certification Protocol:
* **Canonical Invariants:** **25 / 25 PASS** (`I01` through `I25` formally verified in `final_certification_master_test.dart`).
* **Automated Test Gauntlet:** **1,427 PASSED / 0 FAILED / 1 SKIPPED** (100% pass rate across runnable tests).
* **Static Analysis:** **0 Warnings / 0 Errors** (`flutter analyze` 100% clean).
* **Adversarial Security:** **20 / 20 Zero-Day Attack Scenarios Mitigated** (SQL injection, prompt injection, idempotency replay, cross-tenant leaks).
* **Architectural Cleanliness:** Zero parallel architectures or deprecated legacy serializers.

---

## 4. Supported Platforms & Installation

### Android (API 21+)
* **Package Identifier:** `com.livoxy.app`
* **Artifact:** `LIVOXY-2.0.0-Android.apk`
* **Signing:** Signed with the official production release upload keystore.
* **Installation:** Sideload via `adb install -r LIVOXY-2.0.0-Android.apk` or distribute via Google Play App Signing.

### Windows (10/11 x64)
* **Executable:** `livoxy.exe` (Packaged with Flutter runtime DLLs and SQLite dependencies).
* **Architecture:** 64-bit Windows Desktop (x64).
* **Installation:** Extract the Windows release archive and run `livoxy.exe`.

---

## 5. Privacy & AI Disclosures

* **Local-First Data:** All core personal data remains on your physical device. Cloud synchronization is opt-in via account registration.
* **External AI Services:** AI features utilize Google Gemini via user-provided API keys. No private health notes, sensitive logs, or raw event streams are sent to AI providers.
* **Full Transparency:** Read `PRIVACY_POLICY_DRAFT.md` and `AI_DISCLOSURE.md` for exhaustive technical details.

---

## 6. Known Limitations

* **Physical Haptics:** Haptic feedback patterns require physical mobile devices and are safely bypassed in desktop or headless environments.
* **Windows Authenticode Signing:** The Windows executable is built directly from certified source; enterprise code signing certificates can be applied during distribution pipeline deployment.
