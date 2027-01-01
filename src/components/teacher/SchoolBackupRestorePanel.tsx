import {
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  FileJson,
  HardDriveUpload,
  ShieldCheck,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import {
  validateSchoolBackupPayload,
  type BackupValidationPreview,
} from '../../utils/interventionAndCoverageEngine';

export function SchoolBackupRestorePanel() {
  const db = useAfLDatabase();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rawBackupText, setRawBackupText] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [preview, setPreview] = useState<BackupValidationPreview | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleDownloadFullBackup = () => {
    const json = dataService.exportFullSchoolBackupJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `MyComputing-Full-School-Backup-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMsg({
      ok: true,
      text: `Downloaded full local school backup (${db.students.length} pupils, ${db.units.length} units, ${db.lessons.length} lessons).`,
    });
  };

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);
    setConfirmed(false);
    setFileName(file.name);
    if (file.size > 25 * 1024 * 1024) {
      setPreview({ valid: false, error: 'Backup file is larger than 25 MB limit.' });
      setRawBackupText(null);
      return;
    }
    try {
      const text = await file.text();
      const validated = validateSchoolBackupPayload(text);
      setPreview(validated);
      setRawBackupText(validated.valid ? text : null);
    } catch {
      setPreview({ valid: false, error: 'Could not read the selected file.' });
      setRawBackupText(null);
    }
  };

  const handleConfirmRestore = () => {
    if (!rawBackupText || !confirmed) return;
    const result = dataService.importFullSchoolBackupJson(rawBackupText);
    setStatusMsg({ ok: result.ok, text: result.message });
    if (result.ok) {
      setRawBackupText(null);
      setPreview(null);
      setConfirmed(false);
      setFileName('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const currentCounts = {
    students: db.students.length,
    units: db.units.length,
    lessons: db.lessons.length,
    assessments: db.assessments.length,
    gameScores: db.gameScores.length,
    homeworkAssignments: (db.settings.schedule.homeworkAssignments ?? []).length,
    qaRecords: (db.settings.schedule.qaRecords ?? []).length,
    parentNotices: (db.settings.schedule.parentNotices ?? []).length,
    esafetyPledges: (db.settings.schedule.esafetyPledges ?? []).length,
  };

  return (
    <section className="studio-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-extrabold text-strand-systems">
            Disaster Recovery · Offline Archive · Dry-Run Restore
          </p>
          <h3 className="font-display text-lg font-extrabold text-ink-primary flex items-center gap-2">
            <DatabaseBackup className="h-5 w-5 text-strand-systems" />
            1-Click Local Full-School Backup &amp; Restore Wizard
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Download a complete timestamped JSON snapshot of every pupil, unit, lesson, mark, QA record, notice, and E-Safety licence — or validate and restore an archive safely with a dry-run diff preview.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadFullBackup}
          className="studio-btn-primary text-xs px-4 py-2"
        >
          <Download className="h-3.5 w-3.5" />
          Export Full School Backup (.json)
        </button>
      </div>

      {statusMsg && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold flex items-center gap-2 ${
            statusMsg.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-strand-media-tint text-strand-media-deep'
          }`}
        >
          {statusMsg.ok ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-strand-media-deep shrink-0" />
          )}
          {statusMsg.text}
        </div>
      )}

      {/* Restore Wizard Box */}
      <div className="rounded-xl border border-slate-200 bg-canvas p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
            <HardDriveUpload className="h-4 w-4 text-strand-programming" />
            Restore from Local Backup Archive (Dry-Run Schema Validation)
          </div>
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-800 hover:bg-slate-50 cursor-pointer">
            <FileJson className="h-3.5 w-3.5 text-strand-systems" />
            Choose .json Backup File
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleSelectFile(e)}
              className="sr-only"
            />
          </label>
        </div>

        {preview && !preview.valid && (
          <div className="rounded-xl border border-red-300 bg-strand-media-tint p-3 text-xs font-bold text-strand-media-deep">
            Validation Failed ({fileName}): {preview.error}
          </div>
        )}

        {preview && preview.valid && preview.counts && (
          <div className="rounded-xl border border-blue-200 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-strand-systems-deep">
                <ShieldCheck className="h-4 w-4 text-strand-programming" />
                Schema Validated: {fileName} ({preview.schoolName})
              </div>
              {preview.exportedAt && (
                <span className="font-mono text-xs text-slate-500">
                  Exported {new Date(preview.exportedAt).toLocaleString('en-GB')}
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-xs font-extrabold text-slate-600">
                    <th className="px-2.5 py-1.5">Collection</th>
                    <th className="px-2.5 py-1.5">Current Live</th>
                    <th className="px-2.5 py-1.5">Backup File</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(
                    [
                      ['Pupils', currentCounts.students, preview.counts.students],
                      ['Units', currentCounts.units, preview.counts.units],
                      ['Lessons', currentCounts.lessons, preview.counts.lessons],
                      ['RAG Assessments', currentCounts.assessments, preview.counts.assessments],
                      ['Quiz Scores', currentCounts.gameScores, preview.counts.gameScores],
                      ['Homework Tasks', currentCounts.homeworkAssignments, preview.counts.homeworkAssignments],
                      ['Subject Leader QA Records', currentCounts.qaRecords, preview.counts.qaRecords],
                      ['Parent Notices', currentCounts.parentNotices, preview.counts.parentNotices],
                      ['E-Safety Licences', currentCounts.esafetyPledges, preview.counts.esafetyPledges],
                    ] as const
                  ).map(([lbl, cur, nxt]) => (
                    <tr key={lbl}>
                      <td className="px-2.5 py-1.5 font-bold text-slate-800">{lbl}</td>
                      <td className="px-2.5 py-1.5 font-mono text-slate-600">{cur}</td>
                      <td className="px-2.5 py-1.5 font-mono font-extrabold text-strand-systems-deep">{nxt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <label className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs font-bold text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="h-4 w-4 rounded accent-strand-systems"
              />
              I have reviewed the dry-run comparison and confirm restoring this backup archive.
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreview(null);
                  setRawBackupText(null);
                  setConfirmed(false);
                }}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!confirmed}
                onClick={handleConfirmRestore}
                className="inline-flex items-center gap-1.5 rounded-xl bg-strand-programming px-4 py-1.5 text-xs font-extrabold text-white hover:bg-strand-programming-deep disabled:opacity-40"
              >
                <DatabaseBackup className="h-3.5 w-3.5" />
                Apply Validated Restore
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
