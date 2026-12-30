import {
  Camera,
  CheckCircle2,
  History,
  Search,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { LongitudinalYearSnapshot, YearGroup } from '../../types/afl';

interface LongitudinalProgressionPanelProps {
  teacherName: string;
}

const YEAR_ORDER: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

export function LongitudinalProgressionPanel({ teacherName }: LongitudinalProgressionPanelProps) {
  const db = useAfLDatabase();
  const [notice, setNotice] = useState<string | null>(null);
  const [pupilSearch, setPupilSearch] = useState('');

  const snapshots = useMemo(
    () =>
      [...(db.settings.schedule.longitudinalSnapshots ?? [])].sort((a, b) =>
        a.academicYear.localeCompare(b.academicYear)
      ),
    [db.settings.schedule.longitudinalSnapshots]
  );

  // Build a live preview snapshot for the current academic year so charts always show real Year 3 -> Year 6 bars
  const liveCurrentMetrics = useMemo(() => {
    return YEAR_ORDER.map((yg) => {
      const students = db.students.filter((s) => s.active && s.yearGroup === yg);
      const codes = new Set(students.map((s) => s.code));
      const assessments = db.assessments.filter((a) => codes.has(a.studentCode) && !a.absent && a.currentRating);
      const greens = assessments.filter((a) => a.currentRating === 'green').length;
      const greenPct = assessments.length > 0 ? Math.round((greens / assessments.length) * 100) : 0;

      let expectedCount = 0;
      let gdCount = 0;
      let assessedCount = 0;
      for (const s of students) {
        const sAssess = assessments.filter((a) => a.studentCode === s.code);
        if (sAssess.length === 0) continue;
        assessedCount += 1;
        const pct = Math.round((sAssess.filter((a) => a.currentRating === 'green').length / sAssess.length) * 100);
        if (pct >= 55) expectedCount += 1;
        if (pct >= 80) gdCount += 1;
      }

      const expectedPlusPct = assessedCount > 0 ? Math.round((expectedCount / assessedCount) * 100) : 0;
      const greaterDepthPct = assessedCount > 0 ? Math.round((gdCount / assessedCount) * 100) : 0;

      // 3 DfE Pillars (CS, IT, DL)
      const pillarScore = (pillar: 'CS' | 'IT' | 'DL') => {
        const unitIds = new Set(
          db.units
            .filter((u) => u.yearGroup === yg && (pillar === 'CS' ? u.strand === 'programming' || u.strand === 'systems' : pillar === 'IT' ? u.strand === 'media' || u.strand === 'data' : u.strand === 'systems'))
            .map((u) => u.id)
        );
        const rel = assessments.filter((a) => unitIds.has(a.unitId));
        if (rel.length === 0) return greenPct;
        return Math.round((rel.filter((a) => a.currentRating === 'green').length / rel.length) * 100);
      };

      return {
        yearGroup: yg,
        pupilCount: students.length,
        expectedPlusPct,
        greaterDepthPct,
        csPct: pillarScore('CS'),
        itPct: pillarScore('IT'),
        dlPct: pillarScore('DL'),
      };
    });
  }, [db.students, db.assessments, db.units]);

  const handleCaptureSnapshot = () => {
    const snap = dataService.captureLongitudinalSnapshot('2026–2027');
    const pupilCount = Object.keys(snap.pupilHistory).length;
    setNotice(
      `Captured longitudinal archive snapshot for ${snap.academicYear} (${pupilCount} pupils) by ${teacherName}.`
    );
    window.setTimeout(() => setNotice(null), 4000);
  };

  // Multi-year individual pupil trajectory lookup across all saved snapshots
  const pupilTrajectories = useMemo(() => {
    const q = pupilSearch.trim().toLowerCase();
    const studentNameMap = new Map(db.students.map((s) => [s.code, s.displayName]));
    const map = new Map<
      string,
      {
        studentCode: string;
        displayName: string;
        points: Array<{ yearLabel: string; yearGroup: YearGroup; meanMarkOutOf25: number | null; greenPct: number }>;
      }
    >();
    for (const snap of snapshots) {
      for (const [studentCode, rec] of Object.entries(snap.pupilHistory)) {
        const displayName = studentNameMap.get(studentCode) || studentCode;
        if (
          q &&
          !displayName.toLowerCase().includes(q) &&
          !studentCode.toLowerCase().includes(q)
        ) {
          continue;
        }
        const entry = map.get(studentCode) ?? {
          studentCode,
          displayName,
          points: [],
        };
        entry.points.push({
          yearLabel: snap.academicYear,
          yearGroup: rec.yearGroup,
          meanMarkOutOf25: rec.termAverageOutOf25,
          greenPct: rec.greenPct,
        });
        map.set(studentCode, entry);
      }
    }
    return Array.from(map.values()).slice(0, 12);
  }, [snapshots, pupilSearch, db.students]);

  const renderSnapshotComparisonRow = (snap: LongitudinalYearSnapshot) => {
    const archivedCount = Object.keys(snap.pupilHistory).length;
    return (
      <div
        key={`${snap.academicYear}-${snap.capturedAt}`}
        className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-display text-sm font-extrabold text-ink-primary">
              Academic Year {snap.academicYear}
            </span>
            <span className="ml-2 text-xs text-slate-500">
              Captured {new Date(snap.capturedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
          </div>
          <span className="rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 text-xs font-bold text-strand-systems-deep">
            {archivedCount} Pupils Archived
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {snap.cohorts.map((c) => (
            <div
              key={c.yearGroup}
              className="rounded-lg border border-slate-200 bg-canvas p-2.5 text-xs"
            >
              <div className="font-extrabold text-ink-primary">{c.yearGroup}</div>
              <div className="text-xs text-slate-600">{c.pupilCount} pupils</div>
              <div className="mt-1.5 flex items-center justify-between text-xs">
                <span className="text-strand-systems-deep font-bold">Exp+ {c.expectedPlusPct}%</span>
                <span className="text-strand-programming-deep font-bold">GD {c.greaterDepthPct}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <section className="studio-card p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-programming-deep">
            Multi-Year Longitudinal Progression · Year 3 → Year 6
          </p>
          <h3 className="font-display text-lg font-extrabold text-ink-primary flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-strand-programming" />
            KS2 Cohort &amp; Longitudinal Archive
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Track Expected+, Greater Depth, and DfE 3-pillar balance from Year 3 through Year 6, and snapshot annual attainment automatically at rollover.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCaptureSnapshot}
          className="studio-btn-primary text-xs px-4 py-2"
        >
          <Camera className="h-3.5 w-3.5" />
          Capture 2026–2027 Snapshot
        </button>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          {notice}
        </div>
      )}

      {/* Year 3 -> Year 6 Live Cohort Progression Bar Chart */}
      <div className="rounded-xl border border-slate-200 bg-canvas p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold text-ink-primary">
            Current Year Progression Across KS2 (2026–2027)
          </div>
          <div className="flex items-center gap-3 text-xs font-bold">
            <span className="inline-flex items-center gap-1 text-strand-systems">
              <span className="h-2.5 w-2.5 rounded-xs bg-strand-systems" /> Expected+ %
            </span>
            <span className="inline-flex items-center gap-1 text-strand-programming-deep">
              <span className="h-2.5 w-2.5 rounded-xs bg-strand-programming" /> Greater Depth %
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {liveCurrentMetrics.map((m) => (
            <div key={m.yearGroup} className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-extrabold text-ink-primary">{m.yearGroup}</span>
                <span className="text-xs font-semibold text-slate-500">{m.pupilCount} pupils</span>
              </div>

              <div className="space-y-1.5 text-xs">
                <div>
                  <div className="flex justify-between font-bold text-strand-systems-deep">
                    <span>Expected+</span>
                    <span>{m.expectedPlusPct}%</span>
                  </div>
                  <div className="mt-0.5 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-strand-systems"
                      style={{ width: `${Math.min(100, m.expectedPlusPct)}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between font-bold text-strand-programming-deep">
                    <span>Greater Depth</span>
                    <span>{m.greaterDepthPct}%</span>
                  </div>
                  <div className="mt-0.5 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-strand-programming"
                      style={{ width: `${Math.min(100, m.greaterDepthPct)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1 border-t border-slate-100 pt-2 text-center text-xs">
                <div className="rounded bg-blue-50/70 py-1 font-bold text-strand-systems-deep">CS {m.csPct}%</div>
                <div className="rounded bg-red-50/70 py-1 font-bold text-strand-media-deep">IT {m.itPct}%</div>
                <div className="rounded bg-emerald-50/70 py-1 font-bold text-strand-programming-deep">DL {m.dlPct}%</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Saved Multi-Year Snapshots Archive */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-600">
          <History className="h-3.5 w-3.5 text-strand-systems" />
          Archived Academic Year Snapshots ({snapshots.length})
        </div>

        {snapshots.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-600">
            No historical year snapshots captured yet. Click <strong>Capture Snapshot</strong> above (or run End-of-Year Rollover) to archive this year&apos;s Year 3–Year 6 baseline for multi-year comparison.
          </div>
        ) : (
          <div className="space-y-2.5">
            {snapshots.map(renderSnapshotComparisonRow)}
          </div>
        )}
      </div>

      {/* Individual Pupil Multi-Year Trajectory Lookup */}
      {snapshots.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-sm font-extrabold text-ink-primary">
              Individual Pupil Multi-Year Trajectory
            </h4>
            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input aria-label="Search pupil name or code"
                type="text"
                value={pupilSearch}
                onChange={(e) => setPupilSearch(e.target.value)}
                placeholder="Search pupil name or code…"
                className="studio-input w-full pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
            {pupilTrajectories.map((p) => (
              <div
                key={p.studentCode}
                className="rounded-lg border border-slate-200 bg-canvas p-3 space-y-1.5"
              >
                <div className="font-extrabold text-ink-primary">
                  {p.displayName}{' '}
                  <span className="font-mono text-xs font-semibold text-slate-500">
                    ({p.studentCode})
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {p.points.map((pt, idx) => (
                    <span
                      key={`${pt.yearLabel}-${idx}`}
                      className="rounded-md border border-blue-200 bg-white px-2 py-0.5 text-xs font-bold text-strand-systems-deep"
                    >
                      {pt.yearLabel} ({pt.yearGroup}):{' '}
                      {pt.meanMarkOutOf25 !== null ? `${pt.meanMarkOutOf25}/25` : `${pt.greenPct}% Green`}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
