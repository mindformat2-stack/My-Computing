import { AlertTriangle, CheckCircle2, Printer, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { dataService, useAfLSelector } from '../../services/dataService';
import { printStructuredDocument, type PrintBlock } from '../../utils/printDocument';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';

/**
 * Private Designated Safeguarding Lead (DSL) Alert Drawer / Audit Panel.
 * Surfaces all Tier 2 pastoral disclosures, Tier 1 unkind language redirects,
 * and PII redactions (email/phone/Qatar QID) across pupil messages, reflections,
 * Study Coach AI prompts, and submissions, with 1-click printable timestamped audit export.
 */
export function DslSafeguardingPanel() {
  const alerts = useAfLSelector((db) => db.settings.schedule.safeguardingAlerts ?? []);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const urgentCount = alerts.filter(
    (a) => a.severity === 'tier2_dsl_urgent' && !a.reviewedByDslAt
  ).length;

  const handlePrintAuditLog = () => {
    const blocks: PrintBlock[] =
      alerts.length === 0
        ? [
            {
              kind: 'card',
              text: 'No safeguarding, pastoral, or PII filter alerts have been recorded on this device.',
            },
          ]
        : alerts.map((a) => ({
            kind: a.severity === 'tier2_dsl_urgent' ? 'note' : 'card',
            label: `${a.severity === 'tier2_dsl_urgent' ? 'DSL URGENT' : a.severity === 'tier1_redirect' ? 'Classroom Language' : 'PII Redacted'} · ${a.studentName} (${a.className}) · ${new Date(a.createdAt).toLocaleString('en-GB')}`,
            text: `[Source: ${a.source}] ${a.reasons.join(' | ')} — Excerpt: "${a.redactedExcerpt}"${a.reviewedByDslAt ? ` — Reviewed: ${new Date(a.reviewedByDslAt).toLocaleString('en-GB')}${a.dslNote ? ` (${a.dslNote})` : ''}` : ' — Pending DSL review'}`,
          }));

    printStructuredDocument({
      title: 'Private DSL Safeguarding & Online Safety Audit Log',
      subtitle: `${SCHOOL_INFO.schoolName} · Confidential Pastoral Record · Generated ${new Date().toLocaleDateString('en-GB')}`,
      blocks,
      strictPrintOnly: true,
    });
  };

  return (
    <section className="rounded-2xl border-2 border-red-200 bg-white p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-strand-media-tint text-strand-media-deep">
            <ShieldAlert className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-sm font-extrabold text-slate-900">
              Private DSL Safeguarding &amp; Online Safety Log
            </h3>
            <p className="text-xs text-slate-500">
              Bilingual EN/Arabic pastoral checks &amp; automatic email/phone/QID redactions across all pupil inputs.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {urgentCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-strand-media px-2.5 py-0.5 text-xs font-extrabold text-white">
              <AlertTriangle className="h-3 w-3" />
              {urgentCount} Urgent Unreviewed
            </span>
          )}
          <button
            type="button"
            onClick={handlePrintAuditLog}
            className="studio-btn-secondary text-xs px-3 py-1.5"
          >
            <Printer className="h-3.5 w-3.5" />
            Print DSL Log
          </button>
        </div>
      </div>

      {alerts.length === 0 ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          All clear — zero safeguarding or PII alerts recorded.
        </div>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {alerts.slice(0, 20).map((alert) => {
            const isUrgent = alert.severity === 'tier2_dsl_urgent';
            const reviewed = Boolean(alert.reviewedByDslAt);
            return (
              <div
                key={alert.id}
                className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                  isUrgent && !reviewed
                    ? 'border-red-400 bg-strand-media-tint/80'
                    : reviewed
                      ? 'border-slate-200 bg-slate-50/70'
                      : 'border-amber-300 bg-amber-50/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-xs font-extrabold uppercase ${
                        isUrgent
                          ? 'bg-strand-media text-white'
                          : alert.severity === 'tier1_redirect'
                            ? 'bg-amber-600 text-white'
                            : 'bg-blue-600 text-white'
                      }`}
                    >
                      {isUrgent
                        ? 'DSL Urgent'
                        : alert.severity === 'tier1_redirect'
                          ? 'Language'
                          : 'PII Redacted'}
                    </span>
                    <span className="font-bold text-slate-900">
                      {alert.studentName} ({alert.className})
                    </span>
                    <span className="text-slate-500">· {alert.source}</span>
                  </div>
                  <span className="font-mono text-xs text-slate-500">
                    {new Date(alert.createdAt).toLocaleString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-slate-700 font-medium">{alert.reasons.join(' · ')}</p>
                <p className="rounded-lg bg-white/90 border border-slate-200 px-2.5 py-1.5 text-slate-800 italic">
                  “{alert.redactedExcerpt}”
                </p>
                {reviewed ? (
                  <p className="text-xs font-semibold text-emerald-700">
                    ✓ Reviewed by DSL on{' '}
                    {new Date(alert.reviewedByDslAt!).toLocaleDateString('en-GB')}
                    {alert.dslNote ? ` — Note: ${alert.dslNote}` : ''}
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input aria-label="Optional confidential DSL follow-up note"
                      type="text"
                      value={noteDrafts[alert.id] ?? ''}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [alert.id]: e.target.value }))
                      }
                      placeholder="Optional confidential DSL follow-up note…"
                      className="studio-input flex-1 min-w-[180px] py-1 px-2.5 text-xs bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        dataService.markSafeguardingAlertReviewed(alert.id, noteDrafts[alert.id]);
                      }}
                      className="studio-btn-primary text-xs px-3 py-1"
                    >
                      Mark Reviewed
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
