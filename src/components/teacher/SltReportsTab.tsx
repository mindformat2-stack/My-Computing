import {
  Award,
  BookOpen,
  Check,
  Copy,
  Diamond,
  Download,
  ExternalLink,
  FileText,
  Mail,
  Printer,
  RotateCcw,
  Sparkles,
  TrendingUp,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAfLDatabase } from '../../services/dataService';
import type { AttainmentBand, YearGroup } from '../../types/afl';
import {
  computePupilTermAverage,
  computePupilTermMarkOutOf25,
  computePupilUnitMetrics,
  formatTermMark25,
  generateBritishReportComment,
  getAttainmentBand,
  getAttainmentBandFromMark25,
  getGameTypeLabel,
  getVisibleSchoolStudents,
} from '../../utils/aflHelpers';
import { printDomElement } from '../../utils/printHelper';
import {
  buildFridayParentDigest,
  buildStarOfWeekOutlookEmail,
  exportSimsMarkbookCsv,
  printDigitalComputingPassports,
} from '../../utils/teacherAdminExports';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';
import {
  BulkClassReportCommentsPanel,
  IndividualPupilDeepDivePanel,
  WholeSchoolInspectionSection,
} from './InspectionAndBulkReportsPanel';
import { UnitAndTermReportsPanel } from './UnitAndTermReportsPanel';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { BsoDeepDivePanel } from './BsoDeepDivePanel';
import { YearGroupRagChart } from './YearGroupRagChart';
import { PrismSelect } from '../shared/PrismSelect';
import { OfficialGradingSummaryStrip } from './OfficialGradingSummaryStrip';
import { ReportCommentsAndYearbookPanel } from './ReportCommentsAndYearbookPanel';
import { computeUnitValueAddedDeltas } from '../../utils/valueAddedProgressEngine';
import { computeKs2StrandMastery } from '../../utils/strandMasteryEngine';
import {
  buildKs2SpiralProgressionMap,
  KS2_MODERATION_BENCHMARKS,
  SPIRAL_YEAR_GROUPS,
} from '../../utils/spiralProgressionEngine';
import { buildBsoGovernorExecutiveSummary } from '../../utils/bsoExecutiveSummaryEngine';

type ReportViewMode = 'slt' | 'dossier' | 'bulk' | 'unit-term';

const YEAR_FILTER_OPTIONS: Array<'All KS2' | YearGroup> = [
  'All KS2',
  'Year 3',
  'Year 4',
  'Year 5',
  'Year 6',
];

const TERM_FILTER_OPTIONS = ['All Terms', 'Term 1', 'Term 2', 'Term 3'] as const;

interface SltReportsTabProps {
  focusSection?: { section: 'sims-export' | 'slt'; nonce: number } | null;
}

