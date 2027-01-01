import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Download,
  History,
  ShieldCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { RolloverAuditRecord } from '../../types/afl';
import { buildRolloverDryRunPreview } from '../../utils/finalEightFeaturesEngine';

interface AcademicRolloverWizardPanelProps {
  actorName?: string;
}

export function AcademicRolloverWizardPanel({
  actorName = 'Computing Lead',
}: AcademicRolloverWizardPanelProps) {
  const db = useAfLDatabase();
  const rolloverHistory = db.settings.schedule.rolloverHistory ?? [];
  const currentYearLabel =
    db.settings.schedule.longTermPlan?.academicYearLabel || '2026-27';

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [fromAcademicYear, setFromAcademicYear] = useState(currentYearLabel);
  const [toAcademicYear, setToAcademicYear] = useState('2027-28');
  const [backupDownloaded, setBackupDownloaded] = useState(false);
  const [customClassMap, setCustomClassMap] = useState<Record<string, string>>({});
  const [newYear3Input, setNewYear3Input] = useState('3A, 3B, 3C');

  // Step 3 operational reset switches
  const [resetESafetyLicenses, setResetESafetyLicenses] = useState(true);
  const [clearedSeatingPlans, setClearedSeatingPlans] = useState(true);
  const [resetActiveTermToTerm1, setResetActiveTermToTerm1] = useState(true);
  const [resetShowcaseWall, setResetShowcaseWall] = useState(false);

  // Step 4 confirmation gate
  const [confirmYearText, setConfirmYearText] = useState('');
  const [completedAudit, setCompletedAudit] = useState<RolloverAuditRecord | null>(null);

  const dryRun = useMemo(
    () => buildRolloverDryRunPreview(db, customClassMap),
    [db, customClassMap]
  );

  const handleDownloadPreRolloverBackup = () => {
    const json = dataService.exportFullSchoolBackupJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mycomputing-pre-rollover-${fromAcademicYear.replace(/[^a-zA-Z0-9_-]/g, '')}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    setBackupDownloaded(true);
  };

  const handleExecuteRollover = () => {
    if (confirmYearText.trim() !== toAcademicYear.trim()) return;
    const classMappings: Record<string, string> = {};
    for (const row of dryRun.rows) {
      classMappings[row.sourceClass] =
        row.targetAction === 'archive-leaver' ? 'ARCHIVE' : row.targetClass;
    }
    const newYear3Classes = newYear3Input
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const audit = dataService.executeAcademicYearRollover({
      fromAcademicYear: fromAcademicYear.trim(),
      toAcademicYear: toAcademicYear.trim(),
      executedBy: actorName,
      classMappings,
      newYear3Classes,
      resetESafetyLicenses,
      clearedSeatingPlans,
      resetActiveTermToTerm1,
      resetShowcaseWall,
    });
    setCompletedAudit(audit);
    setConfirmYearText('');
  };

  return (
    <section className="studio-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-mono text-xs font-bold text-strand-systems">
            <CalendarClock className="h-4 w-4" />
            <span>Annual Cohort Promotion · Guided 4-Step Wizard</span>
          </div>
          <h3 className="font-display text-lg font-extrabold text-ink-primary">
            End-of-Year Academic Rollover Wizard
          </h3>
          <p className="text-xs text-ink-secondary">
            Safely archive Year 6 leavers, promote Year 3 → 4 → 5 → 6 cohorts with a full dry-run preview, preserve longitudinal history, and reset annual licences for the new academic year.
          </p>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center gap-1.5 font-mono text-xs font-bold">
          {([1, 2, 3, 4] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                if (s === 1 || backupDownloaded) setStep(s);
              }}
              disabled={s > 1 && !backupDownloaded}
              className={`h-7 px-2.5 rounded-lg border transition-colors ${
                step === s
                  ? 'border-strand-systems bg-strand-systems text-white'
                  : s < step
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 bg-canvas text-slate-500 disabled:opacity-45'
              }`}
            >
              Step {s}
            </button>
          ))}
        </div>
      </div>

      {completedAudit && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 space-y-1.5 text-xs text-emerald-950">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>Academic Year Rollover to {completedAudit.toAcademicYear} Complete!</span>
          </div>
          <p>
            Promoted <strong className="font-mono">{completedAudit.promotedCount}</strong> pupils and archived{' '}
            <strong className="font-mono">{completedAudit.archivedYear6Count}</strong> Year 6 leavers. Longitudinal cohort snapshot saved permanently.
          </p>
        </div>
      )}

      {/* STEP 1: PRE-ROLLOVER BACKUP */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-bold text-slate-700">Closing Academic Year</span>
              <input aria-label="Closing Academic Year"
                type="text"
                value={fromAcademicYear}
                onChange={(e) => setFromAcademicYear(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs font-bold text-ink-primary"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-bold text-slate-700">New Target Academic Year</span>
              <input aria-label="New Target Academic Year"
                type="text"
                value={toAcademicYear}
                onChange={(e) => setToAcademicYear(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs font-bold text-ink-primary"
              />
            </label>
          </div>

          <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-4 space-y-3">
            <div className="flex items-start gap-2.5 text-xs text-amber-950">
              <ShieldCheck className="h-5 w-5 shrink-0 text-amber-700 mt-0.5" />
              <div>
                <p className="font-extrabold">Mandatory Safety Step: Download Pre-Rollover Backup</p>
                <p className="mt-0.5 text-amber-900">
                  Before previewing class promotions, download a complete JSON safety backup of your current school database. You can restore this file in one click if you ever need to undo changes.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadPreRolloverBackup}
                className="studio-btn-primary min-h-[44px] px-4 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                Download {fromAcademicYear} Full Backup (.json)
              </button>
              {backupDownloaded && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  Backup downloaded — Step 2 unlocked
                </span>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!backupDownloaded}
              onClick={() => setStep(2)}
              className="studio-btn-primary min-h-[44px] px-4 text-xs disabled:opacity-45"
            >
              Continue to Step 2: Dry-Run Preview
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: DRY-RUN COHORT PROMOTION PREVIEW */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
              <div className="font-mono text-xs font-bold text-emerald-800">
                Pupils to Promote (Y3 → Y6)
              </div>
              <div className="mt-1 font-mono text-xl font-extrabold text-emerald-950 tabular-nums">
                {dryRun.totalPromoted}
              </div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <div className="font-mono text-xs font-bold text-amber-800">
                Year 6 Leavers to Archive
              </div>
              <div className="mt-1 font-mono text-xl font-extrabold text-amber-950 tabular-nums">
                {dryRun.totalArchivedYear6}
              </div>
            </div>
            <div className="rounded-xl border border-blue-200 bg-strand-systems-tint p-3">
              <div className="font-mono text-xs font-bold text-strand-systems-deep">
                New Year 3 Intake Slots
              </div>
              <input aria-label="New Year3Input"
                type="text"
                value={newYear3Input}
                onChange={(e) => setNewYear3Input(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-blue-200 bg-white px-2 font-mono text-xs font-bold text-ink-primary"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-canvas font-mono text-xs text-slate-600">
                <tr>
                  <th className="px-3 py-2">Current Class</th>
                  <th className="px-3 py-2">Current Year</th>
                  <th className="px-3 py-2 text-right">Pupils</th>
                  <th className="px-3 py-2">Rollover Action</th>
                  <th className="px-3 py-2">Target Class ({toAcademicYear})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {dryRun.rows.map((row) => (
                  <tr key={row.sourceClass}>
                    <td className="px-3 py-2 font-mono font-extrabold text-ink-primary">
                      {row.sourceClass}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{row.sourceYear}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-bold">
                      {row.pupilCount}
                    </td>
                    <td className="px-3 py-2">
                      {row.targetAction === 'archive-leaver' ? (
                        <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-xs font-extrabold text-amber-950">
                          ARCHIVE YEAR 6 LEAVERS
                        </span>
                      ) : (
                        <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-xs font-extrabold text-emerald-900">
                          PROMOTE → {row.targetYear}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {row.targetAction === 'archive-leaver' ? (
                        <span className="font-mono text-xs text-slate-400">Alumni Archive (Read-Only)</span>
                      ) : (
                        <input aria-label="Alumni Archive (Read-Only)"
                          type="text"
                          value={customClassMap[row.sourceClass] ?? row.targetClass}
                          onChange={(e) =>
                            setCustomClassMap((prev) => ({
                              ...prev,
                              [row.sourceClass]: e.target.value,
                            }))
                          }
                          className="h-7 w-28 rounded-lg border border-slate-200 bg-canvas px-2 font-mono text-xs font-bold text-strand-systems"
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="studio-btn-secondary min-h-[44px] px-3 text-xs"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="studio-btn-primary min-h-[44px] px-4 text-xs"
            >
              Continue to Step 3: Annual Resets
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: OPERATIONAL RESETS */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {[
              {
                checked: resetESafetyLicenses,
                toggle: () => setResetESafetyLicenses((v) => !v),
                title: 'Reset Annual E-Safety Lab Licences',
                desc: 'Prompts every KS2 pupil to re-sign the KS2 Online Safety Pledge in September.',
              },
              {
                checked: clearedSeatingPlans,
                toggle: () => setClearedSeatingPlans((v) => !v),
                title: 'Clear 25-PC Lab Seating Plans',
                desc: 'Starts the new academic year with clean PC 01–25 maps ready for Auto-Fill.',
              },
              {
                checked: resetActiveTermToTerm1,
                toggle: () => setResetActiveTermToTerm1((v) => !v),
                title: 'Reset Active Term to Term 1',
                desc: 'Aligns every promoted class to Term 1 Unit 1 Lesson 1 automatically.',
              },
              {
                checked: resetShowcaseWall,
                toggle: () => setResetShowcaseWall((v) => !v),
                title: 'Archive & Clear Showcase Wall (Optional)',
                desc: 'Start with a fresh Class Star Showcase Wall for the new cohort.',
              },
            ].map((opt) => (
              <label
                key={opt.title}
                className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-canvas/70 p-3 cursor-pointer hover:bg-white"
              >
                <input
                  type="checkbox"
                  checked={opt.checked}
                  onChange={opt.toggle}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-strand-systems"
                />
                <div>
                  <div className="font-bold text-ink-primary">{opt.title}</div>
                  <div className="text-xs text-slate-500">{opt.desc}</div>
                </div>
              </label>
            ))}
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="studio-btn-secondary min-h-[44px] px-3 text-xs"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(4)}
              className="studio-btn-primary min-h-[44px] px-4 text-xs"
            >
              Continue to Step 4: Final Confirmation
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: EXPLICIT CONFIRMATION & APPLY */}
      {step === 4 && (
        <div className="space-y-4">
          <div className="rounded-xl border border-red-300 bg-red-50/75 p-4 space-y-3 text-xs text-red-950">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
              <div>
                <p className="font-extrabold">Final Confirmation Required</p>
                <p className="mt-0.5">
                  This will archive <strong className="font-mono">{dryRun.totalArchivedYear6}</strong> Year 6 pupils, promote{' '}
                  <strong className="font-mono">{dryRun.totalPromoted}</strong> Year 3–5 pupils, save a permanent longitudinal snapshot for{' '}
                  <strong className="font-mono">{fromAcademicYear}</strong>, and switch the school workspace to{' '}
                  <strong className="font-mono">{toAcademicYear}</strong>.
                </p>
              </div>
            </div>

            <label className="block space-y-1">
              <span className="font-bold">
                Type <code className="rounded bg-white px-1.5 py-0.5 font-mono">{toAcademicYear}</code> to unlock Rollover:
              </span>
              <input aria-label="Confirm Year Text"
                type="text"
                value={confirmYearText}
                onChange={(e) => setConfirmYearText(e.target.value)}
                placeholder={toAcademicYear}
                className="min-h-[44px] w-full max-w-xs rounded-xl border border-red-300 bg-white px-3 font-mono text-xs font-bold text-ink-primary"
              />
            </label>
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="studio-btn-secondary min-h-[44px] px-3 text-xs"
            >
              Back
            </button>
            <button
              type="button"
              disabled={confirmYearText.trim() !== toAcademicYear.trim()}
              onClick={handleExecuteRollover}
              className="studio-btn-danger min-h-[44px] px-4 text-xs disabled:opacity-45"
            >
              Execute Academic Rollover to {toAcademicYear}
            </button>
          </div>
        </div>
      )}

      {/* Rollover Audit History */}
      {rolloverHistory.length > 0 && (
        <div className="border-t border-slate-200 pt-3.5 space-y-2">
          <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-slate-600">
            <History className="h-3.5 w-3.5" />
            <span>Completed Rollover Audit Trail ({rolloverHistory.length})</span>
          </div>
          <div className="space-y-1.5">
            {rolloverHistory.slice(0, 5).map((rec) => (
              <div
                key={rec.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-canvas px-3 py-2 text-xs"
              >
                <span className="font-bold text-ink-primary">
                  {rec.fromAcademicYear} → {rec.toAcademicYear}
                </span>
                <span className="font-mono text-xs text-slate-600">
                  Promoted {rec.promotedCount} · Archived Y6 {rec.archivedYear6Count} ·{' '}
                  {rec.executedAt.slice(0, 10)} ({rec.executedBy})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
