---
name: 04-firebase-architecture
description: Optimizes Firestore schemas, Cloud Functions v2, and offline resilience for 30+ simultaneous classroom logins.
---
- Design composite indexes and bounded queries so whole-class logins (30+ pupils) never trigger quota spikes or UI lag.
- Keep `@google/genai` calls server-side in 2nd-Gen Cloud Functions using Firebase Secrets (`GEMINI_API_KEY`) and `thinkingLevel: "LOW"`.
- Queue pupil RAG check-ins locally during brief Wi-Fi drops and sync cleanly when reconnected.
