# Artificial Intelligence & External Services Disclosure — LIVOXY 2.0

**Product:** LIVOXY Personal Operating System  
**Version:** `2.0.0`  
**Date:** September 9, 2026  

---

## 1. Third-Party AI Provider & Architecture

LIVOXY 2.0 incorporates generative artificial intelligence to deliver conversational productivity guidance, task analysis, and contextual insights:

* **AI Provider:** Google Gemini API (Google DeepMind / Google Cloud).
* **Integration SDK:** Official Dart package `google_generative_ai` (`^0.4.7`).
* **Models Configured:**
  * Primary Model: `gemini-3.5-flash`
  * Fallback Models: `gemini-3.5-flash-lite`, `gemini-2.5-flash`
* **Affiliation Disclaimer:** Google LLC and Google Gemini are independent entities. LIVOXY is an independent application and is not sponsored, endorsed, or affiliated with Google LLC.

---

## 2. Bring-Your-Own-Key (BYOK) Security Model

* **Zero Central API Key:** LIVOXY does not route user prompts through a shared proxy or developer-managed API key.
* **Hardware-Backed Keystore:** Users input their personal Gemini API key directly into application settings. The key is persisted using `flutter_secure_storage` (Android Keystore / Windows DPAPI / iOS Keychain).
* **Key Revocation:** The API key can be cleared by the user at any time with a single tap, immediately preventing any further external network communication with AI endpoints.

---

## 3. Privacy Boundaries & Context Minimization

* **Context Minimization Budget:** Context synthesized for LLM prompts is strictly capped at $\le 450$ words (`ContextMinimizer`).
* **Strict Privacy Tagging:**
  * Items marked `neverAi` or `privateSensitive` are excluded at the SQL extraction layer.
  * Private habit notes, health logs, journal entries, and raw event ledgers are NEVER transmitted to external AI endpoints.
* **Ephemeral Prompts:** Prompts are sent solely to generate on-demand responses; no prompt history is persisted by LIVOXY on external servers.

---

## 4. Non-Authoritative AI & Graceful Degradation

* **Advisory Only:** The AI assistant has zero direct database write permissions. AI-suggested actions (e.g., creating a task or adjusting a goal) are formatted as structured preview proposals requiring explicit user confirmation before commitment.
* **Graceful Degradation:** Core personal operating system features (Tasks, Habits, Workouts, Goals, Local Capacity Planning, Progression XP) operate with 100% functionality if:
  * No Gemini API key is provided
  * Network connectivity is unavailable
  * The AI provider rate-limits or returns an error
