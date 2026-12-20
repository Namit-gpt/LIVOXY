# Privacy Policy (Draft) — LIVOXY 2.0

**Effective Date:** [Date - REQUIRES HUMAN / LEGAL VERIFICATION]  
**Product:** LIVOXY Personal Operating System (`com.livoxy.app`)  
**Version:** `2.0.0`  
**Status:** **REQUIRES HUMAN / LEGAL VERIFICATION — NOT FINAL LEGAL COUNSEL**  

---

## 1. Introduction

LIVOXY ("the Application", "we", "us") is designed with a **privacy-first, local-first** architecture. This Privacy Policy discloses how data is handled, stored, processed, and transmitted when you use the LIVOXY Personal Operating System.

---

## 2. Information Stored Locally on Your Device

By default, LIVOXY operates entirely on your device without transmitting data to external servers:
* **Productivity Data:** Tasks, habits, goals, milestones, notes, and completion statuses.
* **Health & Wellness Data:** Workout logs (exercises, sets, reps, weight, RPE), hydration records, and mood check-in summaries.
* **Educational Data:** Subject titles and study session durations.
* **System Event Ledger:** Internal append-only event logs (`universal_events`) recording state transitions.
* **Storage Technologies:** Data is stored in a local SQLite database on your device filesystem. Sensitive secrets (such as user-provided API keys) are stored in device-native secure hardware storage (`flutter_secure_storage` / Keychain / Keystore).

---

## 3. Cloud Synchronization (Optional / Opt-In)

If you choose to create an authenticated account:
* **Account Credentials:** Email address and encrypted authentication tokens managed through Supabase.
* **Synchronized Entities:** Your tasks, habits, goals, progression XP, and universal domain events are synchronized with your authenticated cloud partition.
* **Tenant Isolation:** All cloud tables enforce row-level security (`accountId`); no user can view or mutate another user's records.
* **Guest Mode:** If you use LIVOXY in Guest Mode, 100% of your data remains strictly on your local device.

---

## 4. Artificial Intelligence & Third-Party LLM Processing

LIVOXY includes an intelligent assistant powered by Google Gemini:
* **Bring-Your-Own-Key (BYOK):** Users provide their own personal Gemini API key. Keys are stored locally in secure hardware storage and never transmitted to LIVOXY servers.
* **Context Minimization:** Only a compact, bounded summary ($\le 450$ words) of non-sensitive active tasks and recent focus areas is transmitted to the AI provider.
* **Privacy Boundary Enforcement:** Records marked with privacy levels `neverAi` or `privateSensitive` (such as sensitive notes, health check-ins, or private tasks) are strictly filtered out and never transmitted to external AI endpoints.
* **Non-Authoritative:** AI responses are advisory-only and cannot mutate your database without your explicit consent.

---

## 5. Analytics, Tracking & Advertising

* **No Advertising:** LIVOXY contains zero advertising SDKs.
* **No Third-Party Trackers:** LIVOXY does not bundle Google Analytics, Firebase Analytics, Meta SDK, or commercial tracking brokers.
* **Diagnostics:** System diagnostics and execution logs remain on the local device.

---

## 6. User Data Control & Deletion

* **Local Deletion:** You may clear local database storage at any time via application settings or operating system app management.
* **Account Deletion:** Authenticated users may request account deletion, triggering immediate session invalidation and remote record purging.
* **API Key Revocation:** You can delete your stored Gemini API key at any time directly from the settings screen.

---

## 7. Legal Notice & Review Requirement

> [!CAUTION]
> This document is an engineering disclosure based solely on the technical implementation of LIVOXY 2.0. It does not constitute formal legal counsel. Formal review by qualified privacy counsel is required prior to commercial publication in specific regulatory jurisdictions (e.g., GDPR, CCPA, COPPA).
