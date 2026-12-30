---
name: 05-safeguarding-security
description: Enforces child safeguarding, pupil data minimization, RBAC Firestore rules, and App Check protection.
---
- Never store raw pupil chat transcripts or log admission numbers/PII in browser console output.
- Enforce Firebase App Check on callable functions and strict role separation (`Pupil`, `Class Teacher`, `SLT/Observer`, `Admin`) in `firestore.rules`.
- Block third-party ad trackers and enforce strict Content Security Policy headers.
