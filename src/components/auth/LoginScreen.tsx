import { ArrowRight, Eye, EyeOff, Globe, Home, KeyRound, Lock, Mail, QrCode, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { type FormEvent, useCallback, useState } from 'react';
import {
  resendTeacherVerificationEmail,
  sendTeacherPasswordReset,
  signInTeacherWithEmailPassword,
} from '../../firebase';
import { apiClient } from '../../services/apiClient';
import { dataService } from '../../services/dataService';
import type { PlatformDesignTheme, StaffAccount, Student, TeacherRole } from '../../types/afl';
import { sanitiseLoginCode } from '../../utils/aflHelpers';
import { magicSoundFx } from '../../utils/magicSoundFx';
import {
  checkDeviceLockForCode,
  clearDeviceLockByTeacher,
  getOrCreateDeviceId,
  recordDeviceLock,
  setStoredPupilSessionToken,
} from '../../utils/pupilSessionGuard';
import {
  createGuardianPdpplConsentRecord,
  hasValidGuardianPdpplConsent,
  readGuardianPdpplConsentFromStorage,
  saveGuardianPdpplConsentToStorage,
} from '../../utils/pdpplConsent';
import {
  resolveStudentFromFamilyCode,
  verifyParentPortalAccess,
} from '../../utils/schoolIntelligenceEngine';
import { getEffectiveDeviceLockMinutes } from '../../utils/schoolTimetableEngine';
import { HOUSE_STYLE_VISUALS } from '../../data/houseStyleAssets';
import { SAMPLE_KS2_STUDENTS, SAMPLE_STUDENT_CODES } from '../../data/seedData';
import { AudioControlPill } from '../shared/AudioControlPill';
import { ColorModeToggle } from '../shared/ColorModeToggle';
import { ModalDialog } from '../shared/ModalDialog';
import { PrivacyNoticeModal } from '../shared/PrivacyNoticeModal';
import { PrismSegmentedTabs } from '../shared/PrismSegmentedTabs';
import { PWAInstallButton } from '../shared/PWAInstallButton';
import { HOUSE_COLOR_ORDER, HOUSE_COLORS } from '../../utils/houseStyleColors';
import {
  EducatorAttribution,
  LogicPrismLogo,
  SCHOOL_INFO,
  SchoolBrandMark,
} from '../shared/SchoolBrandMark';
import { PupilQrScannerModal } from './PupilQrScannerModal';

interface LoginScreenProps {
  onPupilLogin: (student: Student) => void;
  onParentLogin?: (student: Student) => void;
  onTeacherLogin: (role: TeacherRole, staffAccount?: StaffAccount) => void;
  lockMessage?: string | null;
  designTheme?: PlatformDesignTheme;
}

export function LoginScreen({
  onPupilLogin,
  onParentLogin,
  onTeacherLogin,
  lockMessage,
  designTheme = 'modern',
}: LoginScreenProps) {
  const isModern = designTheme === 'modern';
  const [modernPortalTab, setModernPortalTab] = useState<'student' | 'parent' | 'teacher'>('student');
  const [codeInput, setCodeInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [showTeacherModal, setShowTeacherModal] = useState(false);
  const [showFamilyModal, setShowFamilyModal] = useState(false);
  const [showQrScanner, setShowQrScanner] = useState(false);
  const [familyCodeInput, setFamilyCodeInput] = useState('');
  const [familyChildNameInput, setFamilyChildNameInput] = useState('');
  const [showPrivacyNotice, setShowPrivacyNotice] = useState(false);
  const [loginLang, setLoginLang] = useState<'en' | 'ar'>('en');
  const [familyError, setFamilyError] = useState<string | null>(null);
  const [familyConsentChecked, setFamilyConsentChecked] = useState(false);
  const [verifyingPupil, setVerifyingPupil] = useState(false);
  const [verifyingFamily, setVerifyingFamily] = useState(false);
  const [staffAuthTab, setStaffAuthTab] = useState<'email' | 'pin'>('email');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);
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

  const closeTeacherModal = useCallback(() => {
    setShowTeacherModal(false);
    setShowPin(false);
    setShowPassword(false);
  }, []);

  const closeFamilyModal = useCallback(() => {
    setShowFamilyModal(false);
  }, []);

  const handleGoHome = () => {
    setModernPortalTab('student');
    setShowTeacherModal(false);
    setShowFamilyModal(false);
    setLoginError(null);
    setFamilyError(null);
    setPinError(null);
    setResetMessage(null);
    if (typeof window !== 'undefined') {
      if (window.location.hash && window.location.hash !== '#/') {
        window.history.replaceState(null, '', '#/');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleFamilySubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = sanitiseLoginCode(familyCodeInput);
    const cleanedName = familyChildNameInput.trim();
    if (!cleaned || !cleaned.startsWith('FAM-')) {
      setFamilyError(
        'Please enter your official Family Code starting with FAM- (from your parent letter), not the classroom desk code.'
      );
      return;
    }
    if (cleanedName.length < 2) {
      setFamilyError(
        'Please enter your child’s first name or surname to verify family access.'
      );
      return;
    }

    const snap = dataService.getSnapshot();
    const existingCodes = new Set(snap.students.map((s) => sanitiseLoginCode(s.code)));
    const familyPool = [
      ...snap.students,
      ...SAMPLE_KS2_STUDENTS.filter((s) => !existingCodes.has(sanitiseLoginCode(s.code))),
    ];
    const localCheck = verifyParentPortalAccess(cleaned, cleanedName, familyPool);
    let matched: Student | null = localCheck.ok ? localCheck.student : null;

    if (!matched && !resolveStudentFromFamilyCode(cleaned, familyPool)) {
      setVerifyingFamily(true);
      setFamilyError(null);
      try {
        const res = await apiClient.verifyFamilyCode(cleaned, cleanedName).catch(() => null);
        if (res?.ok && res.data?.student) {
          const remoteCheck = verifyParentPortalAccess(cleaned, cleanedName, [res.data.student]);
          if (remoteCheck.ok) {
            matched = dataService.upsertAuthenticatedPupil(res.data.student);
          } else {
            setFamilyError(remoteCheck.error);
            return;
          }
        }
      } finally {
        setVerifyingFamily(false);
      }
    } else if (!localCheck.ok) {
      setFamilyError(localCheck.error);
      return;
    }

    if (!matched) {
      setFamilyError(
        'Family Code not recognised. Please check your parent letter (e.g. FAM-3B01).'
      );
      return;
    }
    const existingConsent =
      typeof window !== 'undefined'
        ? readGuardianPdpplConsentFromStorage(window.localStorage, matched.code)
        : null;
    if (!hasValidGuardianPdpplConsent(existingConsent)) {
      if (!familyConsentChecked) {
        setFamilyError(
          loginLang === 'ar'
            ? 'يرجى تأكيد الموافقة على إشعار خصوصية بيانات الطلبة (قانون حماية البيانات القطري) قبل الدخول للمرة الأولى.'
            : 'Please tick the Qatar PDPPL Privacy & Data Consent box to continue on first sign-in.'
        );
        return;
      }
      if (typeof window !== 'undefined') {
        saveGuardianPdpplConsentToStorage(
          window.localStorage,
          createGuardianPdpplConsentRecord({
            studentCode: matched.code,
            familyCode: cleaned,
            lang: loginLang,
          })
        );
      }
    }
    setFamilyError(null);
    setShowFamilyModal(false);
    onParentLogin?.(matched);
  };

  const handleTeacherUnlockDevice = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = unlockPinInput
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/\s+/g, '')
      .trim();
    if (!trimmed) {
      setUnlockPinStatus('Enter Teacher or Cover PIN.');
      return;
    }
    const deviceId = getOrCreateDeviceId();
    const serverRes = await apiClient
      .unlockPupilDevice({ deviceId, code: deviceBlockInfo?.attemptedCode, pin: trimmed })
      .catch(() => null);

    if (!serverRes) {
      setUnlockPinStatus(
        'Unable to reach the verification server. Please check your connection and try again.'
      );
      return;
    }
    const unlocked = Boolean(serverRes.ok);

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
    if (verifyingPupil) return;
    const cleaned = sanitiseLoginCode(codeInput);
    if (!cleaned) {
      setLoginError('Please enter your personal Computing code.');
      return;
    }

    setVerifyingPupil(true);
    try {
      const snap = dataService.getSnapshot();
      const globalControls = snap.settings.schedule.teacherControls;
      const isDemoAccount = SAMPLE_STUDENT_CODES.has(cleaned);
      const enforceAntiSharing = !isDemoAccount && globalControls?.preventCodeSharing !== false;
      const { minutes: lockMinutes, isRamadan } = getEffectiveDeviceLockMinutes(
        snap.settings.schedule.schoolBellSchedule,
        globalControls?.deviceLockMode ?? 'auto'
      );

      // 1. Immediate client-side same-device & multi-tab check (real pupils only; demo codes S301-S601 remain freely testable)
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
      const abortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = abortCtrl ? window.setTimeout(() => abortCtrl.abort(), 6000) : null;
      const serverRes = await apiClient
        .verifyPupilCode(
          { code: cleaned, deviceId, lockMinutes, enforceAntiSharing },
          abortCtrl ? { signal: abortCtrl.signal } : undefined
        )
        .catch(() => null)
        .finally(() => {
          if (timeoutId !== null) window.clearTimeout(timeoutId);
        });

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
      if (isDemoAccount) {
        // Demo codes never use a real-pupil session token; clear any leftover token from earlier logins
        setStoredPupilSessionToken(null);
      }
      if (serverRes?.ok && serverRes.data?.student) {
        matched = dataService.upsertAuthenticatedPupil(serverRes.data.student);
        if (serverRes.data.sessionToken && !isDemoAccount) {
          setStoredPupilSessionToken(serverRes.data.sessionToken);
        } else if (!serverRes.data.sessionToken) {
          setStoredPupilSessionToken(null);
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
    } finally {
      setVerifyingPupil(false);
    }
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
    setNeedsEmailVerification(false);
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

      if (!sessionRes) {
        setPinError(
          'Could not reach the school server to verify your staff session. Please check your connection and try again.'
        );
        return;
      }

      if (!sessionRes.ok) {
        const errText =
          sessionRes.error || 'Could not verify your teacher account with the school server.';
        if (sessionRes.data?.needsVerification || errText.toLowerCase().includes('verify')) {
          setNeedsEmailVerification(true);
        }
        setPinError(errText);
        return;
      }

      if (sessionRes.data?.schoolWorkspaceId) {
        dataService.setSchoolWorkspaceUid(sessionRes.data.schoolWorkspaceId);
      }

      const authoritativeRole: TeacherRole =
        sessionRes.data?.role ? sessionRes.data.role : resolvedRole;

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
      setNeedsEmailVerification(false);
      setShowTeacherModal(false);
      onTeacherLogin(authoritativeRole, staffAccount);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('invalid-credential') || msg.includes('wrong-password') || msg.includes('user-not-found')) {
        setPinError('Email or password did not match. Ask the Admin teacher to check your account or reset your password.');
      } else if (msg.includes('operation-not-allowed')) {
        setPinError('Email & Password sign-in is not currently enabled for this school account (ask the Admin teacher or switch to Quick Lab PIN).');
      } else {
        setPinError(msg || 'Could not sign in with Email & Password. You can also use Quick Lab PIN.');
      }
    } finally {
      setVerifyingPin(false);
    }
  };

  const handleResendVerification = async () => {
    const cleanedEmail = emailInput.trim().toLowerCase();
    if (!cleanedEmail || !passwordInput) {
      setPinError('Enter your staff email and password above to resend the verification email.');
      return;
    }
    setResendingVerification(true);
    try {
      const res = await resendTeacherVerificationEmail(cleanedEmail, passwordInput);
      if (res.alreadyVerified) {
        setNeedsEmailVerification(false);
        setPinError(null);
        setResetMessage('Your email is already verified! Click Sign In as Teacher to continue.');
      } else {
        setPinError(null);
        setResetMessage(`Verification email sent to ${cleanedEmail}. Open the link in your inbox, then sign in.`);
      }
    } catch {
      setPinError('Could not resend verification email right now. Please wait a minute and try again.');
    } finally {
      setResendingVerification(false);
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
    const trimmedPin = pinInput
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/\s+/g, '')
      .trim();
    if (!trimmedPin) {
      setPinError('Please enter your Teacher PIN.');
      return;
    }

    const snap = dataService.getSnapshot();

    setVerifyingPin(true);
    let serverReached = false;
    try {
      const result = await apiClient.verifyTeacherPin(trimmedPin, selectedRole);
      serverReached = true;
      if (result.ok && result.data?.ok) {
        if (result.data.schoolWorkspaceId) {
          dataService.setSchoolWorkspaceUid(result.data.schoolWorkspaceId);
        }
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
      // Server responded with an explicit rejection or error — never fall back to local PIN
      setPinError(result.error || 'Incorrect Teacher PIN. Please try again.');
      return;
    } catch {
      serverReached = false;
    } finally {
      setVerifyingPin(false);
    }

    if (!serverReached) {
      setPinError(
        'Unable to reach the verification server. Please check your connection and try again.'
      );
    }
  };

  const renderPupilForm = () => (
    <form onSubmit={(e) => void handlePupilSubmit(e)} className="mt-5 space-y-4">
      <div>
        <label htmlFor="pupil-code-input" className="block text-sm font-semibold text-ink-primary">
          Your Pupil Code
        </label>
        <input
          id="pupil-code-input"
          name="pupil-code"
          type="text"
          inputMode="text"
          enterKeyHint="go"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="ENTER CODE"
          value={codeInput}
          onChange={(e) => {
            setCodeInput(e.target.value);
            if (loginError) setLoginError(null);
          }}
          className="mt-1.5 w-full rounded-xl border border-ink-primary/15 dark:border-slate-700 bg-canvas/80 dark:bg-slate-900 px-3 sm:px-5 py-3 text-center font-mono text-lg sm:text-3xl font-bold uppercase tracking-[0.12em] sm:tracking-[0.22em] text-ink-primary placeholder:text-slate-500 focus:border-strand-systems focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-strand-systems/15"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-xs text-ink-secondary">
          <span>Spaces and letter case are tidied automatically.</span>
          <span className="font-semibold text-ink-primary">
            Forgot your code? Ask your teacher.
          </span>
        </div>
      </div>

      {loginError && (
        <div
          role="alert"
          className="rounded-xl border border-strand-media/40 bg-strand-media/10 px-4 py-3 text-sm text-strand-media-deep space-y-2.5"
        >
          <p className="font-semibold">{loginError}</p>
          {deviceBlockInfo && (
            <div className="pt-1 border-t border-strand-media/20 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-ink-primary">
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
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-strand-systems/35 bg-white/90 dark:bg-slate-900 px-3.5 text-xs font-extrabold text-strand-systems dark:text-blue-300 hover:bg-white dark:hover:bg-slate-800"
                >
                  {unlockPinOpen ? 'Hide Unlock' : 'Teacher Unlock (PIN)'}
                </button>
              </div>
              {unlockPinOpen && (
                <div className="flex flex-wrap items-center gap-2">
                  <input aria-label="password input"
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    enterKeyHint="done"
                    value={unlockPinInput}
                    onChange={(e) => setUnlockPinInput(e.target.value)}
                    placeholder="Teacher PIN"
                    className="min-h-[48px] min-w-[120px] flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-base sm:text-sm font-mono text-ink-primary"
                  />
                  <button
                    type="button"
                    onClick={(e) => void handleTeacherUnlockDevice(e)}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-xl border-b-4 border-b-blue-950 active:border-b-0 active:translate-y-[3px] transition-all duration-150 bg-strand-systems px-4 text-xs font-extrabold text-white hover:bg-strand-systems-deep"
                  >
                    Unlock PC
                  </button>
                  {unlockPinStatus && (
                    <p className="w-full text-xs font-bold text-strand-media-deep">
                      {unlockPinStatus}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <button
          type="submit"
          disabled={verifyingPupil}
          className="studio-btn-primary sm:col-span-8 w-full min-h-[48px] border-b-4 border-b-blue-950 active:border-b-0 active:translate-y-[3px] transition-all duration-150 py-3 text-base disabled:opacity-60"
        >
          {verifyingPupil ? 'Opening…' : 'Open My Lesson'}
          <ArrowRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setShowQrScanner(true)}
          aria-label="Scan my Computing QR login card with camera"
          className="studio-btn-secondary sm:col-span-4 w-full min-h-[48px] border-b-4 border-b-slate-300 dark:border-b-slate-950 active:border-b-0 active:translate-y-[3px] transition-all duration-150 justify-center px-3 py-3 text-xs font-extrabold whitespace-nowrap"
        >
          <QrCode className="h-4 w-4 text-strand-systems shrink-0" />
          <span>Scan QR Card</span>
        </button>
      </div>

      <PupilQrScannerModal
        open={showQrScanner}
        onClose={() => setShowQrScanner(false)}
        onCodeDetected={(detectedCode) => {
          setShowQrScanner(false);
          setCodeInput(detectedCode);
          setLoginError(null);
        }}
      />
    </form>
  );

  if (isModern) {
    return (
      <div
        dir={loginLang === 'ar' ? 'rtl' : 'ltr'}
        lang={loginLang}
        className={`min-h-screen atelier-canvas flex flex-col text-ink-primary ${loginLang === 'ar' ? 'font-arabic' : ''}`}
      >
        <a href="#login-main-content" className="skip-to-content">
          Skip to sign in
        </a>
        <header className="studio-header min-h-14">
          <div className="mx-auto flex min-h-14 max-w-6xl items-center justify-between gap-2 sm:gap-4 px-3 py-1 sm:px-6">
            <div className="min-w-0 overflow-hidden">
              <SchoolBrandMark
                compact
                showTagline={false}
                subtitle={SCHOOL_INFO.schoolName}
                hideSubtitleBelowSm
                href="#/"
                onClick={handleGoHome}
                ariaLabel="MyComputing Home"
              />
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <div className="hidden sm:inline-flex">
                <PWAInstallButton compact />
              </div>
              <button
                type="button"
                onClick={() => setLoginLang((prev) => (prev === 'en' ? 'ar' : 'en'))}
                aria-label={loginLang === 'en' ? 'Switch language to Arabic' : 'Switch language to English'}
                title={loginLang === 'en' ? 'Switch language to Arabic' : 'Switch language to English'}
                className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-extrabold text-ink-primary hover:border-strand-systems whitespace-nowrap shrink-0"
              >
                <Globe className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">{loginLang === 'en' ? 'EN' : 'العربية'}</span>
              </button>
              <ColorModeToggle compact lang={loginLang} />
              <AudioControlPill compact lang={loginLang} />
            </div>
          </div>
        </header>

        <main
          id="login-main-content"
          className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-4 sm:px-6 py-4 sm:py-6"
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="grid w-full grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-8"
          >
            {/* Left: Flagship Multimedia Computing Studio Showcase & 3D Mascot Roster */}
            <section
              aria-label="MyComputing Studio Showcase"
              className="lg:col-span-6 space-y-4"
            >
              <div className="liquid-glass-card studio-card overflow-hidden p-3 sm:p-4 space-y-3.5">
                <div className="relative overflow-hidden rounded-2xl border border-white/40 dark:border-slate-700/80 bg-slate-950 aspect-[16/9] shadow-lg">
                  <img
                    src="/assets/posters/hero-computing-lab.jpg"
                    alt="MyComputing KS2 Innovation Studio with block coding, robotics, and 3D pixel art"
                    className="h-full w-full object-cover object-center"
                    loading="eager"
                    decoding="async"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
                  <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-end justify-between gap-2 text-white">
                    <div className="space-y-0.5 text-start">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/95 px-2.5 py-0.5 font-mono text-xs font-black text-slate-950 shadow-xs">
                        Years 3–6 · KS2 Computing
                      </span>
                      <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white leading-tight drop-shadow-xs">
                        {SCHOOL_INFO.platformName} Studio
                      </h1>
                      <p className="text-xs sm:text-sm font-medium text-blue-100/95">
                        {SCHOOL_INFO.schoolName} · Think · Code · Create
                      </p>
                    </div>
                  </div>
                </div>

                {/* Live 3D Mascot Roster Preview Strip */}
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 dark:border-slate-700/70 bg-white/80 dark:bg-slate-900/80 px-3 py-2.5">
                  <div className="flex items-center -space-x-2 rtl:space-x-reverse">
                    {[
                      { src: '/assets/extracted-characters/avatar-bitbot.jpg', name: 'BitBot' },
                      { src: '/assets/extracted-characters/avatar-pixelina.jpg', name: 'Pixelina' },
                      { src: '/assets/extracted-characters/avatar-novacoder.jpg', name: 'NovaCoder' },
                      { src: '/assets/extracted-characters/avatar-gearbot.jpg', name: 'GearBot' },
                      { src: '/assets/extracted-characters/avatar-sketchfox.jpg', name: 'SketchFox' },
                    ].map((m) => (
                      <img
                        key={m.name}
                        src={m.src}
                        alt={m.name}
                        title={m.name}
                        className="h-10 w-10 rounded-full border-2 border-white dark:border-slate-900 object-cover shadow-xs ring-2 ring-amber-400/40"
                        loading="lazy"
                        decoding="async"
                      />
                    ))}
                  </div>
                  <div className="min-w-0 text-end">
                    <p className="text-xs font-extrabold text-ink-primary dark:text-slate-100 truncate">
                      {loginLang === 'ar' ? '14 شخصية ثلاثية الأبعاد وتجارب تفاعلية' : '14 Interactive Guides & Live Labs'}
                    </p>
                    <p className="text-xs font-medium text-ink-secondary dark:text-slate-300 truncate">
                      {loginLang === 'ar' ? 'محاكاة حقيقية · شرائح مصوّرة · تقييم فوري' : 'Real-world visuals · 5-stage lessons · AfL'}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Right: Focused Liquid Glass Auth Card */}
            <div className="lg:col-span-6 w-full max-w-lg mx-auto space-y-3.5">
              <div className="flex items-center justify-center gap-2.5 lg:hidden">
                <a
                  href="#/"
                  onClick={(e) => {
                    e.preventDefault();
                    handleGoHome();
                  }}
                  aria-label="MyComputing Home"
                  className="inline-flex rounded-2xl transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-strand-systems"
                >
                  <LogicPrismLogo
                    variant="emblem"
                    size="md"
                    className="h-11 w-11"
                  />
                </a>
                <span className="font-display text-lg font-extrabold tracking-tight text-ink-primary">
                  {SCHOOL_INFO.platformName}
                </span>
              </div>

              <div className="liquid-glass-card studio-card overflow-hidden p-4 sm:p-6 space-y-4">
              <PrismSegmentedTabs
                items={[
                  { id: 'student', label: 'Student', icon: KeyRound },
                  ...(onParentLogin
                    ? [{ id: 'parent' as const, label: 'Parent', icon: Home }]
                    : []),
                  { id: 'teacher', label: 'Teacher', icon: Lock },
                ]}
                activeId={modernPortalTab}
                onChange={(id) => {
                  setModernPortalTab(id);
                  setLoginError(null);
                  setFamilyError(null);
                  setPinError(null);
                }}
                layoutId="modern-login-portal-tabs"
                ariaLabel="Choose sign-in portal"
                fullWidth
                size="md"
              />

              {lockMessage && (
                <div className="rounded-xl border border-strand-data/40 bg-strand-data/10 px-4 py-2.5 text-sm text-ink-primary">
                  {lockMessage}
                </div>
              )}

              {modernPortalTab === 'student' && (
                <div>
                  <div className="text-center space-y-0.5">
                    <h2 className="font-display text-lg font-extrabold tracking-tight text-ink-primary">
                      Student Sign In
                    </h2>
                    <p className="text-xs text-ink-secondary">
                      Enter your personal Computing code from your teacher.
                    </p>
                  </div>
                  {renderPupilForm()}
                </div>
              )}

              {modernPortalTab === 'parent' && onParentLogin && (
                <form
                  dir={loginLang === 'ar' ? 'rtl' : 'ltr'}
                  lang={loginLang}
                  onSubmit={(e) => void handleFamilySubmit(e)}
                  className="space-y-4"
                >
                  <div className="text-center space-y-0.5">
                    <h2 className="font-display text-lg font-extrabold tracking-tight text-ink-primary">
                      {loginLang === 'ar' ? 'عرض ولي الأمر' : 'Family View'}
                    </h2>
                    <p className="text-xs text-ink-secondary">
                      {loginLang === 'ar'
                        ? 'أدخل رمز العائلة (مثل FAM-3B01) لعرض التقدم والشهادات.'
                        : 'Enter your child’s code (e.g. FAM-3B01) for family progress & certificates.'}
                    </p>
                  </div>
                  <div>
                    <label htmlFor="modern-family-code-input" className="block text-xs font-bold text-ink-primary">
                      {loginLang === 'ar'
                        ? 'رمز العائلة (من رسالة ولي الأمر)'
                        : 'Family Code (from your parent letter)'}
                    </label>
                    <input
                      id="modern-family-code-input"
                      name="family-code"
                      type="text"
                      inputMode="text"
                      enterKeyHint="next"
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      value={familyCodeInput}
                      onChange={(e) => {
                        setFamilyCodeInput(e.target.value);
                        if (familyError) setFamilyError(null);
                      }}
                      placeholder="FAM-XXXX"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas/80 dark:bg-slate-900 px-4 py-3 text-center font-mono text-xl font-bold uppercase tracking-widest text-ink-primary focus:border-strand-programming focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-strand-programming/15"
                    />
                  </div>
                  <div>
                    <label htmlFor="modern-family-child-name-input" className="block text-xs font-bold text-ink-primary">
                      {loginLang === 'ar'
                        ? 'الاسم الأول للطالب أو اسم العائلة'
                        : 'Child’s First Name or Surname'}
                    </label>
                    <input
                      id="modern-family-child-name-input"
                      name="family-child-name"
                      type="text"
                      enterKeyHint="go"
                      autoComplete="off"
                      value={familyChildNameInput}
                      onChange={(e) => {
                        setFamilyChildNameInput(e.target.value);
                        if (familyError) setFamilyError(null);
                      }}
                      placeholder={loginLang === 'ar' ? 'أدخل اسم الطالب للتحقق' : 'Verify child’s name'}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas/80 dark:bg-slate-900 px-4 py-2.5 text-center text-sm font-semibold text-ink-primary focus:border-strand-programming focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-strand-programming/15"
                    />
                  </div>
                  {familyError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-strand-media/40 bg-strand-media/10 px-3.5 py-2.5 text-xs font-semibold text-strand-media-deep"
                    >
                      {familyError}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={verifyingFamily}
                    className="inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl border border-b-4 border-b-emerald-950 active:border-b-0 active:translate-y-[3px] bg-emerald-800 px-4 py-3 text-sm font-extrabold text-white shadow-xs transition-all duration-150 hover:bg-emerald-900 dark:bg-emerald-400 dark:text-slate-950 dark:border-b-emerald-700 dark:hover:bg-emerald-300 disabled:opacity-60"
                  >
                    {loginLang === 'ar'
                      ? verifyingFamily
                        ? 'جارٍ الفتح…'
                        : 'فتح عرض الأسرة'
                      : verifyingFamily
                        ? 'Opening…'
                        : 'Open Family View'}
                    <ArrowRight className={`h-4 w-4 ${loginLang === 'ar' ? 'rotate-180' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPrivacyNotice(true)}
                    className="inline-flex min-h-[48px] w-full items-center justify-center text-center text-xs font-semibold text-ink-secondary hover:text-ink-primary underline underline-offset-2"
                  >
                    {loginLang === 'ar'
                      ? 'سياسة خصوصية البيانات وحماية الطفل (قانون رقم 13 لسنة 2016)'
                      : 'Privacy & Child Data Notice (Qatar PDPPL)'}
                  </button>
                </form>
              )}

              {modernPortalTab === 'teacher' && (
                <div className="space-y-3.5">
                  <div className="text-center space-y-0.5">
                    <h2 className="font-display text-lg font-extrabold tracking-tight text-ink-primary">
                      Staff &amp; Teacher Sign In
                    </h2>
                    <p className="text-xs text-ink-secondary">
                      Sign in with your school email or Quick Lab PIN.
                    </p>
                  </div>

                  <div
                    role="tablist"
                    aria-label="Teacher sign-in method"
                    className="grid grid-cols-2 gap-1.5 rounded-xl bg-canvas dark:bg-slate-900/80 p-1 border border-slate-200/80 dark:border-slate-700"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={staffAuthTab === 'email'}
                      onClick={() => {
                        setStaffAuthTab('email');
                        setPinError(null);
                        setResetMessage(null);
                      }}
                      className={`min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-extrabold transition-colors ${
                        staffAuthTab === 'email'
                          ? 'bg-strand-systems text-white shadow-xs'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                      }`}
                    >
                      <Mail className="h-3.5 w-3.5 shrink-0" />
                      <span>Email Login</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={staffAuthTab === 'pin'}
                      onClick={() => {
                        setStaffAuthTab('pin');
                        setPinError(null);
                        setResetMessage(null);
                        setNeedsEmailVerification(false);
                      }}
                      className={`min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-extrabold transition-colors ${
                        staffAuthTab === 'pin'
                          ? 'bg-strand-systems text-white shadow-xs'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                      }`}
                    >
                      <KeyRound className="h-3.5 w-3.5 shrink-0" />
                      <span>Quick PIN</span>
                    </button>
                  </div>

                  {staffAuthTab === 'email' ? (
                    <form onSubmit={(e) => void handleEmailPasswordSubmit(e)} className="space-y-3">
                      <div>
                        <label htmlFor="modern-staff-email-input" className="block text-xs font-bold text-ink-primary">
                          School Email Address
                        </label>
                        <input
                          id="modern-staff-email-input"
                          name="staff-email"
                          type="email"
                          autoComplete="email"
                          autoCorrect="off"
                          autoCapitalize="none"
                          enterKeyHint="next"
                          placeholder="teacher@newtonschools.sch.qa"
                          value={emailInput}
                          onChange={(e) => {
                            setEmailInput(e.target.value);
                            if (pinError) setPinError(null);
                          }}
                          className="mt-1.5 w-full rounded-xl border border-ink-primary/20 dark:border-slate-700 bg-canvas dark:bg-slate-900 px-3.5 py-2.5 text-base sm:text-sm font-medium text-ink-primary focus:border-strand-systems focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-strand-systems/15"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between">
                          <label htmlFor="modern-staff-password-input" className="block text-xs font-bold text-ink-primary">
                            Password
                          </label>
                          <button
                            type="button"
                            onClick={() => void handlePasswordReset()}
                            className="text-xs font-bold text-strand-systems dark:text-blue-300 hover:underline"
                          >
                            Forgot password?
                          </button>
                        </div>
                        <div className="relative mt-1.5">
                          <input
                            id="modern-staff-password-input"
                            name="staff-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            enterKeyHint="go"
                            placeholder="Enter your password"
                            value={passwordInput}
                            onChange={(e) => {
                              setPasswordInput(e.target.value);
                              if (pinError) setPinError(null);
                            }}
                            className="w-full rounded-xl border border-ink-primary/20 dark:border-slate-700 bg-canvas dark:bg-slate-900 pl-3.5 pr-11 py-2.5 text-base sm:text-sm font-medium text-ink-primary focus:border-strand-systems focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-strand-systems/15"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-ink-secondary hover:bg-ink-primary/5"
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      {resetMessage && (
                        <div className="rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                          {resetMessage}
                        </div>
                      )}

                      {pinError && (
                        <div
                          role="alert"
                          className="rounded-xl border border-strand-media/40 bg-strand-media/10 px-3.5 py-2.5 text-xs font-semibold text-strand-media-deep space-y-2"
                        >
                          <p>{pinError}</p>
                          {needsEmailVerification && (
                            <button
                              type="button"
                              disabled={resendingVerification}
                              onClick={() => void handleResendVerification()}
                              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-strand-media-deep/30 bg-white dark:bg-slate-900 px-3.5 text-xs font-extrabold text-strand-media-deep dark:text-red-300 hover:bg-strand-media-tint"
                            >
                              {resendingVerification ? 'Sending verification link…' : 'Resend Verification Email'}
                            </button>
                          )}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={verifyingPin}
                        className="studio-btn-primary min-h-[48px] border-b-4 border-b-blue-950 active:border-b-0 active:translate-y-[3px] transition-all duration-150 w-full text-sm"
                      >
                        <Lock className="h-4 w-4 shrink-0" />
                        <span>{verifyingPin ? 'Signing In…' : 'Sign In as Teacher'}</span>
                        <ArrowRight className="h-4 w-4 shrink-0" />
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={(e) => void handleTeacherSubmit(e)} className="space-y-3">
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
                            className={`flex min-h-[50px] flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-colors ${
                              selectedRole === r.id
                                ? 'border-strand-systems bg-blue-50 dark:bg-blue-950/60 text-strand-systems-deep dark:text-blue-200'
                                : 'border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                            }`}
                          >
                            <div className="text-xs font-extrabold leading-tight">{r.label}</div>
                            <div className="text-xs opacity-80 leading-tight">{r.desc}</div>
                          </button>
                        ))}
                      </div>

                      <div>
                        <label htmlFor="modern-teacher-pin-input" className="block text-xs font-bold text-ink-primary">
                          {selectedRole === 'admin'
                            ? 'Admin or Teacher Quick PIN'
                            : selectedRole === 'cover'
                              ? 'Cover Teacher PIN'
                              : 'SLT Observer PIN'}
                        </label>
                        <div className="relative mt-1.5">
                          <input
                            id="modern-teacher-pin-input"
                            name="teacher-pin"
                            type={showPin ? 'text' : 'password'}
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            enterKeyHint="go"
                            placeholder="••••"
                            value={pinInput}
                            onChange={(e) => {
                              setPinInput(e.target.value);
                              if (pinError) setPinError(null);
                            }}
                            className="w-full rounded-xl border border-ink-primary/20 dark:border-slate-700 bg-canvas dark:bg-slate-900 px-12 py-3 text-center font-mono text-2xl font-bold tracking-[0.35em] text-ink-primary focus:border-strand-systems focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-strand-systems/15"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPin((prev) => !prev)}
                            aria-label={showPin ? 'Hide Teacher PIN' : 'Show Teacher PIN'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-ink-secondary hover:bg-ink-primary/5 hover:text-ink-primary"
                          >
                            {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      {pinError && (
                        <div
                          role="alert"
                          className="rounded-xl border border-strand-media/40 bg-strand-media/10 px-3.5 py-2.5 text-xs font-semibold text-strand-media-deep"
                        >
                          {pinError}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={verifyingPin}
                        className="studio-btn-primary min-h-[48px] border-b-4 border-b-blue-950 active:border-b-0 active:translate-y-[3px] transition-all duration-150 w-full text-sm"
                      >
                        <KeyRound className="h-4 w-4 shrink-0" />
                        <span>{verifyingPin ? 'Verifying…' : 'Unlock Teacher Panel'}</span>
                        <ArrowRight className="h-4 w-4 shrink-0" />
                      </button>
                    </form>
                  )}
                </div>
              )}

              <div className="flex items-center justify-center gap-2 border-t border-slate-200/60 dark:border-slate-800 pt-3 text-xs text-ink-secondary">
                <ShieldCheck className="h-3.5 w-3.5 text-strand-programming shrink-0" />
                <span>Private &amp; encrypted · Safe for shared school lab PCs</span>
              </div>
            </div>

              <div className="flex flex-col items-center gap-1 text-center">
                <EducatorAttribution compact />
              </div>
            </div>
          </motion.div>
        </main>

        <footer className="border-t border-slate-200/50 dark:border-slate-800 bg-white/60 dark:bg-slate-950/70 backdrop-blur-md py-2.5 px-4 text-center text-xs font-semibold text-ink-secondary">
          <div className="mx-auto flex max-w-5xl flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2">
            <span className="font-bold text-strand-systems-deep dark:text-blue-300">{SCHOOL_INFO.schoolName}</span>
            <span className="hidden sm:inline text-ink-primary/25" aria-hidden="true">·</span>
            <span>© 2026–2027 Mohammed Omar. All Rights Reserved.</span>
          </div>
        </footer>
        <PrivacyNoticeModal open={showPrivacyNotice} onClose={() => setShowPrivacyNotice(false)} lang={loginLang} />
      </div>
    );
  }

  return (
    <div
      dir={loginLang === 'ar' ? 'rtl' : 'ltr'}
      lang={loginLang}
      className={`min-h-screen atelier-canvas flex flex-col text-ink-primary ${loginLang === 'ar' ? 'font-arabic' : ''}`}
    >
      <a href="#login-main-content" className="skip-to-content">
        Skip to sign in
      </a>
      {/* Single-Line Swiss-Bauhaus Daylight Header */}
      <header className="studio-header min-h-14">
        <div className="mx-auto flex min-h-14 max-w-6xl items-center justify-between gap-2 sm:gap-4 px-3 py-1 sm:px-6">
          <div className="min-w-0 overflow-hidden">
            <SchoolBrandMark
              compact
              showTagline={false}
              subtitle={SCHOOL_INFO.schoolName}
              emblemOnlyBelowSm
              href="#/"
              onClick={handleGoHome}
              ariaLabel="MyComputing Home"
            />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden sm:inline-flex">
              <PWAInstallButton compact />
            </div>
            <button
              type="button"
              onClick={() => setLoginLang((prev) => (prev === 'en' ? 'ar' : 'en'))}
              aria-label={loginLang === 'en' ? 'Switch language to Arabic' : 'Switch language to English'}
              title={loginLang === 'en' ? 'Switch language to Arabic' : 'Switch language to English'}
              className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-extrabold text-ink-primary hover:border-strand-systems whitespace-nowrap shrink-0"
            >
              <Globe className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{loginLang === 'en' ? 'EN' : 'العربية'}</span>
            </button>
            <ColorModeToggle compact lang={loginLang} />
            <AudioControlPill compact lang={loginLang} />
            {onParentLogin && (
              <button
                type="button"
                onClick={() => {
                  setFamilyError(null);
                  setFamilyCodeInput('');
                  setShowFamilyModal(true);
                }}
                className="studio-btn-secondary min-h-[48px] !px-3 text-xs whitespace-nowrap shrink-0"
              >
                <Home className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-strand-programming shrink-0" />
                <span className="hidden sm:inline">Family View</span>
                <span className="sm:hidden">Family</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setPinError(null);
                setPinInput('');
                setShowPin(false);
                setShowTeacherModal(true);
              }}
              className="studio-btn-secondary min-h-[48px] !px-3 text-xs whitespace-nowrap shrink-0"
            >
              <Lock className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-ink-secondary shrink-0" />
              <span className="hidden sm:inline">Teacher Login</span>
              <span className="sm:hidden">Teacher</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Single-Viewport Workspace */}
      <main id="login-main-content" className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 sm:px-6 pt-3 sm:pt-4 pb-4 space-y-4">
        {/* Top Row: Pupil Sign In Hero */}
        <div className="grid w-full grid-cols-1 items-center gap-5 lg:gap-8 lg:grid-cols-12">
          {/* Editorial Intro (Compact & Centred on Mobile, Left-Aligned on Desktop) */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="order-last lg:order-first flex flex-col items-center text-center lg:items-start lg:text-start lg:col-span-5 space-y-2.5"
          >
            <div className="flex flex-col items-center lg:items-start gap-2">
              <a
                href="#/"
                onClick={(e) => {
                  e.preventDefault();
                  handleGoHome();
                }}
                aria-label="MyComputing Home"
                className="inline-flex rounded-2xl transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-strand-systems"
              >
                <LogicPrismLogo
                  variant="emblem"
                  size="lg"
                  className="h-14 w-14 sm:h-16 sm:w-16 drop-shadow-[0_8px_18px_rgba(17,24,39,0.12)]"
                />
              </a>
              <div className="space-y-0.5">
                <div className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-ink-primary leading-none">
                  {SCHOOL_INFO.platformName}
                </div>
                <p className="text-xs font-semibold text-strand-systems dark:text-blue-300">
                  Think · Code · Create
                </p>
                <p className="font-display text-sm font-bold text-ink-primary">
                  KS2 Computing Studio · Years 3–6
                </p>
              </div>
            </div>

            <div className="space-y-1.5 max-w-md">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-ink-primary leading-[1.14] [text-wrap:balance]">
                Your weekly Computing studio, in class and at home.
              </h1>
              <p className="text-sm sm:text-base leading-relaxed text-ink-secondary">
                Sign in with your personal passcode to open this week’s lesson, explore key vocabulary, and track your individual progress.
              </p>
            </div>

            <div className="pt-0.5 flex justify-center lg:justify-start">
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
            <div className="liquid-glass-card studio-card overflow-hidden shadow-[0_8px_30px_rgba(17,24,39,0.06)]">
              <div className="grid grid-cols-4 h-1 w-full" aria-hidden="true">
                <span className="bg-strand-systems" />
                <span className="bg-strand-media" />
                <span className="bg-strand-programming" />
                <span className="bg-strand-data" />
              </div>
              <div className="relative h-20 sm:h-28 w-full overflow-hidden border-b border-ink-primary/12 dark:border-slate-800 bg-canvas">
                <img
                  src={HOUSE_STYLE_VISUALS.heroAtelier}
                  alt="MyComputing Daylight Atelier hardware and curriculum studio"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-primary/60 via-ink-primary/15 to-transparent" />
                {/* Official Newton International School West Bay Transparent Crest Overlay */}
                <div className="absolute inset-x-3 sm:inset-x-5 bottom-2 flex items-center gap-2.5 sm:gap-3">
                  <div className="flex h-11 w-11 sm:h-13 sm:w-13 shrink-0 items-center justify-center bg-transparent">
                    <img
                      src={SCHOOL_INFO.schoolCrestUrl}
                      alt={`${SCHOOL_INFO.schoolName} official school logo`}
                      className="h-full w-full object-contain select-none drop-shadow-[0_3px_8px_rgba(0,0,0,0.55)]"
                      draggable={false}
                    />
                  </div>
                  <div className="min-w-0 rounded-xl border border-white/70 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 px-3 py-1.5 shadow-sm">
                    <div className="grid grid-cols-4 gap-1 w-20 mb-1" aria-hidden="true">
                      <span className="h-[2.5px] rounded-full bg-strand-systems" />
                      <span className="h-[2.5px] rounded-full bg-strand-media" />
                      <span className="h-[2.5px] rounded-full bg-strand-programming" />
                      <span className="h-[2.5px] rounded-full bg-strand-data" />
                    </div>
                    <p className="font-display text-xs sm:text-sm font-extrabold text-ink-primary leading-tight break-words">
                      {SCHOOL_INFO.schoolName}
                    </p>
                    <p className="font-mono text-xs font-bold text-strand-systems dark:text-blue-300 leading-tight mt-0.5">
                      {SCHOOL_INFO.platformName} · {SCHOOL_INFO.tagline}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-5">
              {lockMessage && (
                <div className="mb-3 rounded-xl border border-strand-data/40 bg-strand-data/10 px-4 py-2.5 text-sm text-ink-primary">
                  {lockMessage}
                </div>
              )}

              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-ink-primary">
                    Pupil Sign In
                  </h2>
                  <p className="mt-0.5 text-sm text-ink-secondary">
                    Enter the private passcode provided by your teacher.
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-ink-primary/12 dark:border-slate-700 bg-canvas dark:bg-slate-900 text-strand-systems dark:text-blue-300 shrink-0">
                  <KeyRound className="h-5 w-5" />
                </div>
              </div>

              <form onSubmit={(e) => void handlePupilSubmit(e)} className="mt-4 space-y-3.5">
                <div>
                  <label htmlFor="pupil-code-input" className="block text-sm font-semibold text-ink-primary">
                    Your Pupil Code
                  </label>
                  <input
                    id="pupil-code-input"
                    name="pupil-code"
                    type="text"
                    inputMode="text"
                    enterKeyHint="go"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    placeholder="ENTER CODE"
                    value={codeInput}
                    onChange={(e) => {
                      setCodeInput(e.target.value);
                      if (loginError) setLoginError(null);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-ink-primary/20 dark:border-slate-700 bg-canvas dark:bg-slate-900 px-3 sm:px-5 py-3 text-center font-mono text-lg sm:text-3xl font-bold uppercase tracking-[0.12em] sm:tracking-[0.22em] text-ink-primary placeholder:text-slate-500 focus:border-strand-systems focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-strand-systems/15"
                  />
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-xs text-ink-secondary">
                    <span>Spaces and letter case are tidied automatically when you sign in.</span>
                    <span className="font-semibold text-ink-primary">
                      Forgot your code? Ask your Computing teacher in class.
                    </span>
                  </div>
                </div>

                {loginError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-strand-media/40 bg-strand-media/10 px-4 py-3 text-sm text-strand-media-deep space-y-2.5"
                  >
                    <p className="font-semibold">{loginError}</p>
                    {deviceBlockInfo && (
                      <div className="pt-1 border-t border-strand-media/20 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-ink-primary">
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
                            className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-strand-systems/35 bg-white/90 dark:bg-slate-900 px-3.5 text-xs font-extrabold text-strand-systems dark:text-blue-300 hover:bg-white dark:hover:bg-slate-800"
                          >
                            {unlockPinOpen ? 'Hide Unlock' : 'Teacher Unlock (PIN)'}
                          </button>
                        </div>
                        {unlockPinOpen && (
                          <div className="flex flex-wrap items-center gap-2">
                            <input aria-label="password input"
                              type="password"
                              inputMode="numeric"
                              autoComplete="off"
                              enterKeyHint="done"
                              value={unlockPinInput}
                              onChange={(e) => setUnlockPinInput(e.target.value)}
                              placeholder="Teacher PIN"
                              className="min-h-[48px] min-w-[120px] flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-base sm:text-sm font-mono text-ink-primary"
                            />
                            <button
                              type="button"
                              onClick={(e) => void handleTeacherUnlockDevice(e)}
                              className="inline-flex min-h-[48px] items-center justify-center rounded-xl border-b-4 border-b-blue-950 active:border-b-0 active:translate-y-[3px] transition-all duration-150 bg-strand-systems px-4 text-xs font-extrabold text-white hover:bg-strand-systems-deep"
                            >
                              Unlock PC
                            </button>
                            {unlockPinStatus && (
                              <p className="w-full text-xs font-bold text-strand-media-deep">
                                {unlockPinStatus}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={verifyingPupil}
                  className="studio-btn-primary w-full min-h-[48px] border-b-4 border-b-blue-950 active:border-b-0 active:translate-y-[3px] transition-all duration-150 py-3 text-base disabled:opacity-60"
                >
                  {verifyingPupil ? 'Opening…' : 'Open My Lesson'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <div className="mt-4 flex items-center gap-2 border-t border-ink-primary/12 dark:border-slate-800 pt-3 text-xs text-ink-secondary">
                <ShieldCheck className="h-4 w-4 text-strand-programming shrink-0" />
                <span>Student records and codes are private to the Teacher Panel.</span>
              </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Folded Lower Showcase Band: keeps 1280×720 strictly single-viewport while remaining 1-click expandable */}
        <details className="liquid-glass-card rounded-2xl border border-slate-200/80 dark:border-slate-800 px-4 py-2.5">
          <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 text-xs font-extrabold text-ink-secondary hover:text-ink-primary">
            <span className="flex items-center gap-2.5">
              <span className="grid grid-cols-4 gap-1 w-14 shrink-0" aria-hidden="true">
                <span className="h-1.5 rounded-full bg-strand-systems" />
                <span className="h-1.5 rounded-full bg-strand-media" />
                <span className="h-1.5 rounded-full bg-strand-programming" />
                <span className="h-1.5 rounded-full bg-strand-data" />
              </span>
              <span>Four Computing Strands &amp; Safeguarding Overview (Years 3–6)</span>
            </span>
            <span className="font-mono text-xs text-strand-systems dark:text-blue-300">Details</span>
          </summary>

          <section
            aria-label="KS2 Computing Strands and Platform Safeguards"
            className="border-t border-ink-primary/10 dark:border-slate-800 mt-2.5 pt-4 pb-2 space-y-4"
          >
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {HOUSE_COLOR_ORDER.map((key) => {
                const spec = HOUSE_COLORS[key];
                return (
                  <div
                    key={spec.key}
                    className={`${spec.houseCardClass} flex flex-col items-center justify-center px-3 py-3 text-center`}
                  >
                    <span
                      className={`mb-2 h-1.5 w-10 rounded-full ${spec.solidBgClass}`}
                      aria-hidden="true"
                    />
                    <span className="font-display text-xs sm:text-sm font-extrabold text-ink-primary leading-snug">
                      {spec.strandLabel}
                    </span>
                    <span className={`mt-1 text-xs font-semibold ${spec.deepTextClass}`}>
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
                  textClass: 'text-strand-systems-deep dark:text-blue-300',
                  borderClass: 'border-strand-systems/30',
                  barClass: 'bg-strand-systems',
                },
                {
                  title: 'Teacher-Only Messaging',
                  detail: 'Safe 1-to-1 guidance with zero peer chat.',
                  textClass: 'text-strand-programming-deep dark:text-emerald-300',
                  borderClass: 'border-strand-programming/30',
                  barClass: 'bg-strand-programming',
                },
                {
                  title: '10-Min Auto-Lock',
                  detail: 'Protects pupil sessions on shared lab PCs.',
                  textClass: 'text-strand-data-deep dark:text-amber-300',
                  borderClass: 'border-strand-data/35',
                  barClass: 'bg-strand-data',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className={`liquid-glass-card flex flex-col items-center rounded-xl border ${item.borderClass} px-4 py-3 text-center`}
                >
                  <span className={`mb-1.5 h-1 w-8 rounded-full ${item.barClass}`} aria-hidden="true" />
                  <span className={`font-display text-xs font-extrabold ${item.textClass}`}>
                    {item.title}
                  </span>
                  <span className="mt-0.5 text-xs text-ink-secondary leading-snug">
                    {item.detail}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </details>
      </main>

      <footer className="border-t border-ink-primary/10 dark:border-slate-800 bg-white/85 dark:bg-slate-950/80 py-2.5 px-4 text-center text-xs font-semibold text-ink-secondary">
        <div className="mx-auto flex max-w-5xl flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2">
          <span className="font-bold text-strand-systems-deep dark:text-blue-300">{SCHOOL_INFO.schoolName}</span>
          <span className="hidden sm:inline text-ink-primary/25" aria-hidden="true">·</span>
          <span>© 2026–2027 Mohammed Omar. All Rights Reserved.</span>
        </div>
      </footer>

      {/* Teacher Panel Sign In Accessible Dialog */}
      <ModalDialog
        open={showTeacherModal}
        onClose={closeTeacherModal}
        title="Teacher Panel Sign In"
        maxWidthClass="max-w-md"
        headerAccent={<LogicPrismLogo size="xs" />}
        bodyClassName="px-5 pb-5 pt-4 sm:px-6 sm:pb-6"
      >
        <div>
          <EducatorAttribution compact />
        </div>

            {/* Primary Email+Password Tab vs Quick Lab PIN Tab */}
            <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-canvas dark:bg-slate-900/80 p-1 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => {
                  setStaffAuthTab('email');
                  setPinError(null);
                  setResetMessage(null);
                }}
                className={`inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold transition-colors ${
                  staffAuthTab === 'email'
                    ? 'bg-strand-systems text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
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
                className={`inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold transition-colors ${
                  staffAuthTab === 'pin'
                    ? 'bg-strand-systems text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Quick Lab PIN
              </button>
            </div>

            {staffAuthTab === 'email' ? (
              <form onSubmit={(e) => void handleEmailPasswordSubmit(e)} className="mt-4 space-y-3.5">
                <div>
                  <label htmlFor="staff-email-input" className="block text-xs font-bold text-ink-primary">
                    School Email Address
                  </label>
                  <input
                    id="staff-email-input"
                    type="email"
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    enterKeyHint="next"
                    placeholder="teacher@newtonschools.sch.qa"
                    value={emailInput}
                    onChange={(e) => {
                      setEmailInput(e.target.value);
                      if (pinError) setPinError(null);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-ink-primary/20 dark:border-slate-700 bg-canvas dark:bg-slate-900 px-3.5 py-2.5 text-base sm:text-sm font-medium text-ink-primary focus:border-strand-systems focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-strand-systems/15"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="staff-password-input" className="block text-xs font-bold text-ink-primary">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => void handlePasswordReset()}
                      className="text-xs font-bold text-strand-systems dark:text-blue-300 hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative mt-1.5">
                    <input
                      id="staff-password-input"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      enterKeyHint="go"
                      placeholder="Enter your password"
                      value={passwordInput}
                      onChange={(e) => {
                        setPasswordInput(e.target.value);
                        if (pinError) setPinError(null);
                      }}
                      className="w-full rounded-xl border border-ink-primary/20 dark:border-slate-700 bg-canvas dark:bg-slate-900 pl-3.5 pr-11 py-2.5 text-base sm:text-sm font-medium text-ink-primary focus:border-strand-systems focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-strand-systems/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-ink-secondary hover:bg-ink-primary/5"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {resetMessage && (
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                    {resetMessage}
                  </div>
                )}

                {pinError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-strand-media/40 bg-strand-media/10 px-3.5 py-2.5 text-xs font-semibold text-strand-media-deep space-y-2"
                  >
                    <p>{pinError}</p>
                    {needsEmailVerification && (
                      <button
                        type="button"
                        disabled={resendingVerification}
                        onClick={() => void handleResendVerification()}
                        className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-strand-media-deep/30 bg-white dark:bg-slate-900 px-3.5 text-xs font-extrabold text-strand-media-deep dark:text-red-300 hover:bg-strand-media-tint"
                      >
                        {resendingVerification ? 'Sending verification link…' : 'Resend Verification Email'}
                      </button>
                    )}
                  </div>
                )}

                <div className="studio-btn-row justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowTeacherModal(false);
                      setShowPassword(false);
                    }}
                    className="studio-btn-secondary min-h-[48px]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={verifyingPin}
                    className="studio-btn-primary min-h-[48px] border-b-4 border-b-blue-950 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
                  >
                    {verifyingPin ? 'Signing In…' : 'Sign In as Teacher'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={(e) => void handleTeacherSubmit(e)} className="mt-4 space-y-4">
                <div>
                  <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Quick access role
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
                        className={`min-h-[48px] rounded-xl border px-2 py-2 text-center transition-colors ${
                          selectedRole === r.id
                            ? 'border-strand-systems bg-blue-50 dark:bg-blue-950/60 text-strand-systems-deep dark:text-blue-200'
                            : 'border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{r.label}</div>
                        <div className="text-xs opacity-80">{r.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="teacher-pin-input" className="block text-sm font-semibold text-ink-primary">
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
                      autoComplete="one-time-code"
                      enterKeyHint="go"
                      placeholder="••••"
                      value={pinInput}
                      onChange={(e) => {
                        setPinInput(e.target.value);
                        if (pinError) setPinError(null);
                      }}
                      className="w-full rounded-xl border border-ink-primary/20 dark:border-slate-700 bg-canvas dark:bg-slate-900 px-12 py-3 text-center font-mono text-2xl font-bold tracking-[0.35em] text-ink-primary focus:border-strand-systems focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-strand-systems/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((prev) => !prev)}
                      aria-label={showPin ? 'Hide Teacher PIN' : 'Show Teacher PIN'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-ink-secondary hover:bg-ink-primary/5 hover:text-ink-primary"
                    >
                      {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {pinError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-strand-media/40 bg-strand-media/10 px-3.5 py-2.5 text-sm text-strand-media-deep"
                  >
                    {pinError}
                  </div>
                )}

                <div className="studio-btn-row justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowTeacherModal(false);
                      setShowPin(false);
                    }}
                    className="studio-btn-secondary min-h-[48px]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={verifyingPin}
                    className="studio-btn-primary min-h-[48px] border-b-4 border-b-blue-950 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
                  >
                    {verifyingPin ? 'Verifying…' : 'Unlock Teacher Panel'}
                  </button>
                </div>
              </form>
            )}
      </ModalDialog>

      {/* Bilingual Family Read-Only Access Modal */}
      <ModalDialog
        open={showFamilyModal}
        onClose={closeFamilyModal}
        title={loginLang === 'ar' ? 'عرض التقدم لولي الأمر' : 'Family Progress View'}
        subtitle={
          loginLang === 'ar'
            ? 'أدخل رمز العائلة FAM- واسم الطالب للاطلاع على التقدم والشهادات.'
            : 'Enter your official FAM- Family Code and child’s name for verified read-only progress and certificates.'
        }
        maxWidthClass="max-w-md"
        headerAccent={
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-strand-programming/12 text-strand-programming">
            <Home className="h-5 w-5" />
          </div>
        }
      >
        <form
          dir={loginLang === 'ar' ? 'rtl' : 'ltr'}
          lang={loginLang}
          onSubmit={(e) => void handleFamilySubmit(e)}
          className="space-y-4"
        >
          <div>
            <label htmlFor="family-code-input" className="block text-xs font-bold text-ink-primary">
              {loginLang === 'ar' ? 'رمز العائلة (مثال: FAM-3B01)' : 'Family Code (e.g. FAM-3B01)'}
            </label>
            <input
              id="family-code-input"
              name="family-code"
              type="text"
              inputMode="text"
              enterKeyHint="go"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={familyCodeInput}
              onChange={(e) => {
                setFamilyCodeInput(e.target.value);
                if (familyError) setFamilyError(null);
              }}
              placeholder="FAM-XXXX"
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-canvas dark:bg-slate-900 px-4 py-3 text-center font-mono text-xl font-bold uppercase tracking-widest text-ink-primary focus:border-strand-programming focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="family-child-name-input" className="block text-xs font-bold text-ink-primary">
              {loginLang === 'ar'
                ? 'الاسم الأول للطالب أو اسم العائلة'
                : 'Child’s First Name or Surname'}
            </label>
            <input
              id="family-child-name-input"
              name="family-child-name"
              type="text"
              enterKeyHint="go"
              autoComplete="off"
              value={familyChildNameInput}
              onChange={(e) => {
                setFamilyChildNameInput(e.target.value);
                if (familyError) setFamilyError(null);
              }}
              placeholder={loginLang === 'ar' ? 'أدخل اسم الطالب للتحقق' : 'Verify child’s name'}
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-canvas dark:bg-slate-900 px-4 py-2.5 text-center text-sm font-semibold text-ink-primary focus:border-strand-programming focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>
          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas/70 dark:bg-slate-900/70 p-3 text-xs text-ink-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={familyConsentChecked}
              onChange={(e) => {
                setFamilyConsentChecked(e.target.checked);
                if (familyError) setFamilyError(null);
              }}
              className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-700"
            />
            <span className="leading-relaxed">
              {loginLang === 'ar'
                ? 'أقرّ باطلاعي وموافقتي على إشعار خصوصية بيانات الطلبة وفق قانون حماية البيانات الشخصية القطري (رقم 13 لسنة 2016) للدخول الأول.'
                : 'I acknowledge the Qatar PDPPL (Law No. 13 of 2016) Child Data Privacy Notice for first-time Family Portal access.'}
            </span>
          </label>
          {familyError && (
            <div
              role="alert"
              className="rounded-xl border border-strand-media/40 bg-strand-media/10 px-3.5 py-2.5 text-xs font-semibold text-strand-media-deep"
            >
              {familyError}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowPrivacyNotice(true)}
              className="inline-flex min-h-[48px] items-center text-xs font-semibold text-ink-secondary hover:text-ink-primary underline underline-offset-2"
            >
              {loginLang === 'ar'
                ? 'سياسة خصوصية البيانات (قانون رقم 13)'
                : 'Qatar PDPPL Privacy Notice'}
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={closeFamilyModal}
                className="studio-btn-secondary min-h-[48px]"
              >
                {loginLang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={verifyingFamily}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border-b-4 border-b-emerald-950 active:border-b-0 active:translate-y-[3px] transition-all duration-150 bg-emerald-800 px-4 py-2 text-sm font-extrabold text-white hover:bg-emerald-900 dark:bg-emerald-400 dark:text-slate-950 dark:border-b-emerald-700 dark:hover:bg-emerald-300 disabled:opacity-60"
              >
                {loginLang === 'ar'
                  ? verifyingFamily
                    ? 'جارٍ الفتح…'
                    : 'فتح عرض الأسرة'
                  : verifyingFamily
                    ? 'Opening…'
                    : 'Open Family View'}
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>

      {/* Bilingual Qatar PDPPL (Law No. 13 of 2016) Child Data Privacy Notice */}
      <PrivacyNoticeModal open={showPrivacyNotice} onClose={() => setShowPrivacyNotice(false)} lang={loginLang} />
    </div>
  );
}
