import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import {
  Archive,
  ArrowRightLeft,
  CheckCircle2,
  Download,
  GraduationCap,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { SchoolHouseId, Student, YearGroup } from '../../types/afl';
import {
  buildDefaultClassPromotionRules,
  computeRosterSyncLeavers,
  parseStudentTransferCsv,
  type ClassPromotionRule,
} from '../../utils/classroomGovernance';
import { PrismSelect } from '../shared/PrismSelect';

const YEARS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
const HOUSES: SchoolHouseId[] = ['Bell', 'Wright', 'Edison', 'Curie'];

type OpsSubView = 'roster' | 'promotion' | 'csv';

interface StudentOperationsPanelProps {
  onOpenStudentProfile: (studentCode: string) => void;
  isAdmin?: boolean;
  assignedClasses?: string[];
}

export function StudentOperationsPanel({
  onOpenStudentProfile,
  isAdmin = true,
  assignedClasses = [],
}: StudentOperationsPanelProps) {
  const db = useAfLDatabase();
  const [view, setView] = useState<OpsSubView>('roster');
  const [toast, setToast] = useState<string | null>(null);

  // Roster filter & selection
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active');
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [bulkTargetClass, setBulkTargetClass] = useState('');
  const [bulkTargetYear, setBulkTargetYear] = useState<YearGroup>('Year 4');

  // Add Student Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newFirst, setNewFirst] = useState('');
  const [newLast, setNewLast] = useState('');
  const [newYear, setNewYear] = useState<YearGroup>('Year 3');
  const [newClass, setNewClass] = useState('3A');
  const [newHouse, setNewHouse] = useState<SchoolHouseId>('Bell');
  const [newCustomCode, setNewCustomCode] = useState('');

  // Inline delete confirmation
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);

  // Inline single transfer target
  const [transferTargetStudent, setTransferTargetStudent] = useState<Student | null>(null);
  const [singleTargetClass, setSingleTargetClass] = useState('');
  const [singleTargetYear, setSingleTargetYear] = useState<YearGroup>('Year 4');

  // Whole-class promotion rules
  const defaultPromotionRules = useMemo(
    () => buildDefaultClassPromotionRules(db.students),
    [db.students]
  );
  const [promotionEdits, setPromotionEdits] = useState<
    Record<string, { targetClassName: string; targetYearGroup: YearGroup | 'Archive'; included: boolean }>
  >({});

  // Bulk CSV / SIMS Roster Sync state
  const [csvText, setCsvText] = useState('');
  const [archiveDetectedLeavers, setArchiveDetectedLeavers] = useState(false);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 4000);
  };

  const allClasses = useMemo(() => {
    const set = new Set<string>();
    db.classStates.forEach((c) => set.add(c.className));
    getVisibleSchoolStudents(db.students).forEach((s) => set.add(s.className));
    return Array.from(set).sort();
  }, [db.classStates, db.students]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return getVisibleSchoolStudents(db.students, { includeInactive: true })
      .filter((s) => {
        if (!isAdmin && assignedClasses.length > 0 && !assignedClasses.includes(s.className)) return false;
        if (statusFilter === 'active' && !s.active) return false;
        if (statusFilter === 'archived' && s.active) return false;
        if (classFilter !== 'ALL' && s.className !== classFilter) return false;
        if (!q) return true;
        return (
          s.displayName.toLowerCase().includes(q) ||
          s.code.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.className.localeCompare(b.className) || a.displayName.localeCompare(b.displayName));
  }, [db.students, search, classFilter, statusFilter]);

  const effectivePromotionRules = useMemo(() => {
    return defaultPromotionRules.map((rule) => {
      const edit = promotionEdits[rule.sourceClassName];
      return {
        ...rule,
        targetClassName: edit?.targetClassName ?? rule.targetClassName,
        targetYearGroup: edit?.targetYearGroup ?? rule.targetYearGroup,
        included: edit?.included ?? true,
      };
    });
  }, [defaultPromotionRules, promotionEdits]);

  const csvParsed = useMemo(() => {
    if (!csvText.trim()) return { rows: [], errors: [], potentialLeavers: [] as Student[] };
    const parsed = parseStudentTransferCsv(csvText, db.students);
    const potentialLeavers =
      parsed.errors.length === 0 ? computeRosterSyncLeavers(parsed.rows, db.students) : [];
    return { ...parsed, potentialLeavers };
  }, [csvText, db.students]);

  const handleToggleSelect = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleSelectAllVisible = () => {
    const visibleCodes = filteredStudents.map((s) => s.code);
    const allSelected = visibleCodes.length > 0 && visibleCodes.every((c) => selectedCodes.includes(c));
    if (allSelected) {
      setSelectedCodes((prev) => prev.filter((c) => !visibleCodes.includes(c)));
    } else {
      setSelectedCodes((prev) => Array.from(new Set([...prev, ...visibleCodes])));
    }
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFirst.trim() || !newClass.trim()) return;
    const created = dataService.bulkAddStudents([
      {
        firstName: newFirst.trim(),
        lastName: newLast.trim(),
        className: newClass.trim().toUpperCase(),
        yearGroup: newYear,
        customCode: newCustomCode.trim() || undefined,
      },
    ]);
    if (created[0]) {
      dataService.updateStudentProfile(created[0].code, { houseTeam: newHouse });
      flash(
        `Added ${created[0].displayName} (${created[0].className}) — Passcode: ${created[0].code}`
      );
      setNewFirst('');
      setNewLast('');
      setNewCustomCode('');
      setShowAddForm(false);
    }
  };

  const handleBulkTransfer = () => {
    const target = bulkTargetClass.trim().toUpperCase();
    if (!target || selectedCodes.length === 0) return;
    const moved = dataService.bulkTransferStudents(selectedCodes, target, bulkTargetYear);
    setSelectedCodes([]);
    setBulkTargetClass('');
    flash(`Transferred ${moved} student${moved === 1 ? '' : 's'} to ${target} (${bulkTargetYear}).`);
  };

  const handleBulkArchive = (active: boolean) => {
    if (selectedCodes.length === 0) return;
    const count = dataService.archiveStudents(selectedCodes, active);
    setSelectedCodes([]);
    flash(
      active
        ? `Restored ${count} student${count === 1 ? '' : 's'} to active roster.`
        : `Archived ${count} student${count === 1 ? '' : 's'} (history safely preserved).`
    );
  };

  const handleConfirmSingleTransfer = () => {
    if (!transferTargetStudent || !singleTargetClass.trim()) return;
    dataService.bulkTransferStudents(
      [transferTargetStudent.code],
      singleTargetClass.trim().toUpperCase(),
      singleTargetYear
    );
    flash(
      `Reallocated ${transferTargetStudent.displayName} to ${singleTargetClass.trim().toUpperCase()} (${singleTargetYear}).`
    );
    setTransferTargetStudent(null);
  };

  const handleExecutePromotion = () => {
    const activeRules: ClassPromotionRule[] = effectivePromotionRules
      .filter((r) => r.included)
      .map(({ sourceClassName, sourceYearGroup, studentCount, targetClassName, targetYearGroup }) => ({
        sourceClassName,
        sourceYearGroup,
        studentCount,
        targetClassName,
        targetYearGroup,
      }));
    if (activeRules.length === 0) return;
    const res = dataService.applyWholeClassPromotion(activeRules);
    setPromotionEdits({});
    flash(
      `Whole-class promotion complete: ${res.promotedCount} promoted, ${res.archivedCount} Year 6 pupils archived.`
    );
  };

  const handleExportCurrentCsv = () => {
    const safeCell = (v: string) => {
      const s = /^[=+\-@\t\r]/.test(v.trimStart()) ? `'${v}` : v;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const header = ['code', 'adNo', 'upn', 'firstName', 'lastName', 'className', 'yearGroup', 'houseTeam']
      .map(safeCell)
      .join(',');
    const lines = db.students
      .filter((s) => s.active)
      .sort((a, b) => a.className.localeCompare(b.className) || a.displayName.localeCompare(b.displayName))
      .map((s) => {
        const first = s.firstName ?? s.displayName.split(' ')[0] ?? '';
        const last = s.lastName ?? s.displayName.split(' ').slice(1).join(' ') ?? '';
        const house = s.profile?.houseTeam ?? '';
        return [s.code, s.admissionNumber ?? '', s.upn ?? '', first, last, s.className, s.yearGroup, house]
          .map(safeCell)
          .join(',');
      });
    const blob = new Blob([`\uFEFF${[header, ...lines].join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mycomputing-roster-transfer-template.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  const handleCsvFileUpload = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setCsvText(reader.result);
    };
    reader.readAsText(file);
  };

  const handleApplyCsv = () => {
    if (csvParsed.rows.length === 0 || csvParsed.errors.length > 0) return;
    const result = dataService.applyBulkStudentCsv(csvParsed.rows);
    let archivedLeavers = 0;
    if (archiveDetectedLeavers && csvParsed.potentialLeavers.length > 0) {
      archivedLeavers = dataService.archiveStudents(
        csvParsed.potentialLeavers.map((s) => s.code),
        false
      );
    }
    setCsvText('');
    setArchiveDetectedLeavers(false);
    flash(
      `SIMS/CSV sync applied: ${result.addedCount} added, ${result.transferredCount} transferred, ${result.updatedCount} updated${archivedLeavers > 0 ? `, ${archivedLeavers} leavers archived` : ''}.`
    );
  };

  return (
    <div className="space-y-4">
      {toast && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs sm:text-sm font-bold text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Organised Operation Switcher */}
      <div className="studio-card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h3 className="font-display text-base font-extrabold text-slate-900">
              Organised Student Management
            </h3>
            <p className="text-xs text-slate-600">
              Add new pupils, transfer between classes, archive/remove safely, run whole-class promotion, or upload a CSV sheet.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:inline-flex gap-1.5 w-full sm:w-auto">
            {(
              [
                { id: 'roster', label: 'Add, Reallocate & Archive', icon: Users },
                { id: 'promotion', label: 'Whole-Class Promotion', icon: GraduationCap },
                { id: 'csv', label: 'Bulk CSV Transfer', icon: Upload },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = view === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setView(tab.id)}
                  className={`inline-flex min-h-[40px] w-full sm:w-auto items-center justify-center sm:justify-start gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors ${
                    active
                      ? 'border-strand-systems bg-strand-systems text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* VIEW 1: ADD, REALLOCATE, ARCHIVE & REMOVE */}
        {view === 'roster' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                <label className="relative flex-1 min-w-[180px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input aria-label="text input"
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search student name, class, or code..."
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs sm:text-sm font-semibold text-slate-900 focus:border-strand-systems focus:outline-none"
                  />
                </label>
                <PrismSelect
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  aria-label="Filter by class"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-bold text-slate-800 focus:border-strand-systems focus:outline-none"
                >
                  <option value="ALL">All Classes</option>
                  {allClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      Class {cls}
                    </option>
                  ))}
                </PrismSelect>
                <PrismSelect
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'active' | 'archived' | 'all')}
                  aria-label="Filter by status"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-bold text-slate-800 focus:border-strand-systems focus:outline-none"
                >
                  <option value="active">Active Only</option>
                  <option value="archived">Archived Only</option>
                  <option value="all">All Records</option>
                </PrismSelect>
              </div>

              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="studio-btn-primary h-10 px-4 text-xs"
              >
                <UserPlus className="h-4 w-4 shrink-0" />
                <span>{showAddForm ? 'Close Form' : 'Add New Student'}</span>
              </button>
            </div>

            {showAddForm && (
              <form
                onSubmit={handleAddStudent}
                className="rounded-xl border border-strand-systems/30 bg-blue-50/50 p-4 space-y-3"
              >
                <div className="font-display text-sm font-extrabold text-strand-systems-deep">
                  Enrol New KS2 Student (Auto-generates typo-proof login code)
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                  <input aria-label="text input"
                    type="text"
                    required
                    value={newFirst}
                    onChange={(e) => setNewFirst(e.target.value)}
                    placeholder="First name *"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                  />
                  <input aria-label="text input"
                    type="text"
                    value={newLast}
                    onChange={(e) => setNewLast(e.target.value)}
                    placeholder="Last name / initial"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                  />
                  <PrismSelect
                    value={newYear}
                    onChange={(e) => {
                      const yg = e.target.value as YearGroup;
                      setNewYear(yg);
                      const num = yg.replace('Year ', '');
                      if (/^[3-6][A-Z]?$/i.test(newClass)) {
                        setNewClass(`${num}${newClass.slice(1) || 'A'}`);
                      }
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800"
                  >
                    {YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </PrismSelect>
                  <input aria-label="text input"
                    type="text"
                    required
                    value={newClass}
                    onChange={(e) => setNewClass(e.target.value.toUpperCase())}
                    placeholder="Class (e.g. 4B) *"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold uppercase text-slate-900"
                  />
                  <PrismSelect
                    value={newHouse}
                    onChange={(e) => setNewHouse(e.target.value as SchoolHouseId)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800"
                  >
                    {HOUSES.map((h) => (
                      <option key={h} value={h}>
                        House {h}
                      </option>
                    ))}
                  </PrismSelect>
                  <input aria-label="text input"
                    type="text"
                    value={newCustomCode}
                    onChange={(e) => setNewCustomCode(e.target.value.toUpperCase())}
                    placeholder="Optional code"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs font-bold uppercase text-slate-900"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="studio-btn-secondary px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="studio-btn-primary px-4 py-1.5 text-xs">
                    Save &amp; Generate Passcode
                  </button>
                </div>
              </form>
            )}

            {/* Bulk Action Bar */}
            {selectedCodes.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-strand-systems bg-strand-systems/5 px-4 py-3">
                <span className="text-xs font-extrabold text-strand-systems-deep">
                  {selectedCodes.length} student{selectedCodes.length === 1 ? '' : 's'} selected
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <PrismSelect
                    value={bulkTargetYear}
                    onChange={(e) => setBulkTargetYear(e.target.value as YearGroup)}
                    aria-label="Target year group for bulk transfer"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                  >
                    {YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </PrismSelect>
                  <input aria-label="text input"
                    type="text"
                    value={bulkTargetClass}
                    onChange={(e) => setBulkTargetClass(e.target.value.toUpperCase())}
                    placeholder="Target class (e.g. 5C)"
                    className="w-36 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold uppercase"
                  />
                  <button
                    type="button"
                    disabled={!bulkTargetClass.trim()}
                    onClick={handleBulkTransfer}
                    className="studio-btn-primary px-3 py-1.5 text-xs disabled:opacity-40"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    Transfer Selected
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkArchive(false)}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Archive
                  </button>
                  {statusFilter !== 'active' && (
                    <button
                      type="button"
                      onClick={() => handleBulkArchive(true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restore
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Single Reallocation Bar */}
            {transferTargetStudent && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-300 bg-strand-systems-tint px-4 py-3">
                <div className="text-xs font-bold text-strand-systems-deep">
                  Reallocating <span className="font-extrabold">{transferTargetStudent.displayName}</span> (currently {transferTargetStudent.className})
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <PrismSelect
                    value={singleTargetYear}
                    onChange={(e) => setSingleTargetYear(e.target.value as YearGroup)}
                    className="rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                  >
                    {YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </PrismSelect>
                  <input aria-label="text input"
                    type="text"
                    value={singleTargetClass}
                    onChange={(e) => setSingleTargetClass(e.target.value.toUpperCase())}
                    placeholder="New class (e.g. 4D)"
                    className="w-32 rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 text-xs font-bold uppercase"
                  />
                  <button
                    type="button"
                    onClick={handleConfirmSingleTransfer}
                    className="studio-btn-primary px-3 py-1.5 text-xs"
                  >
                    Confirm Transfer
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransferTargetStudent(null)}
                    className="studio-btn-secondary px-2.5 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Mobile Card List (Clean, touch-friendly layout at 375px portrait) */}
            <div className="sm:hidden space-y-2.5">
              {filteredStudents.length > 0 && (
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700">
                  <input
                    type="checkbox"
                    aria-label="Select all visible students"
                    checked={
                      filteredStudents.length > 0 &&
                      filteredStudents.every((s) => selectedCodes.includes(s.code))
                    }
                    onChange={handleSelectAllVisible}
                    className="h-4 w-4 rounded accent-strand-systems"
                  />
                  <span>Select all visible ({filteredStudents.length})</span>
                </label>
              )}
              {filteredStudents.slice(0, 80).map((student) => {
                const checked = selectedCodes.includes(student.code);
                const confirmingDel = confirmDeleteCode === student.code;
                return (
                  <div
                    key={student.code}
                    className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
                      checked ? 'border-strand-systems bg-blue-50/50' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          aria-label={`Select ${student.displayName}`}
                          checked={checked}
                          onChange={() => handleToggleSelect(student.code)}
                          className="mt-1 h-4 w-4 shrink-0 rounded accent-strand-systems"
                        />
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => onOpenStudentProfile(student.code)}
                            className="text-left text-sm font-extrabold text-slate-900 hover:text-strand-systems break-words"
                          >
                            {student.displayName}
                          </button>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-bold text-slate-700">
                              {student.className} · {student.yearGroup}
                            </span>
                            <span className="rounded-md bg-strand-systems-tint border border-blue-200 px-2 py-0.5 font-mono font-extrabold text-strand-systems-deep">
                              {student.code}
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 font-extrabold ${
                                student.active
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {student.active ? 'Active' : 'Archived'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenStudentProfile(student.code)}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 text-xs font-extrabold text-strand-systems-deep"
                      >
                        Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTransferTargetStudent(student);
                          setSingleTargetClass(student.className);
                          setSingleTargetYear(student.yearGroup);
                        }}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-slate-700"
                      >
                        <ArrowRightLeft className="h-3.5 w-3.5 shrink-0" />
                        <span>Move</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          dataService.toggleStudentActive(student.code, !student.active);
                          flash(
                            student.active
                              ? `Archived ${student.displayName} (records preserved).`
                              : `Restored ${student.displayName} to ${student.className}.`
                          );
                        }}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 text-xs font-bold text-amber-900"
                      >
                        {student.active ? (
                          <>
                            <Archive className="h-3.5 w-3.5 shrink-0" />
                            <span>Archive</span>
                          </>
                        ) : (
                          <>
                            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                            <span>Restore</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex justify-end">
                      {confirmingDel ? (
                        <button
                          type="button"
                          onClick={() => {
                            dataService.permanentlyDeleteStudent(student.code);
                            setConfirmDeleteCode(null);
                            flash(`Permanently removed ${student.displayName}.`);
                          }}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-strand-media bg-strand-media px-3 text-xs font-bold text-white"
                        >
                          Confirm Delete
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCode(student.code)}
                          aria-label={`Remove ${student.displayName}`}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-red-200 bg-strand-media-tint px-2.5 text-xs font-bold text-strand-media-deep"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              {filteredStudents.length === 0 && (
                <div className="house-placeholder-empty px-4 py-8 text-center text-xs font-semibold text-ink-secondary">
                  No students matched the current filters.
                </div>
              )}
            </div>

            <div className="hidden sm:block overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="bg-slate-50 text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="w-10 px-3 py-2.5">
                      <input
                        type="checkbox"
                        aria-label="Select all visible students"
                        checked={
                          filteredStudents.length > 0 &&
                          filteredStudents.every((s) => selectedCodes.includes(s.code))
                        }
                        onChange={handleSelectAllVisible}
                      />
                    </th>
                    <th className="px-3 py-2.5">Student</th>
                    <th className="px-3 py-2.5">Class &amp; Year</th>
                    <th className="px-3 py-2.5">Passcode</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Organised Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredStudents.slice(0, 80).map((student) => {
                    const checked = selectedCodes.includes(student.code);
                    const confirmingDel = confirmDeleteCode === student.code;
                    return (
                      <tr key={student.code} className={checked ? 'bg-blue-50/50' : 'hover:bg-slate-50/70'}>
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            aria-label={`Select ${student.displayName}`}
                            checked={checked}
                            onChange={() => handleToggleSelect(student.code)}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => onOpenStudentProfile(student.code)}
                            className="font-bold text-slate-900 hover:text-strand-systems text-left"
                          >
                            {student.displayName}
                          </button>
                          {student.profile?.houseTeam && (
                            <span className="ml-1.5 text-xs font-semibold text-slate-500">
                              · {student.profile.houseTeam}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 font-semibold text-slate-700">
                          {student.className} · {student.yearGroup}
                        </td>
                        <td className="px-3 py-2 font-mono font-bold text-strand-systems-deep">
                          {student.code}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`text-xs font-extrabold ${
                              student.active ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {student.active ? 'Active' : 'Archived'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setTransferTargetStudent(student);
                                setSingleTargetClass(student.className);
                                setSingleTargetYear(student.yearGroup);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-700 hover:border-strand-systems hover:text-strand-systems"
                            >
                              <ArrowRightLeft className="h-3 w-3" />
                              Reallocate
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                dataService.toggleStudentActive(student.code, !student.active);
                                flash(
                                  student.active
                                    ? `Archived ${student.displayName} (records preserved).`
                                    : `Restored ${student.displayName} to ${student.className}.`
                                );
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100"
                            >
                              {student.active ? (
                                <>
                                  <Archive className="h-3 w-3" />
                                  Archive
                                </>
                              ) : (
                                <>
                                  <RotateCcw className="h-3 w-3" />
                                  Restore
                                </>
                              )}
                            </button>
                            {confirmingDel ? (
                              <button
                                type="button"
                                onClick={() => {
                                  dataService.permanentlyDeleteStudent(student.code);
                                  setConfirmDeleteCode(null);
                                  flash(`Permanently removed ${student.displayName}.`);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-strand-media bg-strand-media px-2 py-1 text-xs font-bold text-white"
                              >
                                Confirm Delete
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCode(student.code)}
                                aria-label={`Remove ${student.displayName}`}
                                className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-strand-media-tint p-1 text-strand-media-deep hover:bg-strand-media-tint"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredStudents.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500 font-semibold">
                        No students matched the current filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {filteredStudents.length > 80 && (
              <p className="text-xs font-semibold text-slate-500">
                Showing first 80 of {filteredStudents.length} matching students. Filter by class or search to narrow down.
              </p>
            )}
          </div>
        )}

        {/* VIEW 2: WHOLE-CLASS PROMOTION WIZARD */}
        {view === 'promotion' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950">
              <strong className="font-extrabold">Safe Annual Class Promotion:</strong> Promotes each active class upward atomically (Year 3 → Year 4 → Year 5 → Year 6 → Graduate/Archive) without losing any passcodes, AfL records, or points. Uncheck any class to skip it.
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[580px] text-left text-xs">
                <thead className="bg-slate-50 text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="w-10 px-3 py-2.5">Run</th>
                    <th className="px-3 py-2.5">Current Class</th>
                    <th className="px-3 py-2.5">Pupils</th>
                    <th className="px-3 py-2.5">Next Year Group</th>
                    <th className="px-3 py-2.5">Target Class Name</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {effectivePromotionRules.map((rule) => (
                    <tr key={rule.sourceClassName}>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={rule.included}
                          onChange={(e) =>
                            setPromotionEdits((prev) => ({
                              ...prev,
                              [rule.sourceClassName]: {
                                targetClassName: rule.targetClassName,
                                targetYearGroup: rule.targetYearGroup,
                                included: e.target.checked,
                              },
                            }))
                          }
                        />
                      </td>
                      <td className="px-3 py-2 font-extrabold text-slate-900">
                        {rule.sourceClassName}{' '}
                        <span className="font-semibold text-slate-500">({rule.sourceYearGroup})</span>
                      </td>
                      <td className="px-3 py-2 font-mono font-bold text-strand-systems-deep">
                        {rule.studentCount}
                      </td>
                      <td className="px-3 py-2">
                        <PrismSelect
                          value={rule.targetYearGroup}
                          onChange={(e) =>
                            setPromotionEdits((prev) => ({
                              ...prev,
                              [rule.sourceClassName]: {
                                targetClassName: rule.targetClassName,
                                targetYearGroup: e.target.value as YearGroup | 'Archive',
                                included: rule.included,
                              },
                            }))
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold"
                        >
                          {YEARS.map((y) => (
                            <option key={y} value={y}>
                              {y}
                            </option>
                          ))}
                          <option value="Archive">Graduate / Archive (KS3)</option>
                        </PrismSelect>
                      </td>
                      <td className="px-3 py-2">
                        <input aria-label="text input"
                          type="text"
                          disabled={rule.targetYearGroup === 'Archive'}
                          value={rule.targetClassName}
                          onChange={(e) =>
                            setPromotionEdits((prev) => ({
                              ...prev,
                              [rule.sourceClassName]: {
                                targetClassName: e.target.value.toUpperCase(),
                                targetYearGroup: rule.targetYearGroup,
                                included: rule.included,
                              },
                            }))
                          }
                          className="w-40 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold uppercase disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-bold text-slate-600">
                Selected classes:{' '}
                {effectivePromotionRules.filter((r) => r.included).length} of{' '}
                {effectivePromotionRules.length}
              </span>
              <button
                type="button"
                onClick={handleExecutePromotion}
                className="studio-btn-primary px-4 py-2 text-xs"
              >
                <GraduationCap className="h-4 w-4" />
                Apply Whole-Class Promotion
              </button>
            </div>
          </div>
        )}

        {/* VIEW 3: BULK CSV IMPORT & TRANSFER */}
        {view === 'csv' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-xs text-slate-700 space-y-0.5">
                <p className="font-extrabold text-slate-900">
                  MIS / SIMS CSV Cohort Roster Sync &amp; Diff Preview
                </p>
                <p>
                  Auto-maps standard or SIMS headers (<code className="font-mono text-strand-systems-deep">code / UPN / Admission No</code>, <code className="font-mono">firstName / Forename</code>, <code className="font-mono">lastName / Surname</code>, <code className="font-mono">className / Reg Group</code>, <code className="font-mono">yearGroup / NC Year</code>, <code className="font-mono">house</code>) with dry-run diff preview before applying.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCurrentCsv}
                  className="studio-btn-secondary px-3 py-1.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Current Roster CSV
                </button>
                <label className="studio-btn-primary cursor-pointer px-3 py-1.5 text-xs">
                  <Upload className="h-3.5 w-3.5" />
                  Upload .CSV File
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="sr-only"
                    onChange={(e) => handleCsvFileUpload(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
            </div>

            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={`code,firstName,lastName,className,yearGroup,houseTeam\n,Layla,Hassan,4B,Year 4,Edison`}
              className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 focus:border-strand-systems focus:outline-none"
            />

            {csvParsed.errors.length > 0 && (
              <div className="rounded-xl border border-red-300 bg-strand-media-tint p-3 text-xs text-strand-media-deep space-y-1">
                <p className="font-extrabold">Please fix these CSV validation errors before applying:</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {csvParsed.errors.slice(0, 8).map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {csvParsed.rows.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700">
                  <span>
                    Dry-Run Preview: {csvParsed.rows.filter((r) => r.action === 'add').length} add ·{' '}
                    {csvParsed.rows.filter((r) => r.action === 'transfer').length} transfer ·{' '}
                    {csvParsed.rows.filter((r) => r.action === 'update').length} update ·{' '}
                    {csvParsed.rows.filter((r) => r.action === 'unchanged').length} unchanged
                  </span>
                  <button
                    type="button"
                    disabled={csvParsed.errors.length > 0}
                    onClick={handleApplyCsv}
                    className="studio-btn-primary px-4 py-2 text-xs disabled:opacity-40"
                  >
                    Apply{' '}
                    {csvParsed.rows.filter((r) => r.action !== 'unchanged').length +
                      (archiveDetectedLeavers ? csvParsed.potentialLeavers.length : 0)}{' '}
                    Verified Changes
                  </button>
                </div>

                {csvParsed.potentialLeavers.length > 0 && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-3 text-xs text-amber-950 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-extrabold">
                        Potential Leavers Diff ({csvParsed.potentialLeavers.length} active{' '}
                        {csvParsed.potentialLeavers.length === 1 ? 'pupil' : 'pupils'} in covered classes absent from this CSV):
                      </p>
                      <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={archiveDetectedLeavers}
                          onChange={(e) => setArchiveDetectedLeavers(e.target.checked)}
                          className="h-4 w-4 rounded border-amber-400"
                        />
                        <span>Archive these leavers on apply (preserves AfL history)</span>
                      </label>
                    </div>
                    <p className="text-xs text-amber-900">
                      {csvParsed.potentialLeavers
                        .slice(0, 12)
                        .map((s) => `${s.displayName} (${s.className})`)
                        .join(', ')}
                      {csvParsed.potentialLeavers.length > 12
                        ? ` +${csvParsed.potentialLeavers.length - 12} more`
                        : ''}
                    </p>
                  </div>
                )}

                <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-slate-50 text-xs font-extrabold uppercase text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Action</th>
                        <th className="px-3 py-2">Student</th>
                        <th className="px-3 py-2">Class Change</th>
                        <th className="px-3 py-2">House</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {csvParsed.rows.slice(0, 50).map((row) => (
                        <tr key={`${row.lineNumber}-${row.firstName}`}>
                          <td className="px-3 py-1.5 font-mono text-xs font-extrabold uppercase">
                            <span
                              className={
                                row.action === 'add'
                                  ? 'text-emerald-700'
                                  : row.action === 'transfer'
                                    ? 'text-strand-systems'
                                    : row.action === 'update'
                                      ? 'text-amber-700'
                                      : 'text-slate-400'
                              }
                            >
                              {row.action}
                            </span>
                          </td>
                          <td className="px-3 py-1.5 font-bold text-slate-900">
                            {row.firstName} {row.lastName}
                          </td>
                          <td className="px-3 py-1.5 text-slate-700">
                            {row.previousClassName && row.previousClassName !== row.className
                              ? `${row.previousClassName} → ${row.className} (${row.yearGroup})`
                              : `${row.className} (${row.yearGroup})`}
                          </td>
                          <td className="px-3 py-1.5 text-slate-600">{row.houseTeam ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
