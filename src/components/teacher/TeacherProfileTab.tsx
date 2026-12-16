import {
  Building2,
  Check,
  Clock,
  Edit3,
  Mail,
  MapPin,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Student, StudentProfile, TeacherProfile, YearGroup } from '../../types/afl';
import { computePupilAwardsProfile } from '../../utils/awardsAndLabHelpers';
import {
  createDefaultTeacherProfile,
  PROFILE_LIMITS,
  PUPIL_HOUSE_OPTIONS,
  PUPIL_TOOL_OPTIONS,
  PUPIL_TOPIC_OPTIONS,
  sanitiseStudentProfile,
  sanitiseTeacherProfile,
} from '../../utils/profileHelpers';
import { AvatarPhotoPicker } from '../shared/AvatarPhotoPicker';
import { ProfileAvatar } from '../shared/ProfileAvatar';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';

type ProfileSection = 'teacher' | 'pupils';

const YEAR_FILTERS: Array<'All' | YearGroup> = ['All', 'Year 3', 'Year 4', 'Year 5', 'Year 6'];

export function TeacherProfileTab() {
  const db = useAfLDatabase();
  const [section, setSection] = useState<ProfileSection>('teacher');

  const storedTeacher = useMemo(
    () => sanitiseTeacherProfile(db.settings.teacherProfile),
    [db.settings.teacherProfile]
  );

  const [draft, setDraft] = useState<TeacherProfile>(storedTeacher);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setDraft(storedTeacher);
  }, [storedTeacher]);

  // Pupil Directory filters & edit drawer
  const [yearFilter, setYearFilter] = useState<'All' | YearGroup>('All');
  const [classFilter, setClassFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyCustomised, setOnlyCustomised] = useState(false);
  const [editingStudentCode, setEditingStudentCode] = useState<string | null>(null);
  const [pupilDraft, setPupilDraft] = useState<StudentProfile>({});
  const [pupilSavedMsg, setPupilSavedMsg] = useState<string | null>(null);

  useLockBodyScroll(Boolean(editingStudentCode));

  const activeStudents = useMemo(
    () => db.students.filter((s) => s.active),
    [db.students]
  );

  const classesInYear = useMemo(() => {
    const filtered =
      yearFilter === 'All'
        ? activeStudents
        : activeStudents.filter((s) => s.yearGroup === yearFilter);
    return Array.from(new Set(filtered.map((s) => s.className))).sort();
  }, [activeStudents, yearFilter]);

  useEffect(() => {
    if (classFilter !== 'All' && !classesInYear.includes(classFilter)) {
      setClassFilter('All');
    }
  }, [classesInYear, classFilter]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeStudents
      .filter((s) => (yearFilter === 'All' ? true : s.yearGroup === yearFilter))
      .filter((s) => (classFilter === 'All' ? true : s.className === classFilter))
      .filter((s) => {
        if (!onlyCustomised) return true;
        const p = s.profile;
        return Boolean(
          p &&
            (p.avatarDataUrl ||
              p.avatarPresetId ||
              p.preferredName ||
              p.houseTeam ||
              p.favouriteTopic ||
              p.codingGoal ||
              p.aboutMe)
        );
      })
      .filter((s) => {
        if (!q) return true;
        return (
          s.displayName.toLowerCase().includes(q) ||
          s.code.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q) ||
          (s.profile?.preferredName ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.className.localeCompare(b.className) || a.displayName.localeCompare(b.displayName));
  }, [activeStudents, yearFilter, classFilter, onlyCustomised, searchQuery]);

  const editingStudent: Student | null = useMemo(
    () => db.students.find((s) => s.code === editingStudentCode) ?? null,
    [db.students, editingStudentCode]
  );

  const totalClasses = useMemo(
    () => new Set(activeStudents.map((s) => s.className)).size,
    [activeStudents]
  );

  const customisedPupilCount = useMemo(
    () =>
      activeStudents.filter((s) => {
        const p = s.profile;
        return Boolean(
          p &&
            (p.avatarDataUrl ||
              p.avatarPresetId ||
              p.preferredName ||
              p.houseTeam ||
              p.favouriteTopic ||
              p.codingGoal ||
              p.aboutMe)
        );
      }).length,
    [activeStudents]
  );

  const handleSaveTeacher = (e: FormEvent) => {
    e.preventDefault();
    const saved = dataService.updateTeacherProfile(draft);
    setDraft(saved);
    setSavedNotice('Teacher profile saved and synced.');
    window.setTimeout(() => setSavedNotice(null), 3000);
  };

  const handleResetTeacher = () => {
    const defaults = createDefaultTeacherProfile();
    const saved = dataService.updateTeacherProfile(defaults);
    setDraft(saved);
    setSavedNotice('Restored default school teacher profile.');
    window.setTimeout(() => setSavedNotice(null), 3000);
  };

  const openPupilEditor = (student: Student) => {
    setEditingStudentCode(student.code);
    setPupilDraft(sanitiseStudentProfile(student.profile));
    setPupilSavedMsg(null);
  };

  const handleSavePupilProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    dataService.updateStudentProfile(editingStudent.code, pupilDraft);
    setPupilSavedMsg(`Saved profile for ${editingStudent.displayName}.`);
    window.setTimeout(() => setPupilSavedMsg(null), 2600);
  };

  const handleClearPupilPhoto = (student: Student) => {
    dataService.updateStudentProfile(student.code, { avatarDataUrl: '' });
    if (editingStudentCode === student.code) {
      setPupilDraft((prev) => ({ ...prev, avatarDataUrl: '' }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Section Header & Segmented Switch */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-indigo-800">
            Teacher &amp; Pupil Profiles · {draft.schoolName}
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-extrabold tracking-tight text-slate-900">
            {section === 'teacher' ? 'My Teacher Profile' : 'Student Profiles Directory'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {section === 'teacher'
              ? 'Add your portrait and classroom details shown to pupils across MyComputing.'
              : 'Browse, update, or moderate pupil photos and profile details across all 21 classes.'}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setSection('teacher')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
              section === 'teacher'
                ? 'bg-indigo-800 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            My Teacher Profile
          </button>
          <button
            type="button"
            onClick={() => setSection('pupils')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
              section === 'pupils'
                ? 'bg-indigo-800 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Student Profiles ({customisedPupilCount}/{activeStudents.length})
          </button>
        </div>
      </div>

      {/* ======================== SECTION A: TEACHER PROFILE ======================== */}
      {section === 'teacher' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left Column: Live Teacher ID Card Preview */}
          <aside className="lg:col-span-4 studio-card p-6 space-y-5 lg:sticky lg:top-24">
            <div className="flex items-center gap-4">
              <ProfileAvatar
                name={draft.displayName}
                avatarDataUrl={draft.avatarDataUrl}
                avatarPresetId={draft.avatarPresetId}
                size="lg"
              />
              <div className="min-w-0">
                <h2 className="font-editorial text-xl font-semibold italic text-[#111827] truncate">
                  {draft.displayName || SCHOOL_INFO.teacherName}
                </h2>
                <p className="text-xs font-semibold text-[#2554D4]">
                  {draft.roleTitle || 'Computing Teacher'}
                </p>
                <p className="mt-0.5 text-xs text-[#475467] whitespace-nowrap">{draft.schoolName}</p>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-slate-200/80 pt-4 text-xs text-slate-700">
              <div className="flex items-center gap-2.5">
                <Building2 className="h-4 w-4 shrink-0 text-slate-400" />
                <span>{draft.schoolName}</span>
              </div>
              {draft.roomNumber && (
                <div className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>{draft.roomNumber}</span>
                </div>
              )}
              {draft.officeHours && (
                <div className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>{draft.officeHours}</span>
                </div>
              )}
              {draft.email && (
                <div className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-slate-400" />
                  <span className="truncate">{draft.email}</span>
                </div>
              )}
            </div>

            {draft.bio && (
              <div className="border-t border-slate-200/80 pt-4">
                <p className="text-xs font-semibold text-slate-500">About</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-700">{draft.bio}</p>
              </div>
            )}

            {draft.welcomeMessage && (
              <div className="border-t border-slate-200/80 pt-4">
                <p className="text-xs font-semibold text-indigo-800">Shown on Pupil Profiles</p>
                <p className="mt-1 text-xs italic leading-relaxed text-slate-700">
                  “{draft.welcomeMessage}”
                </p>
              </div>
            )}

            {/* Quiet Department Summary Metrics */}
            <div className="grid grid-cols-3 gap-2 border-t border-slate-200/80 pt-4 text-center tabular-nums">
              <div>
                <div className="font-mono text-base font-bold text-slate-900">
                  {activeStudents.length}
                </div>
                <div className="text-[11px] text-slate-500">Active Pupils</div>
              </div>
              <div>
                <div className="font-mono text-base font-bold text-slate-900">{totalClasses}</div>
                <div className="text-[11px] text-slate-500">Classes</div>
              </div>
              <div>
                <div className="font-mono text-base font-bold text-slate-900">25</div>
                <div className="text-[11px] text-slate-500">Lab PCs</div>
              </div>
            </div>
          </aside>

          {/* Right Column: Editable Teacher Form */}
          <form onSubmit={handleSaveTeacher} className="lg:col-span-8 studio-card p-6 space-y-6">
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900">
                Profile Picture
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Your photo appears in the Teacher Command Centre and in your welcome card on every pupil’s profile.
              </p>
              <div className="mt-4">
                <AvatarPhotoPicker
                  name={draft.displayName}
                  avatarDataUrl={draft.avatarDataUrl}
                  avatarPresetId={draft.avatarPresetId}
                  onChange={({ avatarDataUrl, avatarPresetId }) =>
                    setDraft((prev) => ({ ...prev, avatarDataUrl, avatarPresetId }))
                  }
                />
              </div>
            </div>

            <div className="border-t border-slate-200/80 pt-6 space-y-4">
              <h2 className="font-display text-base font-extrabold text-slate-900">
                Basic Details
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="teacher-display-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Full Name *
                  </label>
                  <input
                    id="teacher-display-name"
                    type="text"
                    required
                    maxLength={PROFILE_LIMITS.teacherDisplayName}
                    value={draft.displayName}
                    onChange={(e) => setDraft((prev) => ({ ...prev, displayName: e.target.value }))}
                    className="studio-input w-full text-sm"
                    placeholder="e.g. Mr. Mohammed Omar"
                  />
                </div>

                <div>
                  <label
                    htmlFor="teacher-role-title"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Role / Job Title
                  </label>
                  <input
                    id="teacher-role-title"
                    type="text"
                    maxLength={PROFILE_LIMITS.teacherRoleTitle}
                    value={draft.roleTitle}
                    onChange={(e) => setDraft((prev) => ({ ...prev, roleTitle: e.target.value }))}
                    className="studio-input w-full text-sm"
                    placeholder="e.g. Computing Teacher"
                  />
                </div>

                <div>
                  <label
                    htmlFor="teacher-school-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    School / Campus *
                  </label>
                  <input
                    id="teacher-school-name"
                    type="text"
                    required
                    maxLength={PROFILE_LIMITS.teacherSchoolName}
                    value={draft.schoolName}
                    onChange={(e) => setDraft((prev) => ({ ...prev, schoolName: e.target.value }))}
                    className="studio-input w-full text-sm"
                    placeholder="Newton International School West Bay"
                  />
                </div>

                <div>
                  <label
                    htmlFor="teacher-email"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    School Email (optional)
                  </label>
                  <input
                    id="teacher-email"
                    type="email"
                    maxLength={PROFILE_LIMITS.teacherEmail}
                    value={draft.email}
                    onChange={(e) => setDraft((prev) => ({ ...prev, email: e.target.value }))}
                    className="studio-input w-full text-sm"
                    placeholder="m.omar@newtonschool.qa"
                  />
                </div>

                <div>
                  <label
                    htmlFor="teacher-room"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Classroom / Lab Room
                  </label>
                  <input
                    id="teacher-room"
                    type="text"
                    maxLength={PROFILE_LIMITS.teacherRoomNumber}
                    value={draft.roomNumber}
                    onChange={(e) => setDraft((prev) => ({ ...prev, roomNumber: e.target.value }))}
                    className="studio-input w-full text-sm"
                    placeholder="Computing Lab (25 PCs)"
                  />
                </div>

                <div>
                  <label
                    htmlFor="teacher-hours"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Teaching / Contact Hours
                  </label>
                  <input
                    id="teacher-hours"
                    type="text"
                    maxLength={PROFILE_LIMITS.teacherOfficeHours}
                    value={draft.officeHours}
                    onChange={(e) => setDraft((prev) => ({ ...prev, officeHours: e.target.value }))}
                    className="studio-input w-full text-sm"
                    placeholder="Sun–Thu · 07:30–14:30"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="teacher-bio" className="text-xs font-semibold text-slate-700">
                    Short Bio / Subject Focus
                  </label>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {draft.bio.length}/{PROFILE_LIMITS.teacherBio}
                  </span>
                </div>
                <textarea
                  id="teacher-bio"
                  rows={3}
                  maxLength={PROFILE_LIMITS.teacherBio}
                  value={draft.bio}
                  onChange={(e) => setDraft((prev) => ({ ...prev, bio: e.target.value }))}
                  className="studio-input w-full text-sm resize-y"
                  placeholder="Share a brief overview of your teaching focus and Computing goals..."
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="teacher-welcome" className="text-xs font-semibold text-slate-700">
                    Welcome Message for Pupils
                  </label>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {draft.welcomeMessage.length}/{PROFILE_LIMITS.teacherWelcomeMessage}
                  </span>
                </div>
                <textarea
                  id="teacher-welcome"
                  rows={2}
                  maxLength={PROFILE_LIMITS.teacherWelcomeMessage}
                  value={draft.welcomeMessage}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, welcomeMessage: e.target.value }))
                  }
                  className="studio-input w-full text-sm resize-y"
                  placeholder="Friendly encouragement displayed on your pupils’ Profile page..."
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-5">
              <button
                type="button"
                onClick={handleResetTeacher}
                className="studio-btn-secondary text-xs px-3.5 py-2 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Defaults
              </button>

              <div className="flex items-center gap-3">
                {savedNotice && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <Check className="h-3.5 w-3.5" />
                    {savedNotice}
                  </span>
                )}
                <button type="submit" className="studio-btn-primary text-xs px-5 py-2.5 whitespace-nowrap">
                  <Save className="h-3.5 w-3.5" />
                  Save Teacher Profile
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ======================== SECTION B: PUPIL PROFILES DIRECTORY ======================== */}
      {section === 'pupils' && (
        <div className="space-y-5">
          {/* Filters Toolbar */}
          <div className="studio-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {YEAR_FILTERS.map((yg) => (
                  <button
                    key={yg}
                    type="button"
                    onClick={() => setYearFilter(yg)}
                    className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                      yearFilter === yg
                        ? 'bg-white text-indigo-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {yg}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filter by class"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="studio-input py-1.5 px-3 text-xs font-semibold"
              >
                <option value="All">All Classes</option>
                {classesInYear.map((cls) => (
                  <option key={cls} value={cls}>
                    Class {cls}
                  </option>
                ))}
              </select>

              <label className="inline-flex items-center gap-2 pl-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyCustomised}
                  onChange={(e) => setOnlyCustomised(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-700 focus:ring-indigo-500"
                />
                <span>Updated profiles only</span>
              </label>
            </div>

            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pupil name or code..."
                className="studio-input w-full pl-8 py-1.5 text-xs"
              />
            </div>
          </div>

          {/* Directory Table */}
          <div className="studio-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 text-xs text-slate-600">
              <span className="font-semibold text-slate-900 tabular-nums">
                Showing {filteredStudents.length} of {activeStudents.length} active pupils
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Safeguarding control: edit any pupil’s details or clear uploaded photos anytime
              </span>
            </div>

            {filteredStudents.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700">No pupils match this filter.</p>
                <p className="text-xs text-slate-500">
                  Clear your search or untick “Updated profiles only” to view the full class roster.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Pupil</th>
                      <th className="px-4 py-3">Class &amp; Code</th>
                      <th className="px-4 py-3">Class Points</th>
                      <th className="px-4 py-3">House &amp; Interests</th>
                      <th className="px-4 py-3">Term Goal</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredStudents.slice(0, 120).map((student) => {
                      const p = student.profile;
                      const awards = computePupilAwardsProfile(db, student);
                      return (
                        <tr key={student.code} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <ProfileAvatar
                                name={p?.preferredName || student.displayName}
                                avatarDataUrl={p?.avatarDataUrl}
                                avatarPresetId={p?.avatarPresetId}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 truncate">
                                  {student.displayName}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {p?.preferredName ? `Prefers “${p.preferredName}” · ` : ''}
                                  Lv {awards.rank.level} {awards.rank.title}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-700">
                            <div className="font-semibold">{student.className}</div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {student.code} · {student.yearGroup}
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-xs font-extrabold text-amber-800 tabular-nums">
                              <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-600" />
                              {p?.classroomPoints ?? 0}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-xs font-extrabold text-amber-800 tabular-nums">
                              <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-600" />
                              {p?.classroomPoints ?? 0}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            <div>
                              {p?.houseTeam ? (
                                <span className="font-semibold text-slate-800">{p.houseTeam}</span>
                              ) : (
                                <span className="text-slate-400">No house set</span>
                              )}
                              {p?.favouriteTopic && (
                                <>
                                  <span className="mx-1.5 text-slate-300">·</span>
                                  <span>{p.favouriteTopic}</span>
                                </>
                              )}
                            </div>
                            {p?.favouriteTool && (
                              <div className="text-[11px] text-slate-500">
                                Favourite tool: {p.favouriteTool}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 max-w-[220px] text-xs text-slate-600">
                            {p?.codingGoal ? (
                              <span className="line-clamp-2">{p.codingGoal}</span>
                            ) : (
                              <span className="text-slate-400">Not added yet</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openPupilEditor(student)}
                                className="studio-btn-secondary text-xs px-3 py-1.5"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              {p?.avatarDataUrl && (
                                <button
                                  type="button"
                                  onClick={() => handleClearPupilPhoto(student)}
                                  title="Clear uploaded photo"
                                  className="studio-btn-secondary text-xs px-2.5 py-1.5 text-rose-700 hover:border-rose-300 hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {filteredStudents.length > 120 && (
              <div className="border-t border-slate-200 bg-slate-50 px-5 py-2.5 text-xs text-slate-500">
                Showing the first 120 matching pupils. Use the Year Group, Class, or Search filter above to narrow down.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Teacher Modal for Editing a Pupil's Profile */}
      {editingStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-2 sm:p-4 backdrop-blur-xs"
          onClick={() => setEditingStudentCode(null)}
        >
          <div
            className="studio-card flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 px-4 sm:px-6 py-3.5">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-indigo-800 truncate">
                  Class {editingStudent.className} · {editingStudent.yearGroup} · {editingStudent.code}
                </p>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 truncate">
                  Edit Pupil — {editingStudent.displayName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudentCode(null)}
                aria-label="Close pupil profile editor"
                className="studio-btn-secondary p-1.5 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSavePupilProfile}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 space-y-4"
            >
              <AvatarPhotoPicker
                compact
                name={pupilDraft.preferredName || editingStudent.displayName}
                avatarDataUrl={pupilDraft.avatarDataUrl}
                avatarPresetId={pupilDraft.avatarPresetId}
                onChange={({ avatarDataUrl, avatarPresetId }) =>
                  setPupilDraft((prev) => ({ ...prev, avatarDataUrl, avatarPresetId }))
                }
                helperNote="Upload a school portrait for this pupil or select an illustrated computing avatar."
              />

              <div className="grid grid-cols-1 gap-4 border-t border-slate-200/80 pt-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Preferred Name
                  </label>
                  <input
                    type="text"
                    maxLength={PROFILE_LIMITS.studentPreferredName}
                    value={pupilDraft.preferredName ?? ''}
                    onChange={(e) =>
                      setPupilDraft((prev) => ({ ...prev, preferredName: e.target.value }))
                    }
                    className="studio-input w-full text-sm"
                    placeholder="Optional preferred first name"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Saved Classroom Points
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={99999}
                    value={pupilDraft.classroomPoints ?? 0}
                    onChange={(e) =>
                      setPupilDraft((prev) => ({
                        ...prev,
                        classroomPoints: Math.max(0, Number.parseInt(e.target.value || '0', 10) || 0),
                      }))
                    }
                    className="studio-input w-full text-sm font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Saved Classroom Points
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={99999}
                    value={pupilDraft.classroomPoints ?? 0}
                    onChange={(e) =>
                      setPupilDraft((prev) => ({
                        ...prev,
                        classroomPoints: Math.max(0, Number.parseInt(e.target.value || '0', 10) || 0),
                      }))
                    }
                    className="studio-input w-full text-sm font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    School House / Team
                  </label>
                  <select
                    value={pupilDraft.houseTeam ?? ''}
                    onChange={(e) =>
                      setPupilDraft((prev) => ({ ...prev, houseTeam: e.target.value }))
                    }
                    className="studio-input w-full text-sm"
                  >
                    <option value="">Not assigned</option>
                    {PUPIL_HOUSE_OPTIONS.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Favourite Computing Topic
                  </label>
                  <select
                    value={pupilDraft.favouriteTopic ?? ''}
                    onChange={(e) =>
                      setPupilDraft((prev) => ({ ...prev, favouriteTopic: e.target.value }))
                    }
                    className="studio-input w-full text-sm"
                  >
                    <option value="">Choose a topic</option>
                    {PUPIL_TOPIC_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Favourite Software Tool
                  </label>
                  <select
                    value={pupilDraft.favouriteTool ?? ''}
                    onChange={(e) =>
                      setPupilDraft((prev) => ({ ...prev, favouriteTool: e.target.value }))
                    }
                    className="studio-input w-full text-sm"
                  >
                    <option value="">Choose a tool</option>
                    {PUPIL_TOOL_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Computing Goal
                </label>
                <input
                  type="text"
                  maxLength={PROFILE_LIMITS.studentCodingGoal}
                  value={pupilDraft.codingGoal ?? ''}
                  onChange={(e) =>
                    setPupilDraft((prev) => ({ ...prev, codingGoal: e.target.value }))
                  }
                  className="studio-input w-full text-sm"
                  placeholder="e.g. Build my own Scratch maze game with variables"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  About Me
                </label>
                <textarea
                  rows={2}
                  maxLength={PROFILE_LIMITS.studentAboutMe}
                  value={pupilDraft.aboutMe ?? ''}
                  onChange={(e) =>
                    setPupilDraft((prev) => ({ ...prev, aboutMe: e.target.value }))
                  }
                  className="studio-input w-full text-sm resize-y"
                  placeholder="Short school-friendly note about hobbies or projects..."
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingStudentCode(null)}
                  className="studio-btn-secondary text-xs px-4 py-2"
                >
                  Close
                </button>
                <div className="flex items-center gap-3">
                  {pupilSavedMsg && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <Check className="h-3.5 w-3.5" />
                      {pupilSavedMsg}
                    </span>
                  )}
                  <button type="submit" className="studio-btn-primary text-xs px-5 py-2">
                    <Save className="h-3.5 w-3.5" />
                    Save Pupil Profile
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
