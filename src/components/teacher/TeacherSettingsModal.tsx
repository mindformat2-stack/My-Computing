import {
  Check,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
  UserCheck,
} from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react';
import { SAMPLE_KS2_STUDENTS } from '../../data/seedData';
import { apiClient } from '../../services/apiClient';
import { dataService, useAfLDatabase, useCloudSyncStatus } from '../../services/dataService';
import { useScheduleSettings, useTeacherPin } from '../../services/domain';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';
import { Dialog } from '../ui/Dialog';

interface TeacherSettingsModalProps {
  open: boolean;
  onClose: () => void;
}

type SettingsSectionId = 'account' | 'security' | 'demo-codes' | 'backup';

/**
 * High-level Teacher Settings, Cloud Sync, RBAC PINs, Demo Preview Codes,
 * Backup, Cohort Rollover (PROMOTE), and Clean-Slate Reset (RESET) dialog
 * organised into 4 clickable section buttons so only the selected section is shown.
 */
export function TeacherSettingsModal({ open, onClose }: TeacherSettingsModalProps) {
  const db = useAfLDatabase();
  const cloudSync = useCloudSyncStatus();
  const schedule = useScheduleSettings();
  const teacherPin = useTeacherPin();
  const liveTeacherName = sanitiseTeacherProfile(db.settings.teacherProfile).displayName;

  const autoLockMinutes: 5 | 10 | 15 =
    schedule.teacherAutoLockMinutes === 5 || schedule.teacherAutoLockMinutes === 15
      ? schedule.teacherAutoLockMinutes
      : 10;

  const [activeSection, setActiveSection] = useState<SettingsSectionId>('account');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [currentPinDraft, setCurrentPinDraft] = useState('');
  const [newPinDraft, setNewPinDraft] = useState('');
  const [showCurrentPin, setShowCurrentPin] = useState(false);
  const [showNewPin, setShowNewPin] = useState(false);
  const [pinSavedMsg, setPinSavedMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [coverPinDraft, setCoverPinDraft] = useState(schedule.coverPin || '2468');
  const [sltPinDraft, setSltPinDraft] = useState(schedule.sltPin || '7890');
  const [showCoverPin, setShowCoverPin] = useState(false);
  const [showSltPin, setShowSltPin] = useState(false);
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
    setShowCoverPin(false);
    setShowSltPin(false);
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

  const handleCopyCode = (code: string) => {
    void navigator.clipboard?.writeText(code).catch(() => null);
    setCopiedCode(code);
    window.setTimeout(() => {
      setCopiedCode((cur) => (cur === code ? null : cur));
    }, 1800);
  };

  const handleSavePin = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedCurrent = currentPinDraft.trim();
    if (!cleanedCurrent) {
      setPinSavedMsg({ ok: false, text: 'Enter your current PIN first.' });
      return;
    }
    let currentVerified = false;
    try {
      const res = await apiClient.verifyTeacherPin(cleanedCurrent, 'admin');
      if (res.ok && res.data?.ok) {
        currentVerified = true;
      } else {
        setPinSavedMsg({ ok: false, text: res.error || 'Current PIN does not match. Please try again.' });
        return;
      }
    } catch {
      currentVerified = dataService.authenticateTeacher(cleanedCurrent);
    }
    if (!currentVerified) {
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

  const handleConnectAccount = async () => {
    setCloudBusy(true);
    setCloudMsg(null);
    const res = await dataService.connectGoogleCloudSync();
    setCloudBusy(false);
    setCloudMsg({ ok: res.ok, text: res.message });
  };

  const handleDisconnectAccount = async () => {
    setCloudBusy(true);
    await dataService.disconnectGoogleCloudSync();
    setCloudBusy(false);
    setCloudMsg({
      ok: true,
      text: 'Signed out of Google account.',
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

  const sectionButtons: Array<{
    id: SettingsSectionId;
    label: string;
    icon: typeof UserCheck;
  }> = [
    { id: 'account', label: 'Account & Lock', icon: UserCheck },
    { id: 'security', label: 'PINs & Roles', icon: ShieldCheck },
    { id: 'demo-codes', label: 'Demo Codes', icon: KeyRound },
    { id: 'backup', label: 'Backup & Reset', icon: Download },
  ];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Teacher Settings & Backup"
      subtitle={`${liveTeacherName} · ${SCHOOL_INFO.shortSchoolName}`}
      ariaLabel="Teacher Settings"
      size="lg"
    >
      {/* Clickable Section Buttons: Click a button to view only that settings area */}
      <nav
        aria-label="Settings sections"
        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 w-full pb-4 border-b border-slate-200 dark:border-slate-700"
      >
        {sectionButtons.map((sec) => {
          const Icon = sec.icon;
          const active = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveSection(sec.id)}
              aria-pressed={active}
              className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border-2 px-4 py-2 text-xs font-extrabold whitespace-nowrap transition-all ${
                active
                  ? 'border-strand-systems bg-strand-systems text-white dark:border-blue-500 dark:bg-blue-600 dark:text-white shadow-xs'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:border-strand-systems/40'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{sec.label}</span>
            </button>
          );
        })}
      </nav>

      {/* SECTION 1: Account & Auto-Lock */}
      {activeSection === 'account' && (
        <div className="space-y-5 pt-2">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              <UserCheck className="h-4 w-4 text-strand-systems" />
              <span>Teacher Google Account</span>
            </div>

            <p className="text-xs leading-relaxed text-ink-secondary">
              Sign in with your verified school Google account to sync your teacher workspace across
              classroom devices.
            </p>

            {cloudSync.connected ? (
              <div className="studio-panel p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-ink-secondary">
                  Signed in as <strong className="text-ink-primary">{cloudSync.userEmail}</strong>
                </div>
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={handleDisconnectAccount}
                  className="studio-btn-secondary text-xs px-3.5 py-2"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={cloudBusy}
                onClick={handleConnectAccount}
                className="studio-btn-primary text-xs px-4 py-2.5"
              >
                <UserCheck className="h-3.5 w-3.5" />
                {cloudBusy ? 'Signing in…' : 'Sign In with Google'}
              </button>
            )}

            {cloudMsg && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  cloudMsg.ok
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                    : 'border-red-300 bg-strand-media-tint text-strand-media-deep'
                }`}
              >
                {cloudMsg.text}
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 dark:border-slate-700 pt-5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              <Clock className="h-4 w-4 text-strand-systems" />
              <span>Teacher Inactivity Auto-Lock</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Automatically locks the Teacher Command Centre if the lab PC is left unattended.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {([5, 10, 15] as const).map((mins) => (
                <button
                  key={mins}
                  type="button"
                  aria-pressed={autoLockMinutes === mins}
                  onClick={() => dataService.updateScheduleSettings({ teacherAutoLockMinutes: mins })}
                  className={`rounded-xl border-2 px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                    autoLockMinutes === mins
                      ? 'border-strand-systems bg-strand-systems text-white dark:border-blue-500 dark:bg-blue-600 dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-800 text-ink-primary hover:border-strand-systems/50'
                  }`}
                >
                  {mins} minutes
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: PINs & Role Security */}
      {activeSection === 'security' && (
        <div className="space-y-5 pt-2">
          <form onSubmit={(e) => void handleSavePin(e)} className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              <ShieldCheck className="h-4 w-4 text-strand-systems-deep dark:text-blue-400" />
              <span>Teacher Access PIN</span>
            </div>
            <p className="text-xs text-ink-secondary">
              Enter your current PIN and choose a new 4–6 digit PIN to update teacher access.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="settings-current-pin"
                  className="block text-xs font-bold text-ink-secondary mb-1"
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
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-ink-primary"
                  >
                    {showCurrentPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label
                  htmlFor="settings-new-pin"
                  className="block text-xs font-bold text-ink-secondary mb-1"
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
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-ink-primary"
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
                    pinSavedMsg.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-strand-media-deep'
                  }`}
                >
                  {pinSavedMsg.text}
                </p>
              )}
            </div>
          </form>

          {/* RBAC Staff Role PINs (Cover Teacher & SLT Observer) with Show/Hide Toggles */}
          <div className="border-t border-slate-200 dark:border-slate-700 pt-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              <ShieldCheck className="h-4 w-4 text-strand-programming" />
              <span>Staff Role Access PINs (Cover Teacher &amp; SLT Observer)</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Cover Teachers get live teaching, Virtual Classroom, Heatmap &amp; Seating only. SLT
              Observers get read-only Reports, Analytics &amp; Coverage Matrix.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-cover-pin"
                  className="block text-xs font-bold text-ink-secondary mb-1"
                >
                  Cover Teacher PIN (4–6 digits)
                </label>
                <div className="relative">
                  <input
                    id="settings-cover-pin"
                    type={showCoverPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={6}
                    value={coverPinDraft}
                    onChange={(e) => {
                      setCoverPinDraft(e.target.value.replace(/\D/g, ''));
                      setRbacPinSaved(false);
                    }}
                    className="studio-input w-full pr-10 font-mono text-sm font-bold tracking-[0.2em]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCoverPin((prev) => !prev)}
                    aria-label={showCoverPin ? 'Hide Cover PIN' : 'Show Cover PIN'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-ink-primary"
                  >
                    {showCoverPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label
                  htmlFor="settings-slt-pin"
                  className="block text-xs font-bold text-ink-secondary mb-1"
                >
                  SLT Observer PIN (4–6 digits)
                </label>
                <div className="relative">
                  <input
                    id="settings-slt-pin"
                    type={showSltPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={6}
                    value={sltPinDraft}
                    onChange={(e) => {
                      setSltPinDraft(e.target.value.replace(/\D/g, ''));
                      setRbacPinSaved(false);
                    }}
                    className="studio-input w-full pr-10 font-mono text-sm font-bold tracking-[0.2em]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSltPin((prev) => !prev)}
                    aria-label={showSltPin ? 'Hide SLT PIN' : 'Show SLT PIN'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-ink-primary"
                  >
                    {showSltPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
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
                  const effectiveAdminPin =
                    teacherPin && teacherPin !== 'server-managed' ? teacherPin : null;
                  if (
                    coverPinDraft === sltPinDraft ||
                    (effectiveAdminPin &&
                      (coverPinDraft === effectiveAdminPin || sltPinDraft === effectiveAdminPin))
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
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  Role PINs updated!
                </span>
              )}
              {rbacPinError && (
                <span className="text-xs font-bold text-strand-media-deep" role="alert">
                  {rbacPinError}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: Built-in KS2 Demo Preview Codes (S301-S601) */}
      {activeSection === 'demo-codes' && (
        <div className="space-y-4 pt-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              <KeyRound className="h-4 w-4 text-strand-systems" />
              <span>KS2 Synthetic Demo Preview Codes (Zero PII)</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              These 4 synthetic preview accounts always work on Student Sign-In and Family View
              without triggering anti-sharing device locks or appearing in real school reports.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SAMPLE_KS2_STUDENTS.map((demo) => {
              const famCode = `FAM-${demo.code}`;
              return (
                <div
                  key={demo.code}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-extrabold text-ink-primary">
                        {demo.displayName}
                      </p>
                      <p className="text-xs text-ink-secondary">
                        {demo.yearGroup} · Class {demo.className}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(demo.code)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-strand-systems/40 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-xs font-extrabold text-strand-systems-deep dark:text-blue-300 hover:bg-strand-systems-tint"
                    >
                      {copiedCode === demo.code ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>{demo.code}</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/80 dark:border-slate-700 text-xs">
                    <span className="text-ink-secondary">
                      Family View: <strong className="font-mono text-ink-primary">{famCode}</strong> +{' '}
                      <strong className="text-ink-primary">{demo.firstName}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(famCode)}
                      className="text-xs font-bold text-strand-systems hover:underline"
                    >
                      {copiedCode === famCode ? 'Copied!' : 'Copy FAM'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 4: Backup, Cohort Rollover & Reset */}
      {activeSection === 'backup' && (
        <div className="space-y-5 pt-2">
          {/* Full JSON Backup Export & Restore */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              <Download className="h-4 w-4 text-strand-systems-deep dark:text-blue-400" />
              <span>Full School JSON Backup &amp; Restore</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Download a complete portable snapshot of all units, lessons, pupil records,
              assessments, and teacher notes, or restore a previous backup file.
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
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                    : 'border-red-300 bg-strand-media-tint text-strand-media-deep'
                }`}
              >
                {backupMsg.text}
              </div>
            )}
          </div>

          {/* End-of-Year Rollover & Archival Wizard */}
          <div className="border-t border-slate-200 dark:border-slate-700 pt-5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              <RefreshCw className="h-4 w-4 text-strand-systems" />
              <span>End-of-Year Academic Rollover Wizard</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Downloads a full JSON archive automatically, promotes active Year 3→4, Year 4→5, and
              Year 5→6 rosters (preserving badges &amp; progress), clears old seating plans, and
              archives graduating Year 6 pupils.
            </p>
            {rolloverMsg && (
              <div className="rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-3.5 py-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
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
              <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-strand-systems-tint/70 dark:bg-blue-950/40 p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-strand-systems-deep dark:text-blue-200">
                  Type{' '}
                  <code className="rounded bg-white dark:bg-slate-900 px-1.5 py-0.5 font-mono text-strand-systems-deep dark:text-blue-300">
                    PROMOTE
                  </code>{' '}
                  to download a full JSON backup and advance all active cohorts to the next Year
                  Group:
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

          {/* Guarded Reset Clean Slate */}
          <div className="border-t border-slate-200 dark:border-slate-700 pt-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              <RotateCcw className="h-4 w-4 text-strand-media-deep" />
              <span>Reset Clean Slate</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Automatically downloads a safety JSON backup first, then restores all 24 Term 1–3
              units (144 lessons), the 4 preview accounts, and the 2026–2027 schedule while clearing
              local AfL records.
            </p>

            {resetDoneMsg && (
              <div className="rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200">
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
                className="inline-flex items-center gap-2 rounded-xl border border-red-300 bg-strand-media-tint px-4 py-2 text-xs font-semibold text-strand-media-deep hover:bg-strand-media-tint transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Clean Slate
              </button>
            ) : (
              <div className="space-y-3 rounded-xl border border-red-300 bg-strand-media-tint p-3.5">
                <p className="text-xs font-semibold text-strand-media-deep">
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
                    className="rounded-lg bg-strand-media dark:bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-strand-media-deep dark:hover:bg-rose-800 disabled:opacity-40 disabled:cursor-not-allowed"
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
        </div>
      )}
    </Dialog>
  );
}
