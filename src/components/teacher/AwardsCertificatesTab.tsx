import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import {
  Award,
  Building2,
  CheckCircle2,
  Download,
  GraduationCap,
  Layers,
  Printer,
  Send,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { TeacherAwardKind, YearGroup } from '../../types/afl';
import {
  COMPUTING_RANKS,
  computePupilAwardsProfile,
  TEACHER_AWARD_PRESETS,
} from '../../utils/awardsAndLabHelpers';
import { buildHouseStyleCertificateHtml } from '../../utils/ipProtection';
import {
  buildAnnualProgressCertificatePayload,
  computeLongitudinalKpiReport,
} from '../../utils/longitudinalAnalyticsEngine';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { printHtmlDocument } from '../../utils/printHelper';
import { BadgeEmblem } from '../shared/BadgeEmblem';
import {
  type CertificateSpec,
  PrintableCertificateCard,
} from '../shared/PrintableCertificateCard';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';
import { PrismSelect } from '../shared/PrismSelect';

type StudioSubTab = 'award' | 'leaderboard' | 'certificates';
type CertMode =
  | 'single'
  | 'bulk-class'
  | 'bulk-year'
  | 'bulk-school'
  | 'bulk-stars'
  | 'bulk-top5';
type CertTheme =
  | 'annual-progress'
  | 'star-award'
  | 'rank-level'
  | 'badge-honour'
  | 'unit-graduate'
  | 'custom-formal';
type BulkEligibilityFilter = 'all' | 'assessed' | 'expected-plus';

const YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

export function AwardsCertificatesTab() {
  const db = useAfLDatabase();
  const [subTab, setSubTab] = useState<StudioSubTab>('award');
  const [selectedYear, setSelectedYear] = useState<YearGroup>('Year 3');
  const [selectedClass, setSelectedClass] = useState<string>('');

  // Award form state
  const [awardPupilCode, setAwardPupilCode] = useState<string>('');
  const [awardKind, setAwardKind] = useState<TeacherAwardKind>('star-of-the-week');
  const [awardTitle, setAwardTitle] = useState<string>(TEACHER_AWARD_PRESETS[0].title);
  const [awardCitation, setAwardCitation] = useState<string>(
    TEACHER_AWARD_PRESETS[0].defaultCitation
  );
  const [awardFeedback, setAwardFeedback] = useState<string | null>(null);

  // Certificate studio state
  const [certMode, setCertMode] = useState<CertMode>('single');
  const [certTheme, setCertTheme] = useState<CertTheme>('annual-progress');
  const [certEligibility, setCertEligibility] = useState<BulkEligibilityFilter>('all');
  const [certPupilCode, setCertPupilCode] = useState<string>('');
  const [certUnitId, setCertUnitId] = useState<string>('');
  const [certBadgeId, setCertBadgeId] = useState<string>('growth-hero');
  const [certCustomTitle, setCertCustomTitle] = useState<string>('Computing Excellence Award');
  const [certCustomCitation, setCertCustomCitation] = useState<string>('');
  const [isExportingBulk, setIsExportingBulk] = useState<boolean>(false);
  const [showAllPreview, setShowAllPreview] = useState<boolean>(false);

  const classesInYear = useMemo(() => {
    const set = new Set<string>();
    getVisibleSchoolStudents(db.students)
      .filter((s) => s.yearGroup === selectedYear)
      .forEach((s) => set.add(s.className));
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [db.students, selectedYear]);

  useEffect(() => {
    if (classesInYear.length > 0 && !classesInYear.includes(selectedClass)) {
      setSelectedClass(classesInYear[0]);
    }
  }, [classesInYear, selectedClass]);

  const classPupils = useMemo(
    () =>
      getVisibleSchoolStudents(db.students)
        .filter((s) => s.className === selectedClass)
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [db.students, selectedClass]
  );

  useEffect(() => {
    if (classPupils.length > 0) {
      if (!classPupils.some((p) => p.code === awardPupilCode)) {
        setAwardPupilCode(classPupils[0].code);
      }
      if (!classPupils.some((p) => p.code === certPupilCode)) {
        setCertPupilCode(classPupils[0].code);
      }
    }
  }, [classPupils, awardPupilCode, certPupilCode]);

  const yearUnits = useMemo(
    () =>
      db.units
        .filter((u) => !u.isArchived && u.yearGroup === selectedYear)
        .sort((a, b) => (a.unitNumber ?? 0) - (b.unitNumber ?? 0)),
    [db.units, selectedYear]
  );

  useEffect(() => {
    if (yearUnits.length > 0 && !yearUnits.some((u) => u.id === certUnitId)) {
      setCertUnitId(yearUnits[0].id);
    }
  }, [yearUnits, certUnitId]);

  const classProfiles = useMemo(
    () =>
      classPupils
        .map((student) => computePupilAwardsProfile(db, student))
        .sort((a, b) => b.xp - a.xp || b.unlockedBadgeCount - a.unlockedBadgeCount),
    [db, classPupils]
  );

  const classTeacherAwards = useMemo(() => {
    const all = db.settings.schedule.teacherAwards ?? [];
    return all.filter((a) => a.className === selectedClass);
  }, [db.settings.schedule.teacherAwards, selectedClass]);

  const studentNameMap = useMemo(
    () => new Map(db.students.map((s) => [s.code, s.displayName])),
    [db.students]
  );

  const formattedDate = useMemo(
    () =>
      new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date()),
    []
  );

  const handleSelectPreset = (kind: TeacherAwardKind) => {
    setAwardKind(kind);
    const preset = TEACHER_AWARD_PRESETS.find((p) => p.kind === kind);
    if (preset) {
      setAwardTitle(preset.title);
      setAwardCitation(preset.defaultCitation);
    }
  };

  const handleSendAward = (e: FormEvent) => {
    e.preventDefault();
    const pupil = classPupils.find((p) => p.code === awardPupilCode);
    if (!pupil || !awardTitle.trim() || !awardCitation.trim()) return;

    dataService.awardTeacherBadge({
      studentCode: pupil.code,
      className: pupil.className,
      yearGroup: pupil.yearGroup,
      kind: awardKind,
      title: awardTitle.trim(),
      citation: awardCitation.trim(),
      awardedBy: SCHOOL_INFO.teacherName,
    });

    magicSoundFx.playVictoryFanfare();
    setAwardFeedback(`Awarded “${awardTitle.trim()}” (+80 XP) to ${pupil.displayName}!`);
    window.setTimeout(() => setAwardFeedback(null), 3500);
  };

  const openSingleCertForPupil = (studentCode: string, theme: CertTheme = 'rank-level') => {
    setCertPupilCode(studentCode);
    setCertMode('single');
    setCertTheme(theme);
    setSubTab('certificates');
  };

  const allSchoolPupils = useMemo(
    () =>
      getVisibleSchoolStudents(db.students).sort(
        (a, b) =>
          a.yearGroup.localeCompare(b.yearGroup, undefined, { numeric: true }) ||
          a.className.localeCompare(b.className, undefined, { numeric: true }) ||
          a.displayName.localeCompare(b.displayName)
      ),
    [db.students]
  );

  const yearPupils = useMemo(
    () => allSchoolPupils.filter((s) => s.yearGroup === selectedYear),
    [allSchoolPupils, selectedYear]
  );

  // Longitudinal trajectories for Annual Progress certificates & attainment eligibility filters
  const trajectoryByCode = useMemo(() => {
    if (
      subTab !== 'certificates' ||
      (certTheme !== 'annual-progress' && certEligibility === 'all')
    ) {
      return new Map<string, ReturnType<typeof computeLongitudinalKpiReport>['trajectories'][number]>();
    }
    const yearFilter = certMode === 'bulk-school' ? 'All KS2' : selectedYear;
    const report = computeLongitudinalKpiReport({
      db,
      scope: 'year',
      yearFilter,
      termFilter: 'Term 1',
    });
    return new Map(report.trajectories.map((row) => [row.student.code, row]));
  }, [db, subTab, certTheme, certEligibility, certMode, selectedYear]);

  // Build printable certificates list (1 for single, or bulk for Class / Year Group / Whole School)
  const certificatesToRender = useMemo<CertificateSpec[]>(() => {
    const selectedUnit = yearUnits.find((u) => u.id === certUnitId);
    const activeTeacher = SCHOOL_INFO.teacherName;

    const buildForStudent = (student: (typeof allSchoolPupils)[number]): CertificateSpec => {
      if (certTheme === 'annual-progress') {
        const traj = trajectoryByCode.get(student.code);
        if (traj) {
          const payload = buildAnnualProgressCertificatePayload(traj, activeTeacher, formattedDate);
          return {
            ...payload,
            citation: certCustomCitation.trim() || payload.citation,
          };
        }
        return {
          recipientName: student.displayName,
          className: student.className,
          yearGroup: student.yearGroup,
          categoryLabel: 'Annual Computing Progress Certificate',
          awardTitle: 'Annual Key Stage 2 Computing Commendation',
          citation:
            certCustomCitation.trim() ||
            'In recognition of enthusiastic participation, responsible digital citizenship, and Computing learning throughout the 2026–2027 Academic Year.',
          dateLabel: formattedDate,
          signedBy: activeTeacher,
          roleTitle: 'KS2 Computing Specialist',
          attainmentBand: 'Unassessed',
          certificateRef: `NIS-KS2-${student.className}-2026`,
          progressMetrics: [
            { label: 'Term 1 (/25)', value: '—' },
            { label: 'Term 2 (/25)', value: '—' },
            { label: 'Term 3 (/25)', value: '—' },
            { label: 'Year Average', value: '—', accent: 'cobalt' },
            { label: 'Quiz Mastery', value: '—', accent: 'emerald' },
          ],
        };
      }

      if (certTheme === 'custom-formal') {
        return {
          recipientName: student.displayName,
          className: student.className,
          yearGroup: student.yearGroup,
          categoryLabel: 'Certificate of Achievement',
          awardTitle: certCustomTitle.trim() || 'Computing Excellence Award',
          citation:
            certCustomCitation.trim() ||
            'For outstanding commitment, creative digital problem-solving, and exemplary conduct in Key Stage 2 Computing.',
          dateLabel: formattedDate,
          signedBy: activeTeacher,
          roleTitle: 'KS2 Computing Specialist',
          certificateRef: `NIS-KS2-${student.className}-2026`,
        };
      }

      const profile =
        classProfiles.find((p) => p.student.code === student.code) ??
        computePupilAwardsProfile(db, student);

      if (certTheme === 'rank-level') {
        return {
          recipientName: profile.student.displayName,
          className: profile.student.className,
          yearGroup: profile.student.yearGroup,
          categoryLabel: 'Certificate of Achievement',
          awardTitle: `Level ${profile.rank.level}: ${profile.rank.title}`,
          citation:
            certCustomCitation.trim() ||
            `${profile.rank.motto} Earned through consistent effort, lesson challenges, and confident Computing mastery.`,
          dateLabel: formattedDate,
          signedBy: activeTeacher,
          roleTitle: 'KS2 Computing Specialist',
          metaLine: `${profile.xp} XP · ${profile.unlockedBadgeCount} of ${profile.badges.length} Badges Unlocked`,
          certificateRef: `NIS-KS2-${profile.student.className}-2026`,
        };
      }
      if (certTheme === 'unit-graduate') {
        const pupilUnit =
          selectedUnit && selectedUnit.yearGroup === profile.student.yearGroup
            ? selectedUnit
            : db.units.find((u) => !u.isArchived && u.yearGroup === profile.student.yearGroup) ??
              selectedUnit;
        return {
          recipientName: profile.student.displayName,
          className: profile.student.className,
          yearGroup: profile.student.yearGroup,
          categoryLabel: 'Certificate of Unit Mastery',
          awardTitle: `${pupilUnit?.title ?? 'Computing Unit'} Graduate`,
          citation:
            certCustomCitation.trim() ||
            `For demonstrating secure understanding, practical digital creativity, and proud perseverance throughout ${pupilUnit?.title ?? 'this Computing unit'}.`,
          dateLabel: formattedDate,
          signedBy: activeTeacher,
          roleTitle: 'KS2 Computing Specialist',
          metaLine: `${pupilUnit?.term ?? '2026–2027'} · ${pupilUnit?.strand ?? 'Computing Curriculum'}`,
          certificateRef: `NIS-KS2-${profile.student.className}-2026`,
        };
      }
      if (certTheme === 'badge-honour') {
        const badge =
          profile.badges.find((b) => b.id === certBadgeId) ??
          profile.badges.find((b) => b.unlocked) ??
          profile.badges[0];
        return {
          recipientName: profile.student.displayName,
          className: profile.student.className,
          yearGroup: profile.student.yearGroup,
          categoryLabel: 'Certificate of Computing Distinction',
          awardTitle: `${badge.title} Honour`,
          citation: certCustomCitation.trim() || badge.description,
          dateLabel: formattedDate,
          signedBy: activeTeacher,
          roleTitle: 'KS2 Computing Specialist',
          metaLine: `Rank: Level ${profile.rank.level} ${profile.rank.title} · ${profile.xp} XP`,
          certificateRef: `NIS-KS2-${profile.student.className}-2026`,
        };
      }
      // star-award
      const latestStar = profile.teacherAwards[0];
      return {
        recipientName: profile.student.displayName,
        className: profile.student.className,
        yearGroup: profile.student.yearGroup,
        categoryLabel: 'Certificate of Commendation',
        awardTitle: latestStar?.title ?? 'Computing Star of the Week',
        citation:
          certCustomCitation.trim() ||
          latestStar?.citation ||
          'For outstanding enthusiasm, kindness in the Computing Lab, and impressive progress this week.',
        dateLabel: formattedDate,
        signedBy: activeTeacher,
        roleTitle: 'KS2 Computing Specialist',
        metaLine: `Rank: Level ${profile.rank.level} ${profile.rank.title} · ${profile.unlockedBadgeCount} Badges`,
        certificateRef: `NIS-KS2-${profile.student.className}-2026`,
      };
    };

    let targetStudents: typeof allSchoolPupils = [];
    if (certMode === 'bulk-school') {
      targetStudents = allSchoolPupils;
    } else if (certMode === 'bulk-year') {
      targetStudents = yearPupils;
    } else if (certMode === 'bulk-class') {
      targetStudents = classPupils;
    } else if (certMode === 'bulk-stars') {
      const starredCodes = new Set(classTeacherAwards.map((a) => a.studentCode));
      const matching = classPupils.filter((p) => starredCodes.has(p.code));
      targetStudents = matching.length > 0 ? matching : classPupils.slice(0, 3);
    } else if (certMode === 'bulk-top5') {
      targetStudents = classProfiles.slice(0, 5).map((p) => p.student);
    } else {
      const single = classPupils.find((p) => p.code === certPupilCode) ?? classPupils[0];
      targetStudents = single ? [single] : [];
    }

    if (certMode !== 'single' && certEligibility !== 'all') {
      targetStudents = targetStudents.filter((st) => {
        const traj = trajectoryByCode.get(st.code);
        if (!traj || traj.overallMark === null) return false;
        if (certEligibility === 'expected-plus') return traj.overallMark >= 15;
        return true;
      });
    }

    return targetStudents.map(buildForStudent);
  }, [
    db,
    certMode,
    certTheme,
    certEligibility,
    certPupilCode,
    certUnitId,
    certBadgeId,
    certCustomTitle,
    certCustomCitation,
    allSchoolPupils,
    yearPupils,
    classPupils,
    classProfiles,
    classTeacherAwards,
    trajectoryByCode,
    yearUnits,
    formattedDate,
  ]);

  const certScopeLabel = useMemo(() => {
    if (certMode === 'bulk-school') return 'Whole School (All KS2)';
    if (certMode === 'bulk-year') return `${selectedYear} (All Classes)`;
    if (certMode === 'bulk-class') return `Class ${selectedClass} (All Pupils)`;
    if (certMode === 'bulk-stars') return `Class ${selectedClass} Star Recipients`;
    if (certMode === 'bulk-top5') return `Class ${selectedClass} Top 5 Leaders`;
    const pupil = classPupils.find((p) => p.code === certPupilCode) ?? classPupils[0];
    return pupil ? pupil.displayName : `Class ${selectedClass}`;
  }, [certMode, selectedYear, selectedClass, classPupils, certPupilCode]);

  const certBaseFilename = useMemo(() => {
    const scopeSlug =
      certMode === 'bulk-school'
        ? 'Whole-School-KS2'
        : certMode === 'bulk-year'
          ? selectedYear.replace(/\s+/g, '-')
          : certMode === 'single'
            ? (certificatesToRender[0]?.recipientName || selectedClass)
            : `Class-${selectedClass}`;
    return `NIS-West-Bay-${certTheme}-${scopeSlug}-Certificates`;
  }, [certMode, certTheme, selectedYear, selectedClass, certificatesToRender]);

  const handleDownloadBulkPdf = async () => {
    if (certificatesToRender.length === 0 || isExportingBulk) return;
    setIsExportingBulk(true);
    try {
      const { exportHouseStyleCertificatesPdf } = await import(
        '../../utils/houseStyleCertificatePdf'
      );
      await exportHouseStyleCertificatesPdf(certificatesToRender, certBaseFilename);
    } finally {
      setIsExportingBulk(false);
    }
  };

  const handlePrintCertificates = () => {
    if (certificatesToRender.length === 0) return;
    const htmlPages = certificatesToRender
      .map((spec, idx) => {
        const cardHtml = buildHouseStyleCertificateHtml({
          recipientName: spec.recipientName,
          className: spec.className,
          yearGroup: spec.yearGroup,
          categoryLabel: spec.categoryLabel,
          awardTitle: spec.awardTitle,
          citation: spec.citation,
          dateLabel: spec.dateLabel,
          signedBy: spec.signedBy || SCHOOL_INFO.teacherName,
          roleTitle: spec.roleTitle,
          metaLine: spec.metaLine,
          attainmentBand: spec.attainmentBand,
          certificateRef: spec.certificateRef,
          progressMetrics: spec.progressMetrics,
        });
        return `<div style="${idx > 0 ? 'page-break-before:always;break-before:page;' : ''}">${cardHtml}</div>`;
      })
      .join('\n');

    printHtmlDocument({
      title: `${certScopeLabel} — Formal Computing Certificates`,
      bodyHtml: htmlPages,
      landscape: true,
      showWatermark: false,
    });
  };

  const classStats = useMemo(() => {
    const totalBadges = classProfiles.reduce((acc, p) => acc + p.unlockedBadgeCount, 0);
    const avgXp =
      classProfiles.length > 0
        ? Math.round(classProfiles.reduce((acc, p) => acc + p.xp, 0) / classProfiles.length)
        : 0;
    const levelUps = classProfiles.reduce((acc, p) => acc + p.stats.levelledUpCount, 0);
    return { totalBadges, avgXp, levelUps };
  }, [classProfiles]);

  return (
    <div className="space-y-6">
      {/* Top Scope Bar + Sub-Navigation (Hidden on Print) */}
      <section className="studio-card p-5 space-y-4 no-print">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-semibold text-strand-systems">
              MyComputing Rewards · 10 Ranks · 16 Badges · Printable Certificates
            </p>
            <h1 className="mt-1 font-display text-xl font-extrabold text-slate-900">
              Badges, Levels &amp; Printable Certificate Studio
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">
              Celebrate progress in Class {selectedClass}, send personal Star Awards straight to pupils’ portals, and print NIS West Bay certificates in one click.
            </p>
          </div>

          {/* Year Group & Class Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border-2 border-slate-300 bg-slate-100 p-1">
              {YEAR_GROUPS.map((yg) => (
                <button
                  key={yg}
                  type="button"
                  onClick={() => setSelectedYear(yg)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                    selectedYear === yg
                      ? 'border-strand-systems-deep bg-strand-systems text-white shadow-xs'
                      : 'border-slate-300 bg-white text-slate-800 hover:border-blue-500 hover:bg-strand-systems-tint'
                  }`}
                >
                  {yg}
                </button>
              ))}
            </div>

            <PrismSelect
              aria-label="Select class"
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="studio-input py-1.5 text-xs font-bold"
            >
              {classesInYear.map((cls) => (
                <option key={cls} value={cls}>
                  Class {cls}
                </option>
              ))}
            </PrismSelect>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold text-slate-500">Class Pupils</p>
            <p className="mt-0.5 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
              {classProfiles.length}
            </p>
          </div>
          <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/70 px-4 py-3">
            <p className="text-xs font-semibold text-strand-systems-deep">Average Computing XP</p>
            <p className="mt-0.5 font-display text-2xl font-extrabold text-strand-systems-deep tabular-nums">
              {classStats.avgXp} XP
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
            <p className="text-xs font-semibold text-amber-900">Badges Unlocked</p>
            <p className="mt-0.5 font-display text-2xl font-extrabold text-amber-950 tabular-nums">
              {classStats.totalBadges}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
            <p className="text-xs font-semibold text-emerald-900">Teacher Star Awards</p>
            <p className="mt-0.5 font-display text-2xl font-extrabold text-emerald-950 tabular-nums">
              {classTeacherAwards.length}
            </p>
          </div>
        </div>

        {/* Sub-tab Switcher */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
          <button
            type="button"
            onClick={() => setSubTab('award')}
            className={subTab === 'award' ? 'studio-tab-active' : 'studio-tab-inactive'}
          >
            <Star className="h-4 w-4" />
            <span>1. Award Teacher Stars</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('leaderboard')}
            className={subTab === 'leaderboard' ? 'studio-tab-active' : 'studio-tab-inactive'}
          >
            <Trophy className="h-4 w-4" />
            <span>2. Class Ranks &amp; Badges</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('certificates')}
            className={subTab === 'certificates' ? 'studio-tab-active' : 'studio-tab-inactive'}
          >
            <Printer className="h-4 w-4" />
            <span>3. Printable Certificate Studio</span>
          </button>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* SUB-TAB 1: AWARD TEACHER CUSTOM STAR BADGES & SHOUT-OUTS              */}
      {/* ===================================================================== */}
      {subTab === 'award' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch no-print">
          <form onSubmit={handleSendAward} className="studio-card p-6 space-y-5 lg:col-span-7">
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                Send a Personal Computing Star Award
              </h2>
              <p className="text-sm text-slate-600">
                Appears immediately in the pupil’s Trophy Room with +80 bonus XP and unlocks their printable certificate.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Select Pupil in Class {selectedClass}
              </label>
              <PrismSelect
                value={awardPupilCode}
                onChange={(e) => setAwardPupilCode(e.target.value)}
                className="studio-input w-full"
              >
                {classPupils.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.displayName} ({p.code})
                  </option>
                ))}
              </PrismSelect>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-700 mb-2">Choose Award Category</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {TEACHER_AWARD_PRESETS.map((preset) => {
                  const active = awardKind === preset.kind;
                  return (
                    <button
                      key={preset.kind}
                      type="button"
                      onClick={() => handleSelectPreset(preset.kind)}
                      className={`rounded-xl border-2 px-3.5 py-2.5 text-left transition-all ${
                        active
                          ? 'border-strand-systems-deep bg-strand-systems-tint text-strand-systems-deep shadow-xs'
                          : 'border-slate-300 bg-white text-slate-800 hover:border-blue-400 hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-sm font-bold">{preset.title}</p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">
                        {preset.defaultCitation}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Award Headline
                </label>
                <input aria-label="Award Headline"
                  type="text"
                  maxLength={80}
                  value={awardTitle}
                  onChange={(e) => setAwardTitle(e.target.value)}
                  className="studio-input w-full"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Personal Teacher Shout-Out (shown on Pupil Portal &amp; Certificate)
                </label>
                <textarea
                  rows={3}
                  maxLength={260}
                  value={awardCitation}
                  onChange={(e) => setAwardCitation(e.target.value)}
                  className="studio-input w-full"
                  required
                />
              </div>
            </div>

            {awardFeedback && (
              <div className="flex items-center gap-2 rounded-xl border-2 border-emerald-400 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-950">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>{awardFeedback}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" className="studio-btn-primary">
                <Send className="h-4 w-4" />
                <span>Award Badge &amp; +80 XP</span>
              </button>
              {awardPupilCode && (
                <button
                  type="button"
                  onClick={() => openSingleCertForPupil(awardPupilCode, 'star-award')}
                  className="studio-btn-secondary"
                >
                  <Printer className="h-4 w-4" />
                  <span>Preview &amp; Print Certificate</span>
                </button>
              )}
            </div>
          </form>

          {/* Recent Teacher Star Awards in this Class */}
          <div className="studio-card p-6 space-y-4 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                Class {selectedClass} Hall of Commendations
              </h2>
              <span className="text-xs font-bold text-strand-systems-deep tabular-nums">
                {classTeacherAwards.length} awarded
              </span>
            </div>

            {classTeacherAwards.length === 0 ? (
              <div className="house-placeholder-empty p-6 text-center">
                <Award className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm font-bold text-slate-800">
                  No Teacher Star Awards yet in Class {selectedClass}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Use the form on the left to nominate your Computing Star of the Week or Kind Coding Buddy.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                {classTeacherAwards.map((aw) => (
                  <div
                    key={aw.id}
                    className="rounded-xl border border-amber-300 bg-amber-50/50 p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-slate-900">
                          {studentNameMap.get(aw.studentCode) ?? aw.studentCode}
                        </p>
                        <p className="text-xs font-bold text-amber-900">{aw.title}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openSingleCertForPupil(aw.studentCode, 'star-award')}
                          className="rounded-lg border border-blue-400 bg-white px-2.5 py-1 text-xs font-bold text-strand-systems-deep hover:bg-strand-systems-tint"
                        >
                          Cert
                        </button>
                        <button
                          type="button"
                          aria-label="Remove award"
                          onClick={() => dataService.removeTeacherAward(aw.id)}
                          className="rounded-lg border border-red-300 bg-white p-1 text-strand-media-deep hover:bg-strand-media-tint"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-700">“{aw.citation}”</p>
                    <p className="text-xs text-slate-500">
                      Awarded {new Date(aw.awardedAt).toLocaleDateString('en-GB')} · {aw.awardedBy}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Rank Ladder Reference */}
            <div className="border-t border-slate-200 pt-4">
              <p className="text-xs font-bold text-slate-700 mb-2">
                10-Level Computing Rank Ladder
              </p>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                {COMPUTING_RANKS.map((r) => (
                  <div
                    key={r.level}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5"
                  >
                    <span className="font-bold text-slate-800 truncate">
                      Lv {r.level} · {r.title}
                    </span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {r.minXp}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: CLASS RANKS & BADGE MATRIX                                 */}
      {/* ===================================================================== */}
      {subTab === 'leaderboard' && (
        <section className="studio-card overflow-hidden no-print">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                Class {selectedClass} Computing Ranks &amp; Badges
              </h2>
              <p className="text-xs text-slate-600">
                XP updates live from lesson check-ins, Verified Greens, Red/Amber level-ups, mini-games, sprints, and Teacher Stars.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCertMode('bulk-top5');
                setCertTheme('rank-level');
                setSubTab('certificates');
              }}
              className="studio-btn-accent text-xs"
            >
              <Printer className="h-4 w-4" />
              <span>Print Top 5 Certificates</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Pupil</th>
                  <th className="px-4 py-3">Computing Rank</th>
                  <th className="px-4 py-3">XP Progress</th>
                  <th className="px-4 py-3 text-center">Badges</th>
                  <th className="px-4 py-3 text-center">Level-Ups</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {classProfiles.map((p, idx) => (
                  <tr key={p.student.code} className="hover:bg-strand-systems-tint/30">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{p.student.displayName}</p>
                      <p className="font-mono text-xs text-slate-500">{p.student.code}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-bold text-strand-systems-deep">
                        Lv {p.rank.level} · {p.rank.title}
                      </span>
                    </td>
                    <td className="px-4 py-3 min-w-[160px]">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-700 tabular-nums">
                        <span>{p.xp} XP</span>
                        <span>{p.progressToNextPct}%</span>
                      </div>
                      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-strand-systems transition-all"
                          style={{ width: `${p.progressToNextPct}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center font-mono font-bold text-amber-900 tabular-nums">
                      {p.unlockedBadgeCount}/{p.badges.length}
                    </td>
                    <td className="px-4 py-3 text-center font-mono font-bold text-emerald-800 tabular-nums">
                      {p.stats.levelledUpCount}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setAwardPupilCode(p.student.code);
                            setSubTab('award');
                          }}
                          className="rounded-lg border border-amber-400 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-950 hover:bg-amber-100"
                        >
                          Award Star
                        </button>
                        <button
                          type="button"
                          onClick={() => openSingleCertForPupil(p.student.code, 'rank-level')}
                          className="rounded-lg border border-blue-400 bg-white px-2.5 py-1 text-xs font-bold text-strand-systems-deep hover:bg-strand-systems-tint"
                        >
                          Certificate
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 3: PRINTABLE CERTIFICATE STUDIO (SINGLE & BULK A4 LANDSCAPE)  */}
      {/* ===================================================================== */}
      {subTab === 'certificates' && (
        <div className="space-y-6">
          {/* Controls Panel (Hidden on Print) */}
          <section className="studio-card p-5 space-y-5 no-print">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-display text-lg font-extrabold text-slate-900">
                  Formal NIS West Bay Certificate Studio &amp; Bulk Generator
                </h2>
                <p className="text-xs text-slate-600">
                  Generate high-formatted A4 landscape formal certificates for a single pupil, an entire class, a full year group, or the whole KS2 school in one click.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={certificatesToRender.length === 0 || isExportingBulk}
                  onClick={() => void handleDownloadBulkPdf()}
                  className="studio-btn-primary disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  <span>
                    {isExportingBulk
                      ? `Generating ${certificatesToRender.length} Pages…`
                      : `Download Formal PDF (${certificatesToRender.length})`}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={certificatesToRender.length === 0}
                  onClick={handlePrintCertificates}
                  className="studio-btn-secondary disabled:opacity-50"
                >
                  <Printer className="h-4 w-4" />
                  <span>
                    Print {certificatesToRender.length}{' '}
                    {certificatesToRender.length === 1 ? 'Certificate' : 'Certificates'}
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Recipient Bulk Scope (Whole School / Year Group / Class / Single) */}
              <div className="lg:col-span-4 space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  1. Recipient Scope (Single or Bulk)
                </label>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
                  {(
                    [
                      {
                        id: 'single' as const,
                        label: 'Single Pupil Certificate',
                        count: 1,
                        icon: Sparkles,
                      },
                      {
                        id: 'bulk-class' as const,
                        label: `Entire Class (${selectedClass})`,
                        count: classPupils.length,
                        icon: Users,
                      },
                      {
                        id: 'bulk-year' as const,
                        label: `Entire Year Group (${selectedYear})`,
                        count: yearPupils.length,
                        icon: Layers,
                      },
                      {
                        id: 'bulk-school' as const,
                        label: 'Whole School (All KS2: Years 3–6)',
                        count: allSchoolPupils.length,
                        icon: Building2,
                      },
                      {
                        id: 'bulk-stars' as const,
                        label: `Class ${selectedClass} Star Recipients`,
                        count: Math.max(
                          new Set(classTeacherAwards.map((a) => a.studentCode)).size,
                          Math.min(3, classPupils.length)
                        ),
                        icon: Star,
                      },
                      {
                        id: 'bulk-top5' as const,
                        label: `Top 5 Rank Leaders (${selectedClass})`,
                        count: Math.min(5, classProfiles.length),
                        icon: Trophy,
                      },
                    ]
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = certMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setCertMode(item.id);
                          setShowAllPreview(false);
                        }}
                        className={`flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-left text-xs font-bold transition-colors ${
                          active
                            ? 'border-strand-systems-deep bg-strand-systems-tint text-strand-systems-deep'
                            : 'border-slate-300 bg-white text-slate-800 hover:border-blue-400'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span
                          className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-xs font-extrabold tabular-nums ${
                            active
                              ? 'bg-strand-systems text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Certificate Format & Filter Options */}
              <div className="lg:col-span-4 space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    2. Certificate Format
                  </label>
                  <PrismSelect
                    value={certTheme}
                    onChange={(e) => setCertTheme(e.target.value as CertTheme)}
                    className="studio-input w-full text-xs font-bold"
                  >
                    <option value="annual-progress">
                      Annual Computing Progress Certificate (T1–T3 Marks)
                    </option>
                    <option value="star-award">Teacher Star Award / Star of the Week</option>
                    <option value="rank-level">Computing Rank Level-Up (Lv 1–10)</option>
                    <option value="badge-honour">Specific Achievement Badge</option>
                    <option value="unit-graduate">Unit Mastery Graduate</option>
                    <option value="custom-formal">Custom Formal Award (Whole-School / Assembly)</option>
                  </PrismSelect>
                </div>

                {certMode === 'single' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Pupil</label>
                    <PrismSelect
                      value={certPupilCode}
                      onChange={(e) => setCertPupilCode(e.target.value)}
                      className="studio-input w-full text-xs font-bold"
                    >
                      {classPupils.map((p) => (
                        <option key={p.code} value={p.code}>
                          {p.displayName}
                        </option>
                      ))}
                    </PrismSelect>
                  </div>
                )}

                {certMode !== 'single' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Bulk Eligibility Filter
                    </label>
                    <PrismSelect
                      value={certEligibility}
                      onChange={(e) => setCertEligibility(e.target.value as BulkEligibilityFilter)}
                      className="studio-input w-full text-xs font-bold"
                    >
                      <option value="all">All Active Pupils in Scope</option>
                      <option value="assessed">Assessed Pupils Only (With Recorded Marks)</option>
                      <option value="expected-plus">
                        Expected Standard &amp; Greater Depth Only (15+/25)
                      </option>
                    </PrismSelect>
                  </div>
                )}

                {certTheme === 'unit-graduate' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Unit</label>
                    <PrismSelect
                      value={certUnitId}
                      onChange={(e) => setCertUnitId(e.target.value)}
                      className="studio-input w-full text-xs font-bold"
                    >
                      {yearUnits.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.term} · {u.title}
                        </option>
                      ))}
                    </PrismSelect>
                  </div>
                )}

                {certTheme === 'badge-honour' && classProfiles[0] && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Badge</label>
                    <PrismSelect
                      value={certBadgeId}
                      onChange={(e) => setCertBadgeId(e.target.value)}
                      className="studio-input w-full text-xs font-bold"
                    >
                      {classProfiles[0].badges.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.title} ({b.category})
                        </option>
                      ))}
                    </PrismSelect>
                  </div>
                )}

                {certTheme === 'custom-formal' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Custom Formal Award Title
                    </label>
                    <input aria-label="Safer Internet Day Ambassador"
                      type="text"
                      maxLength={80}
                      value={certCustomTitle}
                      onChange={(e) => setCertCustomTitle(e.target.value)}
                      placeholder="e.g., Safer Internet Day Ambassador"
                      className="studio-input w-full text-xs font-bold"
                    />
                  </div>
                )}
              </div>

              {/* Optional Custom Citation */}
              <div className="lg:col-span-4 space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  3. Custom Citation (optional — leave blank for smart default)
                </label>
                <textarea
                  rows={5}
                  maxLength={240}
                  placeholder="e.g., For demonstrating outstanding digital citizenship, creativity, and perseverance in Key Stage 2 Computing."
                  value={certCustomCitation}
                  onChange={(e) => setCertCustomCitation(e.target.value)}
                  className="studio-input w-full text-xs"
                />
                <div className="rounded-xl border border-amber-300/80 bg-strand-data-tint px-3 py-2 text-xs font-semibold text-strand-data-deep">
                  <span className="inline-flex items-center gap-1.5 font-extrabold">
                    <GraduationCap className="h-3.5 w-3.5 shrink-0" />
                    Ready to export: {certificatesToRender.length} A4 landscape{' '}
                    {certificatesToRender.length === 1 ? 'page' : 'pages'} ({certScopeLabel})
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Bulk Preview Summary Bar when generating > 3 certificates */}
          {certificatesToRender.length > 3 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-strand-systems/40 bg-strand-systems-tint px-4 py-3 text-xs text-strand-systems-deep no-print">
              <div className="space-y-0.5">
                <p className="font-extrabold">
                  Bulk Pack Ready: {certificatesToRender.length} Formal Certificates ({certScopeLabel})
                </p>
                <p className="text-xs text-slate-700">
                  Showing {showAllPreview ? certificatesToRender.length : 3} sample{' '}
                  {showAllPreview ? 'certificates' : 'previews'} below to keep your browser fast — clicking{' '}
                  <strong>Download Formal PDF ({certificatesToRender.length})</strong> exports every single pupil on their own formal A4 landscape page.
                </p>
              </div>
              {certificatesToRender.length <= 35 && (
                <button
                  type="button"
                  onClick={() => setShowAllPreview((v) => !v)}
                  className="studio-btn-secondary text-xs px-3 py-1.5"
                >
                  {showAllPreview ? 'Show First 3 Only' : `Preview All ${certificatesToRender.length}`}
                </button>
              )}
            </div>
          )}

          {/* Printable Certificate Stack (Sampled for large whole-school batches) */}
          {certificatesToRender.length === 0 ? (
            <div className="studio-card p-8 text-center text-sm text-slate-600 no-print">
              No pupils matched the selected scope and eligibility filter. Switch the eligibility filter to{' '}
              <strong>All Active Pupils in Scope</strong> to include everyone.
            </div>
          ) : (
            <div className="space-y-6">
              {(showAllPreview ? certificatesToRender : certificatesToRender.slice(0, 3)).map(
                (spec, idx) => (
                  <div key={`${spec.recipientName}-${spec.className}-${idx}`} className="print-cert-break">
                    <PrintableCertificateCard spec={spec} />
                  </div>
                )
              )}
            </div>
          )}

          {/* Badge Showcase Key (Hidden on Print) */}
          {classProfiles[0] && (
            <section className="studio-card p-5 space-y-3 no-print">
              <h3 className="font-display text-sm font-extrabold text-slate-900">
                All 16 Computing Badges Available to Pupils
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {classProfiles[0].badges.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                  >
                    <BadgeEmblem icon={b.icon} tier={b.tier} unlocked size="sm" />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900 truncate">{b.title}</p>
                      <p className="text-xs text-slate-600">{b.unlockHint}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
