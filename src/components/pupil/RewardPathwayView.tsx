import {
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Download,
  Gem,
  Lock,
  Printer,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { dataService } from '../../services/dataService';
import type { AfLDatabase, PupilGamificationState, Student } from '../../types/afl';
import {
  computePupilAwardsProfile,
  computePupilRewardPathway,
  type PathwayMilestoneStatus,
} from '../../utils/awardsAndLabHelpers';
import nisGoldSealArt from '../../assets/images/nis_gold_certificate_seal_1796905037293.jpg';
import { exportHouseStyleCertificatesPdf } from '../../utils/houseStyleCertificatePdf';
import { magicSoundFx } from '../../utils/magicSoundFx';
import { printDomElement } from '../../utils/printHelper';
import { CelebrationBurst } from '../shared/MotionPrimitives';
import type { CertificateSpec } from '../shared/PrintableCertificateCard';
import {
  CinematicRewardModal,
  type CinematicRewardPayload,
} from './CinematicRewardModal';

interface RewardPathwayViewProps {
  db: AfLDatabase;
  student: Student;
  gamification: PupilGamificationState;
  onGoToLesson?: () => void;
  onGoToTrophies?: () => void;
}

const ACTIVITY_EARNING_GUIDE = [
  { activity: 'Read Your Lesson Guide & Slides', reward: '+12 Coins · +15 XP', accent: 'blue' },
  { activity: 'Rate Your Goals & Reach Green', reward: '+10 to +22 Coins · Egg Crack', accent: 'green' },
  { activity: 'Write a Lesson Reflection', reward: '+15 Coins · +1 Gem · +20 XP', accent: 'yellow' },
  { activity: 'Finish Your Lesson Check-In', reward: '+15 to +35 Coins · +2 Gems · Egg Crack', accent: 'blue' },
  { activity: 'Complete a Bonus Challenge', reward: '+45 Coins · +4 Gems · +35 XP', accent: 'red' },
  { activity: 'Computing Sprint & Class Polls', reward: '+12 to +25 Coins · +2 Gems', accent: 'green' },
  { activity: 'Swap Birds in Your Class Market', reward: '+15 Coins · +1 Gem · Class Pot', accent: 'yellow' },
  { activity: 'Play Unlocked Game Hub Games', reward: 'Coins, Gems & Egg Pieces', accent: 'red' },
] as const;

export function RewardPathwayView({
  db,
  student,
  gamification,
  onGoToLesson,
  onGoToTrophies,
}: RewardPathwayViewProps) {
  const [burstKey, setBurstKey] = useState(0);
  const [toast, setToast] = useState<string>('');
  const [certPreview, setCertPreview] = useState<PathwayMilestoneStatus | null>(null);
  const [cinematicReward, setCinematicReward] = useState<CinematicRewardPayload | null>(null);
  const certPrintRef = useRef<HTMLDivElement | null>(null);

  const controls = useMemo(
    () => dataService.getEffectiveControlsForClass(student.className),
    [db, student.className]
  );

  const profile = useMemo(() => computePupilAwardsProfile(db, student), [db, student]);
  const pathway = useMemo(
    () => computePupilRewardPathway(profile, gamification.claimedPathwayIds ?? []),
    [profile, gamification.claimedPathwayIds]
  );

  const unlockedCount = pathway.filter((m) => m.unlocked).length;
  const claimedCount = pathway.filter((m) => m.claimed).length;
  const claimableCount = pathway.filter((m) => m.unlocked && !m.claimed).length;
  const nextMilestone = pathway.find((m) => !m.unlocked) ?? pathway[pathway.length - 1];
  const teacherName = db.settings.teacherProfile?.displayName?.trim() || 'Mr. Mohammed Omar';
  const hasGoldSealPerk = (gamification.ownedMarketPerks ?? []).includes('seal_royal_gold');

  const handleClaim = (m: PathwayMilestoneStatus) => {
    const res = dataService.claimPathwayMilestone(student.code, {
      id: m.id,
      title: m.title,
      coins: m.coinsReward,
      gems: m.gemsReward,
      xp: m.xpReward,
    });
    if (res.ok) {
      setBurstKey((k) => k + 1);
      setCinematicReward({
        kind: 'chest',
        badgeLabel: `Pathway Step ${m.stepNumber} Reward`,
        title: `${m.title} Collected!`,
        subtitle: m.subtitle,
        coins: m.coinsReward,
        gems: m.gemsReward,
        xp: m.xpReward,
        accent: 'cobalt',
      });
      setToast(`Well done! You collected ${m.title}: +${m.coinsReward} Coins, +${m.gemsReward} Gems, +${m.xpReward} XP!`);
    }
  };

  const buildPathwayCertSpec = (m: PathwayMilestoneStatus): CertificateSpec => ({
    recipientName: student.displayName,
    className: student.className,
    yearGroup: student.yearGroup,
    categoryLabel: 'Computing Pathway Certificate',
    awardTitle: m.certificateTitle || m.title,
    citation: m.certificateCitation || m.subtitle,
    dateLabel: new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
    signedBy: teacherName,
    metaLine: `${profile.xp} XP · Level ${profile.rank.level} ${profile.rank.title}`,
  });

  const handlePrintCertificateOnly = (m: PathwayMilestoneStatus) => {
    if (!controls.allowPrintingCertificates) return;
    dataService.logPlatformActivity({
      actorRole: 'student',
      actorName: student.displayName,
      actorCode: student.code,
      className: student.className,
      yearGroup: student.yearGroup,
      category: 'certificate',
      action: `Printed Pathway Certificate`,
      detail: m.certificateTitle || m.title,
    });
    // Print ONLY — never triggers a file download
    printDomElement(certPrintRef.current, {
      title: `${student.displayName} — ${m.certificateTitle || m.title}`,
      landscape: true,
      strictPrintOnly: true,
    });
  };

  const handleDownloadCertificateOnly = (m: PathwayMilestoneStatus) => {
    if (!controls.allowPrintingCertificates) return;
    dataService.logPlatformActivity({
      actorRole: 'student',
      actorName: student.displayName,
      actorCode: student.code,
      className: student.className,
      yearGroup: student.yearGroup,
      category: 'certificate',
      action: `Downloaded Pathway Certificate PDF`,
      detail: m.certificateTitle || m.title,
    });
    // Download ONLY — never opens the print dialog
    void exportHouseStyleCertificatesPdf(
      [buildPathwayCertSpec(m)],
      `MyComputing-${student.displayName}-${(m.certificateTitle || m.title).replace(/\s+/g, '-')}`
    );
  };

  const accentCardMap = {
    blue: 'house-card-blue',
    green: 'house-card-green',
    yellow: 'house-card-yellow',
    red: 'house-card-red',
  } as const;

  const accentBadgeMap = {
    blue: 'bg-[#2554D4] text-white',
    green: 'bg-[#0F8B6D] text-white',
    yellow: 'bg-[#D98A16] text-white',
    red: 'bg-[#E04E32] text-white',
  } as const;

  return (
    <div className="space-y-6 relative">
      <CelebrationBurst triggerKey={burstKey} />
      <CinematicRewardModal
        payload={cinematicReward}
        onClose={() => setCinematicReward(null)}
      />

      {/* Top Pathway Hero Banner */}
      <section className="house-card-blue bg-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-lg bg-[#2554D4]/10 px-3 py-1 text-xs font-extrabold text-[#2554D4]">
              <Crown className="h-4 w-4" />
              <span>Your Reward &amp; Certificate Pathway · Class {student.className}</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111827]">
              Level {profile.rank.level}: {profile.rank.title}
            </h2>
            <p className="text-sm font-medium text-[#475467] max-w-2xl">
              Every lesson step, quiz, reflection, game, and class bird swap helps you move along your Computing Certificate Pathway!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-xl border-2 border-[#2554D4]/30 bg-[#F7F6F2] px-3.5 py-2 text-center">
              <div className="font-mono text-lg font-extrabold text-[#2554D4] tabular-nums">{profile.xp}</div>
              <div className="text-[11px] font-bold text-[#475467]">Total XP</div>
            </div>
            <div className="rounded-xl border-2 border-[#D98A16]/40 bg-[#F7F6F2] px-3.5 py-2 text-center">
              <div className="inline-flex items-center gap-1 font-mono text-lg font-extrabold text-[#B4700C] tabular-nums">
                <Coins className="h-4 w-4 text-[#D98A16]" />
                {gamification.coins}
              </div>
              <div className="text-[11px] font-bold text-[#475467]">Coins</div>
            </div>
            <div className="rounded-xl border-2 border-[#0F8B6D]/40 bg-[#F7F6F2] px-3.5 py-2 text-center">
              <div className="inline-flex items-center gap-1 font-mono text-lg font-extrabold text-[#0F8B6D] tabular-nums">
                <Gem className="h-4 w-4 text-[#0F8B6D]" />
                {gamification.gems}
              </div>
              <div className="text-[11px] font-bold text-[#475467]">Gems</div>
            </div>
            <div className="rounded-xl border-2 border-[#E04E32]/40 bg-[#F7F6F2] px-3.5 py-2 text-center">
              <div className="font-mono text-lg font-extrabold text-[#E04E32] tabular-nums">
                {unlockedCount}/{pathway.length}
              </div>
              <div className="text-[11px] font-bold text-[#475467]">Steps Reached</div>
            </div>
          </div>
        </div>

        {/* Overall Pathway Bar */}
        <div className="mt-5 rounded-2xl border-2 border-[#111827]/12 bg-[#F7F6F2] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-[#111827] mb-2">
            <span>
              Next Goal: <span className="text-[#2554D4]">{nextMilestone.title}</span>
            </span>
            <span className="font-mono text-[#0F8B6D] tabular-nums">
              {claimableCount > 0
                ? `${claimableCount} reward${claimableCount > 1 ? 's' : ''} ready to collect!`
                : `${claimedCount}/${pathway.length} collected`}
            </span>
          </div>
          <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#2554D4] via-[#0F8B6D] to-[#D98A16] transition-all duration-500"
              style={{ width: `${Math.max(8, Math.round((unlockedCount / pathway.length) * 100))}%` }}
            />
          </div>
        </div>

        {toast && (
          <div className="mt-4 rounded-xl border-2 border-[#0F8B6D] bg-[#0F8B6D]/10 px-4 py-2.5 text-sm font-extrabold text-[#065F46]">
            {toast}
          </div>
        )}
      </section>

      {/* Visual 8-Step Stepping-Stone Certificate & Reward Pathway */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-xl font-extrabold text-[#111827]">
            Your 8-Step Certificate &amp; Reward Map
          </h3>
          {onGoToTrophies && (
            <button
              type="button"
              onClick={onGoToTrophies}
              className="tap-bouncy inline-flex items-center gap-1.5 rounded-xl border-2 border-[#2554D4] bg-white px-3.5 py-2 text-xs font-extrabold text-[#2554D4]"
            >
              <Trophy className="h-4 w-4" />
              <span>Choose Certificates &amp; Badges to Print</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pathway.map((m) => {
            const pct = Math.min(100, Math.round((m.progressCurrent / Math.max(1, m.progressTarget)) * 100));
            return (
              <div
                key={m.id}
                className={`${accentCardMap[m.houseAccent]} bg-white p-4 sm:p-5 flex flex-col justify-between gap-4 ${
                  !m.unlocked ? 'opacity-90' : ''
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-extrabold ${
                          m.unlocked ? accentBadgeMap[m.houseAccent] : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {m.unlocked ? <CheckCircle2 className="h-5 w-5" /> : m.stepNumber}
                      </div>
                      <div>
                        <h4 className="font-display text-base font-extrabold text-[#111827] leading-snug">
                          {m.title}
                        </h4>
                        <p className="text-xs font-medium text-[#475467]">{m.subtitle}</p>
                      </div>
                    </div>

                    {m.certificateTitle && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#D98A16] bg-[#FEF3C7] px-2 py-1 text-[10px] font-extrabold text-[#92400E]">
                        <Award className="h-3.5 w-3.5" />
                        Certificate
                      </span>
                    )}
                  </div>

                  {/* Step progress bar */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#475467] mb-1">
                      <span>Progress</span>
                      <span className="font-mono tabular-nums">
                        {m.progressCurrent} / {m.progressTarget} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F7F6F2] border border-[#111827]/10">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          backgroundColor:
                            m.houseAccent === 'blue'
                              ? '#2554D4'
                              : m.houseAccent === 'green'
                                ? '#0F8B6D'
                                : m.houseAccent === 'red'
                                  ? '#E04E32'
                                  : '#D98A16',
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#111827]/10 pt-3">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs font-extrabold">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#FEF3C7] px-2 py-1 text-[#92400E]">
                      <Coins className="h-3.5 w-3.5 text-[#D98A16]" />+{m.coinsReward}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#D1FAE5] px-2 py-1 text-[#065F46]">
                      <Gem className="h-3.5 w-3.5 text-[#0F8B6D]" />+{m.gemsReward}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#DBEAFE] px-2 py-1 text-[#1E3A8A]">
                      +{m.xpReward} XP
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {m.unlocked && !m.claimed && (
                      <button
                        type="button"
                        onClick={() => handleClaim(m)}
                        className="tap-bouncy inline-flex items-center gap-1.5 rounded-xl bg-[#0F8B6D] px-3.5 py-2 text-xs font-extrabold text-white shadow-sm"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Collect Reward!
                      </button>
                    )}
                    {m.unlocked && m.claimed && (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-[#0F8B6D]/12 px-3 py-1.5 text-xs font-extrabold text-[#065F46]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Collected
                      </span>
                    )}
                    {m.unlocked && m.certificateTitle && (
                      <button
                        type="button"
                        onClick={() => setCertPreview(m)}
                        className="tap-bouncy inline-flex items-center gap-1.5 rounded-xl border-2 border-[#D98A16] bg-[#FEF3C7] px-3 py-1.5 text-xs font-extrabold text-[#92400E]"
                      >
                        <Award className="h-3.5 w-3.5" />
                        Open Certificate
                      </button>
                    )}
                    {!m.unlocked && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#64748B]">
                        <Lock className="h-3.5 w-3.5" />
                        Keep Going
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom 2-Column Guide: How to Earn Rewards + Your Recent Rewards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:items-stretch">
        <section className="lg:col-span-7 house-card-green bg-white p-5 space-y-3 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#111827]">
                Ways to Earn Coins, Gems &amp; XP
              </h3>
              <p className="text-xs font-medium text-[#475467]">
                Every activity you finish in MyComputing gives you rewards and saves your progress!
              </p>
            </div>
            {onGoToLesson && (
              <button
                type="button"
                onClick={onGoToLesson}
                className="tap-bouncy rounded-xl bg-[#2554D4] px-3.5 py-2 text-xs font-extrabold text-white"
              >
                Go to My Lesson →
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {ACTIVITY_EARNING_GUIDE.map((item) => (
              <div
                key={item.activity}
                className="rounded-xl border-2 border-[#111827]/10 bg-[#F7F6F2] p-3 flex flex-col justify-between gap-1"
              >
                <span className="text-xs font-extrabold text-[#111827]">{item.activity}</span>
                <span className="font-mono text-[11px] font-bold text-[#0F8B6D]">{item.reward}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 house-card-yellow bg-white p-5 space-y-3 flex flex-col">
          <div>
            <h3 className="font-display text-lg font-extrabold text-[#111827]">
              Your Latest Rewards
            </h3>
            <p className="text-xs font-medium text-[#475467]">
              See the Coins, Gems, and XP you have earned recently.
            </p>
          </div>

          {(gamification.recentRewards ?? []).length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#D98A16]/40 bg-[#F7F6F2] p-5 text-center space-y-2">
              <Star className="h-7 w-7 text-[#D98A16] mx-auto" />
              <p className="text-xs font-bold text-[#475467]">
                Finish your first lesson step or Check-In to see your rewards appear right here!
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1 flex-1">
              {(gamification.recentRewards ?? []).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#111827]/10 bg-[#F7F6F2] px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-[#111827]">{entry.label}</p>
                    <p className="text-[10px] font-medium text-[#64748B]">
                      {new Date(entry.createdAt).toLocaleTimeString('en-GB', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] font-extrabold">
                    {entry.coins > 0 && <span className="text-[#B4700C]">+{entry.coins}c</span>}
                    {entry.gems > 0 && <span className="text-[#0F8B6D]">+{entry.gems}g</span>}
                    {entry.xp > 0 && <span className="text-[#2554D4]">+{entry.xp}XP</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Printable House-Style Pathway Certificate Modal (Strict Print vs Download Separation) */}
      {certPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-3xl border-4 border-[#D98A16] bg-[#FFFDF7] p-6 sm:p-8 shadow-2xl relative space-y-5">
            <button
              type="button"
              onClick={() => setCertPreview(null)}
              className="absolute right-4 top-4 rounded-xl border border-[#111827]/15 bg-white p-2 text-[#475467] hover:text-[#111827] print:hidden"
              aria-label="Close certificate"
            >
              <X className="h-5 w-5" />
            </button>

            <div
              ref={certPrintRef}
              className="rounded-2xl border-4 border-double border-[#2554D4] p-6 sm:p-8 text-center space-y-4 bg-white"
            >
              <div className="flex items-center justify-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#2554D4]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#E04E32]" />
                <span>Newton International School West Bay · KS2 Computing</span>
                <span className="h-2.5 w-2.5 rounded-full bg-[#0F8B6D]" />
              </div>

              <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111827]">
                {certPreview.certificateTitle}
              </h3>

              <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Proudly Awarded To
              </p>

              <p className="font-display text-3xl sm:text-4xl font-extrabold text-[#2554D4]">
                {student.displayName}
              </p>

              <p className="text-sm font-bold text-[#0F8B6D]">
                {student.yearGroup} · Class {student.className}
              </p>

              <p className="mx-auto max-w-lg text-sm font-medium text-[#374151] leading-relaxed">
                {certPreview.certificateCitation}
              </p>

              <div className="flex items-center justify-around pt-4 border-t border-[#111827]/10">
                <div className="text-left">
                  <p className="font-display text-sm font-extrabold text-[#111827]">{teacherName}</p>
                  <p className="text-[11px] font-semibold text-[#64748B]">Computing Teacher · NIS West Bay</p>
                </div>

                <div className="relative flex items-center justify-center">
                  <img
                    src={nisGoldSealArt}
                    alt="Official Gold Computing Seal"
                    className={`h-16 w-16 rounded-full object-cover border-2 ${
                      hasGoldSealPerk
                        ? 'border-[#D98A16] ring-4 ring-amber-300/60'
                        : 'border-[#2554D4]/40'
                    }`}
                  />
                </div>

                <div className="text-right">
                  <p className="font-mono text-xs font-extrabold text-[#111827]">
                    {new Date().toLocaleDateString('en-GB')}
                  </p>
                  <p className="text-[11px] font-semibold text-[#64748B]">
                    {profile.xp} XP · {profile.rank.title}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 print:hidden">
              {controls.allowPrintingCertificates ? (
                <>
                  <button
                    type="button"
                    onClick={() => handlePrintCertificateOnly(certPreview)}
                    className="tap-bouncy inline-flex items-center gap-2 rounded-xl bg-[#2554D4] px-4 py-2.5 text-sm font-extrabold text-white"
                  >
                    <Printer className="h-4 w-4" />
                    Print
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadCertificateOnly(certPreview)}
                    className="tap-bouncy inline-flex items-center gap-2 rounded-xl bg-[#0F8B6D] px-4 py-2.5 text-sm font-extrabold text-white"
                  >
                    <Download className="h-4 w-4" />
                    Download PDF
                  </button>
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                  <Lock className="h-3.5 w-3.5" />
                  Printing is paused by your teacher
                </span>
              )}
              <button
                type="button"
                onClick={() => setCertPreview(null)}
                className="tap-bouncy rounded-xl border-2 border-[#111827]/15 bg-white px-4 py-2.5 text-sm font-extrabold text-[#111827]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
