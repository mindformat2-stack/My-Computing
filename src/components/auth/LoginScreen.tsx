import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck, X } from 'lucide-react';
import { motion } from 'motion/react';
import { type FormEvent, useEffect, useState } from 'react';
import { sendTeacherPasswordReset, signInTeacherWithEmailPassword } from '../../firebase';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { apiClient } from '../../services/apiClient';
import { dataService } from '../../services/dataService';
import type { StaffAccount, Student, TeacherRole } from '../../types/afl';
import { sanitiseLoginCode } from '../../utils/aflHelpers';
import { magicSoundFx } from '../../utils/magicSoundFx';
import {
  checkDeviceLockForCode,
  clearDeviceLockByTeacher,
  getOrCreateDeviceId,
  recordDeviceLock,
  setStoredPupilSessionToken,
} from '../../utils/pupilSessionGuard';
import { getEffectiveDeviceLockMinutes } from '../../utils/schoolTimetableEngine';
import { HOUSE_STYLE_VISUALS } from '../../data/houseStyleAssets';
import { AudioControlPill } from '../shared/AudioControlPill';
import { HOUSE_COLOR_ORDER, HOUSE_COLORS } from '../../utils/houseStyleColors';
import {
  EducatorAttribution,
  LogicPrismLogo,
  SCHOOL_INFO,
  SchoolBrandMark,
} from '../shared/SchoolBrandMark';

interface LoginScreenProps {
  onPupilLogin: (student: Student) => void;
  onTeacherLogin: (role: TeacherRole, staffAccount?: StaffAccount) => void;
  lockMessage?: string | null;
}