export function SltReportsTab({ focusSection = null }: SltReportsTabProps = {}) {
  const db = useAfLDatabase();
  const [mode, setMode] = useState<ReportViewMode>('slt');
  const [highlightSimsCard, setHighlightSimsCard] = useState(false);
  const reportPrintRef = useRef<HTMLElement | null>(null);
  const simsCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!focusSection) return;
    setMode('slt');
    if (focusSection.section === 'sims-export') {
      setHighlightSimsCard(true);
      window.setTimeout(() => {
        simsCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 80);
      const timer = window.setTimeout(() => setHighlightSimsCard(false), 2600);
      return () => window.clearTimeout(timer);
    }
  }, [focusSection?.nonce]);

  // SLT Summary Filters
  const [selectedYear, setSelectedYear] = useState<'All KS2' | YearGroup>('All KS2');
  const [selectedTerm, setSelectedTerm] = useState<(typeof TERM_FILTER_OPTIONS)[number]>('All Terms');

  // Pupil Dossier Selection (strictly scoped by Year Group -> Class -> Pupil)
  const activeStudents = useMemo(
    () =>
      getVisibleSchoolStudents(db.students)
        .sort(
          (a, b) =>
            a.yearGroup.localeCompare(b.yearGroup) ||
            a.className.localeCompare(b.className) ||
            a.displayName.localeCompare(b.displayName)
        ),
    [db.students]
  );

  const [dossierYearFilter, setDossierYearFilter] = useState<YearGroup>('Year 3');
  const [dossierClassFilter, setDossierClassFilter] = useState<string>('');
  const [selectedPupilCode, setSelectedPupilCode] = useState<string>(activeStudents[0]?.code ?? '');
  const [commentDraft, setCommentDraft] = useState<string>('');
  const [copiedComment, setCopiedComment] = useState(false);

  // Admin & Parent Export Suite state (SIMS 7 / Outlook / ClassDojo / Passports)
  const [adminNotice, setAdminNotice] = useState<string | null>(null);
  const [showDigestModal, setShowDigestModal] = useState(false);
  const [digestUnitId, setDigestUnitId] = useState<string>(() => db.units.find((u) => !u.isArchived)?.id ?? '');
  const [digestClassLabel, setDigestClassLabel] = useState<string>('');
  const [digestCopiedType, setDigestCopiedType] = useState<'outlook' | 'dojo' | null>(null);
  const [showStarModal, setShowStarModal] = useState(false);
  const [starPupilCode, setStarPupilCode] = useState<string>(activeStudents[0]?.code ?? '');
  const [starReason, setStarReason] = useState<string>('');
  const [starCopied, setStarCopied] = useState(false);

  const flashAdminNotice = (msg: string) => {
    setAdminNotice(msg);
    window.setTimeout(() => setAdminNotice((prev) => (prev === msg ? null : prev)), 3600);
  };

  useEffect(() => {
    if (!showDigestModal && !showStarModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowDigestModal(false);
        setShowStarModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showDigestModal, showStarModal]);

  const activeUnits = useMemo(
    () => db.units.filter((u) => !u.isArchived),
    [db.units]
  );

  const selectedDigestUnit = useMemo(
    () => activeUnits.find((u) => u.id === digestUnitId) ?? activeUnits[0] ?? null,
    [activeUnits, digestUnitId]
  );

  const [digestIncludeArabic, setDigestIncludeArabic] = useState(true);
  const liveTeacherName = sanitiseTeacherProfile(db.settings.teacherProfile).displayName;

  const fridayDigest = useMemo(() => {
    if (!selectedDigestUnit) return null;
    return buildFridayParentDigest({
      unit: selectedDigestUnit,
      classLabel: digestClassLabel.trim() || undefined,
      teacherName: liveTeacherName,
      includeArabic: digestIncludeArabic,
    });
  }, [selectedDigestUnit, digestClassLabel, liveTeacherName, digestIncludeArabic]);

  const selectedStarPupil = useMemo(
    () => activeStudents.find((s) => s.code === starPupilCode) ?? activeStudents[0] ?? null,
    [activeStudents, starPupilCode]
  );

  const starEmail = useMemo(() => {
    if (!selectedStarPupil) return null;
    const cs = db.classStates.find((c) => c.className === selectedStarPupil.className);
    const activeUnit = db.units.find((u) => u.id === cs?.activeUnitId);
    return buildStarOfWeekOutlookEmail({
      student: selectedStarPupil,
      unitTitle: activeUnit?.title,
      reason: starReason,
      teacherName: liveTeacherName,
    });
  }, [selectedStarPupil, db.classStates, db.units, starReason, liveTeacherName]);

  const handleCopyOutlookDigest = async () => {
    if (!fridayDigest) return;
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        const htmlBlob = new Blob([fridayDigest.richHtml], { type: 'text/html' });
        const textBlob = new Blob([fridayDigest.plainText], { type: 'text/plain' });
        await navigator.clipboard.write([
          new ClipboardItem({ 'text/html': htmlBlob, 'text/plain': textBlob }),
        ]);
      } else {
        await navigator.clipboard.writeText(fridayDigest.plainText);
      }
      setDigestCopiedType('outlook');
      window.setTimeout(() => setDigestCopiedType(null), 2200);
    } catch {
      try {
        await navigator.clipboard.writeText(fridayDigest.plainText);
        setDigestCopiedType('outlook');
        window.setTimeout(() => setDigestCopiedType(null), 2200);
      } catch {
        // Ignore clipboard denial
      }
    }
  };

  const handleCopyClassDojoDigest = async () => {
    if (!fridayDigest) return;
    try {
      await navigator.clipboard.writeText(fridayDigest.plainText);
      setDigestCopiedType('dojo');
      window.setTimeout(() => setDigestCopiedType(null), 2200);
    } catch {
      // Ignore clipboard denial
    }
  };

  const classesInDossierYear = useMemo(() => {
    const set = new Set<string>();
    activeStudents
      .filter((s) => s.yearGroup === dossierYearFilter)
      .forEach((s) => set.add(s.className));
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [activeStudents, dossierYearFilter]);

  useEffect(() => {
    if (classesInDossierYear.length > 0 && !classesInDossierYear.includes(dossierClassFilter)) {
      setDossierClassFilter(classesInDossierYear[0]);
    }
  }, [classesInDossierYear, dossierClassFilter]);

  const filteredDossierPupils = useMemo(
    () =>
      activeStudents.filter(
        (s) =>
          s.yearGroup === dossierYearFilter &&
          (!dossierClassFilter || s.className === dossierClassFilter)
      ),
    [activeStudents, dossierYearFilter, dossierClassFilter]
  );

  useEffect(() => {
    if (filteredDossierPupils.length === 0) {
      setSelectedPupilCode('');
      return;
    }
    if (!filteredDossierPupils.some((p) => p.code === selectedPupilCode)) {
      setSelectedPupilCode(filteredDossierPupils[0].code);
    }
  }, [filteredDossierPupils, selectedPupilCode]);

  const formattedDate = useMemo(
    () =>
      new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date()),
    []
  );

  // ============================================================================
  // MODE A: SLT COMPUTING ATTAINMENT SUMMARY CALCULATIONS
  // ============================================================================
  const sltData = useMemo(() => {
    const scopePupils = activeStudents.filter(
      (s) => selectedYear === 'All KS2' || s.yearGroup === selectedYear
    );

    const allowedUnitIds = new Set(
      db.units
        .filter(
          (u) =>
            !u.isArchived &&
            (selectedYear === 'All KS2' || u.yearGroup === selectedYear) &&
            (selectedTerm === 'All Terms' || u.term === selectedTerm)
        )
        .map((u) => u.id)
    );

    const pupilRows = scopePupils.map((pupil) => {
      const relevantScores = db.gameScores.filter(
        (g) => g.studentCode === pupil.code && allowedUnitIds.has(g.unitId)
      );
      const avgPct =
        relevantScores.length > 0
          ? Math.round(
              relevantScores.reduce((acc, g) => acc + g.bestScorePct, 0) / relevantScores.length
            )
          : null;
      const exceedingCount = relevantScores.filter((g) => g.exceedingComplete).length;
      const band = getAttainmentBand(avgPct, exceedingCount);

      const t1Avg = computePupilTermAverage(
        pupil.code,
        'Term 1',
        db.units,
        db.assessments,
        db.gameScores
      );
      const t2Avg = computePupilTermAverage(
        pupil.code,
        'Term 2',
        db.units,
        db.assessments,
        db.gameScores
      );

      const relevantAssessments = db.assessments.filter(
        (a) => a.studentCode === pupil.code && allowedUnitIds.has(a.unitId) && !a.absent
      );
      const verifiedCount = relevantAssessments.filter((a) => a.verifiedGreen).length;
      const greenCount = relevantAssessments.filter((a) => a.currentRating === 'green').length;
      const absentCount = db.assessments.filter(
        (a) => a.studentCode === pupil.code && allowedUnitIds.has(a.unitId) && a.absent
      ).length;

      const termMark25 = computePupilTermMarkOutOf25({
        studentCode: pupil.code,
        term: selectedTerm,
        units: db.units,
        assessments: db.assessments,
        gameScores: db.gameScores,
        teacherNotes: db.teacherNotes,
        termMarkOverrides: db.settings.schedule.termMarkOverrides,
      }).mark;

      const resolvedBand =
        termMark25 !== null && avgPct === null
          ? getAttainmentBandFromMark25(termMark25)
          : band;

      return {
        pupil,
        avgPct,
        termMark25,
        exceedingCount,
        band: resolvedBand,
        t1Avg,
        t2Avg,
        verifiedCount,
        greenCount,
        absentCount,
      };
    });

    const assessed = pupilRows.filter((r) => r.band !== 'Unassessed');
    const greaterDepthCount = pupilRows.filter((r) => r.band === 'Greater Depth').length;
    const expectedCount = pupilRows.filter((r) => r.band === 'Expected').length;
    const workingTowardsCount = pupilRows.filter((r) => r.band === 'Working Towards').length;

    const totalGreen = pupilRows.reduce((acc, r) => acc + r.greenCount, 0);
    const totalVerified = pupilRows.reduce((acc, r) => acc + r.verifiedCount, 0);
    const verifiedGreenRate = totalGreen > 0 ? Math.round((totalVerified / totalGreen) * 100) : 0;

    const allMarks25 = pupilRows
      .map((r) => r.termMark25)
      .filter((m): m is number => m !== null);
    const overallMeanMark25 =
      allMarks25.length > 0
        ? Math.round((allMarks25.reduce((a, b) => a + b, 0) / allMarks25.length) * 10) / 10
        : null;

    // Group by className for cohort breakdown table
    const classMap = new Map<string, typeof pupilRows>();
    for (const row of pupilRows) {
      const list = classMap.get(row.pupil.className) ?? [];
      list.push(row);
      classMap.set(row.pupil.className, list);
    }

    const cohorts = Array.from(classMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([className, rows]) => {
        const yearGroup = rows[0].pupil.yearGroup;
        const t1Vals = rows.map((r) => r.t1Avg).filter((v): v is number => v !== null);
        const t2Vals = rows.map((r) => r.t2Avg).filter((v): v is number => v !== null);
        const mark25Vals = rows.map((r) => r.termMark25).filter((v): v is number => v !== null);
        const t1Mean =
          t1Vals.length > 0 ? Math.round(t1Vals.reduce((a, b) => a + b, 0) / t1Vals.length) : null;
        const t2Mean =
          t2Vals.length > 0 ? Math.round(t2Vals.reduce((a, b) => a + b, 0) / t2Vals.length) : null;
        const meanMark25 =
          mark25Vals.length > 0
            ? Math.round((mark25Vals.reduce((a, b) => a + b, 0) / mark25Vals.length) * 10) / 10
            : null;
        const delta = t1Mean !== null && t2Mean !== null ? t2Mean - t1Mean : null;

        const denom = Math.max(1, rows.filter((r) => r.band !== 'Unassessed').length);
        const gdPct = Math.round(
          (rows.filter((r) => r.band === 'Greater Depth').length / denom) * 100
        );
        const expPct = Math.round((rows.filter((r) => r.band === 'Expected').length / denom) * 100);
        const wtPct = Math.round(
          (rows.filter((r) => r.band === 'Working Towards').length / denom) * 100
        );
        const diamonds = rows.reduce((s, r) => s + r.exceedingCount, 0);
        const verified = rows.reduce((s, r) => s + r.verifiedCount, 0);

        return {
          className,
          yearGroup,
          pupilCount: rows.length,
          t1Mean,
          t2Mean,
          meanMark25,
          delta,
          gdPct,
          expPct,
          wtPct,
          diamonds,
          verified,
        };
      });

    const interventionList = pupilRows.filter(
      (r) => r.band === 'Working Towards' || r.absentCount > 0
    );

    return {
      totalPupils: scopePupils.length,
      assessedCount: assessed.length,
      overallMeanMark25,
      greaterDepthCount,
      expectedCount,
      workingTowardsCount,
      greaterDepthPct:
        assessed.length > 0 ? Math.round((greaterDepthCount / assessed.length) * 100) : 0,
      expectedPlusPct:
        assessed.length > 0
          ? Math.round(((greaterDepthCount + expectedCount) / assessed.length) * 100)
          : 0,
      workingTowardsPct:
        assessed.length > 0 ? Math.round((workingTowardsCount / assessed.length) * 100) : 0,
      verifiedGreenRate,
      cohorts,
      interventionList,
    };
  }, [activeStudents, db.units, db.gameScores, db.assessments, db.teacherNotes, db.settings.schedule.termMarkOverrides, selectedYear, selectedTerm]);

  const valueAddedReport = useMemo(
    () =>
      computeUnitValueAddedDeltas(db, {
        yearGroup: selectedYear,
        term: selectedTerm,
      }),
    [db, selectedYear, selectedTerm]
  );

  const strandMasteryReport = useMemo(
    () =>
      computeKs2StrandMastery(db, {
        yearGroup: selectedYear,
        term: selectedTerm,
      }),
    [db, selectedYear, selectedTerm]
  );

  const spiralProgressionRows = useMemo(() => buildKs2SpiralProgressionMap(db), [db]);

  const bsoExecutiveSummary = useMemo(
    () =>
      buildBsoGovernorExecutiveSummary({
        schoolName: SCHOOL_INFO.schoolName,
        scopeLabel: `${selectedYear} · ${selectedTerm}`,
        dateLabel: formattedDate,
        totalPupils: sltData.totalPupils,
        meanMark25: sltData.overallMeanMark25,
        expectedPlusPct: sltData.expectedPlusPct,
        greaterDepthPct: sltData.greaterDepthPct,
        strandMastery: strandMasteryReport,
        valueAddedAvgDeltaPct: valueAddedReport.avgDeltaPct,
        valueAddedImprovedPct: valueAddedReport.improvedPct,
      }),
    [selectedYear, selectedTerm, formattedDate, sltData, strandMasteryReport, valueAddedReport]
  );

  // ============================================================================
  // MODE B: INDIVIDUAL PUPIL PROGRESS DOSSIER CALCULATIONS
  // ============================================================================
  const selectedPupil = useMemo(
    () => activeStudents.find((s) => s.code === selectedPupilCode) ?? null,
    [activeStudents, selectedPupilCode]
  );

  const dossierData = useMemo(() => {
    if (!selectedPupil) return null;

    const yearUnits = db.units
      .filter((u) => !u.isArchived && u.yearGroup === selectedPupil.yearGroup)
      .sort((a, b) => a.term.localeCompare(b.term) || a.title.localeCompare(b.title));

    const classState = db.classStates.find((c) => c.className === selectedPupil.className);
    const activeUnit =
      yearUnits.find((u) => u.id === classState?.activeUnitId) ?? yearUnits[0] ?? null;

    const unitSummaries = yearUnits.map((u) => {
      const metrics = computePupilUnitMetrics(
        selectedPupil.code,
        u.id,
        db.lessons,
        db.assessments,
        db.gameScores
      );
      const note = db.teacherNotes.find(
        (n) => n.studentCode === selectedPupil.code && n.unitId === u.id
      );
      return { unit: u, metrics, note };
    });

    const overallAvg = computePupilTermAverage(
      selectedPupil.code,
      'All Terms',
      db.units,
      db.assessments,
      db.gameScores
    );
    const term1Avg = computePupilTermAverage(
      selectedPupil.code,
      'Term 1',
      db.units,
      db.assessments,
      db.gameScores
    );
    const term2Avg = computePupilTermAverage(
      selectedPupil.code,
      'Term 2',
      db.units,
      db.assessments,
      db.gameScores
    );

    const totalVerified = unitSummaries.reduce((acc, s) => acc + s.metrics.verifiedGreenCount, 0);
    const totalLevelledUp = unitSummaries.reduce((acc, s) => acc + s.metrics.levelledUpCount, 0);
    const totalExceeding = unitSummaries.reduce((acc, s) => acc + s.metrics.exceedingCount, 0);

    const pupilSprints = db.sprintScores.filter((sp) => sp.studentCode === selectedPupil.code);
    const bestSprint =
      pupilSprints.length > 0 ? Math.max(...pupilSprints.map((sp) => sp.bestSprintScore)) : null;

    const band = getAttainmentBand(overallAvg, totalExceeding);
    const activeUnitSummary =
      unitSummaries.find((s) => s.unit.id === activeUnit?.id) ?? unitSummaries[0] ?? null;

    const autoComment = activeUnitSummary
      ? generateBritishReportComment({
          student: selectedPupil,
          unit: activeUnitSummary.unit,
          unitAvgPct: activeUnitSummary.metrics.unitAvgPct,
          termAvgPct: term2Avg ?? overallAvg,
          ragCounts: activeUnitSummary.metrics.ragCounts,
          verifiedGreenCount: activeUnitSummary.metrics.verifiedGreenCount,
          levelledUpCount: activeUnitSummary.metrics.levelledUpCount,
          exceedingCount: activeUnitSummary.metrics.exceedingCount,
          teacherNote: activeUnitSummary.note,
        })
      : '';

    return {
      activeUnit,
      activeUnitSummary,
      unitSummaries,
      overallAvg,
      term1Avg,
      term2Avg,
      termDelta: term1Avg !== null && term2Avg !== null ? term2Avg - term1Avg : null,
      totalVerified,
      totalLevelledUp,
      totalExceeding,
      bestSprint,
      band,
      autoComment,
    };
  }, [selectedPupil, db.units, db.classStates, db.lessons, db.assessments, db.gameScores, db.teacherNotes, db.sprintScores]);

  useEffect(() => {
    setCommentDraft(dossierData?.autoComment ?? '');
  }, [selectedPupilCode, dossierData?.autoComment]);

  const handleCopyComment = async () => {
    try {
      await navigator.clipboard.writeText(commentDraft);
      setCopiedComment(true);
      window.setTimeout(() => setCopiedComment(false), 1800);
    } catch {
      // Clipboard blocked in iframe fallback
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action & Mode Switcher Bar (hidden when printing) */}
      <div className="studio-card flex flex-wrap items-center justify-between gap-4 p-4 no-print">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 w-full lg:w-auto rounded-xl border border-slate-300 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMode('slt')}
            className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-all whitespace-nowrap ${
              mode === 'slt'
                ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                : 'border-slate-300 bg-white text-slate-800 hover:border-blue-500 hover:bg-strand-systems-tint'
            }`}
          >
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">SLT Attainment</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('unit-term')}
            className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-all whitespace-nowrap ${
              mode === 'unit-term'
                ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                : 'border-slate-300 bg-white text-slate-800 hover:border-blue-500 hover:bg-strand-systems-tint'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Unit &amp; Term Reports</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('dossier')}
            className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-all whitespace-nowrap ${
              mode === 'dossier'
                ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                : 'border-slate-300 bg-white text-slate-800 hover:border-blue-500 hover:bg-strand-systems-tint'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Pupil Dossier</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('bulk')}
            className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-all whitespace-nowrap ${
              mode === 'bulk'
                ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                : 'border-slate-300 bg-white text-slate-800 hover:border-blue-500 hover:bg-strand-systems-tint'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Bulk Comments CSV</span>
          </button>
        </div>

        {/* Context-aware filters + Print A4 CTA */}
        <div className="flex flex-wrap items-center gap-2.5">
          {mode === 'slt' ? (
            <>
              <PrismSelect
                aria-label="Filter SLT report by Year Group"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value as 'All KS2' | YearGroup)}
                className="studio-input py-1.5 px-3 text-xs font-bold"
              >
                {YEAR_FILTER_OPTIONS.map((yg) => (
                  <option key={yg} value={yg}>
                    {yg === 'All KS2' ? 'All Years (Y3–Y6)' : yg}
                  </option>
                ))}
              </PrismSelect>
              <PrismSelect
                aria-label="Filter SLT report by Term"
                value={selectedTerm}
                onChange={(e) =>
                  setSelectedTerm(e.target.value as (typeof TERM_FILTER_OPTIONS)[number])
                }
                className="studio-input py-1.5 px-3 text-xs font-bold"
              >
                {TERM_FILTER_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </PrismSelect>
            </>
          ) : mode === 'dossier' ? (
            <>
              <PrismSelect
                aria-label="Filter pupil dossier by Year Group"
                value={dossierYearFilter}
                onChange={(e) => setDossierYearFilter(e.target.value as YearGroup)}
                className="studio-input py-1.5 px-3 text-xs font-bold"
              >
                {(['Year 3', 'Year 4', 'Year 5', 'Year 6'] as const).map((yg) => (
                  <option key={yg} value={yg}>
                    {yg}
                  </option>
                ))}
              </PrismSelect>
              <PrismSelect
                aria-label="Filter pupils by class"
                value={dossierClassFilter}
                onChange={(e) => setDossierClassFilter(e.target.value)}
                className="studio-input py-1.5 px-3 text-xs font-bold"
              >
                {classesInDossierYear.map((cls) => (
                  <option key={cls} value={cls}>
                    Class {cls}
                  </option>
                ))}
              </PrismSelect>
              <PrismSelect
                aria-label="Select pupil for progress dossier"
                value={selectedPupilCode}
                onChange={(e) => setSelectedPupilCode(e.target.value)}
                className="studio-input py-1.5 px-3 text-xs font-bold min-w-[200px]"
              >
                {filteredDossierPupils.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.displayName} ({p.code})
                  </option>
                ))}
              </PrismSelect>
            </>
          ) : null}

          {(mode === 'slt' || mode === 'dossier') && (
            <button
              type="button"
              onClick={() =>
                printDomElement(reportPrintRef.current, {
                  title:
                    mode === 'slt'
                      ? `MyComputing SLT Attainment Report — ${selectedYear === 'All KS2' ? 'All Years' : selectedYear} (${selectedTerm})`
                      : `Pupil Progress Dossier — ${selectedPupil?.displayName ?? 'Pupil'}`,
                })
              }
              className="studio-btn-primary text-xs px-4 py-2 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              {mode === 'slt' ? 'Print / Save SLT Report (A4)' : 'Print / Save Pupil Dossier (A4)'}
            </button>
          )}
        </div>
      </div>

      {/* Admin & Parent Export Suite (SIMS 7 / Microsoft Outlook / ClassDojo / Passports) */}
      <div
        ref={simsCardRef}
        id="sims-export-card"
        className={`no-print studio-card px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-canvas/70 transition-all ${
          highlightSimsCard ? 'ring-2 ring-amber-500 border-strand-systems shadow-md' : ''
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
          <span className="rounded-md bg-strand-systems/10 px-2 py-0.5 font-mono text-xs font-extrabold text-strand-systems">
            Admin &amp; Parent Suite
          </span>
          <span className="hidden xl:inline text-slate-500 font-medium">
            SIMS 7 · Outlook · ClassDojo · Passports
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const rows = exportSimsMarkbookCsv({
                db,
                yearFilter: selectedYear,
                termFilter: selectedTerm,
              });
              flashAdminNotice(
                `Exported SIMS 7 UTF-8 Markbook CSV for ${rows} ${rows === 1 ? 'pupil' : 'pupils'} (${selectedYear} · ${selectedTerm}).`
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            SIMS 7 Markbook CSV
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(bsoExecutiveSummary);
                flashAdminNotice(
                  `Copied BSO / Governor Executive Summary (${selectedYear} · ${selectedTerm}) to clipboard.`
                );
              } catch {
                flashAdminNotice('Executive Summary generated — clipboard access blocked by browser.');
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-strand-systems/35 bg-strand-systems-tint px-3 py-1.5 text-xs font-bold text-strand-systems-deep hover:bg-blue-100 transition-colors whitespace-nowrap"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy BSO / Governor Summary
          </button>
          <button
            type="button"
            onClick={() => setShowDigestModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-bold text-strand-systems-deep hover:bg-blue-100 transition-colors whitespace-nowrap"
          >
            <Mail className="h-3.5 w-3.5" />
            Friday Parent Digest
          </button>
          <button
            type="button"
            onClick={() => {
              if (mode === 'dossier' && selectedPupil) {
                setStarPupilCode(selectedPupil.code);
              }
              setShowStarModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-100 transition-colors whitespace-nowrap"
          >
            <Award className="h-3.5 w-3.5" />
            Star of Week (Outlook)
          </button>
          <button
            type="button"
            onClick={() => {
              const targetList =
                mode === 'dossier' && selectedPupil
                  ? [selectedPupil]
                  : activeStudents.filter(
                      (s) => selectedYear === 'All KS2' || s.yearGroup === selectedYear
                    );
              printDigitalComputingPassports({
                db,
                students: targetList,
                termLabel: selectedTerm === 'All Terms' ? '2026–2027' : `${selectedTerm} · 2026–2027`,
              });
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-300 bg-strand-systems-tint px-3 py-1.5 text-xs font-bold text-strand-systems-deep hover:bg-strand-systems-tint transition-colors whitespace-nowrap"
          >
            <BookOpen className="h-3.5 w-3.5" />
            {mode === 'dossier' && selectedPupil
              ? 'Print Pupil Passport (A4)'
              : 'Print Computing Passports'}
          </button>
        </div>
      </div>

      {adminNotice && (
        <div className="no-print flex items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          <span className="inline-flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0 text-emerald-700" />
            {adminNotice}
          </span>
          <button
            type="button"
            onClick={() => setAdminNotice(null)}
            className="text-emerald-700 hover:text-emerald-950"
            aria-label="Dismiss notice"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* ============================================================================
          MODE A: SLT COMPUTING ATTAINMENT SUMMARY REPORT (A4 PRINT READY)
          ============================================================================ */}
      {mode === 'slt' && (
        <article ref={reportPrintRef} className="print-report-page studio-card p-6 sm:p-8 space-y-7">
          {/* Official School Letterhead */}
          <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-slate-900 pb-5">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2.5 shrink-0">
                <img
                  src={SCHOOL_INFO.logoUrl}
                  alt="MyComputing Logic Prism Emblem"
                  loading="lazy"
                  decoding="async"
                  className="h-14 w-14 object-contain shrink-0"
                />
                <img
                  src={SCHOOL_INFO.schoolCrestUrl}
                  alt={`${SCHOOL_INFO.schoolName} official crest`}
                  loading="lazy"
                  decoding="async"
                  className="h-14 w-14 object-contain shrink-0"
                />
              </div>
              <div>
                <p className="font-mono text-xs font-semibold text-strand-systems break-words">
                  {SCHOOL_INFO.schoolName}
                </p>
                <h1 className="mt-0.5 font-display text-2xl font-extrabold text-ink-primary">
                  MyComputing — SLT Attainment Report
                </h1>
                <p className="text-xs text-ink-secondary">
                  Scope: <strong>{selectedYear === 'All KS2' ? 'All Years' : selectedYear}</strong> · Period: <strong>{selectedTerm}</strong> · Prepared by{' '}
                  <strong className="font-editorial italic text-sm font-semibold text-ink-primary">{SCHOOL_INFO.teacherName}</strong>
                </p>
                <p className="mt-0.5 text-xs font-semibold text-strand-systems">
                  Assessment Policy: Whole Term Mark = 25 Marks (100% Continuous Practical Computing · No Written Assessments)
                </p>
              </div>
            </div>
            <div className="text-right text-xs text-ink-secondary tabular-nums">
              <div className="font-semibold text-ink-primary">{formattedDate}</div>
              <div>MyComputing Evidence Pack</div>
            </div>
          </header>

          {/* Executive KPI Strip */}
          <section className="grid grid-cols-2 gap-4 md:grid-cols-5">
            <KpiCard
              label="Mean Term Mark (/25)"
              value={formatTermMark25(sltData.overallMeanMark25)}
              sub={`${sltData.assessedCount} of ${sltData.totalPupils} assessed · Practical only`}
              tone="indigo"
            />
            <KpiCard
              label="Greater Depth"
              value={`${sltData.greaterDepthPct}%`}
              sub={`${sltData.greaterDepthCount} ${sltData.greaterDepthCount === 1 ? 'pupil' : 'pupils'} (21–25 / 25)`}
              tone="indigo"
            />
            <KpiCard
              label="Expected or Above"
              value={`${sltData.expectedPlusPct}%`}
              sub={`${sltData.greaterDepthCount + sltData.expectedCount} ${sltData.greaterDepthCount + sltData.expectedCount === 1 ? 'pupil' : 'pupils'} (15+ / 25)`}
              tone="emerald"
            />
            <KpiCard
              label="Working Towards"
              value={`${sltData.workingTowardsPct}%`}
              sub={`${sltData.workingTowardsCount} ${sltData.workingTowardsCount === 1 ? 'pupil' : 'pupils'} (<15 / 25)`}
              tone="amber"
            />
            <KpiCard
              label="Verified Green Rate"
              value={`${sltData.verifiedGreenRate}%`}
              sub="Self-check verified at 80%+"
              tone="emerald"
            />
          </section>

          {/* Official School Grading (M/WD/P/C/D) & Effort (1-5) Summary Strip */}
          <OfficialGradingSummaryStrip
            db={db}
            yearFilter={selectedYear}
            termFilter={selectedTerm}
          />

          {/* KS2 RAG Self-Assessment Distribution Chart across Year Groups */}
          <YearGroupRagChart
            termFilter={selectedTerm}
            highlightedYear={selectedYear}
            embeddedInReport
          />

          {/* BSO / Ofsted Inclusion & SEND/EAL/Greater Depth Disaggregation */}
          <BsoDeepDivePanel
            db={db}
            yearFilter={selectedYear === 'All KS2' ? 'All' : selectedYear}
          />

          {/* Value-Added Progress Delta: Lesson 1 Pre-Baseline -> Post-Unit Mastery */}
          <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Value-Added Progress Delta (Pre-Unit Baseline → Post-Unit Mastery)
                </h2>
                <p className="text-xs text-slate-600">
                  Paired comparison of Lesson 1 Start-of-Unit Baseline Checks against End-of-Unit Mastery Scores for BSO/Ofsted impact evidence.
                </p>
              </div>
              {valueAddedReport.avgDeltaPct !== null && (
                <div className="flex flex-wrap items-center gap-3 tabular-nums text-xs">
                  <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700">
                    Pre Avg: <strong className="font-mono text-slate-900">{valueAddedReport.avgPrePct}%</strong>
                  </span>
                  <span className="rounded-lg border border-blue-200 bg-strand-systems-tint px-2.5 py-1 font-semibold text-strand-systems-deep">
                    Post Avg: <strong className="font-mono">{valueAddedReport.avgPostPct}%</strong>
                  </span>
                  <span
                    className={`rounded-lg border px-2.5 py-1 font-extrabold font-mono ${
                      valueAddedReport.avgDeltaPct > 0
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : valueAddedReport.avgDeltaPct < 0
                          ? 'border-red-300 bg-strand-media-tint text-strand-media-deep'
                          : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    Net Gain: {valueAddedReport.avgDeltaPct > 0 ? '+' : ''}
                    {valueAddedReport.avgDeltaPct}% ({valueAddedReport.improvedPct}% improved)
                  </span>
                </div>
              )}
            </div>

            {valueAddedReport.units.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-600 leading-relaxed">
                No paired Pre-Baseline + Post-Unit records match this filter yet. As pupils complete their 3-minute{' '}
                <strong>Lesson 1 Start-of-Unit Baseline Check</strong> and finish their unit mastery checks, whole-school value-added progress deltas populate here automatically.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {valueAddedReport.units.slice(0, 8).map((row) => (
                  <div
                    key={row.unitId}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">
                          {row.yearGroup} · {row.unitTitle}
                        </div>
                        <div className="text-xs text-slate-500">
                          {row.term} · {row.matchedCount}{' '}
                          {row.matchedCount === 1 ? 'paired pupil' : 'paired pupils'} · {row.improvedPct}% improved
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-xs font-extrabold ${
                          row.avgDeltaPct > 0
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                            : row.avgDeltaPct < 0
                              ? 'border-red-300 bg-strand-media-tint text-strand-media-deep'
                              : 'border-slate-300 bg-slate-100 text-slate-700'
                        }`}
                      >
                        {row.avgDeltaPct > 0 ? `+${row.avgDeltaPct}%` : `${row.avgDeltaPct}%`}
                      </span>
                    </div>

                    <div className="space-y-1.5 tabular-nums">
                      <div className="flex items-center gap-2">
                        <span className="w-16 shrink-0 font-semibold text-slate-600">Pre-Test</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-slate-400"
                            style={{ width: `${row.avgPrePct}%` }}
                          />
                        </div>
                        <span className="w-10 text-right font-mono font-bold text-slate-700">
                          {row.avgPrePct}%
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-16 shrink-0 font-semibold text-strand-systems-deep">Post-Unit</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-strand-programming"
                            style={{ width: `${row.avgPostPct}%` }}
                          />
                        </div>
                        <span className="w-10 text-right font-mono font-extrabold text-strand-programming-deep">
                          {row.avgPostPct}%
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* KS2 4-Strand Mastery Radar & Curriculum Balance Profile */}
          <section
            aria-label="KS2 Strand Mastery Radar"
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  KS2 4-Strand Mastery Radar (DfE &amp; NCCE Curriculum Profile)
                </h2>
                <p className="text-xs text-slate-600">
                  Compares mean quiz attainment and secure Green RAG rates across all four Computing strands for {selectedYear} ({selectedTerm}).
                </p>
              </div>
              {strandMasteryReport.hasEvidence && (
                <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                  <span className="rounded-lg border border-blue-200 bg-strand-systems-tint px-2.5 py-1 font-bold text-strand-systems-deep">
                    Composite Mastery: <strong className="font-mono">{strandMasteryReport.overallMasteryPct}%</strong>
                  </span>
                  {strandMasteryReport.strongestStrand && (
                    <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-900">
                      Strongest: {strandMasteryReport.strongestStrand.shortLabel}
                    </span>
                  )}
                  {strandMasteryReport.focusStrand &&
                    strandMasteryReport.focusStrand.strand !==
                      strandMasteryReport.strongestStrand?.strand && (
                      <span className="rounded-lg border border-amber-200 bg-strand-data-tint px-2.5 py-1 font-bold text-strand-data-deep">
                        Focus Priority: {strandMasteryReport.focusStrand.shortLabel}
                      </span>
                    )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              {/* Zero-dependency, print-ready 4-axis SVG Radar */}
              <div className="lg:col-span-5 flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-canvas/70 p-3">
                {(() => {
                  const cx = 140;
                  const cy = 120;
                  const maxR = 76;
                  const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
                  const pt = (idx: number, pct: number) => {
                    const r = (Math.max(0, Math.min(100, pct)) / 100) * maxR;
                    return `${(cx + r * Math.cos(angles[idx])).toFixed(1)},${(cy + r * Math.sin(angles[idx])).toFixed(1)}`;
                  };
                  const quizPoints = strandMasteryReport.strands
                    .map((s, idx) => pt(idx, s.avgQuizPct ?? 0))
                    .join(' ');
                  const greenPoints = strandMasteryReport.strands
                    .map((s, idx) => pt(idx, s.greenRatePct ?? 0))
                    .join(' ');
                  const labelPos = [
                    { x: cx, y: cy - maxR - 14, anchor: 'middle' as const },
                    { x: cx + maxR + 10, y: cy + 4, anchor: 'start' as const },
                    { x: cx, y: cy + maxR + 20, anchor: 'middle' as const },
                    { x: cx - maxR - 10, y: cy + 4, anchor: 'end' as const },
                  ];
                  return (
                    <svg
                      viewBox="0 0 280 240"
                      className="w-full max-w-[300px] h-auto"
                      role="img"
                      aria-label={`KS2 4-Strand Mastery Radar showing ${strandMasteryReport.strands
                        .map((s) => `${s.shortLabel} ${s.masteryIndexPct}%`)
                        .join(', ')}`}
                    >
                      {[25, 50, 75, 100].map((ring) => (
                        <polygon
                          key={ring}
                          points={[0, 1, 2, 3].map((i) => pt(i, ring)).join(' ')}
                          fill="none"
                          stroke="#CBD5E1"
                          strokeWidth={ring === 100 ? 1.4 : 0.9}
                          strokeDasharray={ring === 100 ? undefined : '3 3'}
                        />
                      ))}
                      {[0, 1, 2, 3].map((i) => (
                        <line
                          key={i}
                          x1={cx}
                          y1={cy}
                          x2={cx + maxR * Math.cos(angles[i])}
                          y2={cy + maxR * Math.sin(angles[i])}
                          stroke="#CBD5E1"
                          strokeWidth="1"
                        />
                      ))}
                      {strandMasteryReport.hasEvidence && (
                        <>
                          <polygon
                            points={greenPoints}
                            fill="rgba(15, 139, 109, 0.16)"
                            stroke="#0F8B6D"
                            strokeWidth="2"
                            strokeDasharray="4 2"
                          />
                          <polygon
                            points={quizPoints}
                            fill="rgba(37, 84, 212, 0.20)"
                            stroke="#2554D4"
                            strokeWidth="2.2"
                          />
                        </>
                      )}
                      {strandMasteryReport.strands.map((s, idx) => (
                        <text
                          key={s.strand}
                          x={labelPos[idx].x}
                          y={labelPos[idx].y}
                          textAnchor={labelPos[idx].anchor}
                          fontSize="10.5"
                          fontWeight="700"
                          fill="#1E293B"
                        >
                          {s.shortLabel}
                        </text>
                      ))}
                    </svg>
                  );
                })()}
                <div className="mt-1 flex flex-wrap items-center justify-center gap-3 text-xs font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-strand-systems" />
                    Quiz Mean %
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-strand-programming" />
                    Green RAG %
                  </span>
                </div>
              </div>

              {/* 4-Strand Tabular Breakdown */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {strandMasteryReport.strands.map((row) => (
                  <div
                    key={row.strand}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-bold text-slate-900">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: row.colorHex }}
                          />
                          <span className="truncate">{row.strand}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {row.unitCount} units · {row.lessonCount} lessons
                        </p>
                      </div>
                      <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-xs font-extrabold text-slate-900 tabular-nums shrink-0">
                        {row.masteryIndexPct}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${row.masteryIndexPct}%`,
                          backgroundColor: row.colorHex,
                        }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
                      <span>
                        Quiz: <strong className="font-mono text-slate-900">{row.avgQuizPct !== null ? `${row.avgQuizPct}%` : '—'}</strong> ({row.quizSubmissions})
                      </span>
                      <span>
                        Green RAG: <strong className="font-mono text-slate-900">{row.greenRatePct !== null ? `${row.greenRatePct}%` : '—'}</strong> ({row.assessedRecords})
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Termly Cross-Year Spiral Progression Map (Y3 -> Y6) */}
          <section
            aria-label="KS2 Cross-Year Spiral Progression Map"
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
          >
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                KS2 Cross-Year Spiral Progression Map (Year 3 → Year 6)
              </h2>
              <p className="text-xs text-slate-600">
                Inspect how each National Curriculum Computing strand spirals from Year 3 foundations to Year 6 mastery alongside live cohort quiz means.
              </p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100/80 font-bold text-slate-700">
                    <th className="px-3.5 py-2.5 w-52">Strand &amp; Spiral Thread</th>
                    {SPIRAL_YEAR_GROUPS.map((yg) => (
                      <th key={yg} className="px-3 py-2.5">
                        {yg}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 align-top">
                  {spiralProgressionRows.map((row) => (
                    <tr key={row.strand} className="hover:bg-slate-50/50">
                      <td className="px-3.5 py-3">
                        <div className="font-extrabold text-slate-900">{row.strand}</div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {row.spiralNarrative}
                        </p>
                      </td>
                      {SPIRAL_YEAR_GROUPS.map((yg) => {
                        const cell = row.cells[yg];
                        return (
                          <td key={yg} className="px-3 py-3 space-y-1.5">
                            {cell.units.map((u) => (
                              <div
                                key={u.id}
                                className="rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-1.5"
                              >
                                <div className="font-bold text-slate-900 leading-snug">{u.title}</div>
                                <div className="text-xs font-semibold text-slate-500">
                                  {u.term}
                                  {u.topKeywords.length > 0 ? ` · ${u.topKeywords.join(', ')}` : ''}
                                </div>
                              </div>
                            ))}
                            <div className="font-mono text-xs font-bold text-strand-systems-deep tabular-nums">
                              {cell.avgQuizPct !== null
                                ? `Cohort Mean: ${cell.avgQuizPct}% (${cell.assessedPupils} pupils)`
                                : 'No cohort evidence yet'}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* KS2 Teacher Moderation Exemplar Benchmarks */}
          <section
            aria-label="KS2 Teacher Moderation Exemplar Benchmarks"
            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5"
          >
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                KS2 Teacher Moderation Exemplar Benchmarks (WT / EXS / GDS)
              </h2>
              <p className="text-xs text-slate-600">
                Standardised cross-class moderation criteria anchoring Working Towards, Expected, and Greater Depth judgements per strand.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {KS2_MODERATION_BENCHMARKS.map((bm) => (
                <article
                  key={bm.strand}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2 text-xs"
                >
                  <h3 className="font-display text-sm font-extrabold text-slate-900">
                    {bm.strand}
                  </h3>
                  <div className="space-y-1.5 leading-relaxed">
                    <p>
                      <span className="font-extrabold text-strand-data-deep">Working Towards: </span>
                      <span className="text-slate-700">{bm.workingTowards}</span>
                    </p>
                    <p>
                      <span className="font-extrabold text-strand-systems-deep">Expected: </span>
                      <span className="text-slate-700">{bm.expected}</span>
                    </p>
                    <p>
                      <span className="font-extrabold text-strand-programming-deep">Greater Depth: </span>
                      <span className="text-slate-700">{bm.greaterDepth}</span>
                    </p>
                    <p className="rounded-lg border border-slate-200 bg-canvas px-2.5 py-1.5 text-slate-600">
                      <strong className="text-slate-800">Moderation Evidence:</strong> {bm.evidenceExamples}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Cohort Attainment & Term 1 -> Term 2 Progression Table */}
          <section className="space-y-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Cohort Attainment &amp; Term Mark (/25) Summary
              </h2>
              <p className="text-xs text-slate-500">
                Continuous practical Computing attainment out of 25 marks per term (no written exams) across all classes.
              </p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100/80 text-xs font-bold text-slate-700">
                    <th className="px-4 py-3">Class &amp; Year</th>
                    <th className="px-3 py-3 text-center">Pupils</th>
                    <th className="px-3 py-3 text-center">Mean Mark (/25)</th>
                    <th className="px-3 py-3 text-center">Term 1 Avg</th>
                    <th className="px-3 py-3 text-center">Term 2 Avg</th>
                    <th className="px-3 py-3 text-center">Progression</th>
                    <th className="px-3 py-3 text-center">Greater Depth</th>
                    <th className="px-3 py-3 text-center">Expected</th>
                    <th className="px-3 py-3 text-center">Working Towards</th>
                    <th className="px-3 py-3 text-center">Diamonds</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {sltData.cohorts.map((cohort) => (
                    <tr key={cohort.className} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{cohort.className}</div>
                        <div className="text-xs text-slate-500">{cohort.yearGroup}</div>
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-semibold text-slate-800">
                        {cohort.pupilCount}
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-extrabold text-strand-systems-deep">
                        {formatTermMark25(cohort.meanMark25)}
                      </td>
                      <td className="px-3 py-3 text-center font-mono text-slate-700">
                        {cohort.t1Mean !== null ? `${cohort.t1Mean}%` : '—'}
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-bold text-slate-900">
                        {cohort.t2Mean !== null ? `${cohort.t2Mean}%` : '—'}
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-bold">
                        {cohort.delta !== null ? (
                          <span
                            className={
                              cohort.delta > 0
                                ? 'text-emerald-700'
                                : cohort.delta < 0
                                  ? 'text-strand-media-deep'
                                  : 'text-slate-600'
                            }
                          >
                            {cohort.delta > 0 ? `+${cohort.delta}%` : `${cohort.delta}%`}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-semibold text-strand-systems-deep">
                        {cohort.gdPct}%
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-semibold text-emerald-700">
                        {cohort.expPct}%
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-semibold text-amber-800">
                        {cohort.wtPct}%
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-semibold text-strand-systems-deep">
                        {cohort.diamonds}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Priority Support & Catch-Up Summary */}
          <section className="space-y-3">
            <h2 className="font-display text-base font-bold text-slate-900">
              Targeted Support &amp; Catch-Up Register
            </h2>
            {sltData.interventionList.length === 0 ? (
              <div className="studio-panel p-4 text-xs text-slate-600">
                All assessed pupils in this view are currently working at Expected or Greater Depth with zero unaddressed lesson absences.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {sltData.interventionList.map((row) => (
                  <div
                    key={row.pupil.code}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {row.pupil.displayName}{' '}
                        <span className="font-normal text-slate-500">({row.pupil.className})</span>
                      </div>
                      <div className="mt-0.5 text-slate-600">
                        {row.band === 'Working Towards'
                          ? `Working Towards (${row.avgPct ?? 0}% avg) — Guided Table scaffold`
                          : ''}
                        {row.band === 'Working Towards' && row.absentCount > 0 ? ' · ' : ''}
                        {row.absentCount > 0
                          ? `${row.absentCount} Catch-Up objective${row.absentCount === 1 ? '' : 's'} flagged (absent)`
                          : ''}
                      </div>
                    </div>
                    <AttainmentBadge band={row.band} />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* SLT Sign-Off Block */}
          <footer className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-5 text-xs text-slate-600 sm:grid-cols-2">
            <div>
              <div className="font-bold text-slate-900">Subject Lead Sign-Off</div>
              <p className="mt-1">
                {SCHOOL_INFO.teacherName} — {SCHOOL_INFO.subject} Lead, {SCHOOL_INFO.schoolName}
              </p>
              <div className="mt-5 border-b border-slate-300 w-56" />
              <div className="mt-1 text-xs text-slate-400">Signature &amp; Date</div>
            </div>
            <div>
              <div className="font-bold text-slate-900">Senior Leadership Team Review</div>
              <p className="mt-1">
                Computing Attainment &amp; Assessment for Learning Verification
              </p>
              <div className="mt-5 border-b border-slate-300 w-56" />
              <div className="mt-1 text-xs text-slate-400">SLT Reviewer &amp; Date</div>
            </div>
          </footer>
        </article>
      )}

      {mode === 'slt' && (
        <div className="no-print">
          <WholeSchoolInspectionSection db={db} selectedYear={selectedYear} />
        </div>
      )}

      {/* ============================================================================
          MODE B: INDIVIDUAL PUPIL PROGRESS DOSSIER (SINGLE-PAGE A4 PRINT READY)
          ============================================================================ */}
      {mode === 'dossier' && selectedPupil && dossierData && (
        <article ref={reportPrintRef} className="print-report-page studio-card p-6 sm:p-8 space-y-6">
          {/* Official School Dossier Header */}
          <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-slate-900 pb-5">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2.5 shrink-0">
                <img
                  src={SCHOOL_INFO.logoUrl}
                  alt="MyComputing Logic Prism Emblem"
                  loading="lazy"
                  decoding="async"
                  className="h-12 w-12 object-contain shrink-0"
                />
                <img
                  src={SCHOOL_INFO.schoolCrestUrl}
                  alt={`${SCHOOL_INFO.schoolName} official crest`}
                  loading="lazy"
                  decoding="async"
                  className="h-12 w-12 object-contain shrink-0"
                />
              </div>
              <div>
                <p className="text-xs font-bold text-strand-systems-deep">
                  {SCHOOL_INFO.schoolName} · {SCHOOL_INFO.subject}
                </p>
                <h1 className="mt-0.5 font-display text-2xl font-extrabold text-slate-950">
                  Pupil Progress Dossier — {selectedPupil.displayName}
                </h1>
                <p className="text-xs text-slate-600">
                  Class: <strong>{selectedPupil.className}</strong> ({selectedPupil.yearGroup}) · Pupil Code:{' '}
                  <strong className="font-mono">{selectedPupil.code}</strong> · Teacher:{' '}
                  <strong>{SCHOOL_INFO.teacherName}</strong>
                </p>
              </div>
            </div>

            <div className="flex flex-col items-end gap-1.5">
              <AttainmentBadge band={dossierData.band} />
              <span className="text-xs text-slate-500">{formattedDate}</span>
            </div>
          </header>

          {/* Pupil Executive Metrics Strip */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="studio-panel p-3.5 text-center tabular-nums">
              <div className="text-xs font-semibold text-slate-500">Overall Avg</div>
              <div className="mt-1 font-mono text-xl font-extrabold text-slate-950">
                {dossierData.overallAvg !== null ? `${dossierData.overallAvg}%` : '—'}
              </div>
            </div>
            <div className="studio-panel p-3.5 text-center tabular-nums">
              <div className="text-xs font-semibold text-slate-500">Term 1 → Term 2</div>
              <div className="mt-1 font-mono text-xl font-extrabold text-emerald-700">
                {dossierData.termDelta !== null
                  ? `${dossierData.termDelta >= 0 ? '+' : ''}${dossierData.termDelta}%`
                  : '—'}
              </div>
            </div>
            <div className="studio-panel p-3.5 text-center tabular-nums">
              <div className="text-xs font-semibold text-slate-500 flex items-center justify-center gap-1">
                <Award className="h-3 w-3 text-amber-500" />
                Verified Greens
              </div>
              <div className="mt-1 font-mono text-xl font-extrabold text-emerald-700">
                {dossierData.totalVerified}
              </div>
            </div>
            <div className="studio-panel p-3.5 text-center tabular-nums">
              <div className="text-xs font-semibold text-slate-500 flex items-center justify-center gap-1">
                <TrendingUp className="h-3 w-3 text-strand-systems-deep" />
                Levelled Up!
              </div>
              <div className="mt-1 font-mono text-xl font-extrabold text-strand-systems-deep">
                {dossierData.totalLevelledUp}
              </div>
            </div>
            <div className="studio-panel p-3.5 text-center tabular-nums">
              <div className="text-xs font-semibold text-slate-500 flex items-center justify-center gap-1">
                <Diamond className="h-3 w-3 text-strand-systems" />
                Boss Diamonds
              </div>
              <div className="mt-1 font-mono text-xl font-extrabold text-strand-systems-deep">
                {dossierData.totalExceeding}
              </div>
            </div>
            <div className="studio-panel p-3.5 text-center tabular-nums">
              <div className="text-xs font-semibold text-slate-500 flex items-center justify-center gap-1">
                <Zap className="h-3 w-3 text-amber-500" />
                Best 60s Sprint
              </div>
              <div className="mt-1 font-mono text-xl font-extrabold text-slate-900">
                {dossierData.bestSprint !== null ? dossierData.bestSprint : '—'}
              </div>
            </div>
          </section>

          {/* Unit-by-Unit Curriculum Journey Table */}
          <section className="space-y-2.5">
            <h2 className="font-display text-sm font-bold text-slate-700">
              {selectedPupil.yearGroup} Computing Curriculum Progression
            </h2>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100/80 font-bold text-slate-700">
                    <th className="px-4 py-2.5">Term</th>
                    <th className="px-4 py-2.5">Computing Unit</th>
                    <th className="px-3 py-2.5 text-center">Unit Average</th>
                    <th className="px-3 py-2.5 text-center">RAG Profile (G / A / R)</th>
                    <th className="px-3 py-2.5 text-center">Verified Greens</th>
                    <th className="px-3 py-2.5 text-center">Diamonds</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {dossierData.unitSummaries.map(({ unit, metrics }) => (
                    <tr key={unit.id}>
                      <td className="px-4 py-2.5 font-semibold text-slate-600 whitespace-nowrap">
                        {unit.term}
                      </td>
                      <td className="px-4 py-2.5 font-bold text-slate-900">{unit.title}</td>
                      <td className="px-3 py-2.5 text-center font-mono font-bold text-slate-900">
                        {metrics.unitAvgPct !== null ? `${metrics.unitAvgPct}%` : 'Not started'}
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono">
                        <span className="text-emerald-700 font-bold">{metrics.ragCounts.green}</span>
                        <span className="text-slate-400"> / </span>
                        <span className="text-amber-700 font-bold">{metrics.ragCounts.amber}</span>
                        <span className="text-slate-400"> / </span>
                        <span className="text-strand-media-deep font-bold">{metrics.ragCounts.red}</span>
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono font-semibold text-emerald-700">
                        {metrics.verifiedGreenCount}
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono font-semibold text-strand-systems-deep">
                        {metrics.exceedingCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Active Unit Lesson-by-Lesson Diagnostic Breakdown */}
          {dossierData.activeUnitSummary && (
            <section className="space-y-2.5">
              <h2 className="font-display text-sm font-bold text-slate-700">
                Active Unit Breakdown — {dossierData.activeUnitSummary.unit.title}
              </h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {dossierData.activeUnitSummary.metrics.unitLessons.map((lesson) => {
                  const rec = dossierData.activeUnitSummary!.metrics.lessonScoreMap[lesson.id];
                  return (
                    <div
                      key={lesson.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
                        <span>Lesson {lesson.lessonNumber}</span>
                        <span>{getGameTypeLabel(lesson.gameType)}</span>
                      </div>
                      <div className="text-xs font-bold text-slate-900 leading-snug">
                        {lesson.title}
                      </div>
                      <div className="pt-1 text-xs font-mono tabular-nums">
                        {rec?.absent ? (
                          <span className="text-amber-800 font-semibold">Absent — Catch-Up</span>
                        ) : rec?.score ? (
                          <div className="flex items-center justify-between">
                            <span>
                              First: <strong>{rec.score.firstScorePct}%</strong> · Best:{' '}
                              <strong className="text-emerald-700">{rec.score.bestScorePct}%</strong>
                            </span>
                            {rec.score.exceedingComplete && (
                              <span className="inline-flex items-center gap-0.5 text-strand-systems-deep font-bold">
                                <Sparkles className="h-3 w-3" />
                                Boss
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">Not attempted yet</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Teacher Observation & Editable British English Report Comment */}
          <section className="space-y-3 border-t border-slate-200 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-700">
                End-of-Term Computing Report Comment ({SCHOOL_INFO.teacherName})
              </h2>
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => setCommentDraft(dossierData.autoComment)}
                  className="studio-btn-secondary px-3 py-1.5 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Auto-Draft
                </button>
                <button
                  type="button"
                  onClick={handleCopyComment}
                  className="studio-btn-accent px-3 py-1.5 text-xs"
                >
                  {copiedComment ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedComment ? 'Copied' : 'Copy Comment'}
                </button>
              </div>
            </div>

            {dossierData.activeUnitSummary?.note?.note && (
              <div className="rounded-xl border border-blue-200/70 bg-strand-systems-tint/40 px-4 py-2.5 text-xs text-slate-700">
                <strong className="text-strand-systems-deep">Classroom Observation Note: </strong>
                {dossierData.activeUnitSummary.note.note}
              </div>
            )}

            {/* Editable textarea on screen, clean crisp paragraph in A4 print */}
            <textarea
              rows={4}
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
              className="studio-input w-full bg-white text-sm leading-relaxed no-print"
            />
            <p className="hidden print:block rounded-xl border border-slate-300 p-4 text-sm leading-relaxed text-slate-900">
              {commentDraft}
            </p>
          </section>

          {/* Deep-Dive Strand Radar, Term Timeline & Parent Snapshot */}
          <IndividualPupilDeepDivePanel db={db} student={selectedPupil} />

          {/* Pupil Computing Evidence Portfolio (Practical Moderation Evidence) */}
          {(selectedPupil.profile?.evidencePortfolio?.length ?? 0) > 0 && (
            <section className="space-y-2.5 border-t border-slate-200 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-extrabold text-slate-900">
                  Saved Computing Evidence Portfolio ({selectedPupil.profile?.evidencePortfolio?.length ?? 0} artefacts)
                </h2>
                <span className="font-mono text-xs font-bold text-slate-500">
                  Practical /25 Moderation Evidence
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {(selectedPupil.profile?.evidencePortfolio ?? []).slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5"
                  >
                    {item.dataUrl && (
                      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white p-1 flex items-center justify-center max-h-20">
                        <img
                          src={item.dataUrl}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          className="max-h-16 w-auto object-contain"
                        />
                      </div>
                    )}
                    <div className="text-xs font-extrabold text-slate-900 truncate">{item.title}</div>
                    <p className="text-xs text-slate-600 leading-snug">{item.summary}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Footer Sign-Off for Parents / SLT */}
          <footer className="grid grid-cols-2 gap-6 border-t border-slate-200 pt-4 text-xs text-slate-600">
            <div>
              <div className="font-bold text-slate-900">Computing Teacher</div>
              <div>{SCHOOL_INFO.teacherName}</div>
            </div>
            <div className="text-right">
              <div className="font-bold text-slate-900 break-words">{SCHOOL_INFO.schoolName}</div>
              <div>MyComputing · Assessment for Learning</div>
            </div>
          </footer>
        </article>
      )}

      {mode === 'unit-term' && <UnitAndTermReportsPanel />}
      {mode === 'bulk' && (
        <div className="space-y-6">
          <ReportCommentsAndYearbookPanel />
          <BulkClassReportCommentsPanel db={db} />
        </div>
      )}

      {/* Friday Parent Digest Modal (Microsoft Outlook Rich Text + ClassDojo Plain Text) */}
      {showDigestModal && fridayDigest && selectedDigestUnit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="friday-digest-title"
          onClick={() => setShowDigestModal(false)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 bg-canvas">
              <div>
                <p className="font-mono text-xs font-extrabold text-strand-systems">
                  Parent Communication · Outlook &amp; ClassDojo
                </p>
                <h2 id="friday-digest-title" className="font-display text-lg font-extrabold text-ink-primary">
                  Friday Parent Digest Generator
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowDigestModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                aria-label="Close Friday Parent Digest modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="digest-unit-select" className="block text-xs font-bold text-slate-700 mb-1">
                    Curriculum Unit (Word Wall Source)
                  </label>
                  <PrismSelect
                    id="digest-unit-select"
                    value={selectedDigestUnit.id}
                    onChange={(e) => setDigestUnitId(e.target.value)}
                    className="studio-input w-full py-1.5 px-3 text-xs font-semibold"
                  >
                    {activeUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.yearGroup} · {u.title}
                      </option>
                    ))}
                  </PrismSelect>
                </div>
                <div>
                  <label htmlFor="digest-class-label" className="block text-xs font-bold text-slate-700 mb-1">
                    Class Label (Optional, e.g. 4A)
                  </label>
                  <input
                    id="digest-class-label"
                    type="text"
                    value={digestClassLabel}
                    onChange={(e) => setDigestClassLabel(e.target.value)}
                    placeholder={`All ${selectedDigestUnit.yearGroup} Classes`}
                    className="studio-input w-full py-1.5 px-3 text-xs font-semibold"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5 text-xs cursor-pointer">
                <div>
                  <span className="font-extrabold text-emerald-950">
                    Bilingual Parent Summary (English + العربية)
                  </span>
                  <p className="text-xs text-emerald-800">
                    Appends a ready-to-paste Arabic RTL weekly summary for Doha families in Outlook &amp; ClassDojo.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={digestIncludeArabic}
                  onChange={(e) => setDigestIncludeArabic(e.target.checked)}
                  className="h-4 w-4 accent-strand-programming"
                />
              </label>

              <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3.5 text-xs">
                <div className="font-bold text-strand-systems-deep">Subject Line:</div>
                <div className="mt-0.5 font-semibold text-slate-900">{fridayDigest.subject}</div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-extrabold text-slate-500 mb-2">
                  Preview (Includes “3 Questions to Ask at Dinner” from Word Wall)
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-800">
                  {fridayDigest.plainText}
                </pre>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-canvas px-5 py-3.5">
              <button
                type="button"
                onClick={() => void handleCopyClassDojoDigest()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
              >
                {digestCopiedType === 'dojo' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied Plain Text for ClassDojo!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Plain Text (ClassDojo)
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => void handleCopyOutlookDigest()}
                className="studio-btn-primary text-xs px-4 py-2"
              >
                {digestCopiedType === 'outlook' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied Rich Text for Outlook!
                  </>
                ) : (
                  <>
                    <Mail className="h-3.5 w-3.5" />
                    Copy Rich Text (Microsoft Outlook)
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Star of the Week Microsoft Outlook Commendation Email Modal */}
      {showStarModal && starEmail && selectedStarPupil && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="star-email-title"
          onClick={() => setShowStarModal(false)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 bg-amber-50/70">
              <div>
                <p className="font-mono text-xs font-extrabold text-amber-800">
                  Parent Commendation · Microsoft Outlook
                </p>
                <h2 id="star-email-title" className="font-display text-lg font-extrabold text-ink-primary">
                  Star of the Week Email
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowStarModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-100 hover:text-slate-900"
                aria-label="Close Star of the Week modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="star-pupil-select" className="block text-xs font-bold text-slate-700 mb-1">
                    Select Pupil
                  </label>
                  <PrismSelect
                    id="star-pupil-select"
                    value={selectedStarPupil.code}
                    onChange={(e) => setStarPupilCode(e.target.value)}
                    className="studio-input w-full py-1.5 px-3 text-xs font-semibold"
                  >
                    {activeStudents.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.displayName} ({s.className} · {s.yearGroup})
                      </option>
                    ))}
                  </PrismSelect>
                </div>
                <div>
                  <label htmlFor="star-reason-input" className="block text-xs font-bold text-slate-700 mb-1">
                    Specific Praise (Optional)
                  </label>
                  <input
                    id="star-reason-input"
                    type="text"
                    value={starReason}
                    onChange={(e) => setStarReason(e.target.value)}
                    placeholder="e.g. debugging their Scratch sequence independently"
                    className="studio-input w-full py-1.5 px-3 text-xs font-semibold"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 text-xs">
                <div className="font-bold text-amber-900">Subject:</div>
                <div className="mt-0.5 font-semibold text-slate-900">{starEmail.subject}</div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-800">
                  {starEmail.body}
                </pre>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-canvas px-5 py-3.5">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(`Subject: ${starEmail.subject}\n\n${starEmail.body}`);
                    setStarCopied(true);
                    window.setTimeout(() => setStarCopied(false), 2200);
                  } catch {
                    // Ignore clipboard error
                  }
                }}
                className="studio-btn-secondary text-xs px-3.5 py-2"
              >
                {starCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    Copied Email!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy for Outlook
                  </>
                )}
              </button>
              <a
                href={starEmail.mailtoUrl}
                className="studio-btn-primary text-xs px-4 py-2 inline-flex items-center gap-1.5"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open in Microsoft Outlook
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone: 'slate' | 'indigo' | 'emerald' | 'amber';
}) {
  const valueTone = {
    slate: 'text-slate-950',
    indigo: 'text-strand-systems-deep',
    emerald: 'text-emerald-700',
    amber: 'text-amber-800',
  }[tone];

  return (
    <div className="studio-panel p-4 tabular-nums">
      <div className="text-xs font-bold text-slate-500">{label}</div>
      <div className={`mt-1.5 font-mono text-2xl font-extrabold ${valueTone}`}>{value}</div>
      <div className="mt-1 text-xs text-slate-600 leading-snug">{sub}</div>
    </div>
  );
}

function AttainmentBadge({ band }: { band: AttainmentBand }) {
  const styles = {
    'Greater Depth': 'exceeding-gradient shadow-xs',
    Expected: 'border border-emerald-300 bg-emerald-50 text-emerald-800',
    'Working Towards': 'border border-amber-300 bg-amber-50 text-amber-800',
    Unassessed: 'border border-slate-200 bg-slate-100 text-slate-600',
  }[band];

  return (
    <span className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-bold ${styles}`}>
      {band}
    </span>
  );
}
