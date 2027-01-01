import { Award, CheckCircle2, Eye, Flame, HeartHandshake, Maximize2, Printer, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  getScreenSmartBadgeTier,
  getWellnessStats,
  subscribeWellnessUpdates,
} from '../../utils/physicalSafety';
import { printHtmlDocument } from '../../utils/printHelper';
import { ModalDialog } from './ModalDialog';
import posture90RealImg from '../../assets/images/posture_90_real_1798755088711.jpg';

interface ScreenSmartPassportCardProps {
  studentCode: string;
  studentName?: string;
  posterUrl?: string;
  onStartBreak?: () => void;
}

export function ScreenSmartPassportCard({
  studentCode,
  studentName,
  posterUrl = '/assets/posters/healthy_screen_habits_poster.jpg',
  onStartBreak,
}: ScreenSmartPassportCardProps) {
  const [stats, setStats] = useState(() => getWellnessStats(studentCode));
  const [posterModalOpen, setPosterModalOpen] = useState(false);

  useEffect(() => {
    setStats(getWellnessStats(studentCode));
    return subscribeWellnessUpdates(() => {
      setStats(getWellnessStats(studentCode));
    });
  }, [studentCode]);

  const badge = getScreenSmartBadgeTier(stats.totalBreaksCompleted);

  const handlePrintPoster = () => {
    printHtmlDocument({
      title: 'ICT Lab Healthy Screen Habits',
      subtitle: '20-20-20 Eye Rule & 90-90-90 Smart Posture Check',
      documentType: 'A4 Lab Wall Poster',
      bodyHtml: `<div style="text-align:center;"><img src="${posterUrl}" alt="ICT Lab Healthy Screen Habits Poster" style="width:100%;max-width:740px;height:auto;border-radius:12px;" /></div>`,
      landscape: false,
    });
  };

  return (
    <section className="rounded-3xl border-2 border-white/70 dark:border-blue-400/30 bg-white/82 dark:bg-slate-900/82 backdrop-blur-xl p-5 shadow-md space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 dark:border-slate-700 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider text-blue-800 dark:text-amber-300">
            <HeartHandshake className="h-4 w-4" aria-hidden="true" />
            <span>Healthy Tech Habits · Physical Safety</span>
          </div>
          <h3 className="font-display text-lg font-extrabold text-ink-primary">
            Screen-Smart Explorer
          </h3>
          <p className="text-xs sm:text-sm text-ink-secondary">
            Every completed 20-20-20 eye break or stretch earns <strong>+5 XP Healthy Coder Bonus</strong> and grows your wellness streak.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-xl border-2 border-amber-500 bg-amber-400 px-3 py-1.5 font-mono text-xs font-extrabold text-slate-950 shadow-xs">
          <Award className="h-4 w-4" aria-hidden="true" />
          {badge.tier}
        </span>
      </div>

      {/* Stats + 90-90-90 Diagram */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        <div className="md:col-span-7 space-y-3">
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/55 p-3">
              <Eye className="mx-auto h-4 w-4 text-blue-700 dark:text-blue-300 mb-1" aria-hidden="true" />
              <div className="font-display text-2xl font-black text-ink-primary tabular-nums">
                {stats.totalBreaksCompleted}
              </div>
              <div className="text-xs font-bold text-ink-secondary">Total Breaks</div>
            </div>
            <div className="rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50/85 dark:bg-amber-950/55 p-3">
              <Flame className="mx-auto h-4 w-4 text-amber-700 dark:text-amber-300 mb-1" aria-hidden="true" />
              <div className="font-display text-2xl font-black text-ink-primary tabular-nums">
                {stats.streakDays}d
              </div>
              <div className="text-xs font-bold text-ink-secondary">Day Streak</div>
            </div>
            <div className="rounded-2xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50/85 dark:bg-emerald-950/55 p-3">
              <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-700 dark:text-emerald-300 mb-1" aria-hidden="true" />
              <div className="font-display text-2xl font-black text-ink-primary tabular-nums">
                {stats.todayCount}
              </div>
              <div className="text-xs font-bold text-ink-secondary">Today</div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-ink-secondary">
              <span>Next Badge Progress</span>
              <span className="font-mono tabular-nums text-ink-primary">
                {badge.nextTarget ? `${stats.totalBreaksCompleted} / ${badge.nextTarget} breaks` : 'Top Tier Reached!'}
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-700 via-emerald-500 to-amber-400 transition-all duration-300"
                style={{ width: `${Math.max(6, badge.progressPct)}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {onStartBreak && (
              <button
                type="button"
                onClick={onStartBreak}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border-2 border-blue-900 bg-blue-700 px-4 text-xs sm:text-sm font-extrabold text-white hover:bg-blue-800"
              >
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Start 20s Break Now</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPosterModalOpen(true)}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border-2 border-amber-500 bg-amber-400 px-4 text-xs sm:text-sm font-extrabold text-slate-950 hover:bg-amber-300"
            >
              <Maximize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>View Lab Poster (A4)</span>
            </button>
          </div>
        </div>

        {/* Real-World 90-90-90 ICT Lab Ergonomic Posture Photo */}
        <div className="md:col-span-5 rounded-2xl border-2 border-blue-900/15 dark:border-blue-400/30 bg-white/95 dark:bg-slate-800/90 p-3 space-y-2.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-blue-900 dark:text-amber-300">
              90-90-90 Smart Posture Check
            </p>
            <span className="rounded-lg bg-emerald-100 dark:bg-emerald-900/70 px-2 py-0.5 text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
              Real Lab Guide
            </span>
          </div>
          <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-100 dark:bg-slate-900 aspect-[4/3]">
            <img
              src={posture90RealImg}
              alt={`Real ICT lab posture guide for ${studentName || 'KS2 pupil'}: straight back against ergonomic chair, screen at eye level and arm's length, elbows and knees at 90 degrees, feet flat on the floor`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center"
            />
          </div>
          <ul className="grid grid-cols-2 gap-1.5 text-xs font-bold">
            <li className="rounded-lg border border-emerald-200 dark:border-emerald-700/70 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1.5 text-emerald-950 dark:text-emerald-100">
              Eye Level &amp; Arm’s Length
            </li>
            <li className="rounded-lg border border-blue-200 dark:border-blue-700/70 bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1.5 text-blue-950 dark:text-blue-100">
              Back Straight on Chair
            </li>
            <li className="rounded-lg border border-amber-200 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1.5 text-amber-950 dark:text-amber-100">
              Elbows &amp; Knees at 90°
            </li>
            <li className="rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-100 dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-slate-100">
              Feet Flat on Floor
            </li>
          </ul>
        </div>
      </div>

      {/* Full-Resolution A4 Wall Poster Modal */}
      <ModalDialog
        open={posterModalOpen}
        onClose={() => setPosterModalOpen(false)}
        title="ICT Lab Healthy Screen Habits (A4 Poster)"
        subtitle="Print and display in your computer lab or use as a quick eye-care & posture guide"
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border-2 border-amber-400 bg-white shadow-md">
            <img
              src={posterUrl}
              alt="ICT Lab Healthy Screen Habits A4 poster showing real-world classroom photos for the 20-20-20 Eye Rule and 90-90-90 Smart Posture Check"
              referrerPolicy="no-referrer"
              className="w-full h-auto block"
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={handlePrintPoster}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border-2 border-blue-900 bg-blue-700 px-4 text-sm font-extrabold text-white hover:bg-blue-800"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print A4 Poster</span>
            </button>
          </div>
        </div>
      </ModalDialog>
    </section>
  );
}