export function LoginScreen({ onPupilLogin, onTeacherLogin, lockMessage }: LoginScreenProps) {
  const [codeInput, setCodeInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [showTeacherModal, setShowTeacherModal] = useState(false);
  const [staffAuthTab, setStaffAuthTab] = useState<'email' | 'pin'>('email');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState<TeacherRole>('admin');
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [verifyingPin, setVerifyingPin] = useState(false);
  const [deviceBlockInfo, setDeviceBlockInfo] = useState<{
    message: string;
    remainingMinutes?: number;
    isRamadan?: boolean;
    attemptedCode: string;
  } | null>(null);
  const [unlockPinOpen, setUnlockPinOpen] = useState(false);
  const [unlockPinInput, setUnlockPinInput] = useState('');
  const [unlockPinStatus, setUnlockPinStatus] = useState<string | null>(null);

  useLockBodyScroll(showTeacherModal);

  useEffect(() => {
    if (!showTeacherModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowTeacherModal(false);
        setShowPin(false);
        setShowPassword(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showTeacherModal]);

  const handleTeacherUnlockDevice = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = unlockPinInput.trim();
    if (!trimmed) {
      setUnlockPinStatus('Enter Teacher or Cover PIN.');
      return;
    }
    const snap = dataService.getSnapshot();
    const validLocal =
      trimmed === snap.settings.teacherPin ||
      trimmed === (snap.settings.schedule.coverPin || '2468') ||
      trimmed === (snap.settings.schedule.sltPin || '7890') ||
      (snap.settings.schedule.staffAccounts ?? []).some(
        (s) => s.active && s.quickPin && s.quickPin.trim() === trimmed
      );
    const deviceId = getOrCreateDeviceId();
    const serverRes = await apiClient
      .unlockPupilDevice({ deviceId, code: deviceBlockInfo?.attemptedCode, pin: trimmed })
      .catch(() => null);

    // Only allow offline local PIN fallback if server was genuinely unreachable (serverRes === null).
    // Never bypass explicit server 401/429 rejections or lockouts.
    const unlocked = serverRes ? serverRes.ok : validLocal;

    if (unlocked) {
      clearDeviceLockByTeacher();
      setDeviceBlockInfo(null);
      setLoginError(null);
      setUnlockPinOpen(false);
      setUnlockPinInput('');
      setUnlockPinStatus(null);
      magicSoundFx.playSaveSuccess();
      dataService.logPlatformActivity({
        actorRole: 'teacher',
        actorName: 'Teacher PIN Override',
        category: 'auth',
        action: 'Unlocked Shared Lab Device',
        detail: 'Cleared pupil device lock for next student sign-in.',
      });
    } else {
      magicSoundFx.playBlockedAlert();
      setUnlockPinStatus(serverRes?.error || 'Incorrect Teacher PIN.');
    }
  };

  const handlePupilSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = sanitiseLoginCode(codeInput);
    if (!cleaned) {
      setLoginError('Please enter your personal Computing code.');
      return;
    }

    const snap = dataService.getSnapshot();
    const globalControls = snap.settings.schedule.teacherControls;
    const enforceAntiSharing = globalControls?.preventCodeSharing !== false;
    const { minutes: lockMinutes, isRamadan } = getEffectiveDeviceLockMinutes(
      snap.settings.schedule.schoolBellSchedule,
      globalControls?.deviceLockMode ?? 'auto'
    );

    // 1. Immediate client-side same-device & multi-tab check
    const localLock = checkDeviceLockForCode(cleaned, enforceAntiSharing, lockMinutes);
    if (!localLock.allowed) {
      const msg =
        localLock.message ||
        'Code sharing is disabled. This device is locked to another student for this lesson.';
      setDeviceBlockInfo({
        message: msg,
        remainingMinutes: localLock.remainingMinutes,
        isRamadan: localLock.isRamadan ?? isRamadan,
        attemptedCode: cleaned,
      });
      setLoginError(msg);
      magicSoundFx.playBlockedAlert();
      dataService.logPlatformActivity({
        actorRole: 'student',
        actorName: 'Device Lock Guard',
        category: 'auth',
        action: 'Blocked Second Student Code on Same Device',
        detail: localLock.blockedReason || 'device_locked',
      });
      return;
    }

    const deviceId = getOrCreateDeviceId();
    const serverRes = await apiClient
      .verifyPupilCode({ code: cleaned, deviceId, lockMinutes, enforceAntiSharing })
      .catch(() => null);

    if (serverRes && !serverRes.ok && serverRes.status === 409) {
      const msg =
        serverRes.data?.error ||
        serverRes.error ||
        'This device or student code is already in use. Ask your teacher to unlock it.';
      setDeviceBlockInfo({
        message: msg,
        remainingMinutes: serverRes.data?.remainingMinutes,
        isRamadan,
        attemptedCode: cleaned,
      });
      setLoginError(msg);
      magicSoundFx.playBlockedAlert();
      dataService.logPlatformActivity({
        actorRole: 'student',
        actorName: 'Server Anti-Sharing Guard',
        category: 'auth',
        action: 'Blocked Code Sharing Attempt',
        detail: serverRes.data?.blockedReason || 'server_conflict',
      });
      return;
    }

    let matched = dataService.authenticatePupil(cleaned);
    if (serverRes?.ok && serverRes.data?.student) {
      matched = dataService.upsertAuthenticatedPupil(serverRes.data.student);
      if (serverRes.data.sessionToken) {
        setStoredPupilSessionToken(serverRes.data.sessionToken);
      }
    }
    if (!matched) {
      setLoginError(
        'We could not find an active account with that code. Check your code card or ask your teacher.'
      );
      return;
    }

    if (enforceAntiSharing && lockMinutes > 0) {
      recordDeviceLock({
        code: matched.code,
        lockMinutes,
        isRamadan,
        serverLockedUntil: serverRes?.ok ? serverRes.data?.lockedUntil : undefined,
      });
    }
    setDeviceBlockInfo(null);
    setLoginError(null);
    magicSoundFx.playStepAdvance();
    onPupilLogin(matched);
  };

  const handleEmailPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedEmail = emailInput.trim().toLowerCase();
    if (!cleanedEmail || !passwordInput) {
      setPinError('Please enter both your staff email address and password.');
      return;
    }
    setVerifyingPin(true);
    setPinError(null);
    setResetMessage(null);
    try {
      const { user, idToken } = await signInTeacherWithEmailPassword(cleanedEmail, passwordInput);
      const matchedStaff = dataService.findStaffByEmail(cleanedEmail);
      const resolvedRole: TeacherRole =
        cleanedEmail === 'mind.format2@gmail.com'
          ? 'super_admin'
          : matchedStaff?.role ?? 'teacher';

      if (matchedStaff && !matchedStaff.active) {
        setPinError('This teacher account has been deactivated by the school Admin.');
        return;
      }

      const sessionRes = await apiClient
        .exchangeFirebaseSession({ idToken, role: resolvedRole })
        .catch(() => null);

      if (sessionRes && !sessionRes.ok && sessionRes.status === 403) {
        setPinError(
          sessionRes.error || 'This teacher account has been deactivated by the school Admin.'
        );
        return;
      }

      const authoritativeRole: TeacherRole =
        sessionRes?.ok && sessionRes.data?.role ? sessionRes.data.role : resolvedRole;

      const staffAccount: StaffAccount = matchedStaff
        ? { ...matchedStaff, role: authoritativeRole }
        : {
            id: user.uid,
            uid: user.uid,
            email: cleanedEmail,
            displayName: user.displayName || cleanedEmail.split('@')[0],
            role: authoritativeRole,
            assignedClasses: [],
            assignedYearGroups: [],
            active: true,
            isPrimarySuperAdmin: cleanedEmail === 'mind.format2@gmail.com',
            createdBy: 'system',
            createdAt: new Date().toISOString(),
            lastLoginAt: new Date().toISOString(),
          };
      dataService.recordStaffLogin(staffAccount);
      const tc = dataService.getSnapshot().settings.schedule.teacherControls;
      void apiClient
        .syncSessionPolicy({
          enforceAntiSharing: tc?.preventCodeSharing !== false,
          deviceLockMode: tc?.deviceLockMode ?? 'auto',
        })
        .catch(() => null);

      setPasswordInput('');
      setShowPassword(false);
      setShowTeacherModal(false);
      onTeacherLogin(authoritativeRole, staffAccount);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('invalid-credential') || msg.includes('wrong-password') || msg.includes('user-not-found')) {
        setPinError('Email or password did not match. Ask the Admin teacher to check your account or reset your password.');
      } else if (msg.includes('operation-not-allowed')) {
        setPinError('Email/Password sign-in needs to be enabled in Firebase Console (or switch to Quick Lab PIN).');
      } else {
        setPinError(msg || 'Could not sign in with Email & Password. You can also use Quick Lab PIN.');
      }
    } finally {
      setVerifyingPin(false);
    }
  };

  const handlePasswordReset = async () => {
    const cleanedEmail = emailInput.trim().toLowerCase();
    if (!cleanedEmail) {
      setPinError('Enter your staff email address above first, then click Forgot Password.');
      return;
    }
    try {
      await sendTeacherPasswordReset(cleanedEmail);
      setPinError(null);
      setResetMessage(`Password reset link sent to ${cleanedEmail}. Check your inbox.`);
    } catch {
      setPinError('Could not send a password reset email right now. Please contact your Admin teacher.');
    }
  };

  const handleTeacherSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedPin = pinInput.trim();
    if (!trimmedPin) {
      setPinError('Please enter your Teacher PIN.');
      return;
    }

    const snap = dataService.getSnapshot();
    const staffByQuickPin = (snap.settings.schedule.staffAccounts ?? []).find(
      (s) => s.active && s.quickPin && s.quickPin.trim() === trimmedPin
    );

    const expectedPin =
      selectedRole === 'admin' || selectedRole === 'super_admin'
        ? snap.settings.teacherPin
        : selectedRole === 'cover'
          ? snap.settings.schedule.coverPin || '2468'
          : snap.settings.schedule.sltPin || '7890';

    setVerifyingPin(true);
    try {
      const result = await apiClient.verifyTeacherPin(trimmedPin, selectedRole);
      if (result.ok && result.data?.ok) {
        setPinError(null);
        setPinInput('');
        setShowPin(false);
        setShowTeacherModal(false);
        const serverRole: TeacherRole =
          result.data.role ?? (selectedRole === 'admin' ? 'super_admin' : selectedRole);
        const staffAccounts = dataService.getStaffAccounts();
        const matchedProfile =
          (result.data.staffId
            ? staffAccounts.find((s) => s.id === result.data?.staffId)
            : undefined) ??
          (result.data.email
            ? staffAccounts.find((s) => s.email.toLowerCase() === result.data?.email?.toLowerCase())
            : undefined) ??
          (serverRole === 'super_admin' || serverRole === 'admin'
            ? staffAccounts.find((s) => s.isPrimarySuperAdmin)
            : undefined);
        const tc = snap.settings.schedule.teacherControls;
        void apiClient
          .syncSessionPolicy({
            enforceAntiSharing: tc?.preventCodeSharing !== false,
            deviceLockMode: tc?.deviceLockMode ?? 'auto',
          })
          .catch(() => null);
        onTeacherLogin(serverRole, matchedProfile);
        return;
      }
      if (result.status === 401 || result.status === 429) {
        setPinError(result.error || 'Incorrect Teacher PIN. Please try again.');
        return;
      }
    } catch {
      // Offline / static fallback only when server is unreachable
    } finally {
      setVerifyingPin(false);
    }

    if (staffByQuickPin) {
      setPinError(null);
      setPinInput('');
      setShowPin(false);
      setShowTeacherModal(false);
      onTeacherLogin(staffByQuickPin.role, staffByQuickPin);
      return;
    }

    if (trimmedPin === expectedPin) {
      setPinError(null);
      setPinInput('');
      setShowPin(false);
      setShowTeacherModal(false);
      onTeacherLogin(selectedRole === 'admin' ? 'super_admin' : selectedRole);
    } else {
      setPinError('Incorrect Teacher PIN. Please try again.');
    }
  };

  return (
    <div className="min-h-screen atelier-canvas flex flex-col text-[#111827]">
      {/* Single-Line Swiss-Bauhaus Daylight Header */}
      <header className="studio-header">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6">
          <SchoolBrandMark compact subtitle={SCHOOL_INFO.schoolName} />

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <AudioControlPill compact />
            <button
              type="button"
              onClick={() => {
                setPinError(null);
                setPinInput('');
                setShowPin(false);
                setShowTeacherModal(true);
              }}
              className="studio-btn-secondary min-h-[44px] sm:min-h-0 text-xs px-3 sm:px-4 py-2 whitespace-nowrap shrink-0"
            >
              <Lock className="h-3.5 w-3.5 text-[#475467] shrink-0" />
              <span className="hidden sm:inline">Teacher Login</span>
              <span className="sm:hidden">Teacher</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Daylight Atelier Workspace */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 sm:px-6 pt-4 sm:pt-6 pb-8 space-y-8">
        {/* Top Row: Pupil Sign In Hero */}
        <div className="grid w-full grid-cols-1 items-center gap-6 lg:gap-10 lg:grid-cols-12">
          {/* Editorial Intro (Compact & Centred on Mobile, Left-Aligned on Desktop) */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="order-last lg:order-first flex flex-col items-center text-center lg:items-start lg:text-left lg:col-span-5 space-y-3"
          >
            <div className="flex flex-col items-center lg:items-start gap-2.5">
              <LogicPrismLogo
                variant="emblem"
                size="lg"
                className="h-16 w-16 sm:h-20 sm:w-20 drop-shadow-[0_8px_18px_rgba(17,24,39,0.12)]"
              />
              <div className="space-y-1">
                <div className="font-display text-3xl sm:text-4xl font-black tracking-tight text-[#111827] leading-none">
                  {SCHOOL_INFO.platformName}
                </div>
                <p className="font-mono text-xs font-extrabold uppercase tracking-[0.2em] text-[#2554D4]">
                  THINK · CODE · CREATE
                </p>
                <p className="font-display text-sm font-bold text-[#111827]">
                  KS2 Computing Studio · Years 3–6
                </p>
              </div>
            </div>

            <div className="space-y-2 max-w-md">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827] leading-[1.14] [text-wrap:balance]">
                Your weekly Computing studio, in class and at home.
              </h1>
              <p className="text-xs sm:text-sm leading-relaxed text-[#475467]">
                Sign in with your personal passcode to open this week’s lesson, explore key vocabulary, and track your individual progress.
              </p>
            </div>

            <div className="pt-1 flex justify-center lg:justify-start">
              <EducatorAttribution compact />
            </div>
          </motion.div>

          {/* Pupil Code Login Card (First on mobile/tablet so Pupil Sign In is immediately above the fold) */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            className="order-first lg:order-last lg:col-span-7 flex flex-col justify-start"
          >
            <div className="studio-card overflow-hidden shadow-[0_8px_30px_rgba(17,24,39,0.06)]">
              <div className="grid grid-cols-4 h-1 w-full" aria-hidden="true">
                <span className="bg-[#2554D4]" />
                <span className="bg-[#E04E32]" />
                <span className="bg-[#0F8B6D]" />
                <span className="bg-[#D98A16]" />
              </div>
              <div className="relative h-36 sm:h-40 w-full overflow-hidden border-b border-[#111827]/12 bg-[#F7F6F2]">
                <img
                  src={HOUSE_STYLE_VISUALS.heroAtelier}
                  alt="MyComputing Daylight Atelier hardware and curriculum studio"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111827]/60 via-[#111827]/15 to-transparent" />
                {/* Official Newton International School West Bay Transparent Crest Overlay */}
                <div className="absolute inset-x-3.5 sm:inset-x-5 bottom-3 flex items-center gap-3">
                  <div className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center bg-transparent">
                    <img
                      src={SCHOOL_INFO.schoolCrestUrl}
                      alt={`${SCHOOL_INFO.schoolName} official school logo`}
                      className="h-full w-full object-contain select-none drop-shadow-[0_3px_8px_rgba(0,0,0,0.55)]"
                      draggable={false}
                    />
                  </div>
                  <div className="min-w-0 rounded-xl border border-white/70 bg-white/92 px-3 py-1.5 shadow-sm backdrop-blur-xs">
                    <div className="grid grid-cols-4 gap-1 w-20 mb-1" aria-hidden="true">
                      <span className="h-[2.5px] rounded-full bg-[#2554D4]" />
                      <span className="h-[2.5px] rounded-full bg-[#E04E32]" />
                      <span className="h-[2.5px] rounded-full bg-[#0F8B6D]" />
                      <span className="h-[2.5px] rounded-full bg-[#D98A16]" />
                    </div>
                    <p className="font-display text-xs sm:text-sm font-extrabold text-[#111827] leading-tight break-words">
                      {SCHOOL_INFO.schoolName}
                    </p>
                    <p className="font-mono text-[10px] sm:text-[11px] font-bold text-[#2554D4] leading-tight mt-0.5">
                      {SCHOOL_INFO.platformName} · {SCHOOL_INFO.tagline}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-5 sm:p-6">
              {lockMessage && (
                <div className="mb-4 rounded-xl border border-[#D98A16]/40 bg-[#D98A16]/10 px-4 py-2.5 text-sm text-[#111827]">
                  {lockMessage}
                </div>
              )}

              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#111827]">
                    Pupil Sign In
                  </h2>
                  <p className="mt-0.5 text-sm text-[#475467]">
                    Enter the private passcode provided by your teacher.
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#111827]/12 bg-[#F7F6F2] text-[#2554D4] shrink-0">
                  <KeyRound className="h-5 w-5" />
                </div>
              </div>

              <form onSubmit={(e) => void handlePupilSubmit(e)} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="pupil-code-input" className="block text-sm font-semibold text-[#111827]">
                    Your Pupil Code
                  </label>
                  <input
                    id="pupil-code-input"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    placeholder="ENTER CODE"
                    value={codeInput}
                    onChange={(e) => {
                      const sanitised = sanitiseLoginCode(e.target.value);
                      setCodeInput(sanitised);
                      if (loginError) setLoginError(null);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-[#111827]/20 bg-[#F7F6F2] px-3 sm:px-5 py-3.5 text-center font-mono text-lg sm:text-3xl font-bold tracking-[0.12em] sm:tracking-[0.22em] text-[#111827] placeholder:text-[#6B7280] focus:border-[#2554D4] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2554D4]/15"
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-xs text-[#475467]">
                    <span>Spaces are removed automatically and letters capitalise as you type.</span>
                    <span className="font-semibold text-[#111827]">
                      Forgot your code? Ask your Computing teacher in class.
                    </span>
                  </div>
                </div>

                {loginError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#E04E32]/40 bg-[#E04E32]/10 px-4 py-3 text-sm text-[#9A2C16] space-y-2.5"
                  >
                    <p className="font-semibold">{loginError}</p>
                    {deviceBlockInfo && (
                      <div className="pt-1 border-t border-[#E04E32]/20 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#111827]">
                          <span>
                            {deviceBlockInfo.isRamadan
                              ? 'Ramadan Timetable Lock (30 min)'
                              : 'Lesson Device Lock (45 min)'}
                            {deviceBlockInfo.remainingMinutes
                              ? ` · ~${deviceBlockInfo.remainingMinutes} min left`
                              : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setUnlockPinOpen((v) => !v);
                              setUnlockPinStatus(null);
                            }}
                            className="rounded-lg border border-[#2554D4]/35 bg-white/85 px-2.5 py-1 text-[11px] font-extrabold text-[#2554D4] hover:bg-white"
                          >
                            {unlockPinOpen ? 'Hide Unlock' : 'Teacher Unlock (PIN)'}
                          </button>
                        </div>
                        {unlockPinOpen && (
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="password"
                              inputMode="numeric"
                              value={unlockPinInput}
                              onChange={(e) => setUnlockPinInput(e.target.value)}
                              placeholder="Teacher PIN"
                              className="min-w-[120px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono text-[#111827]"
                            />
                            <button
                              type="button"
                              onClick={(e) => void handleTeacherUnlockDevice(e)}
                              className="rounded-lg bg-[#2554D4] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#1E3A8A]"
                            >
                              Unlock PC
                            </button>
                            {unlockPinStatus && (
                              <p className="w-full text-[11px] font-bold text-[#B2361F]">
                                {unlockPinStatus}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <button type="submit" className="studio-btn-primary w-full py-3 text-base">
                  Open My Lesson
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <div className="mt-5 flex items-center gap-2 border-t border-[#111827]/12 pt-4 text-xs text-[#475467]">
                <ShieldCheck className="h-4 w-4 text-[#0F8B6D] shrink-0" />
                <span>Student records and codes are private to the Teacher Panel.</span>
              </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Symmetrical Lower Showcase Band (Uniform 4-Strand Grid + Balanced 3-Column Safeguards) */}
        <section
          aria-label="KS2 Computing Strands and Platform Safeguards"
          className="border-t border-[#111827]/10 pt-6 space-y-5"
        >
          <div className="flex flex-col items-center text-center space-y-1.5">
            <div className="grid grid-cols-4 gap-1.5 w-24" aria-hidden="true">
              <span className="h-1 rounded-full bg-[#2554D4]" />
              <span className="h-1 rounded-full bg-[#E04E32]" />
              <span className="h-1 rounded-full bg-[#0F8B6D]" />
              <span className="h-1 rounded-full bg-[#D98A16]" />
            </div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#475467]">
              Four Computing Strands · Key Stage 2 (Years 3–6)
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {HOUSE_COLOR_ORDER.map((key) => {
              const spec = HOUSE_COLORS[key];
              return (
                <div
                  key={spec.key}
                  className={`${spec.houseCardClass} flex flex-col items-center justify-center px-3 py-3.5 text-center`}
                >
                  <span
                    className={`mb-2 h-1.5 w-10 rounded-full ${spec.solidBgClass}`}
                    aria-hidden="true"
                  />
                  <span className="font-display text-xs sm:text-sm font-extrabold text-[#111827] leading-snug">
                    {spec.strandLabel}
                  </span>
                  <span className={`mt-1 font-mono text-[10px] font-bold uppercase tracking-wider ${spec.deepTextClass}`}>
                    {spec.signalName}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                title: 'Weekly Lesson Packs',
                detail: 'Aligned directly to your class lesson plan.',
                textClass: 'text-[#1A3DA0]',
                borderClass: 'border-[#2554D4]/30',
                barClass: 'bg-[#2554D4]',
              },
              {
                title: 'Teacher-Only Messaging',
                detail: 'Safe 1-to-1 guidance with zero peer chat.',
                textClass: 'text-[#0B6650]',
                borderClass: 'border-[#0F8B6D]/30',
                barClass: 'bg-[#0F8B6D]',
              },
              {
                title: '10-Min Auto-Lock',
                detail: 'Protects pupil sessions on shared lab PCs.',
                textClass: 'text-[#9A5D0A]',
                borderClass: 'border-[#D98A16]/35',
                barClass: 'bg-[#D98A16]',
              },
            ].map((item) => (
              <div
                key={item.title}
                className={`flex flex-col items-center rounded-xl border ${item.borderClass} bg-white/88 px-4 py-3 text-center backdrop-blur-xs`}
              >
                <span className={`mb-1.5 h-1 w-8 rounded-full ${item.barClass}`} aria-hidden="true" />
                <span className={`font-display text-xs font-extrabold ${item.textClass}`}>
                  {item.title}
                </span>
                <span className="mt-0.5 text-[11.5px] text-[#475467] leading-snug">
                  {item.detail}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#111827]/10 bg-white/85 py-3.5 px-4 text-center text-[11px] font-semibold text-[#475467]">
        <div className="mx-auto flex max-w-5xl flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2">
          <span className="font-bold text-[#1E3A8A]">{SCHOOL_INFO.schoolName}</span>
          <span className="hidden sm:inline text-[#111827]/25" aria-hidden="true">·</span>
          <span>© 2026–2027 Mohammed Omar. All Rights Reserved.</span>
        </div>
      </footer>

      {/* Teacher PIN Modal */}
      {showTeacherModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/50 p-2 sm:p-4 backdrop-blur-xs"
          onClick={() => {
            setShowTeacherModal(false);
            setShowPin(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Teacher Panel Sign In"
        >
          <div
            className="studio-card w-full max-w-md p-5 sm:p-6 max-h-[92dvh] overflow-y-auto overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <LogicPrismLogo size="xs" />
                <h2 className="font-display text-base sm:text-lg font-bold text-[#111827] truncate">
                  Teacher Panel Sign In
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowTeacherModal(false);
                  setShowPin(false);
                }}
                aria-label="Close teacher login"
                className="studio-btn-secondary p-1.5 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3">
              <EducatorAttribution compact />
            </div>

            {/* Primary Email+Password Tab vs Quick Lab PIN Tab */}
            <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-[#F7F6F2] p-1 border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setStaffAuthTab('email');
                  setPinError(null);
                  setResetMessage(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold transition-colors ${
                  staffAuthTab === 'email'
                    ? 'bg-[#2554D4] text-white shadow-xs'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                Teacher Email Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setStaffAuthTab('pin');
                  setPinError(null);
                  setResetMessage(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold transition-colors ${
                  staffAuthTab === 'pin'
                    ? 'bg-[#2554D4] text-white shadow-xs'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Quick Lab PIN
              </button>
            </div>

            {staffAuthTab === 'email' ? (
              <form onSubmit={(e) => void handleEmailPasswordSubmit(e)} className="mt-4 space-y-3.5">
                <div>
                  <label htmlFor="staff-email-input" className="block text-xs font-bold text-[#111827]">
                    School Email Address
                  </label>
                  <input
                    id="staff-email-input"
                    type="email"
                    autoFocus
                    autoComplete="email"
                    placeholder="teacher@newtonschools.sch.qa"
                    value={emailInput}
                    onChange={(e) => {
                      setEmailInput(e.target.value);
                      if (pinError) setPinError(null);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-[#111827]/20 bg-[#F7F6F2] px-3.5 py-2.5 text-sm font-medium text-[#111827] focus:border-[#2554D4] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2554D4]/15"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="staff-password-input" className="block text-xs font-bold text-[#111827]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => void handlePasswordReset()}
                      className="text-[11px] font-bold text-[#2554D4] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative mt-1.5">
                    <input
                      id="staff-password-input"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={passwordInput}
                      onChange={(e) => {
                        setPasswordInput(e.target.value);
                        if (pinError) setPinError(null);
                      }}
                      className="w-full rounded-xl border border-[#111827]/20 bg-[#F7F6F2] pl-3.5 pr-11 py-2.5 text-sm font-medium text-[#111827] focus:border-[#2554D4] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2554D4]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#475467] hover:bg-[#111827]/5"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {resetMessage && (
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
                    {resetMessage}
                  </div>
                )}

                {pinError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#E04E32]/40 bg-[#E04E32]/10 px-3.5 py-2.5 text-xs font-semibold text-[#9A2C16]"
                  >
                    {pinError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowTeacherModal(false);
                      setShowPassword(false);
                    }}
                    className="studio-btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={verifyingPin} className="studio-btn-primary">
                    {verifyingPin ? 'Signing In…' : 'Sign In as Teacher'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={(e) => void handleTeacherSubmit(e)} className="mt-4 space-y-4">
                <div>
                  <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Quick Access Role
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'admin' as const, label: 'Admin', desc: 'Full Control' },
                        { id: 'cover' as const, label: 'Cover', desc: 'Live Teach' },
                        { id: 'slt' as const, label: 'SLT', desc: 'Reports Only' },
                      ] as const
                    ).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setSelectedRole(r.id);
                          setPinError(null);
                        }}
                        className={`rounded-xl border px-2 py-2 text-center transition-colors ${
                          selectedRole === r.id
                            ? 'border-[#2554D4] bg-blue-50 text-[#1E3A8A]'
                            : 'border-slate-200 bg-[#F7F6F2] text-slate-700 hover:bg-white'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{r.label}</div>
                        <div className="text-[10px] opacity-80">{r.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="teacher-pin-input" className="block text-sm font-semibold text-[#111827]">
                    {selectedRole === 'admin'
                      ? 'Admin or Teacher Quick PIN'
                      : selectedRole === 'cover'
                        ? 'Cover Teacher PIN'
                        : 'SLT Observer PIN'}
                  </label>
                  <div className="relative mt-2">
                    <input
                      id="teacher-pin-input"
                      type={showPin ? 'text' : 'password'}
                      inputMode="numeric"
                      autoFocus
                      placeholder="••••"
                      value={pinInput}
                      onChange={(e) => {
                        setPinInput(e.target.value);
                        if (pinError) setPinError(null);
                      }}
                      className="w-full rounded-xl border border-[#111827]/20 bg-[#F7F6F2] px-12 py-3 text-center font-mono text-2xl font-bold tracking-[0.35em] text-[#111827] focus:border-[#2554D4] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2554D4]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((prev) => !prev)}
                      aria-label={showPin ? 'Hide Teacher PIN' : 'Show Teacher PIN'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#475467] hover:bg-[#111827]/5 hover:text-[#111827]"
                    >
                      {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {pinError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#E04E32]/40 bg-[#E04E32]/10 px-3.5 py-2.5 text-sm text-[#9A2C16]"
                  >
                    {pinError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowTeacherModal(false);
                      setShowPin(false);
                    }}
                    className="studio-btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={verifyingPin} className="studio-btn-primary">
                    {verifyingPin ? 'Verifying…' : 'Unlock Teacher Panel'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
