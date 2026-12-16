import { ArrowRight, ExternalLink, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { motion } from 'motion/react';
import { type FormEvent, useState } from 'react';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { dataService } from '../../services/dataService';
import type { Student } from '../../types/afl';
import { sanitiseLoginCode } from '../../utils/aflHelpers';
import { HOUSE_STYLE_VISUALS } from '../../data/houseStyleAssets';
import { BrandStudioModal } from '../shared/BrandStudioModal';
import {
  EducatorAttribution,
  LogicPrismLogo,
  SCHOOL_INFO,
  SchoolBrandMark,
  STRAND_PALETTE,
} from '../shared/SchoolBrandMark';

interface LoginScreenProps {
  onPupilLogin: (student: Student) => void;
  onTeacherLogin: () => void;
  lockMessage?: string | null;
}

export function LoginScreen({ onPupilLogin, onTeacherLogin, lockMessage }: LoginScreenProps) {
  const [codeInput, setCodeInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [showTeacherModal, setShowTeacherModal] = useState(false);
  const [showBrandStudio, setShowBrandStudio] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  useLockBodyScroll(showTeacherModal);

  const handlePupilSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = sanitiseLoginCode(codeInput);
    if (!cleaned) {
      setLoginError('Please enter your personal Computing code.');
      return;
    }
    const matched = dataService.authenticatePupil(cleaned);
    if (!matched) {
      setLoginError(
        'We could not find an active account with that code. Check your code card or ask your teacher.'
      );
      return;
    }
    setLoginError(null);
    onPupilLogin(matched);
  };

  const handleTeacherSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (dataService.authenticateTeacher(pinInput)) {
      setPinError(null);
      setPinInput('');
      setShowTeacherModal(false);
      onTeacherLogin();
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
            <button
              type="button"
              onClick={() => setShowBrandStudio(true)}
              className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-[#475467] hover:text-[#2554D4] transition-colors whitespace-nowrap"
            >
              <span>Brand Studio</span>
              <ExternalLink className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setPinError(null);
                setPinInput('');
                setShowTeacherModal(true);
              }}
              className="studio-btn-secondary text-[11px] sm:text-xs px-2.5 sm:px-4 py-1.5 sm:py-2 whitespace-nowrap shrink-0"
            >
              <Lock className="h-3.5 w-3.5 text-[#475467] shrink-0" />
              <span className="hidden sm:inline">Teacher Login</span>
              <span className="sm:hidden">Teacher</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Daylight Atelier Workspace */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-start lg:items-center justify-center px-4 sm:px-6 pt-3 sm:pt-6 pb-8">
        <div className="grid w-full grid-cols-1 items-start lg:items-center gap-6 lg:gap-10 lg:grid-cols-12">
          {/* Left Editorial Identity Column */}
          <motion.div
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-start lg:col-span-5 space-y-4 sm:space-y-5"
          >
            <div className="flex flex-col items-start gap-3">
              <div className="flex items-center gap-4">
                <LogicPrismLogo
                  variant="emblem"
                  size="xl"
                  className="h-28 w-28 sm:h-36 sm:w-36 drop-shadow-[0_8px_18px_rgba(17,24,39,0.12)]"
                />
                <img
                  src={SCHOOL_INFO.schoolCrestUrl}
                  alt={`${SCHOOL_INFO.schoolName} official school crest`}
                  className="h-24 w-24 sm:h-28 sm:w-28 object-contain select-none drop-shadow-[0_6px_14px_rgba(17,24,39,0.12)]"
                  draggable={false}
                />
              </div>
              <div className="space-y-1.5 max-w-full">
                <div className="font-display text-3xl sm:text-5xl font-black tracking-tight text-[#111827] leading-none">
                  {SCHOOL_INFO.platformName}
                </div>
                <p className="font-mono text-xs sm:text-sm font-extrabold uppercase tracking-[0.2em] text-[#2554D4]">
                  THINK · CODE · CREATE
                </p>
                <p className="font-display text-sm sm:text-base font-bold text-[#111827]">
                  {SCHOOL_INFO.schoolName}
                </p>
                <div className="pt-1">
                  <EducatorAttribution />
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-[#111827] leading-[1.12]">
                Your weekly Computing studio, in class and at home.
              </h1>
              <p className="text-sm sm:text-[15px] leading-relaxed text-[#475467]">
                Sign in with your personal passcode to open this term’s lessons, explore key vocabulary, and track your individual progress.
              </p>
            </div>

            {/* Four-Strand Curriculum Architecture Strip (No Pills) */}
            <div className="border-t border-[#111827]/12 pt-4 space-y-2">
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#475467]">
                Four Computing Strands · Years 3–6
              </p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs font-medium text-[#111827]">
                {Object.values(STRAND_PALETTE).map((strand) => (
                  <div key={strand.name} className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-[3px] shrink-0"
                      style={{ backgroundColor: strand.hex }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{strand.name}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-[#111827]/12 pt-3.5 text-xs text-[#475467] leading-relaxed">
              <span>Weekly Learning Packs</span>
              <span className="mx-1.5 text-[#111827]/25">·</span>
              <span>Teacher-only messaging</span>
              <span className="mx-1.5 text-[#111827]/25">·</span>
              <span>Auto-locks after 10 min</span>
            </div>
          </motion.div>

          {/* Right Pupil Code Login Card */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 flex flex-col justify-start"
          >
            <div className="studio-card overflow-hidden shadow-[0_8px_30px_rgba(17,24,39,0.06)]">
              <div className="relative h-40 sm:h-48 w-full overflow-hidden border-b border-[#111827]/12 bg-[#F7F6F2]">
                <img
                  src={HOUSE_STYLE_VISUALS.heroAtelier}
                  alt="MyComputing Daylight Atelier hardware and curriculum studio"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111827]/60 via-[#111827]/15 to-transparent" />
                {/* Official Newton International School West Bay Transparent Crest Overlay */}
                <div className="absolute inset-x-3.5 sm:inset-x-5 bottom-3 sm:bottom-4 flex items-center gap-3">
                  <div className="flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center bg-transparent">
                    <img
                      src={SCHOOL_INFO.schoolCrestUrl}
                      alt={`${SCHOOL_INFO.schoolName} official school logo`}
                      className="h-full w-full object-contain select-none drop-shadow-[0_3px_8px_rgba(0,0,0,0.55)]"
                      draggable={false}
                    />
                  </div>
                  <div className="min-w-0 rounded-xl border border-white/70 bg-white/92 px-3.5 py-2 shadow-sm backdrop-blur-xs">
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

              <div className="p-5 sm:p-8">
              {lockMessage && (
                <div className="mb-5 rounded-xl border border-[#D98A16]/40 bg-[#D98A16]/10 px-4 py-3 text-sm text-[#111827]">
                  {lockMessage}
                </div>
              )}

              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-[#111827]">
                    Pupil Sign In
                  </h2>
                  <p className="mt-1 text-sm text-[#475467]">
                    Enter the private passcode provided by your teacher.
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#111827]/12 bg-[#F7F6F2] text-[#2554D4] shrink-0">
                  <KeyRound className="h-5 w-5" />
                </div>
              </div>

              <form onSubmit={handlePupilSubmit} className="mt-6 space-y-5">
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
                    className="mt-2 w-full rounded-xl border border-[#111827]/20 bg-[#F7F6F2] px-5 py-4 text-center font-mono text-3xl font-bold tracking-[0.22em] text-[#111827] placeholder:text-[#111827]/20 focus:border-[#2554D4] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2554D4]/15"
                  />
                  <p className="mt-2 text-xs text-[#475467]">
                    Spaces are removed automatically and letters capitalise as you type.
                  </p>
                </div>

                {loginError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#E04E32]/40 bg-[#E04E32]/10 px-4 py-3 text-sm text-[#9A2C16]"
                  >
                    {loginError}
                  </div>
                )}

                <button type="submit" className="studio-btn-primary w-full py-3.5 text-base">
                  Open My Weekly Pack
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#111827]/12 pt-5 text-xs text-[#475467]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#0F8B6D] shrink-0" />
                  Pupil records and passcodes are private to the Teacher Panel.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPinError(null);
                    setPinInput('');
                    setShowTeacherModal(true);
                  }}
                  className="studio-btn-secondary text-xs px-3.5 py-2 whitespace-nowrap"
                >
                  Teacher Panel →
                </button>
              </div>
              </div>
            </div>
          </motion.div>
        </div>
      </main>

      {/* Teacher PIN Modal */}
      {showTeacherModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/50 p-2 sm:p-4 backdrop-blur-xs"
          onClick={() => setShowTeacherModal(false)}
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
                onClick={() => setShowTeacherModal(false)}
                aria-label="Close teacher login"
                className="studio-btn-secondary p-1.5 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3">
              <EducatorAttribution compact />
            </div>

            <form onSubmit={handleTeacherSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="teacher-pin-input" className="block text-sm font-semibold text-[#111827]">
                  Teacher PIN
                </label>
                <input
                  id="teacher-pin-input"
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  placeholder="••••"
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    if (pinError) setPinError(null);
                  }}
                  className="mt-2 w-full rounded-xl border border-[#111827]/20 bg-[#F7F6F2] px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.35em] text-[#111827] focus:border-[#2554D4] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2554D4]/15"
                />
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
                  onClick={() => setShowTeacherModal(false)}
                  className="studio-btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="studio-btn-primary">
                  Unlock Teacher Panel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <BrandStudioModal open={showBrandStudio} onClose={() => setShowBrandStudio(false)} />
    </div>
  );
}
