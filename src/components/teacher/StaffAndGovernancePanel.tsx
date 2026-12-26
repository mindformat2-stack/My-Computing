import {
  Calendar,
  Check,
  CloudUpload,
  Copy,
  Crown,
  Download,
  ExternalLink,
  FolderCog,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { ACADEMIC_CALENDAR_WEEKS } from '../../data/academicCalendar';
import { createStaffFirebaseAccount } from '../../firebase';
import { apiClient } from '../../services/apiClient';
import { dataService, useAfLDatabase } from '../../services/dataService';
import {
  backupWholeWebsiteToGoogleDrive,
  DEDICATED_GOOGLE_DRIVE_ROOT_FOLDER_ID,
  DEDICATED_GOOGLE_DRIVE_ROOT_URL,
  getEffectiveSchoolDriveFolderId,
} from '../../services/googleDriveService';
import type { StaffAccount, TeacherRole, YearGroup } from '../../types/afl';
import { getEffectiveBellSchedule } from '../../utils/schoolTimetableEngine';
import { SaveToDriveButton } from '../shared/SaveToDriveButton';
import { PrismSelect } from '../shared/PrismSelect';

interface StaffAndGovernancePanelProps {
  actorName: string;
  isAdmin: boolean;
}

const YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

export function StaffAndGovernancePanel({ actorName, isAdmin }: StaffAndGovernancePanelProps) {
  const db = useAfLDatabase();
  const staffAccounts = useMemo(() => dataService.getStaffAccounts(), [db.settings.schedule.staffAccounts]);
  const bellSchedule = useMemo(
    () => getEffectiveBellSchedule(db.settings.schedule.schoolBellSchedule),
    [db.settings.schedule.schoolBellSchedule]
  );
  const calendarOverrides = db.settings.schedule.academicCalendarOverrides ?? {};
  const driveFiles = db.settings.schedule.driveSavedFiles ?? [];

  const allClasses = useMemo(() => {
    const set = new Set<string>();
    db.classStates.forEach((c) => set.add(c.className));
    db.students.forEach((s) => {
      if (s.active) set.add(s.className);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [db.classStates, db.students]);

  // Add Teacher Form State
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [quickPinInput, setQuickPinInput] = useState('');
  const [roleInput, setRoleInput] = useState<TeacherRole>('teacher');
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [syncingNow, setSyncingNow] = useState(false);

  // School Drive Config State (pre-linked to dedicated MyComputing Official Archive)
  const [folderIdInput, setFolderIdInput] = useState(
    () => getEffectiveSchoolDriveFolderId() || DEDICATED_GOOGLE_DRIVE_ROOT_FOLDER_ID
  );
  const [driveStatus, setDriveStatus] = useState<{
    configured: boolean;
    serviceAccountEmail: string | null;
    environment: string;
  } | null>(null);
  const [copiedSa, setCopiedSa] = useState(false);

  // Calendar Editor State
  const [selectedTermFilter, setSelectedTermFilter] = useState<'Term 1' | 'Term 2' | 'Term 3'>(
    db.settings.schedule.activeTerm
  );
  const [editingWeekId, setEditingWeekId] = useState<string | null>(null);
  const [weekDraft, setWeekDraft] = useState({
    label: '',
    startDate: '',
    endDate: '',
    specialEvent: '',
    isHoliday: false,
  });

  useEffect(() => {
    apiClient
      .getSchoolDriveStatus()
      .then((res) => {
        if (res.ok && res.data) setDriveStatus(res.data);
      })
      .catch(() => {});
  }, []);

  if (!isAdmin) {
    return (
      <section className="studio-card p-5 text-xs text-slate-700">
        <div className="flex items-center gap-2 font-extrabold text-slate-900">
          <Shield className="h-4 w-4 text-[#2554D4]" />
          Admin Governance Restricted
        </div>
        <p className="mt-1">
          Only the Super Admin or an assigned Co-Admin teacher can manage staff accounts, force Ramadan timetable, or edit the school academic calendar.
        </p>
      </section>
    );
  }

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setErrorMsg(null);
    window.setTimeout(() => setNotice((prev) => (prev === msg ? null : prev)), 5000);
  };

  const toggleClassPick = (cls: string) => {
    setSelectedClasses((prev) =>
      prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls]
    );
  };

  const handleAddTeacher = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = emailInput.trim().toLowerCase();
    const cleanName = nameInput.trim();
    if (!cleanName || !cleanEmail) {
      setErrorMsg('Please enter the teacher’s full name and school email address.');
      return;
    }
    if (passwordInput && passwordInput.length < 6) {
      setErrorMsg('Initial Firebase password must be at least 6 characters.');
      return;
    }

    setCreating(true);
    setErrorMsg(null);
    let provisionedUid: string | undefined;
    let authStatusNote = '';

    if (passwordInput) {
      try {
        const created = await createStaffFirebaseAccount({
          email: cleanEmail,
          password: passwordInput,
          displayName: cleanName,
        });
        provisionedUid = created.uid;
        authStatusNote = created.verificationSent
          ? ' Firebase login created & verification email sent — ask the teacher to verify their inbox before signing in.'
          : ' Firebase Email + Password login created (ask the teacher to verify their email via the Sign In panel).';
      } catch (err) {
        const m = err instanceof Error ? err.message : '';
        if (m.includes('email-already-in-use')) {
          authStatusNote = ' Account linked to existing Firebase email login.';
        } else {
          authStatusNote =
            ' Saved to school staff roster (enable Email/Password in Firebase Console to activate cloud login).';
        }
      }
    }

    const derivedYears = Array.from(
      new Set(
        selectedClasses
          .map((c) => db.classStates.find((cs) => cs.className === c)?.yearGroup)
          .filter((y): y is YearGroup => Boolean(y))
      )
    );

    const newStaff: StaffAccount = {
      id: provisionedUid || `staff_${Date.now()}`,
      uid: provisionedUid,
      email: cleanEmail,
      displayName: cleanName,
      role: roleInput,
      assignedClasses: roleInput === 'admin' || roleInput === 'super_admin' ? [] : selectedClasses,
      assignedYearGroups: derivedYears.length > 0 ? derivedYears : YEAR_GROUPS,
      quickPin: quickPinInput.trim() || undefined,
      active: true,
      createdBy: actorName,
      createdAt: new Date().toISOString(),
    };

    dataService.upsertStaffAccount(newStaff);
    setNameInput('');
    setEmailInput('');
    setPasswordInput('');
    setQuickPinInput('');
    setSelectedClasses([]);
    setRoleInput('teacher');
    setCreating(false);
    flashNotice(`Added ${cleanName} (${roleInput}).${authStatusNote}`);
  };

  const openWeekEditor = (w: (typeof ACADEMIC_CALENDAR_WEEKS)[number]) => {
    const ov = calendarOverrides[w.id];
    setEditingWeekId(w.id);
    setWeekDraft({
      label: ov?.label ?? w.label,
      startDate: ov?.startDate ?? w.startDate,
      endDate: ov?.endDate ?? w.endDate,
      specialEvent: ov?.specialEvent ?? w.specialEvent ?? '',
      isHoliday: ov?.isHoliday ?? Boolean(w.isHoliday),
    });
  };

  const handleSaveWeekOverride = () => {
    if (!editingWeekId) return;
    dataService.saveAcademicCalendarOverride({
      weekId: editingWeekId,
      label: weekDraft.label.trim() || undefined,
      startDate: weekDraft.startDate || undefined,
      endDate: weekDraft.endDate || undefined,
      dateRangeLabel:
        weekDraft.startDate && weekDraft.endDate
          ? `${weekDraft.startDate} → ${weekDraft.endDate}`
          : undefined,
      specialEvent: weekDraft.specialEvent.trim() || undefined,
      isHoliday: weekDraft.isHoliday,
    });
    setEditingWeekId(null);
    flashNotice('Academic calendar week updated for all teachers and classes.');
  };

  const buildFullSchoolJsonExtract = () =>
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        exportedBy: actorName,
        school: 'Newton International School West Bay',
        counts: {
          students: db.students.length,
          units: db.units.length,
          lessons: db.lessons.length,
          assessments: db.assessments.length,
          exams: db.settings.schedule.savedExams?.length ?? 0,
          actionPlans: db.settings.schedule.actionPlans?.length ?? 0,
        },
        data: db,
      },
      null,
      2
    );

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-950 flex items-center gap-2">
          <Check className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-300 bg-[#FFF1EE] px-4 py-2.5 text-xs font-bold text-[#B2361F]">
          {errorMsg}
        </div>
      )}

      {/* 1. MULTI-TEACHER ACCOUNTS & ADMIN PRIVILEGE DELEGATION */}
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#1E3A8A]">
              <Crown className="h-3 w-3 text-[#D98A16]" />
              School Staff &amp; Admin Governance
            </span>
            <h3 className="mt-1 font-display text-lg font-extrabold text-[#111827]">
              Manage Computing Teachers, Class Assignments &amp; Co-Admins
            </h3>
            <p className="text-xs text-slate-600">
              Add teachers with Email + Password login, assign their specific classes, and promote or revoke a Co-Admin anytime.
            </p>
          </div>
          <SaveToDriveButton
            fileName={`MyComputing_Full_School_Extract_${new Date().toISOString().slice(0, 10)}.json`}
            mimeType="application/json"
            getContent={buildFullSchoolJsonExtract}
            category="export"
            savedBy={actorName}
            label="Extract Full School Data to Drive"
          />
        </div>

        {/* Existing Staff Roster */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {staffAccounts.map((staff) => (
            <div
              key={staff.id}
              className={`rounded-xl border p-3.5 space-y-2.5 ${
                staff.active ? 'border-slate-200 bg-[#F7F6F2]' : 'border-slate-200 bg-slate-100 opacity-70'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-display text-sm font-extrabold text-[#111827] truncate">
                      {staff.displayName}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                        staff.role === 'super_admin'
                          ? 'bg-amber-100 text-amber-900 border border-amber-300'
                          : staff.role === 'admin'
                            ? 'bg-blue-100 text-[#1E3A8A] border border-blue-300'
                            : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                      }`}
                    >
                      {staff.role === 'super_admin'
                        ? 'Super Admin'
                        : staff.role === 'admin'
                          ? 'Assigned Admin'
                          : staff.role === 'teacher'
                            ? 'Class Teacher'
                            : staff.role.toUpperCase()}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">{staff.email}</div>
                  <div className="mt-1 text-[11px] font-semibold text-slate-700">
                    Classes:{' '}
                    {staff.role === 'super_admin' || staff.role === 'admin'
                      ? 'All KS2 Classes (Full School Access)'
                      : staff.assignedClasses.length > 0
                        ? staff.assignedClasses.join(', ')
                        : 'No classes assigned yet'}
                  </div>
                </div>
              </div>

              {!staff.isPrimarySuperAdmin && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/80">
                  {staff.role !== 'admin' ? (
                    <button
                      type="button"
                      onClick={() => {
                        dataService.setStaffAccountRole(staff.id, 'admin', actorName);
                        flashNotice(`Assigned Co-Admin privileges to ${staff.displayName}.`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-[#1E3A8A] hover:bg-blue-100"
                    >
                      <Crown className="h-3 w-3" />
                      Assign as Admin
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        dataService.setStaffAccountRole(staff.id, 'teacher', actorName);
                        flashNotice(`Changed ${staff.displayName} back to Class Teacher.`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                    >
                      <UserCheck className="h-3 w-3" />
                      Set as Class Teacher
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      dataService.toggleStaffAccountActive(staff.id, actorName);
                      flashNotice(
                        `${staff.active ? 'Paused' : 'Restored'} access for ${staff.displayName}.`
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                  >
                    <UserX className="h-3 w-3" />
                    {staff.active ? 'Disable Account' : 'Reactivate'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Add New Teacher Form */}
        <form
          onSubmit={(e) => void handleAddTeacher(e)}
          className="rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/35 p-4 space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#1E3A8A]">
            <UserPlus className="h-4 w-4" />
            Add Another Teacher or Co-Admin Account
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Ms. Sarah Al-Kuwari"
                className="studio-input w-full py-1.5 px-3 text-xs bg-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">School Email</label>
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="sarah@newtonschools.sch.qa"
                className="studio-input w-full py-1.5 px-3 text-xs bg-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Initial Password (6+ chars)</label>
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Set login password"
                className="studio-input w-full py-1.5 px-3 text-xs bg-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Role &amp; Optional Lab PIN</label>
              <div className="flex gap-1.5">
                <PrismSelect
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value as TeacherRole)}
                  className="studio-input flex-1 py-1.5 px-2 text-xs font-bold bg-white"
                >
                  <option value="teacher">Class Teacher</option>
                  <option value="admin">Co-Admin</option>
                  <option value="cover">Cover Teacher</option>
                  <option value="slt">SLT Observer</option>
                </PrismSelect>
                <input
                  type="text"
                  maxLength={6}
                  value={quickPinInput}
                  onChange={(e) => setQuickPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="PIN"
                  title="Optional 4-6 digit Quick Lab PIN"
                  className="studio-input w-20 py-1.5 px-2 text-xs font-mono text-center bg-white"
                />
              </div>
            </div>
          </div>

          {roleInput === 'teacher' && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-700">
                Assign Classes Managed by This Teacher:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {allClasses.map((cls) => {
                  const picked = selectedClasses.includes(cls);
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => toggleClassPick(cls)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                        picked
                          ? 'border-[#2554D4] bg-[#2554D4] text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-blue-50'
                      }`}
                    >
                      {cls}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button type="submit" disabled={creating} className="studio-btn-primary text-xs px-4 py-2">
              <Plus className="h-3.5 w-3.5" />
              {creating ? 'Creating Account…' : 'Create Teacher Account'}
            </button>
          </div>
        </form>
      </section>

      {/* 2. GLOBAL RAMADAN TIMETABLE OVERRIDE & CENTRAL GOOGLE DRIVE SETUP */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="studio-card p-5 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                <Moon className="h-4 w-4 text-[#D98A16]" />
                School-Wide Ramadan Timetable Control
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Force Ramadan period timings across every teacher’s Live Lesson Countdown Timer and automatically scale all lesson plans to Ramadan duration.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !bellSchedule.forceRamadanMode;
                dataService.saveBellSchedule({
                  ...bellSchedule,
                  forceRamadanMode: next,
                  updatedBy: actorName,
                });
                flashNotice(
                  next
                    ? 'Ramadan Timetable is now FORCED across the entire school.'
                    : 'Returned school timetable to Normal bell schedule.'
                );
              }}
              className={`rounded-xl px-3.5 py-2 text-xs font-extrabold whitespace-nowrap transition-colors ${
                bellSchedule.forceRamadanMode
                  ? 'bg-[#D98A16] text-white shadow-xs'
                  : 'border border-slate-300 bg-[#F7F6F2] text-slate-800 hover:bg-amber-50'
              }`}
            >
              {bellSchedule.forceRamadanMode ? 'Ramadan Mode: FORCED ON' : 'Force Ramadan Mode: OFF'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Auto Ramadan Start Date</label>
              <input
                type="date"
                value={bellSchedule.ramadanStartDate ?? ''}
                onChange={(e) =>
                  dataService.saveBellSchedule({
                    ...bellSchedule,
                    ramadanStartDate: e.target.value,
                    updatedBy: actorName,
                  })
                }
                className="studio-input w-full py-1.5 px-2.5 text-xs"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Auto Ramadan End Date</label>
              <input
                type="date"
                value={bellSchedule.ramadanEndDate ?? ''}
                onChange={(e) =>
                  dataService.saveBellSchedule({
                    ...bellSchedule,
                    ramadanEndDate: e.target.value,
                    updatedBy: actorName,
                  })
                }
                className="studio-input w-full py-1.5 px-2.5 text-xs"
              />
            </div>
          </div>
        </section>

        <section className="studio-card p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#0B6650]">
              <FolderCog className="h-4 w-4" />
              Dedicated Google Drive Archive, Backup &amp; Synchronisation
            </div>
            <a
              href={DEDICATED_GOOGLE_DRIVE_ROOT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100"
            >
              <ExternalLink className="h-3 w-3" />
              Open Google Drive Archive
            </a>
          </div>
          <p className="text-xs text-slate-600">
            Pre-linked to your dedicated Google Drive archive (8 organised subfolders for Lesson Plans, Exams, KPIs, Action Plans, Achievement Certificates, Activity Logs, Backups &amp; Templates).
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={backingUp}
              onClick={async () => {
                setBackingUp(true);
                try {
                  const res = await backupWholeWebsiteToGoogleDrive(actorName, 'school');
                  flashNotice(res.message);
                } finally {
                  setBackingUp(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F8B6D] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#0B6650] disabled:opacity-60"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              {backingUp ? 'Backing Up to Drive…' : 'Backup Whole Website to Google Drive'}
            </button>

            <button
              type="button"
              disabled={syncingNow}
              onClick={async () => {
                setSyncingNow(true);
                try {
                  const res = await dataService.synchroniseWebsiteNow(actorName);
                  flashNotice(res.message);
                } finally {
                  setSyncingNow(false);
                }
              }}
              className="studio-btn-primary text-xs px-3.5 py-2 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingNow ? 'animate-spin' : ''}`} />
              {syncingNow ? 'Synchronising…' : 'Synchronise Website'}
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={folderIdInput}
              onChange={(e) => setFolderIdInput(e.target.value)}
              placeholder="Dedicated Google Drive Folder ID"
              className="studio-input flex-1 py-1.5 px-3 text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => {
                dataService.setSchoolDriveFolderId(folderIdInput);
                flashNotice('Dedicated Google Drive Folder ID saved.');
              }}
              className="studio-btn-secondary text-xs px-3.5 py-1.5 whitespace-nowrap"
            >
              Save Folder ID
            </button>
          </div>
          {driveStatus?.serviceAccountEmail && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-950 flex items-center justify-between gap-2">
              <div className="truncate">
                <strong>Linked Service Account: </strong>
                <span className="font-mono">{driveStatus.serviceAccountEmail}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(driveStatus.serviceAccountEmail || '').catch(() => {});
                  setCopiedSa(true);
                  window.setTimeout(() => setCopiedSa(false), 2000);
                }}
                className="inline-flex items-center gap-1 rounded-md bg-white border border-emerald-300 px-2 py-1 text-[10px] font-bold text-emerald-900 shrink-0"
              >
                {copiedSa ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedSa ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}
        </section>
      </div>

      {/* 3. ADMIN ACADEMIC CALENDAR EDITOR */}
      <section className="studio-card p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h4 className="font-display text-base font-extrabold text-[#111827] inline-flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#2554D4]" />
              Admin Academic Calendar Editor (Terms 1–3)
            </h4>
            <p className="text-xs text-slate-600">
              Adjust any week’s dates, holiday flags, or school events across the academic year.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(['Term 1', 'Term 2', 'Term 3'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedTermFilter(t)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  selectedTermFilter === t
                    ? 'bg-[#2554D4] text-white'
                    : 'bg-[#F7F6F2] text-slate-700 hover:bg-blue-50'
                }`}
              >
                {t}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                dataService.resetAcademicCalendarOverrides();
                flashNotice('Academic calendar reset to default NIS 2026–2027 dates.');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Defaults
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {ACADEMIC_CALENDAR_WEEKS.filter((w) => w.term === selectedTermFilter).map((w) => {
            const ov = calendarOverrides[w.id];
            const isEditing = editingWeekId === w.id;
            const effectiveLabel = ov?.label ?? w.label;
            const effectiveRange = ov?.dateRangeLabel ?? w.dateRangeLabel;
            const effectiveHoliday = ov?.isHoliday ?? Boolean(w.isHoliday);
            const effectiveEvent = ov?.specialEvent ?? w.specialEvent;

            return (
              <div
                key={w.id}
                className={`rounded-xl border p-3 text-xs space-y-2 ${
                  effectiveHoliday
                    ? 'border-amber-300 bg-amber-50/60'
                    : ov
                      ? 'border-blue-300 bg-blue-50/40'
                      : 'border-slate-200 bg-white'
                }`}
              >
                {!isEditing ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#111827]">{effectiveLabel}</span>
                      <button
                        type="button"
                        onClick={() => openWeekEditor(w)}
                        className="text-[11px] font-bold text-[#2554D4] hover:underline"
                      >
                        Edit Week
                      </button>
                    </div>
                    <div className="font-mono text-[11px] text-slate-600">{effectiveRange}</div>
                    {effectiveEvent && (
                      <div className="text-[11px] font-semibold text-slate-700">{effectiveEvent}</div>
                    )}
                  </>
                ) : (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={weekDraft.label}
                      onChange={(e) => setWeekDraft((d) => ({ ...d, label: e.target.value }))}
                      className="studio-input w-full py-1 px-2 text-xs font-bold"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="date"
                        value={weekDraft.startDate}
                        onChange={(e) => setWeekDraft((d) => ({ ...d, startDate: e.target.value }))}
                        className="studio-input py-1 px-1.5 text-[11px]"
                      />
                      <input
                        type="date"
                        value={weekDraft.endDate}
                        onChange={(e) => setWeekDraft((d) => ({ ...d, endDate: e.target.value }))}
                        className="studio-input py-1 px-1.5 text-[11px]"
                      />
                    </div>
                    <input
                      type="text"
                      value={weekDraft.specialEvent}
                      onChange={(e) => setWeekDraft((d) => ({ ...d, specialEvent: e.target.value }))}
                      placeholder="Special event or note"
                      className="studio-input w-full py-1 px-2 text-[11px]"
                    />
                    <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={weekDraft.isHoliday}
                        onChange={(e) => setWeekDraft((d) => ({ ...d, isHoliday: e.target.checked }))}
                      />
                      Mark as School Holiday
                    </label>
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingWeekId(null)}
                        className="rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-bold"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveWeekOverride}
                        className="rounded-lg bg-[#2554D4] px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. GOOGLE DRIVE SAVED FILES LEDGER */}
      <section className="studio-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-display text-base font-extrabold text-[#111827] inline-flex items-center gap-2">
            <CloudUpload className="h-4 w-4 text-[#0F8B6D]" />
            Saved Files &amp; Google Drive Sync History ({driveFiles.length})
          </h4>
        </div>
        {driveFiles.length === 0 ? (
          <p className="text-xs text-slate-500">
            No files archived yet. Save any Exam, KPI Report, Action Plan, or Lesson Plan to see its Google Drive link logged here.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 text-xs max-h-64 overflow-y-auto">
            {driveFiles.slice(0, 20).map((f) => (
              <div key={f.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 truncate">{f.fileName}</div>
                  <div className="text-[11px] text-slate-500">
                    {f.category.toUpperCase()} · Saved by {f.savedBy} ·{' '}
                    {new Date(f.savedAt).toLocaleString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-extrabold text-emerald-900 uppercase">
                    {f.driveTarget === 'both'
                      ? 'School + My Drive'
                      : f.driveTarget === 'school'
                        ? 'School Drive'
                        : f.driveTarget === 'personal'
                          ? 'My Drive'
                          : 'Local Copy'}
                  </span>
                  {f.schoolDriveLink && (
                    <a
                      href={f.schoolDriveLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2554D4] hover:underline"
                    >
                      School <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {f.personalDriveLink && (
                    <a
                      href={f.personalDriveLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F8B6D] hover:underline"
                    >
                      My Drive <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
