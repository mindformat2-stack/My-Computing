import { Award, CheckCircle2, Printer, ShieldCheck } from 'lucide-react';
import { useMemo } from 'react';
import { useAfLDatabase } from '../../services/dataService';
import type { Student } from '../../types/afl';
import {
  buildPrintableSkillPassportHtml,
  computePupilSkillPassport,
  type SkillPassportTier,
} from '../../utils/finalEightFeaturesEngine';
import { printHtmlDocument } from '../../utils/printHelper';
import { MascotAvatar } from '../characters';
import { ScreenSmartPassportCard } from '../shared/ScreenSmartPassportCard';

const TIER_STYLE: Record<SkillPassportTier, { badge: string; bar: string }> = {
  Starter: { badge: 'bg-slate-100 text-slate-700 border-slate-200', bar: 'bg-slate-400' },
  Bronze: { badge: 'bg-amber-100 text-amber-900 border-amber-300', bar: 'bg-amber-600' },
  Silver: { badge: 'bg-slate-200 text-slate-900 border-slate-300', bar: 'bg-slate-500' },
  Gold: { badge: 'bg-yellow-100 text-yellow-950 border-yellow-400', bar: 'bg-yellow-500' },
  Platinum: { badge: 'bg-strand-systems-tint text-strand-systems-deep border-strand-systems/40', bar: 'bg-strand-systems' },
};

interface PupilSkillPassportCardProps {
  student: Student;
  onStartWellnessBreak?: () => void;
}

export function PupilSkillPassportCard({ student, onStartWellnessBreak }: PupilSkillPassportCardProps) {
  const db = useAfLDatabase();
  const passport = useMemo(() => computePupilSkillPassport(db, student), [db, student]);
  const overallStyle = TIER_STYLE[passport.overallTier];
  const passportCharacterId = student.profile?.avatarPresetId || 'bitbot';

  const handlePrintCertificate = () => {
    printHtmlDocument({
      title: `${student.displayName} — KS2 Computing Skill Passport`,
      subtitle: `${student.className} · ${student.yearGroup} · ${passport.overallTier} Tier`,
      documentType: 'KS2 Computing Skill Passport',
      bodyHtml: buildPrintableSkillPassportHtml(db, student),
      landscape: false,
    });
  };

  return (
    <>
    <section className="liquid-glass-card rounded-3xl p-5 sm:p-6">
      <div className="relative z-10 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/75 dark:border-white/10 pb-3.5">
        <div className="flex items-start gap-3.5">
          <MascotAvatar
            characterId={passportCharacterId}
            size="md"
            mood="celebrate"
            ariaLabel={`${student.displayName}'s Passport Companion`}
          />
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-mono text-xs font-bold text-strand-systems dark:text-blue-300">
              <Award className="h-4 w-4" />
              <span>KS2 Computing Skill Passport · Bronze → Platinum</span>
            </div>
            <h3 className="font-display text-lg font-extrabold tracking-tight text-ink-primary">
              My Four-Year Computing Mastery Tree
            </h3>
            <p className="text-sm leading-relaxed text-ink-secondary">
              Every verified Green objective, quiz best, touch-typing milestone, and E-Safety pledge builds your official KS2 Skill Passport.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex min-h-[48px] items-center rounded-xl border px-3.5 py-1.5 font-mono text-xs font-extrabold tabular-nums ${overallStyle.badge}`}
          >
            {passport.overallTier} · {passport.overallScorePct}%
          </div>
          <button
            type="button"
            onClick={handlePrintCertificate}
            className="studio-btn-secondary min-h-[48px] px-4 text-xs whitespace-nowrap border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
          >
            <Printer className="h-4 w-4 text-strand-systems" />
            Print Passport
          </button>
        </div>
      </div>

      {/* 6 KS2 Strands */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {passport.strands.map((strand) => {
          const style = TIER_STYLE[strand.tier];
          return (
            <div
              key={strand.id}
              className="rounded-2xl border border-slate-200/75 dark:border-white/10 bg-slate-50/80 dark:bg-slate-800/55 p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <h4 className="font-display text-xs font-extrabold text-ink-primary leading-snug">
                  {strand.label}
                </h4>
                <span
                  className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-xs font-extrabold ${style.badge}`}
                >
                  {strand.tier}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/75 dark:bg-slate-700/70">
                <div
                  className={`h-full rounded-full transition-all ${style.bar}`}
                  style={{ width: `${Math.max(4, strand.progressPct)}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-ink-secondary">
                <span className="truncate">{strand.evidenceSummary}</span>
                <span className="font-mono font-bold text-ink-primary tabular-nums shrink-0">
                  {strand.progressPct}%
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200/75 dark:border-white/10 bg-slate-50/75 dark:bg-slate-800/60 px-4 py-3 text-xs text-ink-primary">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <ShieldCheck className="h-4 w-4 text-strand-programming" />
          E-Safety Licence: <strong>{passport.esafetyLicensed ? 'Active' : 'Not signed yet'}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold font-mono tabular-nums">
          <CheckCircle2 className="h-4 w-4 text-strand-systems" />
          Verified Greens: <strong>{passport.verifiedGreenCount}</strong>
        </span>
        <span className="font-mono tabular-nums font-semibold">
          Typing Best: <strong>{passport.typingBestWpm} WPM</strong>
        </span>
      </div>
      </div>
    </section>

    <div className="mt-5">
      <ScreenSmartPassportCard
        studentCode={student.code}
        studentName={student.displayName}
        onStartBreak={onStartWellnessBreak}
      />
    </div>
    </>
  );
}
