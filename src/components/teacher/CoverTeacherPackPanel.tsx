import { BriefcaseMedical, CheckCircle2, Printer, ShieldAlert, Users, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAfLDatabase } from '../../services/dataService';
import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import {
  buildCoverTeacherPackHtml,
  getSendShortBadge,
  SEND_STRATEGY_CATALOG,
} from '../../utils/finalEightFeaturesEngine';
import { printHtmlDocument } from '../../utils/printHelper';
import { PrismSelect } from '../shared/PrismSelect';

interface CoverTeacherPackPanelProps {
  initialClassName?: string;
}

export function CoverTeacherPackPanel({ initialClassName }: CoverTeacherPackPanelProps) {
  const db = useAfLDatabase();

  const allClasses = useMemo(() => {
    const set = new Set<string>();
    db.classStates.forEach((c) => set.add(c.className));
    getVisibleSchoolStudents(db.students).forEach((s) => set.add(s.className));
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [db.classStates, db.students]);

  const [selectedClass, setSelectedClass] = useState<string>(
    initialClassName && allClasses.includes(initialClassName)
      ? initialClassName
      : allClasses[0] ?? ''
  );

  const effectiveClass = allClasses.includes(selectedClass) ? selectedClass : allClasses[0] ?? '';

  const preview = useMemo(() => {
    if (!effectiveClass) return null;
    const classState = db.classStates.find((c) => c.className === effectiveClass);
    const activeUnit = db.units.find((u) => u.id === classState?.activeUnitId);
    const activeLesson = db.lessons.find((l) => l.id === classState?.activeLessonId);
    const pupils = getVisibleSchoolStudents(db.students)
      .filter((s) => s.className === effectiveClass)
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
    const seats = db.settings.schedule.labSeatingPlans?.[effectiveClass] ?? [];
    const assignedCount = seats.filter((c) => Boolean(c && c.trim())).length;
    const passports = db.settings.schedule.sendPassports ?? {};
    const sendPupils = pupils
      .filter((p) => Boolean(passports[p.code]))
      .map((p) => ({ student: p, passport: passports[p.code] }));
    const openPcFaults = new Set([
      ...Object.keys(db.settings.schedule.labPcFaults ?? {}).map(Number),
      ...(db.settings.schedule.itHelpdeskTickets ?? [])
        .filter((t) => t.status !== 'resolved' && t.pcNumber)
        .map((t) => t.pcNumber!),
    ]);
    return {
      classState,
      activeUnit,
      activeLesson,
      pupils,
      assignedCount,
      sendPupils,
      openFaultCount: openPcFaults.size,
    };
  }, [db, effectiveClass]);

  const handlePrintCoverPack = () => {
    if (!effectiveClass) return;
    const html = buildCoverTeacherPackHtml(db, effectiveClass);
    printHtmlDocument({
      title: `Class ${effectiveClass} — Supply & Cover Teacher Emergency Pack`,
      subtitle: `${preview?.activeUnit?.title ?? 'KS2 Computing'} · ${preview?.activeLesson ? `Lesson ${preview.activeLesson.lessonNumber}: ${preview.activeLesson.title}` : 'Live Cover Pack'}`,
      documentType: 'Supply / Cover Emergency Lesson Pack',
      bodyHtml: html,
      landscape: false,
    });
  };

  return (
    <section className="studio-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#2554D4]">
            <BriefcaseMedical className="h-4 w-4" />
            <span>1-Click Emergency Cover Operations</span>
          </div>
          <h3 className="font-display text-lg font-extrabold text-[#111827]">
            Supply / Cover Teacher Emergency Lesson Pack
          </h3>
          <p className="text-xs text-[#475467]">
            Instantly compiles a ready-to-teach A4 pack with the active lesson steps, 25-PC seating map, staff-only SEND adjustments, pupil code strip, early-finisher fallback, and handover log.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PrismSelect
            aria-label="Select class for Cover Pack"
            value={effectiveClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#111827]"
          >
            {allClasses.map((c) => (
              <option key={c} value={c}>
                Class {c}
              </option>
            ))}
          </PrismSelect>
          <button
            type="button"
            onClick={handlePrintCoverPack}
            disabled={!effectiveClass}
            className="studio-btn-primary h-9 px-4 text-xs whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save Cover Pack PDF
          </button>
        </div>
      </div>

      {preview ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 bg-[#F7F6F2] p-3">
              <div className="text-[10px] font-mono font-bold uppercase text-slate-500">
                Active Pupils
              </div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-lg font-extrabold text-[#111827] tabular-nums">
                <Users className="h-4 w-4 text-[#2554D4]" />
                {preview.pupils.length}
              </div>
              <div className="text-[11px] text-slate-500">
                {preview.assignedCount}/25 PCs assigned
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F7F6F2] p-3">
              <div className="text-[10px] font-mono font-bold uppercase text-slate-500">
                SEND / EAL Cues
              </div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-lg font-extrabold text-amber-800 tabular-nums">
                <ShieldAlert className="h-4 w-4 text-amber-600" />
                {preview.sendPupils.length}
              </div>
              <div className="text-[11px] text-slate-500">Included on handover sheet</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F7F6F2] p-3">
              <div className="text-[10px] font-mono font-bold uppercase text-slate-500">
                PC Fault Warnings
              </div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-lg font-extrabold text-[#111827] tabular-nums">
                <Wrench className="h-4 w-4 text-amber-600" />
                {preview.openFaultCount}
              </div>
              <div className="text-[11px] text-slate-500">Flagged on printed lab map</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F7F6F2] p-3">
              <div className="text-[10px] font-mono font-bold uppercase text-slate-500">
                Current Lesson
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs font-extrabold text-[#0F8B6D] truncate">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {preview.activeLesson
                    ? `L${preview.activeLesson.lessonNumber}: ${preview.activeLesson.title}`
                    : 'Not assigned yet'}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {preview.activeUnit?.title ?? 'Select active unit in Planning'}
              </div>
            </div>
          </div>

          {preview.sendPupils.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50/75 p-3.5 space-y-2">
              <p className="text-xs font-extrabold text-amber-950">
                Included Staff-Only Classroom Adjustments ({preview.sendPupils.length})
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {preview.sendPupils.map(({ student, passport }) => (
                  <div
                    key={student.code}
                    className="rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#111827]">{student.displayName}</span>
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-amber-900">
                        {getSendShortBadge(passport.category)} · {passport.category}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">
                      {passport.strategies
                        .map((k) => SEND_STRATEGY_CATALOG.find((c) => c.key === k)?.shortTag ?? k)
                        .join(' · ')}
                      {passport.keyAdjustmentNote ? ` — ${passport.keyAdjustmentNote}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-[#F7F6F2] p-6 text-center text-xs text-slate-500">
          Add classes in the Students tab to generate a Supply / Cover Teacher Pack.
        </div>
      )}
    </section>
  );
}
