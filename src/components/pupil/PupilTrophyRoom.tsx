import {
  Award,
  CheckSquare,
  Download,
  Lock,
  Printer,
  Sparkles,
  Square,
  Star,
  Trophy,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Student } from '../../types/afl';
import { getPupilFirstName } from '../../utils/aflHelpers';
import {
  computePupilAwardsProfile,
  computePupilRewardPathway,
} from '../../utils/awardsAndLabHelpers';
import { exportHouseStyleCertificatesPdf } from '../../utils/houseStyleCertificatePdf';
import { printDomElement } from '../../utils/printHelper';
import { BadgeEmblem } from '../shared/BadgeEmblem';
import {
  type CertificateSpec,
  PrintableCertificateCard,
} from '../shared/PrintableCertificateCard';
import { printVisualBadgesSheet } from './PupilBadgeDock';

import trophyBannerImg from '../../assets/images/computing_trophy_room_banner_1796905037738.jpg';

const TROPHY_BANNER_SRC = trophyBannerImg;

interface PupilTrophyRoomProps {
  student: Student;
}

interface SelectableAwardItem {
  id: string;
  kind: 'rank' | 'commendation' | 'pathway' | 'badge';
  label: string;
  subtitle: string;
  spec: CertificateSpec;
}

export function PupilTrophyRoom({ student }: PupilTrophyRoomProps) {
  const db = useAfLDatabase();
  const [bannerFailed, setBannerFailed] = useState(false);
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [showPrintStudio, setShowPrintStudio] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>(['cert_rank']);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const multiCertPrintRef = useRef<HTMLDivElement | null>(null);

  const controls = useMemo(
    () => dataService.getEffectiveControlsForClass(student.className),
    [db, student.className]
  );

  const profile = useMemo(() => computePupilAwardsProfile(db, student), [db, student]);
  const gamification = useMemo(
    () => dataService.getPupilGamification(student.code),
    [db, student.code]
  );
  const pathway = useMemo(
    () => computePupilRewardPathway(profile, gamification.claimedPathwayIds ?? []),
    [profile, gamification.claimedPathwayIds]
  );
  const firstName = getPupilFirstName(student);
  const teacherName = db.settings.teacherProfile?.displayName?.trim() || 'Mr. Mohammed Omar';

  const dateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date()),
    []
  );

  // Build every printable certificate & unlocked badge so the student can choose exactly which ones to print or download
  const selectableItems = useMemo<SelectableAwardItem[]>(() => {
    const items: SelectableAwardItem[] = [
      {
        id: 'cert_rank',
        kind: 'rank',
        label: `Computing Rank: Level ${profile.rank.level} ${profile.rank.title}`,
        subtitle: 'Your official Computing Rank Certificate',
        spec: {
          recipientName: student.displayName,
          className: student.className,
          yearGroup: student.yearGroup,
          categoryLabel: 'Computing Rank Certificate',
          awardTitle: `Level ${profile.rank.level}: ${profile.rank.title}`,
          citation: `${profile.rank.motto} Awarded for brilliant effort, curiosity, and Computing skills.`,
          dateLabel,
          signedBy: teacherName,
          metaLine: `${profile.xp} XP · ${profile.unlockedBadgeCount} of ${profile.badges.length} Badges Unlocked`,
        },
      },
    ];

    profile.teacherAwards.forEach((aw) => {
      items.push({
        id: `cert_teacher_${aw.id}`,
        kind: 'commendation',
        label: aw.title,
        subtitle: `Special Certificate from ${aw.awardedBy}`,
        spec: {
          recipientName: student.displayName,
          className: student.className,
          yearGroup: student.yearGroup,
          categoryLabel: 'Teacher Commendation',
          awardTitle: aw.title,
          citation: aw.citation,
          dateLabel: new Date(aw.awardedAt).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }),
          signedBy: aw.awardedBy,
          metaLine: `Rank: Level ${profile.rank.level} ${profile.rank.title} · ${profile.xp} XP`,
        },
      });
    });

    pathway
      .filter((m) => m.unlocked && m.certificateTitle)
      .forEach((m) => {
        items.push({
          id: `cert_pathway_${m.id}`,
          kind: 'pathway',
          label: m.certificateTitle!,
          subtitle: `Reward Pathway Milestone · Step ${m.stepNumber}`,
          spec: {
            recipientName: student.displayName,
            className: student.className,
            yearGroup: student.yearGroup,
            categoryLabel: 'Reward Pathway Certificate',
            awardTitle: m.certificateTitle!,
            citation: m.certificateCitation || m.subtitle,
            dateLabel,
            signedBy: teacherName,
            metaLine: `${profile.xp} XP · Level ${profile.rank.level} ${profile.rank.title}`,
          },
        });
      });

    profile.badges
      .filter((b) => b.unlocked)
      .forEach((b) => {
        items.push({
          id: `badge_${b.id}`,
          kind: 'badge',
          label: `${b.title} Badge`,
          subtitle: b.description,
          spec: {
            recipientName: student.displayName,
            className: student.className,
            yearGroup: student.yearGroup,
            categoryLabel: 'Computing Achievement Badge',
            awardTitle: b.title,
            citation: `${b.description} Well done for unlocking this special ${b.category} badge!`,
            dateLabel,
            signedBy: teacherName,
            metaLine: `${student.yearGroup} · Class ${student.className} · ${profile.unlockedBadgeCount} Badges Earned`,
          },
        });
      });

    return items;
  }, [profile, pathway, student, dateLabel, teacherName]);

  const validSelectedIds = useMemo(() => {
    const allowed = new Set(selectableItems.map((i) => i.id));
    return selectedIds.filter((id) => allowed.has(id));
  }, [selectedIds, selectableItems]);

  const selectedItems = useMemo(
    () => selectableItems.filter((item) => validSelectedIds.includes(item.id)),
    [selectableItems, validSelectedIds]
  );

  const toggleItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllItems = () => {
    setSelectedIds(selectableItems.map((i) => i.id));
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  const filteredBadges = useMemo(() => {
    if (badgeFilter === 'unlocked') return profile.badges.filter((b) => b.unlocked);
    if (badgeFilter === 'locked') return profile.badges.filter((b) => !b.unlocked);
    return profile.badges;
  }, [profile.badges, badgeFilter]);

  const handlePrintOnly = () => {
    if (!controls.allowPrintingCertificates) return;
    if (selectedItems.length === 0) {
      setStatusMessage('Please tick at least one certificate or badge first.');
      return;
    }
    setStatusMessage('Opening your printer window...');
    dataService.logPlatformActivity({
      actorRole: 'student',
      actorName: student.displayName,
      actorCode: student.code,
      className: student.className,
      yearGroup: student.yearGroup,
      category: 'certificate',
      action: `Printed ${selectedItems.length} certificate${selectedItems.length > 1 ? 's' : ''}`,
      detail: selectedItems.map((i) => i.label).slice(0, 3).join(', '),
    });
    // Strict print ONLY — never triggers a file download
    printDomElement(multiCertPrintRef.current, {
      title: `${student.displayName} — Computing Certificates`,
      landscape: true,
      strictPrintOnly: true,
    });
  };

  const handleDownloadOnly = () => {
    if (!controls.allowPrintingCertificates) return;
    if (selectedItems.length === 0) {
      setStatusMessage('Please tick at least one certificate or badge first.');
      return;
    }
    setStatusMessage(`Downloading your PDF (${selectedItems.length} page${selectedItems.length > 1 ? 's' : ''})...`);
    dataService.logPlatformActivity({
      actorRole: 'student',
      actorName: student.displayName,
      actorCode: student.code,
      className: student.className,
      yearGroup: student.yearGroup,
      category: 'certificate',
      action: `Downloaded PDF (${selectedItems.length} certificate${selectedItems.length > 1 ? 's' : ''})`,
      detail: selectedItems.map((i) => i.label).slice(0, 3).join(', '),
    });
    // Strict download ONLY — never opens the print dialog
    void exportHouseStyleCertificatesPdf(
      selectedItems.map((i) => i.spec),
      `MyComputing-${student.displayName}-Certificates`
    );
  };

  return (
    <div className="space-y-6">
      {/* Trophy Room Hero Banner */}
      <section className="studio-card overflow-hidden no-print">
        <div className="relative min-h-[200px] w-full overflow-hidden bg-indigo-950">
          {!bannerFailed && (
            <img
              src={TROPHY_BANNER_SRC}
              alt="Computing Hall of Fame Trophy Shelf"
              referrerPolicy="no-referrer"
              onError={() => setBannerFailed(true)}
              className="absolute inset-0 h-full w-full object-cover opacity-55"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-950/95 via-indigo-950/80 to-slate-950/60" />

          <div className="relative flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="max-w-xl space-y-2 text-white">
              <p className="text-xs font-bold text-amber-300">
                {firstName}’s Trophy Room · {student.yearGroup}
              </p>
              <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
                Level {profile.rank.level}: {profile.rank.title}
              </h1>
              <p className="text-sm text-indigo-100">{profile.rank.motto}</p>

              {/* XP Progress Bar */}
              <div className="pt-2 max-w-md">
                <div className="flex items-center justify-between text-xs font-bold text-amber-200 tabular-nums">
                  <span>{profile.xp} XP Earned</span>
                  <span>
                    {profile.nextRank
                      ? `${profile.xpNeededForNext} XP to Level ${profile.nextRank.level} (${profile.nextRank.title})`
                      : 'Top Level Reached!'}
                  </span>
                </div>
                <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-300 to-yellow-400 transition-all duration-500"
                    style={{ width: `${profile.progressToNextPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col items-start gap-2.5 sm:items-end">
              <div className="rounded-2xl border border-white/20 bg-white/10 px-5 py-3 text-white backdrop-blur-xs tabular-nums">
                <p className="text-xs font-semibold text-indigo-200">Badges Collected</p>
                <p className="font-display text-3xl font-extrabold">
                  {profile.unlockedBadgeCount}{' '}
                  <span className="text-base font-bold text-amber-300">
                    / {profile.badges.length}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPrintStudio((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-amber-300 bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-sm hover:bg-amber-300"
              >
                <Printer className="h-4 w-4" />
                <span>
                  {showPrintStudio
                    ? 'Hide Certificate Picker'
                    : 'Choose Certificates & Badges to Print'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Selectable Certificate & Badge Print / Download Studio */}
      {showPrintStudio && (
        <section className="house-card-blue bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 no-print">
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                Choose Certificates &amp; Badges
              </h2>
              <p className="text-xs font-medium text-slate-600 mt-0.5">
                Tick the certificates and badges you want. Tap <strong>Print</strong> to send them to a printer, or tap <strong>Download PDF</strong> to save a copy to your computer.
              </p>
            </div>

            {controls.allowPrintingCertificates ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={selectAllItems}
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  Select All ({selectableItems.length})
                </button>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Clear
                </button>
                <button
                  type="button"
                  disabled={selectedItems.length === 0}
                  onClick={handlePrintOnly}
                  className="tap-bouncy inline-flex items-center gap-1.5 rounded-xl bg-[#2554D4] px-4 py-2 text-xs font-extrabold text-white shadow-sm disabled:opacity-45"
                >
                  <Printer className="h-4 w-4" />
                  <span>Print Selected ({selectedItems.length})</span>
                </button>
                <button
                  type="button"
                  disabled={selectedItems.length === 0}
                  onClick={handleDownloadOnly}
                  className="tap-bouncy inline-flex items-center gap-1.5 rounded-xl border-2 border-[#0F8B6D] bg-[#0F8B6D] px-4 py-2 text-xs font-extrabold text-white shadow-sm disabled:opacity-45"
                >
                  <Download className="h-4 w-4" />
                  <span>Download PDF ({selectedItems.length})</span>
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-xl border-2 border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900">
                <Lock className="h-4 w-4 shrink-0" />
                <span>Your teacher has paused printing and downloading for now.</span>
              </div>
            )}
          </div>

          {statusMessage && (
            <div className="no-print rounded-xl border border-[#2554D4]/30 bg-[#2554D4]/8 px-3.5 py-2 text-xs font-bold text-[#1E3A8A]">
              {statusMessage}
            </div>
          )}

          {/* Tickable Grid of Certificates & Badges */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 no-print">
            {selectableItems.map((item) => {
              const checked = validSelectedIds.includes(item.id);
              const kindBadge =
                item.kind === 'rank'
                  ? 'Rank'
                  : item.kind === 'commendation'
                    ? 'Teacher Award'
                    : item.kind === 'pathway'
                      ? 'Pathway'
                      : 'Badge';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  className={`flex items-start gap-2.5 rounded-xl border-2 p-3 text-left transition-all ${
                    checked
                      ? 'border-[#2554D4] bg-[#2554D4]/8 shadow-xs'
                      : 'border-slate-200 bg-[#F7F6F2]/70 hover:border-slate-300'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="h-5 w-5 shrink-0 text-[#2554D4] mt-0.5" />
                  ) : (
                    <Square className="h-5 w-5 shrink-0 text-slate-400 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#0F8B6D]">
                        {kindBadge}
                      </span>
                    </div>
                    <p className="text-xs font-extrabold text-slate-900 leading-snug mt-0.5">
                      {item.label}
                    </p>
                    <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">
                      {item.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live Preview & Printable Stack */}
          {selectedItems.length > 0 ? (
            <div ref={multiCertPrintRef} className="space-y-6 pt-2">
              {selectedItems.map((item, idx) => (
                <div
                  key={item.id}
                  className={idx > 0 ? 'print:break-before-page' : ''}
                >
                  <PrintableCertificateCard spec={item.spec} />
                </div>
              ))}
            </div>
          ) : (
            <div className="no-print rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs font-bold text-slate-600">
              Tick one or more certificates or badges above to preview them here.
            </div>
          )}
        </section>
      )}

      {/* Personal Teacher Star Shout-Outs */}
      {profile.teacherAwards.length > 0 && (
        <section className="studio-card p-5 space-y-3 no-print">
          <div className="flex items-center gap-2 text-amber-800">
            <Star className="h-5 w-5" />
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              Special Awards from {teacherName}
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {profile.teacherAwards.map((aw) => {
              const itemId = `cert_teacher_${aw.id}`;
              const isSelected = validSelectedIds.includes(itemId);
              return (
                <div
                  key={aw.id}
                  className="rounded-xl border-2 border-amber-300 bg-amber-50/70 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-base font-extrabold text-amber-950">{aw.title}</p>
                    <span className="font-mono text-xs font-extrabold text-indigo-900">+80 XP</span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-800">“{aw.citation}”</p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <p className="text-xs text-slate-500">
                      Awarded {new Date(aw.awardedAt).toLocaleDateString('en-GB')} · {aw.awardedBy}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setShowPrintStudio(true);
                        if (!isSelected) setSelectedIds((prev) => [...prev, itemId]);
                      }}
                      className="rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100"
                    >
                      {isSelected ? 'Selected ✓' : 'Choose to Print'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 16 Collectible Visual Computing Badges Grid (Distinct from A4 Certificates) */}
      <section className="studio-card p-5 sm:p-6 space-y-5 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-indigo-800 shrink-0" />
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                Your 16 Visual Computing Badges
              </h2>
              <p className="text-xs text-slate-600">
                Earned badges light up in full colour here and in your bottom Badges Bar, while locked ones stay dimmed until you earn them!
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {controls.allowPrintingCertificates && (
              <button
                type="button"
                onClick={() => printVisualBadgesSheet(student, profile.badges)}
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#0F8B6D] bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-[#065F46] hover:bg-emerald-100 transition-colors whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print Visual Badges Sheet</span>
              </button>
            )}

            <div className="flex items-center gap-1 rounded-xl border-2 border-slate-300 bg-slate-100 p-1">
              {(
                [
                  ['all', `All (${profile.badges.length})`],
                  ['unlocked', `Earned (${profile.unlockedBadgeCount})`],
                  ['locked', `Dimmed (${profile.badges.length - profile.unlockedBadgeCount})`],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setBadgeFilter(id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold whitespace-nowrap transition-colors ${
                    badgeFilter === id
                      ? 'bg-indigo-800 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-indigo-50'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {filteredBadges.map((b) => {
            const pct = Math.min(100, Math.round((b.progressCurrent / b.progressTarget) * 100));
            const badgeSelectId = `badge_${b.id}`;
            const isChosen = validSelectedIds.includes(badgeSelectId);
            return (
              <div
                key={b.id}
                onClick={() => {
                  if (!b.unlocked) return;
                  toggleItem(badgeSelectId);
                  setShowPrintStudio(true);
                }}
                role={b.unlocked ? 'button' : undefined}
                tabIndex={b.unlocked ? 0 : undefined}
                onKeyDown={(e) => {
                  if (b.unlocked && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    toggleItem(badgeSelectId);
                    setShowPrintStudio(true);
                  }
                }}
                className={`flex flex-col justify-between rounded-2xl border-2 p-4 transition-all ${
                  b.unlocked
                    ? isChosen
                      ? 'cursor-pointer border-[#2554D4] bg-[#2554D4]/6 shadow-sm ring-2 ring-[#2554D4]/20'
                      : 'cursor-pointer border-indigo-300 bg-white shadow-xs hover:border-[#2554D4]'
                    : 'border-slate-200 bg-slate-50/80 opacity-85'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <BadgeEmblem icon={b.icon} tier={b.tier} unlocked={b.unlocked} size="md" />
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-[11px] font-bold text-slate-500">{b.category}</span>
                      {b.unlocked && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                            isChosen
                              ? 'bg-[#2554D4] text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {isChosen ? 'Ticked ✓' : 'Tap to Print'}
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-extrabold text-slate-900">
                      {b.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {b.unlocked ? b.description : b.unlockHint}
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                    <span className={b.unlocked ? 'text-emerald-800' : 'text-slate-500'}>
                      {b.unlocked ? 'Unlocked!' : 'In Progress'}
                    </span>
                    <span className="font-mono text-slate-600">
                      {b.progressCurrent}/{b.progressTarget}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full ${
                        b.unlocked ? 'bg-emerald-600' : 'bg-indigo-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Helpful XP Tip Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 px-4 py-3 text-xs text-indigo-950">
          <div className="flex items-center gap-2 font-semibold">
            <Sparkles className="h-4 w-4 text-indigo-700 shrink-0" />
            <span>
              Ways to earn XP: Green Learning Goal (+45 XP) · Turn Red or Amber to Green (+45 XP) · Bonus Lesson Challenge (+55 XP) · Teacher Star (+80 XP)
            </span>
          </div>
          <span className="inline-flex items-center gap-1 font-mono font-bold tabular-nums">
            <Award className="h-3.5 w-3.5 text-amber-600" />
            {profile.stats.levelledUpCount} Level-Ups
          </span>
        </div>
      </section>
    </div>
  );
}
