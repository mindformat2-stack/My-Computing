import {
  Award,
  Check,
  Clock,
  Lock,
  MapPin,
  Palette,
  Save,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Trophy,
  Wand2,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Student, StudentProfile } from '../../types/afl';
import { getPupilFirstName } from '../../utils/aflHelpers';
import { computePupilAwardsProfile } from '../../utils/awardsAndLabHelpers';
import {
  getSchoolHouseMeta,
  PROFILE_LIMITS,
  PUPIL_HOUSE_OPTIONS,
  PUPIL_TOOL_OPTIONS,
  PUPIL_TOPIC_OPTIONS,
  SCHOOL_HOUSES,
  sanitiseStudentProfile,
  sanitiseTeacherProfile,
} from '../../utils/profileHelpers';
import {
  PROFILE_BUTTON_EFFECTS,
  PROFILE_TEXT_EFFECTS,
  PROFILE_THEMES,
  resolveEquippedProfileEffects,
} from '../../utils/profileUnlocks';
import {
  COMPANION_MOVE_UNLOCKS,
  type CompanionMoveId,
  type CompanionPrefs,
  dispatchCompanionCheer,
  getCompanionPrefs,
  isCompanionMoveUnlocked,
  saveCompanionPrefs,
} from '../../utils/companionPrefs';
import { PLATFORM_ROAMING_CHARACTERS } from '../shared/BitBotBottomWalker';
import { AvatarPhotoPicker } from '../shared/AvatarPhotoPicker';
import { ProfileAvatar } from '../shared/ProfileAvatar';
import { EducatorAttribution, SCHOOL_INFO } from '../shared/SchoolBrandMark';
import { PrismSelect } from '../shared/PrismSelect';

interface PupilProfileViewProps {
  student: Student;
  onOpenTrophies?: () => void;
}

