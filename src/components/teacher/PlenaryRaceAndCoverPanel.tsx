import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flag,
  Play,
  Printer,
  Send,
  Square,
  Trophy,
  UserX,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { LivePlenaryRace, QuizQuestion, SchoolHouseId } from '../../types/afl';
import { isQuizQuestion } from '../../utils/aflHelpers';
import { shuffleQuestionOptions } from '../../utils/answerShuffle';
import { escapePrintHtml, printHtmlDocument } from '../../utils/printHelper';
import { resolveStudentHouse, SCHOOL_HOUSE_LIST } from '../../utils/profileHelpers';
import { FourStrandBar, HouseStyleIcon, SCHOOL_INFO } from '../shared/SchoolBrandMark';
import { PrismSelect } from '../shared/PrismSelect';

const HOUSES = SCHOOL_HOUSE_LIST.map((h) => ({
  id: h.id,
  label: `${h.name} House`,
  colourName: h.colourName,
  barCls: h.barCls,
  badgeCls: h.softCardCls,
  bannerBgCls: h.bannerBgCls,
  bannerTextCls: h.bannerTextCls,
}));

export function PlenaryRaceAndCoverPanel() {
  const db = useAfLDatabase();
  const race = db.settings.schedule.plenaryRace ?? null;

  const activeUnits = useMemo(() => db.units.filter((u) => !u.isArchived), [db.units]);
  const [raceUnitId, setRaceUnitId] = useState<string>(activeUnits[0]?.id ?? '');
  const [raceTargetScope, setRaceTargetScope] = useState<'all' | 'year' | 'class'>('year');
  const effectiveRaceUnitId = useMemo(
    () => (activeUnits.some((u) => u.id === raceUnitId) ? raceUnitId : activeUnits[0]?.id ?? ''),
    [activeUnits, raceUnitId]
  );
  const [coverClassName, setCoverClassName] = useState<string>(db.classStates[0]?.className ?? '');
  const effectiveCoverClassName = useMemo(
    () =>
      db.classStates.some((c) => c.className === coverClassName)
        ? coverClassName
        : db.classStates[0]?.className ?? '',
    [db.classStates, coverClassName]
  );
  const portalOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://mycomputing.ai.studio';
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sentAidKey, setSentAidKey] = useState<string | null>(null);

  // 4-House Computing Cup combines Verified Greens (5 pts each) + Live Plenary Race + Teacher House Bonus
  const houseCupStandings = useMemo(() => {
    const bonuses = db.settings.schedule.houseBonusPoints ?? {};
    const totals: Record<
      SchoolHouseId,
      { cupPoints: number; racePoints: number; bonusPoints: number; verifiedGreens: number }
    > = {
      Bell: {
        cupPoints: 0,
        racePoints: race?.houseScores?.Bell ?? 0,
        bonusPoints: bonuses.Bell ?? 0,
        verifiedGreens: 0,
      },
      Wright: {
        cupPoints: 0,
        racePoints: race?.houseScores?.Wright ?? 0,
        bonusPoints: bonuses.Wright ?? 0,
        verifiedGreens: 0,
      },
      Edison: {
        cupPoints: 0,
        racePoints: race?.houseScores?.Edison ?? 0,
        bonusPoints: bonuses.Edison ?? 0,
        verifiedGreens: 0,
      },
      Curie: {
        cupPoints: 0,
        racePoints: race?.houseScores?.Curie ?? 0,
        bonusPoints: bonuses.Curie ?? 0,
        verifiedGreens: 0,
      },
    };

    const studentHouseByCode = new Map<string, SchoolHouseId>();
    db.students.forEach((s) => {
      studentHouseByCode.set(s.code, resolveStudentHouse(s.profile?.houseTeam, s.code));
    });

    db.assessments.forEach((a) => {
      if (a.verifiedGreen && a.currentRating === 'green') {
        const house = studentHouseByCode.get(a.studentCode) ?? 'Edison';
        totals[house].verifiedGreens += 1;
      }
    });

    (Object.keys(totals) as SchoolHouseId[]).forEach((h) => {
      totals[h].cupPoints =
        totals[h].verifiedGreens * 5 + totals[h].racePoints + totals[h].bonusPoints;
    });

    const maxPoints = Math.max(10, ...Object.values(totals).map((t) => t.cupPoints));
    return { totals, maxPoints };
  }, [db.students, db.assessments, db.settings.schedule.houseBonusPoints, race]);

  const handleLaunchRace = () => {
    const unit = activeUnits.find((u) => u.id === effectiveRaceUnitId) ?? activeUnits[0];
    if (!unit) return;
    const unitLessons = db.lessons
      .filter((l) => l.unitId === unit.id)
      .sort((a, b) => a.lessonNumber - b.lessonNumber);

    const collected: Array<{ prompt: string; options: string[]; correctIndex: number }> = [];
    for (const l of unitLessons) {
      const custom = (db.settings.schedule.customQuestionsByLesson?.[l.id] ?? []).filter((q) => q.active);
      for (const cq of custom) {
        if (collected.length < 3) {
          collected.push({ prompt: cq.prompt, options: cq.options, correctIndex: cq.correctIndex });
        }
      }
      for (const item of l.gameData) {
        if (collected.length < 3 && isQuizQuestion(item)) {
          const q = item as QuizQuestion;
          collected.push({ prompt: q.prompt, options: q.options, correctIndex: q.correctIndex });
        }
      }
    }

    if (collected.length === 0) {
      collected.push({
        prompt: `In ${unit.title}, why do we test our digital work step by step?`,
        options: [
          'To spot bugs early and make sure every instruction works reliably.',
          'Because computers refuse to turn on without 10 tests.',
          'To make the screen brighter.',
          'Testing is never needed in Computing.',
        ],
        correctIndex: 0,
      });
    }

    let lastRaceCorrectIdx: number | undefined;
    const shuffledQuestions = collected.slice(0, 3).map((q) => {
      const shuf = shuffleQuestionOptions(q.options, q.correctIndex, lastRaceCorrectIdx);
      lastRaceCorrectIdx = shuf.correctIndex;
      return {
        prompt: q.prompt,
        options: shuf.options,
        correctIndex: shuf.correctIndex,
      };
    });

    const nextRace: LivePlenaryRace = {
      id: `race_${Date.now()}`,
      title: `${unit.yearGroup} House Plenary Race — ${unit.title}`,
      active: true,
      startedAt: new Date().toISOString(),
      currentQuestionIdx: 0,
      questions: shuffledQuestions,
      houseScores: { Bell: 0, Wright: 0, Edison: 0, Curie: 0 },
      answeredByStudent: {},
      targetScope: raceTargetScope,
      targetYearGroup: raceTargetScope === 'year' ? unit.yearGroup : undefined,
      targetClassName: raceTargetScope === 'class' ? effectiveCoverClassName : undefined,
      questionTimeLimitSec: 30,
    };
    dataService.updatePlenaryRace(() => nextRace);
  };

  const handleAdvanceQuestion = (delta: -1 | 1) => {
    dataService.updatePlenaryRace((curr) => {
      if (!curr) return null;
      const nextIdx = Math.max(0, Math.min(curr.questions.length - 1, curr.currentQuestionIdx + delta));
      return { ...curr, currentQuestionIdx: nextIdx };
    });
  };

  const handleEndRace = () => {
    dataService.updatePlenaryRace((curr) => (curr ? { ...curr, active: false } : null));
  };

  // Sprint 8: Cover Teacher 1-Click Lesson Pack (A4 Print)
  const handlePrintCoverPack = () => {
    const cs = db.classStates.find((c) => c.className === effectiveCoverClassName) ?? db.classStates[0];
    if (!cs) return;
    const unit = db.units.find((u) => u.id === cs.activeUnitId);
    const lesson = db.lessons.find((l) => l.id === cs.activeLessonId);
    const classPupils = db.students.filter((s) => s.active && s.className === cs.className);
    const seating = db.settings.schedule.labSeatingPlans?.[cs.className] ?? [];
    const pcFaults = Object.values(db.settings.schedule.labPcFaults ?? {});

    const seatingList = seating
      .map((code, idx) => {
        if (!code || !code.trim()) return '';
        const pupil = classPupils.find((p) => p.code === code);
        return `PC ${String(idx + 1).padStart(2, '0')}: ${pupil ? pupil.displayName : code}`;
      })
      .filter(Boolean)
      .join(' · ');

    const html = `
      <div style="font-family:Inter,Arial,sans-serif;color:#111827;padding:8px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #2554D4;padding-bottom:10px;margin-bottom:14px;">
          <div>
            <div style="font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#2554D4;">
              ${escapePrintHtml(SCHOOL_INFO.schoolName)} · Cover Teacher 1-Click Lesson Pack
            </div>
            <h1 style="margin:4px 0 0;font-size:20px;">Class ${escapePrintHtml(cs.className)} (${escapePrintHtml(cs.yearGroup)}) — ${escapePrintHtml(unit?.title ?? 'Computing')}</h1>
            <div style="font-size:12px;color:#475467;margin-top:2px;">Lesson ${lesson?.lessonNumber ?? 1}: ${escapePrintHtml(lesson?.title ?? 'Active Lesson')} · Tool: ${escapePrintHtml(unit?.softwareTool ?? 'MyComputing Simulator')}</div>
          </div>
          <div style="text-align:right;font-size:11px;color:#475467;">
            <div><strong>Specialist:</strong> ${escapePrintHtml(SCHOOL_INFO.teacherName)}</div>
            <div><strong>Portal:</strong> ${escapePrintHtml(portalOrigin)}</div>
            <div><strong>Pupils on roll:</strong> ${classPupils.length}</div>
          </div>
        </div>

        <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:12px;margin-bottom:12px;">
          <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#1E3A8A;">Learning Objective &amp; 45-Minute Running Order</div>
          <p style="margin:4px 0 8px;font-size:13px;font-weight:700;">${escapePrintHtml(lesson?.learningObjective ?? 'Complete the active lesson guide, interactive simulator, and AfL check-in.')}</p>
          <ol style="margin:0;padding-left:18px;font-size:12px;line-height:1.55;">
            <li><strong>0–8 min (Log In &amp; Starter):</strong> Pupils scan QR cards or enter codes at <code>${escapePrintHtml(portalOrigin)}</code> and open <em>My Lesson → Slides &amp; Visual Aids</em>.</li>
            <li><strong>8–32 min (Guided Practical / Simulator):</strong> Pupils complete the Lesson Guide steps and built-in zero-install Simulator (zero extra software setup needed!).</li>
            <li><strong>32–42 min (AfL Check-In &amp; Quiz):</strong> Pupils rate their &ldquo;I can…&rdquo; goals (Red/Amber/Green) and complete the Step 2 Prove-Your-Green mini-game.</li>
            <li><strong>42–45 min (Plenary &amp; Lock):</strong> Pupils tap a 1-tap Exit Reflection chip and click <em>Finish &amp; Lock</em> before pushing chairs in.</li>
          </ol>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
          <div style="border:1px solid #CBD5E1;border-radius:10px;padding:10px;">
            <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#0F8B6D;margin-bottom:4px;">Success Criteria (&ldquo;I can…&rdquo;)</div>
            <ul style="margin:0;padding-left:16px;font-size:11.5px;line-height:1.5;">
              ${(lesson?.objectives ?? []).map((o) => `<li>${escapePrintHtml(o.text)}</li>`).join('')}
            </ul>
          </div>
          <div style="border:1px solid #CBD5E1;border-radius:10px;padding:10px;">
            <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#D98A16;margin-bottom:4px;">Key Vocabulary Wall</div>
            <ul style="margin:0;padding-left:16px;font-size:11.5px;line-height:1.5;">
              ${(unit?.wordWall ?? []).slice(0, 5).map((w) => `<li><strong>${escapePrintHtml(w.term)}:</strong> ${escapePrintHtml(w.definition)}</li>`).join('')}
            </ul>
          </div>
        </div>

        <div style="border:1px solid #CBD5E1;border-radius:10px;padding:10px;margin-bottom:10px;">
          <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#334155;margin-bottom:4px;">25-PC Lab Seating &amp; Hardware Notes</div>
          <p style="margin:0;font-size:11px;color:#334155;">${escapePrintHtml(seatingList || 'Standard lab seating — pupils sit at their assigned PC (01–25) or partner share if overflow.')}</p>
          ${
            pcFaults.length > 0
              ? `<p style="margin:6px 0 0;font-size:11px;color:#B91C1C;font-weight:700;">Hardware Faults Flagged: ${pcFaults
                  .map((f) => `PC ${String(f.pcNumber).padStart(2, '0')} (${escapePrintHtml(f.issue)})`)
                  .join(' · ')}</p>`
              : `<p style="margin:6px 0 0;font-size:11px;color:#047857;font-weight:700;">All 25 Lab PCs reported healthy.</p>`
          }
        </div>
      </div>
    `;
    printHtmlDocument({
      title: `Cover Pack — Class ${cs.className}`,
      subtitle: `${SCHOOL_INFO.schoolName} · ${unit?.title ?? 'Computing'}`,
      bodyHtml: html,
    });
  };

  // Sprint 8: Automated Absentee Catch-Up Queue
  const absenteeQueue = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{
      key: string;
      studentCode: string;
      studentName: string;
      className: string;
      yearGroup: string;
      unitId: string;
      unitTitle: string;
      lessonId: string;
      lessonTitle: string;
      lessonNumber: number;
    }> = [];

    db.assessments.forEach((a) => {
      if (!a.absent) return;
      const key = `${a.studentCode}::${a.lessonId}`;
      if (seen.has(key)) return;
      seen.add(key);
      const student = db.students.find((s) => s.code === a.studentCode);
      const lesson = db.lessons.find((l) => l.id === a.lessonId);
      const unit = db.units.find((u) => u.id === a.unitId);
      if (!student || !lesson || !unit) return;
      list.push({
        key,
        studentCode: student.code,
        studentName: student.displayName,
        className: student.className,
        yearGroup: student.yearGroup,
        unitId: unit.id,
        unitTitle: unit.title,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        lessonNumber: lesson.lessonNumber,
      });
    });
    return list;
  }, [db.assessments, db.students, db.lessons, db.units]);

  const handleAssignCatchUpAid = (item: (typeof absenteeQueue)[number]) => {
    const lessonObj = db.lessons.find((l) => l.id === item.lessonId);
    const matchingCard = lessonObj?.teachingAids?.assignableCards?.[0];
    dataService.assignTeachingAid({
      lessonId: item.lessonId,
      aidId: matchingCard?.id ?? `catchup_${item.lessonId}`,
      aidTitle: matchingCard?.title ?? `Catch-Up Guide: Lesson ${item.lessonNumber}`,
      category: matchingCard?.category ?? 'starter-scaffold',
      targetType: 'pupil',
      targetId: item.studentCode,
      className: item.className,
      teacherNote: `Welcome back! Here is a quick 5-minute catch-up card for Lesson ${item.lessonNumber}: ${item.lessonTitle}.`,
    });
    setSentAidKey(item.key);
    window.setTimeout(() => setSentAidKey(null), 3000);
  };

  const handleCopyCatchUpReminder = async (item: (typeof absenteeQueue)[number]) => {
    const text = `Subject: Computing Catch-Up Pack — ${item.studentName} (Class ${item.className})\n\nDear Parent/Carer,\n\nWe missed ${item.studentName} in Computing this week! They can easily catch up on "${item.unitTitle} — Lesson ${item.lessonNumber}: ${item.lessonTitle}" in 10 minutes at home using our zero-install simulator at ${portalOrigin} with their pupil code (${item.studentCode}).\n\nWarm regards,\n${SCHOOL_INFO.teacherName}\nKS2 Computing Specialist — ${SCHOOL_INFO.schoolName}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback ignored safely
    }
    setCopiedId(item.key);
    window.setTimeout(() => setCopiedId(null), 2500);
  };

  return (
    <div className="space-y-5">
      {/* 1. LIVE HOUSE PLENARY RACE + 4-HOUSE COMPUTING CUP */}
      <section className="house-card-yellow bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-start gap-3">
            <HouseStyleIcon id="star-of-week" className="h-10 w-10 mt-0.5" />
            <div>
              <FourStrandBar className="w-24 mb-1.5" heightClass="h-[2.5px]" />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-strand-data-tint border border-strand-data/35 px-2.5 py-0.5 font-mono text-xs font-extrabold uppercase tracking-wider text-strand-data-deep">
                <Trophy className="h-3 w-3 text-strand-data-deep" />
                Live House-Team Plenary Race &amp; 4-House Computing Cup
              </span>
              <h3 className="mt-1 font-display text-lg font-extrabold text-ink-primary">
                Run a 3-Question Timed House Plenary &amp; Track Campus House Cup Points
              </h3>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!race?.active ? (
              <>
                <PrismSelect
                  aria-label="Select unit for Plenary Race"
                  value={effectiveRaceUnitId}
                  onChange={(e) => setRaceUnitId(e.target.value)}
                  className="studio-input py-1.5 px-2.5 text-xs font-bold max-w-[210px]"
                >
                  {activeUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.yearGroup} · {u.title}
                    </option>
                  ))}
                </PrismSelect>
                <PrismSelect
                  aria-label="Select Plenary Race audience scope"
                  value={raceTargetScope}
                  onChange={(e) => setRaceTargetScope(e.target.value as 'all' | 'year' | 'class')}
                  className="studio-input py-1.5 px-2.5 text-xs font-bold"
                >
                  <option value="year">Unit Year Group</option>
                  <option value="class">Class {effectiveCoverClassName || 'Selected'}</option>
                  <option value="all">All KS2</option>
                </PrismSelect>
                <button
                  type="button"
                  onClick={handleLaunchRace}
                  className="studio-btn-primary text-xs px-3.5 py-2"
                >
                  <Play className="h-3.5 w-3.5" />
                  Launch 3-Question House Plenary Race
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={race.currentQuestionIdx === 0}
                  onClick={() => handleAdvanceQuestion(-1)}
                  className="studio-btn-secondary text-xs px-2.5 py-1.5 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev Q
                </button>
                <button
                  type="button"
                  disabled={race.currentQuestionIdx >= race.questions.length - 1}
                  onClick={() => handleAdvanceQuestion(1)}
                  className="studio-btn-primary text-xs px-3 py-1.5 disabled:opacity-40"
                >
                  Next Question
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleEndRace}
                  className="inline-flex items-center gap-1 rounded-xl bg-strand-media px-3 py-1.5 text-xs font-extrabold text-white hover:bg-strand-media-deep"
                >
                  <Square className="h-3 w-3 fill-current" />
                  End Race
                </button>
              </>
            )}
          </div>
        </div>

        {/* Active Race Question Preview */}
        {race?.active && race.questions[race.currentQuestionIdx] && (
          <div className="rounded-xl border-2 border-strand-systems bg-strand-systems-tint/60 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-black uppercase text-strand-systems">
              <span>
                <Flag className="inline h-3.5 w-3.5 mr-1" />
                Live on Pupil Screens · Question {race.currentQuestionIdx + 1} of {race.questions.length}
              </span>
              <span className="font-mono">
                {Object.keys(race.answeredByStudent).length} pupil response(s)
              </span>
            </div>
            <p className="font-display text-sm font-extrabold text-ink-primary">
              {race.questions[race.currentQuestionIdx].prompt}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
              {race.questions[race.currentQuestionIdx].options.map((opt, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
                    idx === race.questions[race.currentQuestionIdx].correctIndex
                      ? 'border-strand-programming bg-strand-programming-tint text-strand-programming-deep'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  <strong className="font-mono mr-1">{String.fromCharCode(65 + idx)}.</strong>
                  {opt}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4-House Computing Cup Standings */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {HOUSES.map((house) => {
            const st = houseCupStandings.totals[house.id];
            const pct = Math.min(100, Math.round((st.cupPoints / houseCupStandings.maxPoints) * 100));
            return (
              <div
                key={house.id}
                className={`rounded-xl border p-3 space-y-2 ${house.badgeCls}`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-extrabold">{house.label}</span>
                  <span className="font-mono text-sm font-black">{st.cupPoints} pts</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/80">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${house.barCls}`}
                    style={{ width: `${Math.max(8, pct)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs font-bold opacity-85">
                  <span>{st.verifiedGreens} Verified Greens</span>
                  <span>+{st.racePoints} Race pts</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. COVER TEACHER 1-CLICK LESSON PACK + AUTOMATED ABSENTEE CATCH-UP QUEUE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 house-card-blue bg-white p-5 space-y-3">
          <div className="flex items-start gap-3">
            <HouseStyleIcon id="bulk-printer" className="h-9 w-9 mt-0.5" />
            <div>
              <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-systems">
                Emergency Cover Support
              </span>
              <h3 className="font-display text-base font-extrabold text-ink-primary">
                Cover Teacher 1-Click Lesson Pack (A4)
              </h3>
              <p className="text-xs text-ink-secondary">
                Print a complete 1-page supply-teacher sheet with lesson objectives, 45-minute timing, vocabulary, 25-PC seating &amp; hardware alerts.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <PrismSelect
              aria-label="Select class for Cover Pack"
              value={effectiveCoverClassName}
              onChange={(e) => setCoverClassName(e.target.value)}
              className="studio-input flex-1 py-2 px-3 text-xs font-bold"
            >
              {db.classStates.map((c) => (
                <option key={c.className} value={c.className}>
                  Class {c.className} ({c.yearGroup})
                </option>
              ))}
            </PrismSelect>
            <button
              type="button"
              onClick={handlePrintCoverPack}
              className="studio-btn-primary text-xs px-3.5 py-2 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Cover Pack (A4)
            </button>
          </div>
        </section>

        <section className="lg:col-span-7 house-card-green bg-white p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-3">
              <HouseStyleIcon id="revision-hub" className="h-9 w-9 mt-0.5" />
              <div>
                <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-programming">
                  Automated Catch-Up Workflow
                </span>
                <h3 className="font-display text-base font-extrabold text-ink-primary flex items-center gap-1.5">
                  <UserX className="h-4 w-4 text-strand-programming" />
                  Absentee Catch-Up Queue ({absenteeQueue.length})
                </h3>
              </div>
            </div>
          </div>

          {absenteeQueue.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-xs text-slate-600">
              No absent pupils queued right now. Whenever you mark a pupil <strong>Absent</strong> in the Live Heatmap, they appear here automatically with 1-click Catch-Up Aid &amp; Outlook/ClassDojo reminders!
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {absenteeQueue.map((item) => (
                <div
                  key={item.key}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-extrabold text-slate-900">
                      {item.studentName}{' '}
                      <span className="font-mono text-xs text-slate-500">({item.className})</span>
                    </div>
                    <div className="text-xs text-slate-600 truncate">
                      Missed L{item.lessonNumber}: {item.lessonTitle}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleAssignCatchUpAid(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100"
                    >
                      {sentAidKey === item.key ? (
                        <>
                          <Check className="h-3 w-3" /> Assigned
                        </>
                      ) : (
                        <>
                          <Send className="h-3 w-3" /> Catch-Up Aid
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyCatchUpReminder(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      {copiedId === item.key ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy Outlook Note
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
