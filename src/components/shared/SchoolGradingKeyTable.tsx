import type { SchoolAchievementCode, SchoolEffortCode } from '../../types/afl';
import {
  getAchievementMeta,
  getEffortMeta,
  SCHOOL_ACHIEVEMENT_SCALE,
  SCHOOL_EFFORT_SCALE,
} from '../../utils/schoolGradingSystem';

export function AchievementGradeBadge({
  code,
  showLabel = true,
  isOverride = false,
  lang = 'en',
}: {
  code: SchoolAchievementCode;
  showLabel?: boolean;
  isOverride?: boolean;
  lang?: 'en' | 'ar';
}) {
  const meta = getAchievementMeta(code);
  const labelText = lang === 'ar' ? meta.arLabel : meta.shortLabel;
  return (
    <span
      title={`${meta.code} — ${lang === 'ar' ? meta.arLabel : meta.officialDescriptor}${isOverride ? (lang === 'ar' ? ' (تعديل المعلم)' : ' (Teacher moderated)') : lang === 'ar' ? ' (محتسب تلقائياً)' : ' (Auto-derived)'}`}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-extrabold whitespace-nowrap ${meta.badgeClass}`}
    >
      <span className="font-mono"><bdi dir="ltr">{meta.code === 'Unassessed' ? '—' : meta.code}</bdi></span>
      {showLabel && <span className="font-semibold">{labelText}</span>}
    </span>
  );
}

export function EffortGradeBadge({
  code,
  showLabel = true,
  isOverride = false,
  lang = 'en',
}: {
  code: SchoolEffortCode;
  showLabel?: boolean;
  isOverride?: boolean;
  lang?: 'en' | 'ar';
}) {
  const meta = getEffortMeta(code);
  const labelText = lang === 'ar' ? meta.arLabel : meta.label;
  return (
    <span
      title={`${lang === 'ar' ? 'الجهد' : 'Effort'} ${meta.code} — ${labelText}${isOverride ? (lang === 'ar' ? ' (تعديل المعلم)' : ' (Teacher moderated)') : lang === 'ar' ? ' (مقترح تلقائياً)' : ' (Auto-suggested)'}`}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-extrabold whitespace-nowrap ${meta.badgeClass}`}
    >
      <span className="font-mono"><bdi dir="ltr">{meta.code}</bdi></span>
      {showLabel && <span className="font-semibold">{labelText}</span>}
    </span>
  );
}

export function SchoolGradingKeyTable({
  compact = false,
  className = '',
  lang = 'en',
}: {
  compact?: boolean;
  className?: string;
  lang?: 'en' | 'ar' | 'bilingual';
}) {
  const isAr = lang === 'ar';
  const isBilingual = lang === 'bilingual';
  const achHeader = isAr
    ? 'التحصيل الأكاديمي والتطور'
    : isBilingual
      ? 'Academic Achievement & Development · التحصيل الأكاديمي والتطور'
      : 'Academic Achievement and Development';
  const effHeader = isAr ? 'الجهد' : isBilingual ? 'Effort · الجهد' : 'Effort';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      lang={isAr ? 'ar' : 'en'}
      className={`overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 shadow-sm ${className}`}
    >
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="bg-house-royal text-white">
            <th
              colSpan={2}
              className={`border-b ${isAr ? 'border-l' : 'border-r'} border-white/20 text-center font-display font-extrabold tracking-tight ${
                compact ? 'px-2.5 py-2' : 'px-3 py-2.5'
              }`}
            >
              {achHeader}
            </th>
            <th
              colSpan={2}
              className={`border-b border-white/20 text-center font-display font-extrabold tracking-tight ${
                compact ? 'px-2.5 py-2' : 'px-3 py-2.5'
              }`}
            >
              {effHeader}
            </th>
          </tr>
        </thead>
        <tbody>
          {SCHOOL_ACHIEVEMENT_SCALE.map((ach, idx) => {
            const eff = SCHOOL_EFFORT_SCALE[idx];
            return (
              <tr
                key={ach.code}
                className="border-b last:border-b-0 border-slate-200 dark:border-slate-800 even:bg-slate-50/55 dark:even:bg-slate-800/35"
              >
                <td
                  className={`${isAr ? 'border-l' : 'border-r'} border-slate-200 dark:border-slate-800 text-center font-mono font-black tabular-nums w-14 ${
                    compact ? 'px-2 py-1.5' : 'px-2.5 py-2'
                  }`}
                >
                  <span className={`inline-flex items-center justify-center rounded-lg border px-2 py-0.5 text-xs font-extrabold ${ach.badgeClass}`}>
                    <bdi dir="ltr">{ach.code}</bdi>
                  </span>
                </td>
                <td
                  className={`${isAr ? 'border-l' : 'border-r'} border-slate-200 dark:border-slate-700 text-ink-secondary ${
                    compact ? 'px-2 py-1.5' : 'px-3 py-2'
                  }`}
                >
                  {isAr ? (
                    <span dir="rtl">{ach.arLabel}</span>
                  ) : isBilingual ? (
                    <span>
                      {ach.officialDescriptor}{' '}
                      <span className="text-slate-500 dark:text-slate-400" dir="rtl">
                        · {ach.arLabel}
                      </span>
                    </span>
                  ) : (
                    ach.officialDescriptor
                  )}
                </td>
                <td
                  className={`${isAr ? 'border-l' : 'border-r'} border-slate-200 dark:border-slate-800 text-center font-mono font-black tabular-nums w-12 ${
                    compact ? 'px-2 py-1.5' : 'px-2.5 py-2'
                  }`}
                >
                  <span className={`inline-flex items-center justify-center rounded-lg border px-2 py-0.5 text-xs font-extrabold ${eff.badgeClass}`}>
                    <bdi dir="ltr">{eff.code}</bdi>
                  </span>
                </td>
                <td
                  className={`text-ink-secondary ${
                    compact ? 'px-2 py-1' : 'px-3 py-1.5'
                  }`}
                >
                  {isAr ? (
                    <span dir="rtl">{eff.arLabel}</span>
                  ) : isBilingual ? (
                    <span>
                      {eff.label}{' '}
                      <span className="text-slate-500 dark:text-slate-400" dir="rtl">
                        · {eff.arLabel}
                      </span>
                    </span>
                  ) : (
                    eff.label
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 px-3 py-1.5 text-xs font-semibold text-ink-secondary">
        {isAr
          ? 'ملاحظة: في مقياس الجهد، الدرجة 1 هي الأعلى والأفضل (ممتاز)، والدرجة 5 هي الأدنى.'
          : isBilingual
            ? 'Note: Effort 1 is the highest grade (Excellent) and 5 is the lowest. · ملاحظة: 1 أعلى درجة للجهد و5 الأدنى.'
            : 'Note: On the Effort scale, 1 is the highest grade (Excellent) and 5 is the lowest.'}
      </p>
    </div>
  );
}
