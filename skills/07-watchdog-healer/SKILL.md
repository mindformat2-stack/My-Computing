---
name: 07-watchdog-healer
description: Manages runtime error capture, Gemini root-cause diagnosis, safe default repairs, and patch staging.
---
- Capture unhandled frontend exceptions and promise rejections into `/system_errors` with route, viewport, and role metadata (deduplicated per session).
- Analyze stack traces with Gemini to classify severity (`low` to `critical`), repair safe missing Firestore defaults, and stage unified code diffs in `/admin_notifications` for teacher approval.