export function PupilProfileView({ student, onOpenTrophies }: PupilProfileViewProps) {
  const db = useAfLDatabase();

  // Always resolve the latest student record from live database state
  const liveStudent = useMemo(
    () => db.students.find((s) => s.code === student.code) ?? student,
    [db.students, student]
  );

  const storedProfile = useMemo(
    () => sanitiseStudentProfile(liveStudent.profile),
    [liveStudent.profile]
  );

  const teacherProfile = useMemo(
    () => sanitiseTeacherProfile(db.settings.teacherProfile),
    [db.settings.teacherProfile]
  );

  const awardsProfile = useMemo(
    () => computePupilAwardsProfile(db, liveStudent),
    [db, liveStudent]
  );

  const firstName = getPupilFirstName(liveStudent);
  const [draft, setDraft] = useState<StudentProfile>(storedProfile);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [companionPrefs, setCompanionPrefs] = useState<CompanionPrefs>(() =>
    getCompanionPrefs(liveStudent.code)
  );

  useEffect(() => {
    setDraft(storedProfile);
  }, [storedProfile]);

  useEffect(() => {
    setCompanionPrefs(getCompanionPrefs(liveStudent.code));
  }, [liveStudent.code]);

  const updateCompanionPrefs = (next: Partial<CompanionPrefs>) => {
    setCompanionPrefs((prev) => {
      const merged = { ...prev, ...next };
      return saveCompanionPrefs(liveStudent.code, merged);
    });
  };

  const gamification = useMemo(
    () => dataService.getPupilGamification(liveStudent.code),
    [db.settings.schedule.pupilGamification, liveStudent.code]
  );

  const equippedEffects = useMemo(
    () => resolveEquippedProfileEffects(gamification, draft),
    [gamification, draft]
  );

  const unlockedCount = useMemo(
    () =>
      [...PROFILE_THEMES, ...PROFILE_TEXT_EFFECTS, ...PROFILE_BUTTON_EFFECTS].filter((p) =>
        p.isUnlocked(gamification)
      ).length,
    [gamification]
  );
  const totalPerksCount =
    PROFILE_THEMES.length + PROFILE_TEXT_EFFECTS.length + PROFILE_BUTTON_EFFECTS.length;

  const displayLabel = draft.preferredName?.trim() || firstName;

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    dataService.updateStudentProfile(liveStudent.code, draft);
    setSavedNotice('Your profile has been saved!');
    window.setTimeout(() => setSavedNotice(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-strand-systems">
            My Computing Profile · {liveStudent.className} · {liveStudent.yearGroup}
          </p>
          <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Hello,{' '}
            <span className={equippedEffects.textEffect.cssClass}>{displayLabel}</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Choose a Technology Character, personalise your Computing House-Style profile theme and effects, and set your term goal.
          </p>
        </div>

        {onOpenTrophies && (
          <button
            type="button"
            onClick={onOpenTrophies}
            className={`studio-btn-secondary text-xs px-4 py-2 whitespace-nowrap ${equippedEffects.buttonEffect.cssClass}`}
          >
            <Trophy className="h-3.5 w-3.5" />
            View My Trophies ({awardsProfile.unlockedBadgeCount})
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Pupil Summary Card + Teacher Welcome Card */}
        <aside className="lg:col-span-4 space-y-5 min-w-0 lg:sticky lg:top-20">
          {/* Pupil Identity Card with Equipped House-Style Theme */}
          <section
            className={`rounded-2xl overflow-hidden transition-all ${equippedEffects.theme.cssClass}`}
          >
            {/* Dynamic House-Style Theme Banner or Custom Woven Sadu Pattern Banner */}
            <div
              className={`h-20 w-full bg-gradient-to-r ${
                equippedEffects.theme.bannerClass || equippedEffects.theme.previewGradient
              } relative px-4 py-2 flex items-start justify-between overflow-hidden`}
            >
              {draft.saduBannerSvg && (
                <img
                  src={draft.saduBannerSvg}
                  alt="My woven Digital Sadu Profile Banner"
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1 rounded-lg bg-white/92 px-2 py-0.5 text-xs font-extrabold text-ink-primary shadow-xs">
                <Sparkles className="h-3 w-3 text-strand-data-deep" />
                {draft.saduBannerSvg ? 'Woven Sadu Banner' : equippedEffects.theme.name}
              </span>
              <span className="relative z-10 rounded-lg bg-black/50 px-2 py-0.5 font-mono text-xs font-bold text-white backdrop-blur-xs">
                <bdi dir="ltr">Lv {awardsProfile.rank.level} · {awardsProfile.xp} XP</bdi>
              </span>
            </div>

            <div className="p-5 sm:p-6 pt-0 space-y-5">
              <div className="-mt-8 flex items-end gap-3.5 min-w-0">
                <ProfileAvatar
                  name={displayLabel}
                  avatarDataUrl={draft.avatarDataUrl}
                  avatarPresetId={draft.avatarPresetId}
                  size="lg"
                  className={`bg-white ${equippedEffects.theme.avatarRingClass || ''}`}
                />
                <div className="min-w-0 pb-1">
                  <h2
                    className={`font-display text-lg font-extrabold truncate ${equippedEffects.textEffect.cssClass}`}
                  >
                    {displayLabel}
                  </h2>
                  <p className="text-xs font-semibold text-strand-systems truncate">
                    Class {liveStudent.className} · {liveStudent.yearGroup}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-slate-500">
                    Code: <bdi dir="ltr">{liveStudent.code}</bdi>
                  </p>
                </div>
              </div>

            <div className="space-y-2 border-t border-slate-200/80 pt-4 text-xs text-slate-700">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Computing Rank</span>
                <span className="font-bold text-slate-900">
                  Lv {awardsProfile.rank.level} · {awardsProfile.rank.title}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">School House</span>
                {(() => {
                  const hm = getSchoolHouseMeta(draft.houseTeam);
                  if (!hm) {
                    return (
                      <span className="font-semibold text-slate-900">
                        {draft.houseTeam || 'Not chosen yet'}
                      </span>
                    );
                  }
                  return (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-display text-xs font-black ${hm.badgeCls}`}
                    >
                      {hm.name} · {hm.colourName}
                    </span>
                  );
                })()}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Favourite Topic</span>
                <span className="font-semibold text-slate-900 truncate max-w-[165px]">
                  {draft.favouriteTopic || 'Not chosen yet'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Favourite Tool</span>
                <span className="font-semibold text-slate-900 truncate max-w-[165px]">
                  {draft.favouriteTool || 'Not chosen yet'}
                </span>
              </div>
            </div>

            {draft.codingGoal && (
              <div className="border-t border-slate-200/80 pt-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-strand-systems-deep">
                  <Target className="h-3.5 w-3.5" />
                  <span>My Term Goal</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-700">{draft.codingGoal}</p>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-t border-slate-200/80 pt-4 text-center tabular-nums">
              <div className="rounded-lg bg-amber-50/80 border border-amber-200/80 py-1.5 px-1">
                <div className="inline-flex items-center justify-center gap-1 font-mono text-base font-extrabold text-amber-800">
                  <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-600" />
                  {liveStudent.profile?.classroomPoints ?? 0}
                </div>
                <div className="text-xs font-semibold text-amber-900">My Pts</div>
              </div>
              <div className="rounded-lg bg-blue-50/80 border border-blue-200/80 py-1.5 px-1">
                <div className="inline-flex items-center justify-center gap-1 font-mono text-base font-extrabold text-strand-systems">
                  <Trophy className="h-3.5 w-3.5 text-strand-systems" />
                  {db.settings.schedule.classPointsByClass?.[liveStudent.className] ?? 0}
                </div>
                <div className="text-xs font-semibold text-strand-systems-deep">
                  Class {liveStudent.className}
                </div>
              </div>
              <div className="py-1.5">
                <div className="font-mono text-base font-bold text-slate-900">
                  {awardsProfile.xp}
                </div>
                <div className="text-xs text-slate-500">XP</div>
              </div>
              <div className="py-1.5">
                <div className="font-mono text-base font-bold text-slate-900">
                  {awardsProfile.unlockedBadgeCount}
                </div>
                <div className="text-xs text-slate-500">Badges</div>
              </div>
            </div>

            {((draft.codeDoctorStamps ?? 0) > 0 ||
              draft.aiFactCheckerEarned ||
              (draft.kudosReceived?.length ?? 0) > 0) && (
              <div className="border-t border-slate-200/80 pt-4 space-y-2">
                <div className="text-xs font-semibold text-strand-systems">Creative Studio &amp; Kudos</div>
                <div className="flex flex-wrap gap-1.5">
                  {(draft.codeDoctorStamps ?? 0) > 0 && (
                    <span className="rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-900">
                      Code Doctor ({draft.codeDoctorStamps})
                    </span>
                  )}
                  {draft.aiFactCheckerEarned && (
                    <span className="rounded-lg border border-blue-300 bg-blue-50 px-2 py-0.5 text-xs font-bold text-strand-systems-deep">
                      ★ AI Fact-Checker
                    </span>
                  )}
                  {(draft.kudosReceived ?? []).slice(0, 3).map((k) => (
                    <span
                      key={k.id}
                      className="rounded-lg border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-950"
                    >
                      ★ {k.stampId}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {(liveStudent.profile?.classroomPointHistory?.length ?? 0) > 0 && (
              <div className="border-t border-slate-200/80 pt-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-amber-800">
                  <span className="inline-flex items-center gap-1.5">
                    <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-600" />
                    Recent Classroom Points
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    {liveStudent.profile?.classroomPoints ?? 0} total
                  </span>
                </div>
                <div className="space-y-1.5">
                  {(liveStudent.profile?.classroomPointHistory ?? []).slice(0, 4).map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-amber-200/70 bg-amber-50/50 px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 truncate">{entry.reason}</p>
                        {entry.lessonTitle && (
                          <p className="text-xs text-slate-500 truncate">{entry.lessonTitle}</p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-md bg-amber-500 px-2 py-0.5 font-mono text-xs font-extrabold text-slate-950">
                        +{entry.points}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {((db.settings.schedule.classPointHistory ?? []).filter(
              (c) => c.className === liveStudent.className
            ).length > 0) && (
              <div className="border-t border-slate-200/80 pt-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-strand-systems">
                  <span className="inline-flex items-center gap-1.5">
                    <Trophy className="h-3.5 w-3.5 text-strand-systems" />
                    Class {liveStudent.className} Team Points
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-600">
                    {db.settings.schedule.classPointsByClass?.[liveStudent.className] ?? 0} total
                  </span>
                </div>
                <div className="space-y-1.5">
                  {(db.settings.schedule.classPointHistory ?? [])
                    .filter((c) => c.className === liveStudent.className)
                    .slice(0, 3)
                    .map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-blue-200/70 bg-blue-50/50 px-2.5 py-1.5 text-xs"
                      >
                        <p className="font-semibold text-slate-800 truncate">{entry.reason}</p>
                        <span className="shrink-0 rounded-md bg-strand-systems px-2 py-0.5 font-mono text-xs font-extrabold text-white">
                          +{entry.points}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}
            </div>
          </section>

          {/* My Computing Teacher Card (Overflow-Safe) */}
          <section className="studio-card p-5 space-y-3.5 overflow-hidden">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Award className="h-3.5 w-3.5 text-strand-systems shrink-0" />
              <span className="truncate">My Computing Teacher</span>
            </div>

            <div className="flex items-start gap-3 min-w-0">
              <ProfileAvatar
                name={teacherProfile.displayName}
                avatarDataUrl={teacherProfile.avatarDataUrl}
                avatarPresetId={teacherProfile.avatarPresetId}
                size="md"
              />
              <div className="min-w-0 flex-1 overflow-hidden">
                <EducatorAttribution
                  compact
                  teacherName={teacherProfile.displayName}
                  roleTitle={teacherProfile.roleTitle || SCHOOL_INFO.teacherRole}
                />
              </div>
            </div>

            {teacherProfile.welcomeMessage && (
              <p className="text-xs leading-relaxed text-slate-700 italic">
                “{teacherProfile.welcomeMessage}”
              </p>
            )}

            <div className="space-y-1.5 border-t border-slate-200/80 pt-3 text-xs text-slate-600">
              {teacherProfile.roomNumber && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span>{teacherProfile.roomNumber}</span>
                </div>
              )}
              {teacherProfile.officeHours && (
                <div className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span>{teacherProfile.officeHours}</span>
                </div>
              )}
            </div>
          </section>
        </aside>

        {/* Right Column: Editable Student Profile Form */}
        <form onSubmit={handleSave} className="lg:col-span-8 studio-card p-6 space-y-6">
          <div>
            <h2 className="font-display text-base font-extrabold text-slate-900">
              My Profile Picture
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Upload a friendly photo or choose one of our Computing avatars below.
            </p>
            <div className="mt-4">
              <AvatarPhotoPicker
                name={displayLabel}
                avatarDataUrl={draft.avatarDataUrl}
                avatarPresetId={draft.avatarPresetId}
                onChange={({ avatarDataUrl, avatarPresetId }) =>
                  setDraft((prev) => ({ ...prev, avatarDataUrl, avatarPresetId }))
                }
                helperNote="Upload a JPG, PNG, or WebP picture from your device, or pick any Technology Character below."
              />
            </div>
          </div>

          {/* House-Style Profile Themes, Text & Button Effects Studio */}
          <div className="border-t border-slate-200/80 pt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="inline-flex items-center gap-2 font-display text-base font-extrabold text-slate-900">
                  <Wand2 className="h-4 w-4 text-strand-systems" />
                  <span>House-Style Profile Themes &amp; Effects ({unlockedCount}/{totalPerksCount} Unlocked)</span>
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Switch between our Computing strand themes anytime, and answer lesson questions to unlock animated name and button effects!
                </p>
              </div>
              <span className="rounded-lg bg-amber-50 border border-strand-data/40 px-2.5 py-1 font-mono text-xs font-extrabold text-strand-data-deep">
                {gamification.totalCorrectAnswers ?? 0} Questions · {awardsProfile.unlockedBadgeCount} Badges
              </span>
            </div>

            {/* 1. House-Style Profile Themes */}
            <div className="space-y-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ink-primary">
                <Palette className="h-3.5 w-3.5 text-strand-systems" />
                House-Style Profile Themes
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {PROFILE_THEMES.map((theme) => {
                  const unlocked = theme.isUnlocked(gamification);
                  const active = equippedEffects.theme.id === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, profileThemeId: theme.id }))
                      }
                      className={`liquid-glass-card text-left rounded-xl border-2 p-2.5 transition-all min-w-0 overflow-hidden ${
                        active
                          ? 'border-strand-systems bg-blue-50/80 dark:bg-blue-950/60 ring-2 ring-strand-systems/25'
                          : unlocked
                            ? 'border-slate-200 dark:border-slate-700 hover:border-strand-systems/60'
                            : 'border-slate-200/80 dark:border-slate-800 opacity-70 cursor-not-allowed'
                      }`}
                    >
                      <div
                        className={`h-5 w-full rounded-md bg-gradient-to-r ${theme.previewGradient} mb-2`}
                      />
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-extrabold text-ink-primary">
                          {theme.name}
                        </span>
                        {active ? (
                          <Check className="h-3.5 w-3.5 text-strand-systems shrink-0" />
                        ) : !unlocked ? (
                          <Lock className="h-3 w-3 text-slate-400 shrink-0" />
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-300 leading-snug">
                        {unlocked ? theme.shortDesc : `Unlock: ${theme.unlockRuleLabel}`}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Fancy Animated Name Effects */}
            <div className="space-y-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ink-primary">
                <Sparkles className="h-3.5 w-3.5 text-strand-data-deep" />
                Fancy Name Text Effects
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {PROFILE_TEXT_EFFECTS.map((fx) => {
                  const unlocked = fx.isUnlocked(gamification);
                  const active = equippedEffects.textEffect.id === fx.id;
                  return (
                    <button
                      key={fx.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, textEffectId: fx.id }))
                      }
                      className={`liquid-glass-card text-left rounded-xl border-2 p-3 transition-all min-w-0 overflow-hidden ${
                        active
                          ? 'border-strand-data bg-amber-50/80 dark:bg-amber-950/60 ring-2 ring-strand-data/25'
                          : unlocked
                            ? 'border-slate-200 dark:border-slate-700 hover:border-strand-data/60'
                            : 'border-slate-200/80 dark:border-slate-800 opacity-70 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className={`font-display text-sm font-black truncate ${fx.cssClass}`}>
                          {displayLabel}
                        </span>
                        {active ? (
                          <Check className="h-3.5 w-3.5 text-strand-data-deep shrink-0" />
                        ) : !unlocked ? (
                          <Lock className="h-3 w-3 text-slate-400 shrink-0" />
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs font-bold text-ink-primary truncate">
                        {fx.name}
                      </p>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-300 leading-snug">
                        {unlocked ? fx.shortDesc : `Unlock: ${fx.unlockRuleLabel}`}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Fancy 3D Button Styles */}
            <div className="space-y-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ink-primary">
                <Wand2 className="h-3.5 w-3.5 text-strand-programming" />
                Fancy Button Effects
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {PROFILE_BUTTON_EFFECTS.map((btn) => {
                  const unlocked = btn.isUnlocked(gamification);
                  const active = equippedEffects.buttonEffect.id === btn.id;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, buttonEffectId: btn.id }))
                      }
                      className={`liquid-glass-card text-left rounded-xl border-2 p-2.5 transition-all min-w-0 overflow-hidden ${
                        active
                          ? 'border-strand-programming bg-emerald-50/80 dark:bg-emerald-950/60 ring-2 ring-strand-programming/25'
                          : unlocked
                            ? 'border-slate-200 dark:border-slate-700 hover:border-strand-programming/60'
                            : 'border-slate-200/80 dark:border-slate-800 opacity-70 cursor-not-allowed'
                      }`}
                    >
                      <div
                        className={`mb-2 inline-flex w-full items-center justify-center rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                          btn.cssClass || 'bg-strand-systems text-white'
                        }`}
                      >
                        {btn.name}
                      </div>
                      <div className="flex items-center justify-between gap-1 text-xs font-medium text-slate-500 dark:text-slate-300">
                        <span className="leading-snug">
                          {unlocked ? btn.shortDesc : `Unlock: ${btn.unlockRuleLabel}`}
                        </span>
                        {active ? (
                          <Check className="h-3.5 w-3.5 text-strand-programming shrink-0" />
                        ) : !unlocked ? (
                          <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 4. My Roaming Companion & XP-Unlocked Celebrations */}
          <div className="border-t border-slate-200/80 dark:border-slate-700/80 pt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="inline-flex items-center gap-2 font-display text-base font-extrabold text-slate-900 dark:text-slate-100">
                  <Sparkles className="h-4 w-4 text-strand-systems" />
                  <span>My Roaming Companion &amp; Cheers</span>
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">
                  Pick your favourite buddy to cheer you on at the bottom of the screen, and unlock extra celebration moves with your XP!
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  dispatchCompanionCheer({
                    message: `Great coding, ${displayLabel}! Ready for our next challenge?`,
                    kind: 'preview',
                    characterId:
                      companionPrefs.favouriteCharacterId === 'auto'
                        ? undefined
                        : companionPrefs.favouriteCharacterId,
                  })
                }
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-b-4 border-strand-systems/40 bg-blue-50 dark:bg-blue-950/60 px-3.5 text-xs font-extrabold text-strand-systems-deep dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/70 active:border-b-0 active:translate-y-[3px] transition-all duration-150 whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>Test Cheer</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              <button
                type="button"
                aria-pressed={companionPrefs.favouriteCharacterId === 'auto'}
                onClick={() => updateCompanionPrefs({ favouriteCharacterId: 'auto' })}
                className={`liquid-glass-card inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border-2 px-2.5 py-2 text-xs font-extrabold transition-all ${
                  companionPrefs.favouriteCharacterId === 'auto'
                    ? 'border-strand-systems bg-blue-50/80 dark:bg-blue-950/60 text-strand-systems-deep dark:text-blue-200 ring-2 ring-strand-systems/20'
                    : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-strand-systems/60'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                <span className="truncate">Auto Surprise</span>
              </button>
              {PLATFORM_ROAMING_CHARACTERS.map((char) => {
                const active = companionPrefs.favouriteCharacterId === char.id;
                return (
                  <button
                    key={char.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateCompanionPrefs({ favouriteCharacterId: char.id })}
                    className={`liquid-glass-card inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 px-2.5 py-1.5 text-left text-xs font-extrabold transition-all min-w-0 ${
                      active
                        ? 'border-strand-systems bg-blue-50/80 dark:bg-blue-950/60 text-strand-systems-deep dark:text-blue-200 ring-2 ring-strand-systems/20'
                        : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-strand-systems/60'
                    }`}
                  >
                    <img
                      src={char.portraitSrc}
                      alt=""
                      aria-hidden="true"
                      className="h-7 w-7 shrink-0 rounded-full object-cover bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    />
                    <span className="truncate flex-1">{char.name}</span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0 text-strand-systems" />}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 pt-1">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ink-primary">
                <Trophy className="h-3.5 w-3.5 text-strand-data-deep" />
                <span>XP Celebration Moves (<bdi dir="ltr">{awardsProfile.xp} XP</bdi>)</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                {COMPANION_MOVE_UNLOCKS.map((move) => {
                  const unlocked = isCompanionMoveUnlocked(move.id, awardsProfile.xp);
                  const active = companionPrefs.celebrationMoveId === move.id;
                  return (
                    <button
                      key={move.id}
                      type="button"
                      disabled={!unlocked}
                      aria-pressed={active}
                      onClick={() =>
                        updateCompanionPrefs({ celebrationMoveId: move.id as CompanionMoveId })
                      }
                      className={`liquid-glass-card flex min-h-[64px] flex-col justify-between rounded-xl border-2 p-2.5 text-left transition-all ${
                        active
                          ? 'border-strand-programming bg-emerald-50/80 dark:bg-emerald-950/60 ring-2 ring-strand-programming/25'
                          : unlocked
                            ? 'border-slate-200 dark:border-slate-700 hover:border-strand-programming/60'
                            : 'border-slate-200/80 dark:border-slate-800 opacity-70 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-extrabold text-ink-primary">
                          {move.label}
                        </span>
                        {active ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-strand-programming" />
                        ) : !unlocked ? (
                          <Lock className="h-3 w-3 shrink-0 text-slate-400" />
                        ) : null}
                      </div>
                      <span className="text-xs font-medium text-slate-600 leading-snug">
                        {unlocked ? (
                          move.shortDesc
                        ) : (
                          <>
                            Unlock at <bdi dir="ltr">{move.requiredXp} XP</bdi>
                          </>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200/80 pt-6 space-y-4">
            <h2 className="font-display text-base font-extrabold text-slate-900">
              My Basic Details
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pupil-preferred-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Preferred First Name
                </label>
                <input
                  id="pupil-preferred-name"
                  type="text"
                  maxLength={PROFILE_LIMITS.studentPreferredName}
                  value={draft.preferredName ?? ''}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, preferredName: e.target.value }))
                  }
                  className="studio-input w-full text-sm"
                  placeholder={firstName}
                />
                <p className="mt-1 text-xs text-slate-400">
                  Leave blank to use {firstName}.
                </p>
              </div>

              <div>
                <label
                  htmlFor="pupil-house"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  School House / Team
                </label>
                <PrismSelect
                  id="pupil-house"
                  value={draft.houseTeam ?? ''}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, houseTeam: e.target.value }))
                  }
                  className="studio-input w-full text-sm"
                >
                  <option value="">Choose your house</option>
                  {draft.houseTeam &&
                    !(PUPIL_HOUSE_OPTIONS as readonly string[]).includes(draft.houseTeam) && (
                      <option value={draft.houseTeam}>{draft.houseTeam}</option>
                    )}
                  {PUPIL_HOUSE_OPTIONS.map((house) => (
                    <option key={house} value={house}>
                      {SCHOOL_HOUSES[house].name} ({SCHOOL_HOUSES[house].colourName})
                    </option>
                  ))}
                </PrismSelect>
              </div>

              <div>
                <label
                  htmlFor="pupil-fav-topic"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Favourite Computing Topic
                </label>
                <PrismSelect
                  id="pupil-fav-topic"
                  value={draft.favouriteTopic ?? ''}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, favouriteTopic: e.target.value }))
                  }
                  className="studio-input w-full text-sm"
                >
                  <option value="">Pick your favourite topic</option>
                  {draft.favouriteTopic &&
                    !(PUPIL_TOPIC_OPTIONS as readonly string[]).includes(draft.favouriteTopic) && (
                      <option value={draft.favouriteTopic}>{draft.favouriteTopic}</option>
                    )}
                  {PUPIL_TOPIC_OPTIONS.map((topic) => (
                    <option key={topic} value={topic}>
                      {topic}
                    </option>
                  ))}
                </PrismSelect>
              </div>

              <div>
                <label
                  htmlFor="pupil-fav-tool"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Favourite Computing Tool
                </label>
                <PrismSelect
                  id="pupil-fav-tool"
                  value={draft.favouriteTool ?? ''}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, favouriteTool: e.target.value }))
                  }
                  className="studio-input w-full text-sm"
                >
                  <option value="">Pick your favourite tool</option>
                  {draft.favouriteTool &&
                    !(PUPIL_TOOL_OPTIONS as readonly string[]).includes(draft.favouriteTool) && (
                      <option value={draft.favouriteTool}>{draft.favouriteTool}</option>
                    )}
                  {PUPIL_TOOL_OPTIONS.map((tool) => (
                    <option key={tool} value={tool}>
                      {tool}
                    </option>
                  ))}
                </PrismSelect>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="pupil-goal"
                  className="text-xs font-semibold text-slate-700"
                >
                  My Computing Goal This Term
                </label>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {(draft.codingGoal ?? '').length}/{PROFILE_LIMITS.studentCodingGoal}
                </span>
              </div>
              <input
                id="pupil-goal"
                type="text"
                maxLength={PROFILE_LIMITS.studentCodingGoal}
                value={draft.codingGoal ?? ''}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, codingGoal: e.target.value }))
                }
                className="studio-input w-full text-sm"
                placeholder="e.g. Build a Scratch game with my own score counter!"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="pupil-about"
                  className="text-xs font-semibold text-slate-700"
                >
                  About Me (hobbies or things I enjoy building)
                </label>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {(draft.aboutMe ?? '').length}/{PROFILE_LIMITS.studentAboutMe}
                </span>
              </div>
              <textarea
                id="pupil-about"
                rows={3}
                maxLength={PROFILE_LIMITS.studentAboutMe}
                value={draft.aboutMe ?? ''}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, aboutMe: e.target.value }))
                }
                className="studio-input w-full text-sm resize-y"
                placeholder="e.g. I enjoy drawing pixel art, playing football, and testing Scratch animations."
              />
            </div>
          </div>

          {/* Primary School E-Safety Reminder */}
          <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="font-semibold text-slate-800">Digital Safety Tip: </strong>
              Only share school-friendly details here. Never type your home address, phone number, or passwords.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200/80 pt-5">
            {savedNotice && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <Check className="h-3.5 w-3.5" />
                {savedNotice}
              </span>
            )}
            <button
              type="submit"
              className={`studio-btn-primary text-xs px-5 py-2.5 whitespace-nowrap ${equippedEffects.buttonEffect.cssClass}`}
            >
              <Save className="h-3.5 w-3.5" />
              Save My Profile
            </button>
          </div>
        </form>
      </div>

      {/* Computing Evidence Portfolio & Special Studio Badges */}
      <section className="studio-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h2 className="font-display text-base font-extrabold text-slate-900">
              My Computing Evidence Portfolio ({liveStudent.profile?.evidencePortfolio?.length ?? 0}{' '}
              Saved {(liveStudent.profile?.evidencePortfolio?.length ?? 0) === 1 ? 'Creation' : 'Creations'})
            </h2>
            <p className="text-xs text-slate-500">
              Save Digital Sadu patterns, 8×8 Binary Pixel Art, and Cyber-Safety badges from Creative Studio to showcase your work!
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold">
            {liveStudent.profile?.cyberSafetyAmbassadorEarned && (
              <span className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-emerald-900">
                Online Safety Ambassador
              </span>
            )}
            {liveStudent.profile?.binaryLabMastered && (
              <span className="rounded-lg border border-blue-300 bg-strand-systems-tint px-2.5 py-1 text-strand-systems-deep">
                Binary &amp; Logic Master
              </span>
            )}
          </div>
        </div>

        {(liveStudent.profile?.evidencePortfolio?.length ?? 0) === 0 ? (
          <div className="house-placeholder-empty px-4 py-6 text-center text-xs font-medium text-ink-secondary">
            No portfolio snapshots yet — visit <strong>Creative Studio</strong> to weave a Sadu banner, decode 8×8 Binary Pixel Art, or complete the Cyber Escape Room!
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(liveStudent.profile?.evidencePortfolio ?? []).map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
              >
                {item.dataUrl && (
                  <div className="overflow-hidden rounded-lg border border-slate-200 bg-white p-1.5 flex items-center justify-center max-h-28">
                    <img
                      src={item.dataUrl}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className="max-h-24 w-auto object-contain"
                    />
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-900 truncate">{item.title}</span>
                  <span className="font-mono text-xs text-slate-500 shrink-0">
                    {item.savedAt.slice(0, 10)}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-snug">{item.summary}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
