import {
  Clock,
  Cloud,
  CloudOff,
  Download,
  Eye,
  EyeOff,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react';
import { dataService, useCloudSyncStatus } from '../../services/dataService';
import { useScheduleSettings, useTeacherPin } from '../../services/domain';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';
import { Dialog } from '../ui/Dialog';

interface TeacherSettingsModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * High-level Teacher Settings, Cloud Sync, Backup, RBAC PINs, Cohort Rollover (PROMOTE),
 * and Clean-Slate Reset (RESET) dialog built on the shared <Dialog> primitive.
 */
export function TeacherSettingsModal({ open, onClose }: TeacherSettingsModalProps) {
  const cloudSync = useCloudSyncStatus();
  const schedule = useScheduleSettings();
  const teacherPin = useTeacherPin();

  const autoLockMinutes: 5 | 10 | 15 =
    schedule.teacherAutoLockMinutes === 5 || schedule.teacherAutoLockMinutes === 15
      ? schedule.teacherAutoLockMinutes
      : 10;

  const [currentPinDraft, setCurrentPinDraft] = useState('');
  const [newPinDraft, setNewPinDraft] = useState('');
  const [showCurrentPin, setShowCurrentPin] = useState(false);
  const [showNewPin, setShowNewPin] = useState(false);
  const [pinSavedMsg, setPinSavedMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [coverPinDraft, setCoverPinDraft] = useState(schedule.coverPin || '2468');
  const [sltPinDraft, setSltPinDraft] = useState(schedule.sltPin || '7890');
  const [rbacPinSaved, setRbacPinSaved] = useState(false);
  const [rbacPinError, setRbacPinError] = useState<string | null>(null);

  const [confirmRollover, setConfirmRollover] = useState(false);
  const [rolloverConfirmText, setRolloverConfirmText] = useState('');
  const [rolloverMsg, setRolloverMsg] = useState<string | null>(null);

  const [cloudMsg, setCloudMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);

  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetDoneMsg, setResetDoneMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Reset transient form drafts whenever the modal is opened fresh
  useEffect(() => {
    if (!open) return;
    setCurrentPinDraft('');
    setNewPinDraft('');
    setShowCurrentPin(false);
    setShowNewPin(false);
    setPinSavedMsg(null);
    setCoverPinDraft(schedule.coverPin ?? '2468');
    setSltPinDraft(schedule.sltPin ?? '7890');
    setRbacPinSaved(false);
    setRbacPinError(null);
    setConfirmRollover(false);
    setRolloverConfirmText('');
    setRolloverMsg(null);
    setCloudMsg(null);
    setBackupMsg(null);
    setConfirmReset(false);
    setResetConfirmText('');
    setResetDoneMsg(null);
  }, [open, schedule.coverPin, schedule.sltPin]);

  const handleSavePin = (e: FormEvent) => {
    e.preventDefault();
    if (!dataService.authenticateTeacher(currentPinDraft)) {
      setPinSavedMsg({ ok: false, text: 'Current PIN does not match. Please try again.' });
      return;
    }
    const cleaned = newPinDraft.trim();
    if (!/^\d{4,6}$/.test(cleaned)) {
      setPinSavedMsg({ ok: false, text: 'New PIN must be 4 to 6 digits.' });
      return;
    }
    dataService.updateTeacherPin(cleaned);
    setCurrentPinDraft('');
    setNewPinDraft('');
    setShowCurrentPin(false);
    setShowNewPin(false);
    setPinSavedMsg({ ok: true, text: 'Teacher PIN updated securely.' });
    window.setTimeout(() => setPinSavedMsg(null), 3000);
  };

  const handleConnectCloud = async () => {
    setCloudBusy(true);
    setCloudMsg(null);
    const res = await dataService.connectGoogleCloudSync();
    setCloudBusy(false);
    setCloudMsg({ ok: res.ok, text: res.message });
  };

  const handleSyncToCloud = async () => {
    setCloudBusy(true);
    setCloudMsg(null);
    const res = await dataService.syncLocalSnapshotToCloud();
    setCloudBusy(false);
    setCloudMsg({ ok: res.ok, text: res.message });
  };

  const handleDisconnectCloud = async () => {
    setCloudBusy(true);
    await dataService.disconnectGoogleCloudSync();
    setCloudBusy(false);
    setCloudMsg({
      ok: true,
      text: 'Signed out of Firebase Cloud Sync. Local-first cache remains active.',
    });
  };

  const handleExportBackup = () => {
    const json = dataService.exportFullBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `MyComputing_NIS_Backup_${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setBackupMsg({ ok: true, text: 'Full JSON school backup downloaded successfully.' });
  };

  const handleImportBackupFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const result = dataService.importFullBackupJson(content);
      setBackupMsg({ ok: result.ok, text: result.message });
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  const handleResetDemo = () => {
    if (resetConfirmText.trim().toUpperCase() !== 'RESET') return;
    handleExportBackup();
    dataService.resetDemoData();
    setCurrentPinDraft('');
    setNewPinDraft('');
    setConfirmReset(false);
    setResetConfirmText('');
    setResetDoneMsg(
      'Automatic JSON backup downloaded first. Restored all 24 Term 1, Term 2 & Term 3 units (144 lessons), the 4 preview year-group accounts, live 2026–2027 academic schedule, and cleared AfL records.'
    );
    window.setTimeout(() => setResetDoneMsg(null), 4500);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Settings, Cloud Sync & Backup"
      subtitle={`${SCHOOL_INFO.teacherName} · ${SCHOOL_INFO.shortSchoolName}`}
      ariaLabel="Teacher Settings"
      size="lg"
    >
      {/* 1. Firebase Cloud Sync */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            {cloudSync.connected ? (
              <Cloud className="h-4 w-4 text-emerald-600" />
            ) : (
              <CloudOff className="h-4 w-4 text-slate-500" />
            )}
            <span>Firebase Cross-Device Cloud Sync</span>
          </div>
          <span
            className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
              cloudSync.connected
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}
          >
            {cloudSync.connected ? 'Connected' : 'Local-First Mode'}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-slate-500">
          Your classroom data saves instantly to this browser for zero-latency lab lessons. Connect
          your verified Google account to sync all classes, assessments, and SLT reports live across
          devices via Firebase Firestore.
        </p>

        {cloudSync.connected ? (
          <div className="studio-panel p-4 space-y-3">
            <div className="text-xs text-slate-700">
              Signed in as <strong className="text-slate-900">{cloudSync.userEmail}</strong>
              {cloudSync.lastSyncedAt && (
                <span className="ml-2 text-slate-500">
                  · Last synced{' '}
                  {new Date(cloudSync.lastSyncedAt).toLocaleTimeString('en-GB', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={cloudBusy}
                onClick={handleSyncToCloud}
                className="studio-btn-primary text-xs px-3.5 py-2"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${cloudBusy ? 'animate-spin' : ''}`} />
                Sync Local Snapshot to Cloud
              </button>
              <button
                type="button"
                disabled={cloudBusy}
                onClick={handleDisconnectCloud}
                className="studio-btn-secondary text-xs px-3.5 py-2"
              >
                Sign Out of Cloud
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={cloudBusy}
            onClick={handleConnectCloud}
            className="studio-btn-primary text-xs px-4 py-2.5"
          >
            <Cloud className="h-3.5 w-3.5" />
            {cloudBusy ? 'Connecting…' : 'Sign In with Google to Enable Cloud Sync'}
          </button>
        )}

        {cloudMsg && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              cloudMsg.ok
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-red-300 bg-[#FFF1EE] text-[#B2361F]'
            }`}
          >
            {cloudMsg.text}
          </div>
        )}
      </div>

      {/* 2. Teacher Inactivity Auto-Lock */}
      <div className="border-t border-slate-200 pt-5 space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Clock className="h-4 w-4 text-[#2554D4]" />
          <span>Teacher Inactivity Auto-Lock</span>
        </div>
        <p className="text-xs leading-relaxed text-slate-500">
          Automatically locks the Teacher Command Centre if the lab PC is left unattended.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {([5, 10, 15] as const).map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => dataService.updateScheduleSettings({ teacherAutoLockMinutes: mins })}
              className={`rounded-xl border-2 px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                autoLockMinutes === mins
                  ? 'border-[#2554D4] bg-[#2554D4] text-white'
                  : 'border-slate-200 bg-[#F7F6F2] text-slate-700 hover:border-[#2554D4]/50'
              }`}
            >
              {mins} minutes
            </button>
          ))}
        </div>
      </div>

      {/* 3. Full JSON Backup Export & Restore */}
      <div className="border-t border-slate-200 pt-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Download className="h-4 w-4 text-[#1A3DA0]" />
          <span>Full School JSON Backup &amp; Restore</span>
        </div>
        <p className="text-xs leading-relaxed text-slate-500">
          Download a complete portable snapshot of all units, lessons, pupil records, assessments,
          and teacher notes, or restore a previous backup file.
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportBackup}
            className="studio-btn-secondary text-xs px-3.5 py-2"
          >
            <Download className="h-3.5 w-3.5" />
            Export Full Backup (.json)
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="studio-btn-secondary text-xs px-3.5 py-2"
          >
            <Upload className="h-3.5 w-3.5" />
            Restore Backup (.json)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportBackupFile}
            className="hidden"
          />
        </div>
        {backupMsg && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              backupMsg.ok
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-red-300 bg-[#FFF1EE] text-[#B2361F]'
            }`}
          >
            {backupMsg.text}
          </div>
        )}
      </div>

      {/* 4. Masked Teacher Access PIN Update */}
      <form onSubmit={handleSavePin} className="border-t border-slate-200 pt-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-[#1A3DA0]" />
          <span>Teacher Access PIN</span>
        </div>
        <p className="text-xs text-slate-500">
          Enter your current PIN and choose a new 4–6 digit PIN to update teacher access.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="settings-current-pin"
              className="block text-[11px] font-bold text-slate-600 mb-1"
            >
              Current PIN
            </label>
            <div className="relative">
              <input
                id="settings-current-pin"
                type={showCurrentPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={6}
                placeholder="••••"
                value={currentPinDraft}
                onChange={(e) => {
                  setCurrentPinDraft(e.target.value.replace(/\D/g, ''));
                  if (pinSavedMsg) setPinSavedMsg(null);
                }}
                className="studio-input w-full pr-10 font-mono text-base font-bold tracking-[0.2em]"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPin((prev) => !prev)}
                aria-label={showCurrentPin ? 'Hide current PIN' : 'Show current PIN'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                {showCurrentPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div>
            <label
              htmlFor="settings-new-pin"
              className="block text-[11px] font-bold text-slate-600 mb-1"
            >
              New PIN (4–6 digits)
            </label>
            <div className="relative">
              <input
                id="settings-new-pin"
                type={showNewPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={6}
                placeholder="••••"
                value={newPinDraft}
                onChange={(e) => {
                  setNewPinDraft(e.target.value.replace(/\D/g, ''));
                  if (pinSavedMsg) setPinSavedMsg(null);
                }}
                className="studio-input w-full pr-10 font-mono text-base font-bold tracking-[0.2em]"
              />
              <button
                type="button"
                onClick={() => setShowNewPin((prev) => !prev)}
                aria-label={showNewPin ? 'Hide new PIN' : 'Show new PIN'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                {showNewPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button type="submit" className="studio-btn-primary text-xs px-4 py-2">
            Update PIN
          </button>
          {pinSavedMsg && (
            <p
              className={`text-xs font-semibold ${
                pinSavedMsg.ok ? 'text-emerald-700' : 'text-[#B2361F]'
              }`}
            >
              {pinSavedMsg.text}
            </p>
          )}
        </div>
      </form>

      {/* 4b. RBAC Staff Role PINs (Cover Teacher & SLT Observer) */}
      <div className="border-t border-slate-200 pt-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-[#0F8B6D]" />
          <span>Staff Role Access PINs (Cover Teacher &amp; SLT Observer)</span>
        </div>
        <p className="text-xs leading-relaxed text-slate-500">
          Cover Teachers get live teaching, Virtual Classroom, Heatmap &amp; Seating only. SLT
          Observers get read-only Reports, Analytics &amp; Coverage Matrix.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-cover-pin"
              className="block text-[11px] font-bold text-slate-600 mb-1"
            >
              Cover Teacher PIN (4–6 digits)
            </label>
            <input
              id="settings-cover-pin"
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={coverPinDraft}
              onChange={(e) => {
                setCoverPinDraft(e.target.value.replace(/\D/g, ''));
                setRbacPinSaved(false);
              }}
              className="studio-input w-full font-mono text-sm font-bold tracking-[0.2em]"
            />
          </div>
          <div>
            <label
              htmlFor="settings-slt-pin"
              className="block text-[11px] font-bold text-slate-600 mb-1"
            >
              SLT Observer PIN (4–6 digits)
            </label>
            <input
              id="settings-slt-pin"
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={sltPinDraft}
              onChange={(e) => {
                setSltPinDraft(e.target.value.replace(/\D/g, ''));
                setRbacPinSaved(false);
              }}
              className="studio-input w-full font-mono text-sm font-bold tracking-[0.2em]"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setRbacPinError(null);
              setRbacPinSaved(false);
              if (coverPinDraft.length < 4 || sltPinDraft.length < 4) {
                setRbacPinError('Both Cover Teacher and SLT Observer PINs must be 4–6 digits.');
                return;
              }
              if (
                coverPinDraft === sltPinDraft ||
                coverPinDraft === teacherPin ||
                sltPinDraft === teacherPin
              ) {
                setRbacPinError('Admin, Cover, and SLT PINs must all be different.');
                return;
              }
              dataService.updateScheduleSettings({
                coverPin: coverPinDraft,
                sltPin: sltPinDraft,
              });
              setRbacPinSaved(true);
            }}
            className="studio-btn-secondary text-xs px-3.5 py-1.5"
          >
            Save Role PINs
          </button>
          {rbacPinSaved && (
            <span className="text-xs font-bold text-emerald-700">Role PINs updated!</span>
          )}
          {rbacPinError && (
            <span className="text-xs font-bold text-[#B2361F]" role="alert">
              {rbacPinError}
            </span>
          )}
        </div>
      </div>

      {/* 4c. End-of-Year Rollover & Archival Wizard (Guarded with Typed PROMOTE + Auto JSON Backup) */}
      <div className="border-t border-slate-200 pt-5 space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <RefreshCw className="h-4 w-4 text-[#2554D4]" />
          <span>End-of-Year Academic Rollover Wizard</span>
        </div>
        <p className="text-xs leading-relaxed text-slate-500">
          Downloads a full JSON archive automatically, promotes active Year 3→4, Year 4→5, and
          Year 5→6 rosters (preserving badges &amp; birds), clears old seating plans, and archives
          graduating Year 6 pupils.
        </p>
        {rolloverMsg && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900">
            {rolloverMsg}
          </div>
        )}
        {!confirmRollover ? (
          <button
            type="button"
            onClick={() => {
              setRolloverConfirmText('');
              setConfirmRollover(true);
            }}
            className="studio-btn-secondary text-xs px-4 py-2"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Backup &amp; Promote Cohorts (Y3 → Y6)
          </button>
        ) : (
          <div className="rounded-xl border border-blue-200 bg-[#EEF3FF]/70 p-3.5 space-y-2.5">
            <p className="text-xs font-bold text-[#1A3DA0]">
              Type{' '}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[#1A3DA0]">
                PROMOTE
              </code>{' '}
              to download a full JSON backup and advance all active cohorts to the next Year Group:
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={rolloverConfirmText}
                onChange={(e) => setRolloverConfirmText(e.target.value)}
                placeholder="Type PROMOTE"
                aria-label="Type PROMOTE to confirm cohort rollover"
                className="studio-input w-40 bg-white py-1.5 px-3 font-mono text-xs font-bold uppercase"
              />
              <button
                type="button"
                disabled={rolloverConfirmText.trim().toUpperCase() !== 'PROMOTE'}
                onClick={() => {
                  handleExportBackup();
                  const res = dataService.runEndOfYearRollover();
                  setRolloverMsg(
                    `Backup saved! Promoted ${res.promoted} pupils to next Year Group and archived ${res.archivedY6} Year 6 leavers.`
                  );
                  setConfirmRollover(false);
                  setRolloverConfirmText('');
                }}
                className="studio-btn-primary text-xs px-3.5 py-1.5 disabled:opacity-45"
              >
                Confirm Rollover
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmRollover(false);
                  setRolloverConfirmText('');
                }}
                className="studio-btn-secondary text-xs px-3 py-1.5"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 5. Guarded Reset Clean Slate with Typed RESET & Automatic JSON Backup */}
      <div className="border-t border-slate-200 pt-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <RotateCcw className="h-4 w-4 text-[#B2361F]" />
          <span>Reset Clean Slate</span>
        </div>
        <p className="text-xs leading-relaxed text-slate-500">
          Automatically downloads a safety JSON backup first, then restores all 24 Term 1–3 units
          (144 lessons), the 4 preview accounts, and the 2026–2027 schedule while clearing local AfL
          records.
        </p>

        {resetDoneMsg && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            {resetDoneMsg}
          </div>
        )}

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => {
              setResetConfirmText('');
              setConfirmReset(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-red-300 bg-[#FFF1EE] px-4 py-2 text-xs font-semibold text-[#B2361F] hover:bg-[#FFE1DA] transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Clean Slate
          </button>
        ) : (
          <div className="space-y-3 rounded-xl border border-red-300 bg-[#FFF1EE] p-3.5">
            <p className="text-xs font-semibold text-[#B2361F]">
              Type <span className="font-mono font-black">RESET</span> below to download an
              automatic JSON backup and restore a clean slate:
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="Type RESET"
                aria-label="Type RESET to confirm clean slate"
                className="studio-input w-36 py-1.5 font-mono text-xs font-bold uppercase tracking-wider"
              />
              <button
                type="button"
                disabled={resetConfirmText.trim().toUpperCase() !== 'RESET'}
                onClick={handleResetDemo}
                className="rounded-lg bg-[#E04E32] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B2361F] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Backup &amp; Restore Clean Slate
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  setResetConfirmText('');
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
