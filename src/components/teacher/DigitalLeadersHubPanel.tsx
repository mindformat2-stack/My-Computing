import {
  Award,
  CheckCircle2,
  ClipboardList,
  Plus,
  Printer,
  Shield,
  Sparkles,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Student } from '../../types/afl';
import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import { buildDigitalLeaderLanyardHtml } from '../../utils/ks2ExcellenceEngine';
import { printHtmlDocument } from '../../utils/printHelper';
import { PrismSelect } from '../shared/PrismSelect';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';

interface DigitalLeadersHubPanelProps {
  actorName?: string;
}

const LEADER_ROLES = [
  'Digital Leader',
  'E-Safety Champion',
  'Scratch Peer Mentor',
  'Lab Hardware Steward',
  'micro:bit Assistant',
];

export function DigitalLeadersHubPanel({
  actorName = 'Computing Lead',
}: DigitalLeadersHubPanelProps) {
  const db = useAfLDatabase();
  const visibleStudents = useMemo(
    () =>
      getVisibleSchoolStudents(db.students).sort(
        (a, b) => a.className.localeCompare(b.className) || a.displayName.localeCompare(b.displayName)
      ),
    [db.students]
  );

  const records = db.settings.schedule.digitalLeaders ?? [];
  const leaders = useMemo(
    () => records.filter((r) => r.kind === 'leader' && r.active !== false),
    [records]
  );
  const missions = useMemo(() => records.filter((r) => r.kind === 'mission'), [records]);

  const [selectedStudentCode, setSelectedStudentCode] = useState<string>(
    visibleStudents[0]?.code ?? ''
  );
  const [roleTitle, setRoleTitle] = useState<string>(LEADER_ROLES[0]);

  const [missionTitle, setMissionTitle] = useState('');
  const [missionDesc, setMissionDesc] = useState('');
  const [missionPoints, setMissionPoints] = useState('15');

  const handleAppoint = () => {
    const st =
      visibleStudents.find((s) => s.code === selectedStudentCode) ?? visibleStudents[0];
    if (!st) return;
    dataService.appointDigitalLeader({
      studentCode: st.code,
      studentName: st.displayName,
      className: st.className,
      yearGroup: st.yearGroup,
      roleTitle,
      appointedBy: actorName,
    });
  };

  const handleAddMission = () => {
    if (!missionTitle.trim()) return;
    dataService.createDigitalLeaderMission({
      missionTitle,
      missionDescription:
        missionDesc.trim() || 'Support classmates safely and report back to your Computing teacher.',
      pointsReward: Number(missionPoints) || 15,
    });
    setMissionTitle('');
    setMissionDesc('');
  };

  const handlePrintBadges = () => {
    if (leaders.length === 0) return;
    printHtmlDocument({
      title: 'KS2 Digital Leaders & Computing Ambassadors — Printable Lanyard Badges',
      subtitle: `${SCHOOL_INFO.schoolName} · Official Pupil Digital Leadership Team (${leaders.length} Ambassadors)`,
      documentType: 'Digital Leader Badges',
      bodyHtml: buildDigitalLeaderLanyardHtml(records),
      landscape: false,
    });
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200">
            <Award className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-base font-extrabold text-slate-900">
              Pupil Digital Leaders &amp; Computing Ambassadors Hub
            </h3>
            <p className="text-xs text-slate-600">
              Appoint class Digital Leaders, assign weekly lab &amp; e-safety missions, and print official ambassador lanyard badges.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={leaders.length === 0}
          onClick={handlePrintBadges}
          className="studio-btn-secondary min-h-[40px] px-3.5 text-xs disabled:opacity-50"
        >
          <Printer className="h-3.5 w-3.5" />
          Print Lanyard Badges ({leaders.length})
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Appoint & Manage Digital Leaders */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
            <UserPlus className="h-4 w-4 text-indigo-600" />
            Appoint Computing Ambassador
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <PrismSelect
              value={selectedStudentCode}
              onChange={(e) => setSelectedStudentCode(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
            >
              {visibleStudents.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.className} · {s.displayName}
                </option>
              ))}
            </PrismSelect>
            <PrismSelect
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
            >
              {LEADER_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </PrismSelect>
          </div>
          <button
            type="button"
            onClick={handleAppoint}
            className="studio-btn-primary w-full min-h-[38px] text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Appoint Digital Leader
          </button>

          {leaders.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-3">
              No Digital Leaders appointed yet. Select a pupil above to award their ambassador badge.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {leaders.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-extrabold text-slate-900">{l.studentName}</p>
                    <p className="text-xs text-indigo-700 font-semibold">
                      {l.className} · {l.roleTitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => dataService.removeDigitalLeaderRecord(l.id)}
                    aria-label={`Remove Digital Leader ${l.studentName}`}
                    className="text-slate-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Weekly Ambassador Missions */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
            <ClipboardList className="h-4 w-4 text-emerald-600" />
            Weekly Ambassador Missions ({missions.filter((m) => m.status !== 'completed').length} Open)
          </div>
          <div className="space-y-2">
            <input aria-label="Mission title (e.g. Check Row 1–5 headsets & mice before break)"
              type="text"
              value={missionTitle}
              onChange={(e) => setMissionTitle(e.target.value)}
              placeholder="Mission title (e.g. Check Row 1–5 headsets & mice before break)"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
            />
            <div className="flex gap-2">
              <input aria-label="Short instructions for Digital Leaders"
                type="text"
                value={missionDesc}
                onChange={(e) => setMissionDesc(e.target.value)}
                placeholder="Short instructions for Digital Leaders..."
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
              <input
                type="number"
                min={5}
                max={50}
                value={missionPoints}
                onChange={(e) => setMissionPoints(e.target.value)}
                aria-label="Mission points reward"
                className="w-20 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-bold text-center tabular-nums"
              />
            </div>
            <button
              type="button"
              onClick={handleAddMission}
              className="studio-btn-primary w-full min-h-[38px] text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Post Weekly Mission
            </button>
          </div>

          {missions.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-3">
              No missions posted yet. Create a lab stewardship or Safer Internet mission above.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {missions.map((m) => {
                const done = m.status === 'completed';
                return (
                  <div
                    key={m.id}
                    className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 text-xs ${
                      done
                        ? 'border-emerald-200 bg-emerald-50/70'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => dataService.toggleDigitalLeaderMissionStatus(m.id)}
                      className="text-left flex items-start gap-2 flex-1"
                    >
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 mt-0.5 ${
                          done ? 'text-emerald-600' : 'text-slate-300'
                        }`}
                      />
                      <div>
                        <p
                          className={`font-extrabold ${
                            done ? 'line-through text-slate-500' : 'text-slate-900'
                          }`}
                        >
                          {m.missionTitle}
                        </p>
                        <p className="text-xs text-slate-600">{m.missionDescription}</p>
                        <span className="text-xs font-bold text-indigo-700">
                          +{m.pointsReward ?? 15} House Pts
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => dataService.removeDigitalLeaderRecord(m.id)}
                      aria-label={`Delete mission ${m.missionTitle}`}
                      className="text-slate-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * Compact celebratory banner displayed on an appointed Pupil Digital Leader's Home dashboard.
 */
export function PupilDigitalLeaderBanner({ student }: { student: Student }) {
  const db = useAfLDatabase();
  const records = db.settings.schedule.digitalLeaders ?? [];
  const appointment = records.find(
    (r) => r.kind === 'leader' && r.active !== false && r.studentCode === student.code
  );
  if (!appointment) return null;

  const openMissions = records.filter((r) => r.kind === 'mission' && r.status !== 'completed');

  return (
    <section className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Shield className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
              Official Computing Ambassador
            </p>
            <h3 className="font-display text-sm font-extrabold text-slate-900">
              {student.firstName || student.displayName} — {appointment.roleTitle || 'Digital Leader'}
            </h3>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-lg bg-white border border-indigo-200 px-2.5 py-1 text-xs font-extrabold text-indigo-800">
          <Sparkles className="h-3 w-3" />
          {openMissions.length} Active Mission{openMissions.length === 1 ? '' : 's'}
        </span>
      </div>

      {openMissions.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {openMissions.slice(0, 4).map((m) => (
            <div
              key={m.id}
              className="rounded-xl border border-indigo-200/80 bg-white px-3 py-2 text-xs"
            >
              <p className="font-extrabold text-slate-900">{m.missionTitle}</p>
              <p className="text-xs text-slate-600 mt-0.5">{m.missionDescription}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
