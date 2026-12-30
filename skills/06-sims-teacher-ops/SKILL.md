---
name: 06-sims-teacher-ops
description: Standardizes SIMS 7 CSV exports, bulk class actions, timetable/cover notes, and SLT/parent reports.
---
- Format CSV exports with exact SIMS 7 headers (`AdmissionNumber,PupilName,Class,Unit,RAG,MasteryGrade,Effort`) and proper quote escaping.
- Require `dryRun` previews before bulk-updating class unlocks, house themes, or support groups.
- Flag any objective where >25% of pupils mark **Red** or >40% mark **Red + Amber**, generating a 10-minute unplugged recap plan and SLT summary.
