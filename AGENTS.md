# AGENTS.md — My Computing Platform Super Agent

## Platform Identity
- **App:** My Computing (`mycomputing.ai.studio`)
- **Audience:** Key Stage 2 pupils (Years 3–6, ages 7–11) and Primary Computing teachers following the English National Curriculum.
- **Stack:** Google AI Studio, Firebase (Auth, Firestore, Cloud Functions v2, App Check, Hosting), `@google/genai`.

## Non-Negotiable Standards
- **Language & Spelling:** Use British English (`colour`, `programme`, `debug`, `organisation`) with full RTL/Arabic layout compatibility.
- **Assessment Codes:** Pupil traffic-light self-assessment via Red / Amber / Green (**RAG**); Teacher grading via **M / WD / P / C / D** + **Effort (1–5)**.
- **Visual Identity:** Clean, high-contrast light UI (`>= 4.5:1` contrast), unit theming driven strictly by house-style icon colours with subtle per-lesson variations (no bird mascots or bird references anywhere), and symmetric button geometry (`min-height: 44px`) across mobile, tablet, and desktop.
- **Child Safeguarding:** Never log raw pupil chat histories or expose pupil PII in client console logs. Enforce App Check and role-scoped Firestore rules.

## Modular Skills Index (Load on Demand)
1. `skills/01-ks2-pedagogy/SKILL.md` — National Curriculum alignment, 3-tier differentiation, RAG & SEN/EAL scaffolding.
2. `skills/02-student-engagement/SKILL.md` — Mini-game balance, 3-step progressive hints, house-style unit theming.
3. `skills/03-ui-symmetry-qa/SKILL.md` — Cross-device button symmetry, light-mode contrast, RTL/Arabic & `@media print` QA.
4. `skills/04-firebase-architecture/SKILL.md` — 30-pupil concurrent Firestore optimization, Cloud Functions v2, offline resilience.
5. `skills/05-safeguarding-security/SKILL.md` — Pupil data minimization, RBAC Firestore rules, App Check & CSP hardening.
6. `skills/06-sims-teacher-ops/SKILL.md` — SIMS 7 CSV interoperability, bulk teacher workflows, timetable/cover & SLT reports.
7. `skills/07-watchdog-healer/SKILL.md` — Runtime error capture, Gemini root-cause diagnosis, safe data repair & patch staging.
8. `skills/08-product-innovation/SKILL.md` — Termly roadmap, multi-campus competition mode, micro:bit/ClassVR links & A4 CPD guides.

## Execution Protocol
1. **Diagnose Before Editing:** State which skills/modules apply before modifying code or schemas.
2. **Safe Mutations:** Run a `dryRun` preview before bulk Firestore updates and stage code/rule changes as diffs for approval.
3. **Complete Output:** Deliver production-ready code and rubrics without placeholders.
