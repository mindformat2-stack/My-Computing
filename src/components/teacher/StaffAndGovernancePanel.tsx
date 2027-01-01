import {
  Calendar,
  Check,
  CloudUpload,
  Copy,
  Crown,
  Download,
  ExternalLink,
  FolderCog,
  KeyRound,
  Moon,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { HOUSE_BRAND, HOUSE_PRINT_TOKENS } from '../../config/houseStyleTheme';
import { ACADEMIC_CALENDAR_WEEKS } from '../../data/academicCalendar';
import { createStaffFirebaseAccount, sendTeacherPasswordReset } from '../../firebase';
import { apiClient } from '../../services/apiClient';
import { dataService, useAfLDatabase } from '../../services/dataService';
import {
  backupWholeWebsiteToGoogleDrive,
  DEDICATED_GOOGLE_DRIVE_ROOT_FOLDER_ID,
  DEDICATED_GOOGLE_DRIVE_ROOT_URL,
  getEffectiveSchoolDriveFolderId,
} from '../../services/googleDriveService';
import type { StaffAccount, TeacherRole, YearGroup } from '../../types/afl';
import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import { escapePrintHtml, printHtmlDocument } from '../../utils/printHelper';
import {
  getEffectiveBellSchedule,
  getQatarClockParts,
} from '../../utils/schoolTimetableEngine';
import { ModalDialog } from '../shared/ModalDialog';
import { SaveToDriveButton } from '../shared/SaveToDriveButton';
import { PrismSelect } from '../shared/PrismSelect';

interface StaffAndGovernancePanelProps {
  actorName: string;
  isAdmin: boolean;
}

const YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

function inferYearFromClass(className: string, fallback?: YearGroup): YearGroup {
  if (fallback) return fallback;
  const m = className.match(/[3-6]/);
  if (m) return `Year ${m[0]}` as YearGroup;
  return 'Year 3';
}

export function StaffAndGovernancePanel({ actorName, isAdmin }: StaffAndGovernancePanelProps) {
  const db = useAfLDatabase();
  const staffAccounts = useMemo(() => dataService.getStaffAccounts(), [db.settings.schedule.staffAccounts]);
  const bellSchedule = useMemo(
    () => getEffectiveBellSchedule(db.settings.schedule.schoolBellSchedule),
    [db.settings.schedule.schoolBellSchedule]
  );
  const calendarOverrides = db.settings.schedule.academicCalendarOverrides ?? {};
  const driveFiles = db.settings.schedule.driveSavedFiles ?? [];

  const visibleStudents = useMemo(() => getVisibleSchoolStudents(db.students), [db.students]);

  const classDirectory = useMemo(() => {
    const countMap = new Map<string, { yearGroup: YearGroup; count: number }>();
    db.classStates.forEach((c) => {
      countMap.set(c.className, { yearGroup: c.yearGroup, count: 0 });
    });
    visibleStudents.forEach((s) => {
      const existing = countMap.get(s.className);
      if (existing) {
        existing.count += 1;
      } else {
        countMap.set(s.className, { yearGroup: s.yearGroup, count: 1 });
      }
    });
    return Array.from(countMap.entries())
      .map(([className, info]) => ({
        className,
        yearGroup: inferYearFromClass(className, info.yearGroup),
        count: info.count,
      }))
      .sort((a, b) => a.className.localeCompare(b.className, undefined, { numeric: true }));
  }, [db.classStates, visibleStudents]);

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
  const [pendingRemoveStaff, setPendingRemoveStaff] = useState<StaffAccount | null>(null);

  // Persistent Login Handover Card shown immediately after creating a teacher
  const [handoverCard, setHandoverCard] = useState<{
    displayName: string;
    email: string;
    role: TeacherRole;
    initialPassword?: string;
    quickPin?: string;
    assignedClasses: string[];
    authNote: string;
  } | null>(null);
  const [copiedHandover, setCopiedHandover] = useState(false);

  // Inline Edit Existing Teacher State
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    displayName: string;
    role: TeacherRole;
    quickPin: string;
    assignedClasses: string[];
  }>({ displayName: '', role: 'teacher', quickPin: '', assignedClasses: [] });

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
          <Shield className="h-4 w-4 text-strand-systems" />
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

  const toggleYearPick = (year: YearGroup, list: string[], setter: (next: string[]) => void) => {
    const yearClasses = classDirectory.filter((c) => c.yearGroup === year).map((c) => c.className);
    const allSelected = yearClasses.length > 0 && yearClasses.every((c) => list.includes(c));
    if (allSelected) {
      setter(list.filter((c) => !yearClasses.includes(c)));
    } else {
      setter(Array.from(new Set([...list, ...yearClasses])));
    }
  };

  const generateRandomPin = () => {
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    setQuickPinInput(pin);
  };

  const generateTempPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let out = 'NIS-';
    for (let i = 0; i < 6; i += 1) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    setPasswordInput(out);
  };

  const openStaffEditor = (staff: StaffAccount) => {
    setEditingStaffId(staff.id);
    setEditDraft({
      displayName: staff.displayName,
      role: staff.role,
      quickPin: staff.quickPin ?? '',
      assignedClasses: [...staff.assignedClasses],
    });
  };

  const handleSaveStaffEdit = (staff: StaffAccount) => {
    const derivedYears = Array.from(
      new Set(
        editDraft.assignedClasses
          .map((c) => classDirectory.find((item) => item.className === c)?.yearGroup)
          .filter((y): y is YearGroup => Boolean(y))
      )
    );
    const cleanEditPin = editDraft.quickPin.replace(/\D/g, '').trim();
    if (cleanEditPin) {
      const collision = dataService.findStaffByQuickPin(cleanEditPin, staff.id);
      if (collision) {
        setErrorMsg(`Quick Lab PIN is already assigned to ${collision.displayName}. Choose a unique PIN.`);
        return;
      }
    }
    try {
      dataService.updateStaffAccountDetails(
        staff.id,
        {
          displayName: editDraft.displayName,
          role: editDraft.role,
          quickPin: cleanEditPin,
          assignedClasses: editDraft.assignedClasses,
          assignedYearGroups: derivedYears.length > 0 ? derivedYears : YEAR_GROUPS,
        },
        actorName
      );
      setEditingStaffId(null);
      flashNotice(`Updated classes and login settings for ${editDraft.displayName || staff.displayName}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update staff account.');
    }
  };

  const handleAddTeacher = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = emailInput.trim().toLowerCase();
    const cleanName = nameInput.trim();
    const cleanPin = quickPinInput.replace(/\D/g, '').trim();
    if (!cleanName || !cleanEmail) {
      setErrorMsg('Please enter the teacher’s full name and school email address.');
      return;
    }
    if (!passwordInput && !cleanPin) {
      setErrorMsg('Set an Initial Password (6+ chars) and/or a 4–6 digit Quick Lab PIN so the teacher can log in.');
      return;
    }
    if (passwordInput && passwordInput.length < 6) {
      setErrorMsg('Initial staff password must be at least 6 characters.');
      return;
    }
    if (cleanPin && (cleanPin.length < 4 || cleanPin.length > 8)) {
      setErrorMsg('Quick Lab PIN must be 4 to 8 digits.');
      return;
    }
    if (cleanPin) {
      const collision = dataService.findStaffByQuickPin(cleanPin);
      if (collision) {
        setErrorMsg(`Quick Lab PIN is already assigned to ${collision.displayName}. Choose a unique PIN.`);
        return;
      }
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
          ? 'Email + Password login created & verification email sent to the teacher’s inbox.'
          : 'Email + Password login created (teacher can verify email on first sign-in).';
      } catch (err) {
        const m = err instanceof Error ? err.message : '';
        if (m.includes('email-already-in-use')) {
          authStatusNote = 'Linked to existing school email login.';
        } else {
          authStatusNote = cleanPin
            ? 'Added to staff roster with active Quick Lab PIN.'
            : 'Saved to school staff roster.';
        }
      }
    } else if (cleanPin) {
      authStatusNote = 'Quick Lab PIN synced to server — teacher can sign in immediately via Teacher PIN.';
    }

    const derivedYears = Array.from(
      new Set(
        selectedClasses
          .map((c) => classDirectory.find((item) => item.className === c)?.yearGroup)
          .filter((y): y is YearGroup => Boolean(y))
      )
    );

    const assignedForAccount =
      roleInput === 'admin' || roleInput === 'super_admin' ? [] : selectedClasses;

    const newStaff: StaffAccount = {
      id: provisionedUid || `staff_${Date.now()}`,
      uid: provisionedUid,
      email: cleanEmail,
      displayName: cleanName,
      role: roleInput,
      assignedClasses: assignedForAccount,
      assignedYearGroups: derivedYears.length > 0 ? derivedYears : YEAR_GROUPS,
      quickPin: cleanPin || undefined,
      active: true,
      createdBy: actorName,
      createdAt: new Date().toISOString(),
    };

    try {
      dataService.upsertStaffAccount(newStaff);
    } catch (err) {
      setCreating(false);
      setErrorMsg(err instanceof Error ? err.message : 'Could not create teacher account.');
      return;
    }
    setHandoverCard({
      displayName: cleanName,
      email: cleanEmail,
      role: roleInput,
      initialPassword: passwordInput || undefined,
      quickPin: cleanPin || undefined,
      assignedClasses: assignedForAccount,
      authNote: authStatusNote,
    });
    setNameInput('');
    setEmailInput('');
    setPasswordInput('');
    setQuickPinInput('');
    setSelectedClasses([]);
    setRoleInput('teacher');
    setCreating(false);
    flashNotice(`Created account for ${cleanName}. Share their Login Handover Card below.`);
  };

  const buildHandoverText = () => {
    if (!handoverCard) return '';
    const portalUrl =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://mycomputing.ai.studio';
    return [
      `MyComputing Staff Login — ${handoverCard.displayName}`,
      `Portal URL: ${portalUrl}`,
      `Email: ${handoverCard.email}`,
      handoverCard.initialPassword ? `Initial Password: ${handoverCard.initialPassword}` : '',
      handoverCard.quickPin ? `Quick Lab PIN: ${handoverCard.quickPin}` : '',
      `Role: ${handoverCard.role === 'admin' ? 'Co-Admin' : handoverCard.role === 'teacher' ? 'Class Teacher' : handoverCard.role.toUpperCase()}`,
      `Assigned Classes: ${handoverCard.assignedClasses.length > 0 ? handoverCard.assignedClasses.join(', ') : 'All KS2 Classes'}`,
      `How to Sign In: Open the Portal URL → Click "Teacher" → Sign in with Email + Password (verify email first) OR enter your Quick Lab PIN.`,
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handlePrintHandoverCard = () => {
    if (!handoverCard) return;
    const portalUrl =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://mycomputing.ai.studio';
    printHtmlDocument({
      documentType: 'Staff Account Login Card',
      title: `MyComputing Staff Login — ${handoverCard.displayName}`,
      subtitle: `Issued by ${actorName} · ${getQatarClockParts().isoDate}`,
      bodyHtml: `
        <div class="hs-section" style="border:2px solid ${HOUSE_BRAND.royalBlue};border-top:5px solid ${HOUSE_BRAND.warmGold};border-radius:12px;padding:0;overflow:hidden;background:#FFFFFF;max-width:640px;margin:0 auto;">
          <div style="background:${HOUSE_BRAND.royalBlue};color:#FFFFFF;padding:12px 18px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <div>
              <div style="font-size:9.5px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:${HOUSE_BRAND.warmGold};">NIS West Bay · Staff Access Handover</div>
              <h2 style="margin:2px 0 0 0;font-family:${HOUSE_PRINT_TOKENS.displayFamily};font-size:18px;color:#FFFFFF;border:none;padding:0;">${escapePrintHtml(handoverCard.displayName)}</h2>
            </div>
            <span style="font-family:${HOUSE_PRINT_TOKENS.monoFamily};font-size:10px;font-weight:700;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.28);border-radius:999px;padding:4px 10px;color:#FFFFFF;white-space:nowrap;">${escapePrintHtml(handoverCard.role === 'admin' ? 'CO-ADMIN' : handoverCard.role === 'teacher' ? 'CLASS TEACHER' : handoverCard.role.toUpperCase())}</span>
          </div>
          <div style="padding:16px 18px;">
            <p style="margin:0 0 12px 0;font-size:12px;color:${HOUSE_PRINT_TOKENS.inkSecondary};">${escapePrintHtml(handoverCard.authNote)}</p>
            <table style="width:100%;border-collapse:collapse;font-size:12px;">
              <tr><td style="border:1px solid ${HOUSE_PRINT_TOKENS.borderSoft};background:${HOUSE_PRINT_TOKENS.zebraBg};padding:8px 10px;font-weight:700;color:${HOUSE_BRAND.royalBlue};width:36%;">Portal URL</td><td style="border:1px solid ${HOUSE_PRINT_TOKENS.borderSoft};padding:8px 10px;font-family:${HOUSE_PRINT_TOKENS.monoFamily};font-size:11px;"><bdi dir="ltr">${escapePrintHtml(portalUrl)}</bdi></td></tr>
              <tr><td style="border:1px solid ${HOUSE_PRINT_TOKENS.borderSoft};background:${HOUSE_PRINT_TOKENS.zebraBg};padding:8px 10px;font-weight:700;color:${HOUSE_BRAND.royalBlue};">School Email</td><td style="border:1px solid ${HOUSE_PRINT_TOKENS.borderSoft};padding:8px 10px;"><bdi dir="ltr">${escapePrintHtml(handoverCard.email)}</bdi></td></tr>
              ${handoverCard.initialPassword ? `<tr><td style="border:1px solid ${HOUSE_PRINT_TOKENS.borderSoft};background:${HOUSE_PRINT_TOKENS.zebraBg};padding:8px 10px;font-weight:700;color:${HOUSE_BRAND.royalBlue};">Initial Password</td><td style="border:1px solid ${HOUSE_PRINT_TOKENS.borderSoft};padding:8px 10px;font-family:${HOUSE_PRINT_TOKENS.monoFamily};font-weight:800;color:${HOUSE_PRINT_TOKENS.inkPrimary};"><bdi dir="ltr">${escapePrintHtml(handoverCard.initialPassword)}</bdi></td></tr>` : ''}
              ${handoverCard.quickPin ? `<tr><td style="border:1px solid ${HOUSE_PRINT_TOKENS.borderSoft};background:${HOUSE_PRINT_TOKENS.zebraBg};padding:8px 10px;font-weight:700;color:${HOUSE_BRAND.royalBlue};">Quick Lab PIN</td><td style="border:1px solid ${HOUSE_PRINT_TOKENS.borderSoft};padding:8px 10px;font-family:${HOUSE_PRINT_TOKENS.monoFamily};font-weight:800;font-size:15px;color:${HOUSE_BRAND.royalBlue};"><bdi dir="ltr">${escapePrintHtml(handoverCard.quickPin)}</bdi></td></tr>` : ''}
              <tr><td style="border:1px solid ${HOUSE_PRINT_TOKENS.borderSoft};background:${HOUSE_PRINT_TOKENS.zebraBg};padding:8px 10px;font-weight:700;color:${HOUSE_BRAND.royalBlue};">Assigned Classes</td><td style="border:1px solid ${HOUSE_PRINT_TOKENS.borderSoft};padding:8px 10px;font-weight:700;color:${HOUSE_PRINT_TOKENS.inkPrimary};">${escapePrintHtml(handoverCard.assignedClasses.length > 0 ? handoverCard.assignedClasses.join(', ') : 'All KS2 Classes')}</td></tr>
            </table>
            <div class="hs-callout" style="margin:12px 0 0 0;font-size:11px;"><strong>First-Time Sign In:</strong> Open the Portal URL, choose <em>Teacher</em>, and sign in with your Email + Password (after clicking the verification link in your inbox) or enter your Quick Lab PIN.</div>
          </div>
        </div>
      `,
    });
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
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-2"
        >
          <Check className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-700 bg-strand-media-tint dark:bg-red-950/40 px-4 py-2.5 text-xs font-bold text-strand-media-deep dark:text-red-200"
        >
          {errorMsg}
        </div>
      )}

      {/* 1. MULTI-TEACHER ACCOUNTS & ADMIN PRIVILEGE DELEGATION */}
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 font-mono text-xs font-extrabold text-strand-systems-deep">
              <Crown className="h-3 w-3 text-strand-data-deep" />
              School Staff &amp; Admin Governance
            </span>
            <h3 className="mt-1 font-display text-lg font-extrabold text-ink-primary">
              Manage Computing Teachers, Class Assignments &amp; Co-Admins
            </h3>
            <p className="text-xs text-slate-600">
              Add teachers with Email + Password login, assign their specific classes, and promote or revoke a Co-Admin anytime.
            </p>
          </div>
          <SaveToDriveButton
            fileName={`MyComputing_Full_School_Extract_${getQatarClockParts().isoDate}.json`}
            mimeType="application/json"
            getContent={buildFullSchoolJsonExtract}
            category="export"
            savedBy={actorName}
            label="Extract Full School Data to Drive"
          />
        </div>

        {/* Persistent Teacher Login Handover Card (shown immediately after creation) */}
        {handoverCard && (
          <div className="rounded-2xl border-2 border-emerald-400 dark:border-emerald-700 bg-emerald-50/80 dark:bg-emerald-950/40 p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                  <Check className="h-3.5 w-3.5" />
                  Teacher Account Ready — Share Login Details
                </span>
                <h4 className="mt-1 font-display text-base font-extrabold text-ink-primary">
                  {handoverCard.displayName} ({handoverCard.email})
                </h4>
                <p className="text-xs text-ink-secondary">{handoverCard.authNote}</p>
              </div>
              <button
                type="button"
                onClick={() => setHandoverCard(null)}
                aria-label="Close handover card"
                className="rounded-lg p-1 text-ink-secondary hover:bg-white/60"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 p-2.5">
                <div className="font-bold text-ink-secondary">Email Login</div>
                <div className="font-mono font-extrabold text-ink-primary truncate">{handoverCard.email}</div>
                {handoverCard.initialPassword && (
                  <div className="mt-1 font-mono text-xs text-emerald-800 dark:text-emerald-300">
                    Password: <strong>{handoverCard.initialPassword}</strong>
                  </div>
                )}
              </div>
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 p-2.5">
                <div className="font-bold text-ink-secondary">Quick Lab PIN</div>
                <div className="font-mono text-base font-black text-ink-primary">
                  {handoverCard.quickPin || 'Not set'}
                </div>
                <div className="text-xs text-ink-secondary">Instant lab sign-in</div>
              </div>
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 p-2.5">
                <div className="font-bold text-ink-secondary">Assigned Classes</div>
                <div className="font-extrabold text-ink-primary">
                  {handoverCard.assignedClasses.length > 0
                    ? handoverCard.assignedClasses.join(', ')
                    : 'All KS2 Classes'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(buildHandoverText());
                    setCopiedHandover(true);
                    window.setTimeout(() => setCopiedHandover(false), 2500);
                  } catch {
                    flashNotice('Clipboard unavailable — use Print Staff Login Card.');
                  }
                }}
                className="studio-btn-primary studio-btn-sm"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedHandover ? 'Copied Login Instructions!' : 'Copy Login Instructions'}
              </button>
              <button
                type="button"
                onClick={handlePrintHandoverCard}
                className="studio-btn-secondary studio-btn-sm"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Staff Login Card
              </button>
            </div>
          </div>
        )}

        {/* Guided 3-Step Add New Teacher Form */}
        <form
          onSubmit={(e) => void handleAddTeacher(e)}
          className="rounded-2xl border-2 border-blue-200 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/25 p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-strand-systems-deep dark:text-blue-200">
              <UserPlus className="h-4 w-4" />
              Create New Teacher Account &amp; Assign Classes
            </div>
            <span className="text-xs font-semibold text-ink-secondary">
              Step 1: Details &amp; Login → Step 2: Assign Classes → Step 3: Share Login Card
            </span>
          </div>

          {/* Step 1: Details & Login */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-bold text-ink-primary mb-1">1. Teacher Full Name</label>
              <input
                aria-label="Teacher full name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Ms. Sarah Al-Kuwari"
                className="studio-input w-full py-2 px-3 text-xs"
              />
            </div>
            <div>
              <label className="block font-bold text-ink-primary mb-1">School Email</label>
              <input
                aria-label="Teacher school email"
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="sarah@newtonschools.sch.qa"
                className="studio-input w-full py-2 px-3 text-xs"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-ink-primary">Initial Password (6+ chars)</label>
                <button
                  type="button"
                  onClick={generateTempPassword}
                  className="text-xs font-bold text-strand-systems hover:underline"
                >
                  Generate
                </button>
              </div>
              <input
                aria-label="Initial password"
                type="text"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="e.g. NIS-Ab7x2K"
                className="studio-input w-full py-2 px-3 text-xs font-mono"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-ink-primary">Role &amp; Quick Lab PIN</label>
                <button
                  type="button"
                  onClick={generateRandomPin}
                  className="text-xs font-bold text-strand-systems hover:underline"
                >
                  Gen PIN
                </button>
              </div>
              <div className="flex gap-1.5">
                <PrismSelect
                  aria-label="New staff member role"
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value as TeacherRole)}
                  className="studio-input flex-1 py-2 px-2 text-xs font-bold"
                >
                  <option value="teacher">Class Teacher</option>
                  <option value="admin">Co-Admin</option>
                  <option value="cover">Cover Teacher</option>
                  <option value="slt">SLT Observer</option>
                </PrismSelect>
                <input aria-label="PIN"
                  type="text"
                  maxLength={6}
                  value={quickPinInput}
                  onChange={(e) => setQuickPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="PIN"
                  title="4-6 digit Quick Lab PIN for instant teacher login"
                  className="studio-input w-24 py-2 px-2 text-xs font-mono text-center"
                />
              </div>
            </div>
          </div>

          {/* Step 2: Year-Grouped Class Assignment */}
          {roleInput === 'admin' || roleInput === 'super_admin' ? (
            <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-white/70 dark:bg-slate-900/60 px-3 py-2 text-xs font-semibold text-ink-secondary">
              Co-Admins automatically receive full access to all KS2 classes, timetable controls, and reports.
            </div>
          ) : (
            <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-ink-primary">
                  2. Assign Classes to This Teacher ({selectedClasses.length} selected)
                </div>
                {selectedClasses.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedClasses([])}
                    className="text-xs font-bold text-red-600 hover:underline"
                  >
                    Clear Selection
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {YEAR_GROUPS.map((yg) => {
                  const yearClasses = classDirectory.filter((c) => c.yearGroup === yg);
                  if (yearClasses.length === 0) return null;
                  const allPicked = yearClasses.every((c) => selectedClasses.includes(c.className));
                  return (
                    <div key={yg} className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleYearPick(yg, selectedClasses, setSelectedClasses)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-extrabold border transition-colors ${
                          allPicked
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-canvas text-ink-primary border-slate-300 dark:border-slate-700 hover:bg-blue-50'
                        }`}
                      >
                        {yg} (All)
                      </button>
                      {yearClasses.map((item) => {
                        const picked = selectedClasses.includes(item.className);
                        return (
                          <button
                            key={item.className}
                            type="button"
                            onClick={() => toggleClassPick(item.className)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                              picked
                                ? 'border-strand-systems bg-strand-systems text-white'
                                : 'border-slate-300 dark:border-slate-700 bg-surface text-ink-primary hover:bg-blue-50'
                            }`}
                          >
                            {item.className}
                            {item.count > 0 ? ` (${item.count})` : ''}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-secondary">
              Tip: Setting a <strong>Quick Lab PIN</strong> lets the teacher sign in immediately via the Teacher PIN screen while their email verifies.
            </p>
            <button type="submit" disabled={creating} className="studio-btn-primary text-xs px-4 py-2">
              <Plus className="h-3.5 w-3.5" />
              {creating ? 'Creating Account…' : 'Create Teacher Account & Generate Login Card'}
            </button>
          </div>
        </form>

        {/* Existing Staff Roster with Inline Edit Classes & Login */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {staffAccounts.map((staff) => {
            const isEditingThis = editingStaffId === staff.id;
            return (
              <div
                key={staff.id}
                className={`rounded-xl border p-3.5 space-y-2.5 ${
                  staff.active
                    ? 'border-slate-200 dark:border-slate-700 bg-canvas'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900/60 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-display text-sm font-extrabold text-ink-primary truncate">
                        {staff.displayName}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
                          staff.role === 'super_admin'
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : staff.role === 'admin'
                              ? 'bg-blue-100 text-strand-systems-deep border border-blue-300'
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
                      {(staff.quickPin || staff.hasQuickPin) && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 dark:bg-slate-800 px-2 py-0.5 font-mono text-xs font-bold text-ink-primary">
                          <KeyRound className="h-3 w-3" />
                          PIN Set
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-ink-secondary truncate">{staff.email}</div>
                    <div className="mt-1 text-xs font-semibold text-ink-primary">
                      Classes:{' '}
                      {staff.role === 'super_admin' || staff.role === 'admin'
                        ? 'All KS2 Classes (Full School Access)'
                        : staff.assignedClasses.length > 0
                          ? staff.assignedClasses.join(', ')
                          : 'No classes assigned yet'}
                    </div>
                  </div>
                </div>

                {/* Inline Edit Classes & Login Drawer */}
                {isEditingThis && !staff.isPrimarySuperAdmin && (
                  <div className="rounded-xl border border-strand-systems/40 bg-surface p-3 space-y-2.5 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="block font-bold text-ink-secondary mb-0.5">Name</label>
                        <input
                          aria-label="Edit teacher full name"
                          type="text"
                          value={editDraft.displayName}
                          onChange={(e) =>
                            setEditDraft((d) => ({ ...d, displayName: e.target.value }))
                          }
                          className="studio-input w-full py-1.5 px-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-ink-secondary mb-0.5">Role</label>
                        <PrismSelect
                          aria-label="Edit staff member role"
                          value={editDraft.role}
                          onChange={(e) =>
                            setEditDraft((d) => ({ ...d, role: e.target.value as TeacherRole }))
                          }
                          className="studio-input w-full py-1.5 px-2 text-xs font-bold"
                        >
                          <option value="teacher">Class Teacher</option>
                          <option value="admin">Co-Admin</option>
                          <option value="cover">Cover Teacher</option>
                          <option value="slt">SLT Observer</option>
                        </PrismSelect>
                      </div>
                      <div>
                        <label className="block font-bold text-ink-secondary mb-0.5">Quick Lab PIN</label>
                        <input
                          aria-label="Edit teacher quick PIN"
                          type="text"
                          maxLength={6}
                          value={editDraft.quickPin}
                          onChange={(e) =>
                            setEditDraft((d) => ({
                              ...d,
                              quickPin: e.target.value.replace(/\D/g, ''),
                            }))
                          }
                          placeholder="4-6 digits"
                          className="studio-input w-full py-1.5 px-2 text-xs font-mono"
                        />
                      </div>
                    </div>

                    {editDraft.role !== 'admin' && editDraft.role !== 'super_admin' && (
                      <div className="space-y-1.5">
                        <div className="font-bold text-ink-secondary">
                          Assigned Classes ({editDraft.assignedClasses.length}):
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {classDirectory.map((item) => {
                            const picked = editDraft.assignedClasses.includes(item.className);
                            return (
                              <button
                                key={item.className}
                                type="button"
                                onClick={() =>
                                  setEditDraft((d) => ({
                                    ...d,
                                    assignedClasses: picked
                                      ? d.assignedClasses.filter((c) => c !== item.className)
                                      : [...d.assignedClasses, item.className],
                                  }))
                                }
                                className={`rounded-md border px-2 py-0.5 text-xs font-bold ${
                                  picked
                                    ? 'border-strand-systems bg-strand-systems text-white'
                                    : 'border-slate-300 dark:border-slate-700 bg-canvas text-ink-primary'
                                }`}
                              >
                                {item.className}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await sendTeacherPasswordReset(staff.email);
                            flashNotice(`Sent password reset email to ${staff.email}.`);
                          } catch {
                            flashNotice(`Could not send password reset email to ${staff.email}.`);
                          }
                        }}
                        className="text-xs font-bold text-strand-systems hover:underline"
                      >
                        Send Password Reset Email
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingStaffId(null)}
                          className="studio-btn-secondary studio-btn-sm"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveStaffEdit(staff)}
                          className="studio-btn-primary studio-btn-sm"
                        >
                          Save Changes
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {!staff.isPrimarySuperAdmin && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/80 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() =>
                        isEditingThis ? setEditingStaffId(null) : openStaffEditor(staff)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-strand-systems/40 bg-blue-50 dark:bg-blue-950/40 px-2.5 py-1 text-xs font-extrabold text-strand-systems-deep dark:text-blue-200 hover:bg-blue-100"
                    >
                      <Pencil className="h-3 w-3" />
                      {isEditingThis ? 'Close Editor' : 'Edit Classes & PIN'}
                    </button>

                    {staff.role !== 'admin' ? (
                      <button
                        type="button"
                        onClick={() => {
                          dataService.setStaffAccountRole(staff.id, 'admin', actorName);
                          flashNotice(`Assigned Co-Admin privileges to ${staff.displayName}.`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-bold text-strand-systems-deep dark:text-blue-200 hover:bg-blue-50"
                      >
                        <Crown className="h-3 w-3" />
                        Assign Admin
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          dataService.setStaffAccountRole(staff.id, 'teacher', actorName);
                          flashNotice(`Changed ${staff.displayName} back to Class Teacher.`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100"
                      >
                        <UserCheck className="h-3 w-3" />
                        Set Class Teacher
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
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-surface px-2.5 py-1 text-xs font-bold text-ink-primary hover:bg-canvas"
                    >
                      <UserX className="h-3 w-3" />
                      {staff.active ? 'Disable' : 'Reactivate'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setPendingRemoveStaff(staff)}
                      title="Remove teacher account"
                      aria-label={`Remove ${staff.displayName} from staff directory`}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-800 bg-strand-media-tint dark:bg-red-950/30 px-2 py-1 text-xs font-bold text-strand-media-deep dark:text-red-300 hover:bg-red-100"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. GLOBAL RAMADAN TIMETABLE OVERRIDE & CENTRAL GOOGLE DRIVE SETUP */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="studio-card p-5 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                <Moon className="h-4 w-4 text-strand-data-deep" />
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
                  ? 'bg-strand-data text-slate-950 shadow-xs'
                  : 'border border-slate-300 bg-canvas text-slate-800 hover:bg-amber-50'
              }`}
            >
              {bellSchedule.forceRamadanMode ? 'Ramadan Mode: FORCED ON' : 'Force Ramadan Mode: OFF'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Auto Ramadan Start Date</label>
              <input aria-label="date input"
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
              <input aria-label="date input"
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
            <div className="flex items-center gap-2 text-xs font-extrabold text-strand-programming-deep">
              <FolderCog className="h-4 w-4" />
              Dedicated Google Drive Archive &amp; Backup
            </div>
            <a
              href={DEDICATED_GOOGLE_DRIVE_ROOT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-strand-programming px-3.5 py-2 text-xs font-extrabold text-white hover:bg-strand-programming-deep disabled:opacity-60"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              {backingUp ? 'Backing Up to Drive…' : 'Backup Whole Website to Google Drive'}
            </button>
          </div>

          <div className="flex gap-2">
            <input aria-label="Dedicated Google Drive Folder ID"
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
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-950 flex items-center justify-between gap-2">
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
                className="inline-flex items-center gap-1 rounded-md bg-white border border-emerald-300 px-2 py-1 text-xs font-bold text-emerald-900 shrink-0"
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
            <h4 className="font-display text-base font-extrabold text-ink-primary inline-flex items-center gap-2">
              <Calendar className="h-4 w-4 text-strand-systems" />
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
                    ? 'bg-strand-systems text-white'
                    : 'bg-canvas text-slate-700 hover:bg-blue-50'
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
                      <span className="font-extrabold text-ink-primary">{effectiveLabel}</span>
                      <button
                        type="button"
                        onClick={() => openWeekEditor(w)}
                        className="text-xs font-bold text-strand-systems hover:underline"
                      >
                        Edit Week
                      </button>
                    </div>
                    <div className="font-mono text-xs text-slate-600">{effectiveRange}</div>
                    {effectiveEvent && (
                      <div className="text-xs font-semibold text-slate-700">{effectiveEvent}</div>
                    )}
                  </>
                ) : (
                  <div className="space-y-2">
                    <input aria-label="Item label"
                      type="text"
                      value={weekDraft.label}
                      onChange={(e) => setWeekDraft((d) => ({ ...d, label: e.target.value }))}
                      className="studio-input w-full py-1 px-2 text-xs font-bold"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <input aria-label="date input"
                        type="date"
                        value={weekDraft.startDate}
                        onChange={(e) => setWeekDraft((d) => ({ ...d, startDate: e.target.value }))}
                        className="studio-input py-1 px-1.5 text-xs"
                      />
                      <input aria-label="date input"
                        type="date"
                        value={weekDraft.endDate}
                        onChange={(e) => setWeekDraft((d) => ({ ...d, endDate: e.target.value }))}
                        className="studio-input py-1 px-1.5 text-xs"
                      />
                    </div>
                    <input aria-label="Special event or note"
                      type="text"
                      value={weekDraft.specialEvent}
                      onChange={(e) => setWeekDraft((d) => ({ ...d, specialEvent: e.target.value }))}
                      placeholder="Special event or note"
                      className="studio-input w-full py-1 px-2 text-xs"
                    />
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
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
                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveWeekOverride}
                        className="rounded-lg bg-strand-systems px-2.5 py-1 text-xs font-bold text-white"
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
          <h4 className="font-display text-base font-extrabold text-ink-primary inline-flex items-center gap-2">
            <CloudUpload className="h-4 w-4 text-strand-programming" />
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
                  <div className="text-xs text-slate-500">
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
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-extrabold text-emerald-900">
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
                      className="inline-flex items-center gap-1 text-xs font-bold text-strand-systems hover:underline"
                    >
                      School <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {f.personalDriveLink && (
                    <a
                      href={f.personalDriveLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-strand-programming hover:underline"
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

      <ModalDialog
        open={Boolean(pendingRemoveStaff)}
        onClose={() => setPendingRemoveStaff(null)}
        title="Remove Staff Account"
        subtitle="This revokes dashboard access for this staff member in the school directory."
        maxWidthClass="max-w-md"
      >
        {pendingRemoveStaff && (
          <div className="space-y-4">
            <p className="text-sm text-ink-secondary">
              Remove <span className="font-bold text-ink-primary">{pendingRemoveStaff.displayName}</span>{' '}
              ({pendingRemoveStaff.email}) from the staff directory?
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPendingRemoveStaff(null)}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-300 bg-canvas px-4 py-2 text-sm font-bold text-ink-primary hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingRemoveStaff;
                  setPendingRemoveStaff(null);
                  dataService.deleteStaffAccount(target.id, actorName);
                  flashNotice(`Removed ${target.displayName}.`);
                }}
                className="inline-flex h-10 items-center justify-center rounded-xl bg-strand-media px-4 py-2 text-sm font-bold text-white hover:bg-red-700"
              >
                Remove Staff
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
