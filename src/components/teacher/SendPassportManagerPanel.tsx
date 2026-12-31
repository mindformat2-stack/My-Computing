import {
  CheckCircle2,
  EyeOff,
  HeartHandshake,
  Save,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  SendProvisionPassport,
  SendStrategyKey,
  SendSupportCategory,
  YearGroup,
} from '../../types/afl';
import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import {
  getSendShortBadge,
  SEND_CATEGORIES,
  SEND_STRATEGY_CATALOG,
} from '../../utils/finalEightFeaturesEngine';
import { PrismSelect } from '../shared/PrismSelect';

interface SendPassportManagerPanelProps {
  actorName: string;
  isAdmin?: boolean;
  assignedClasses?: string[];
}

export function SendPassportManagerPanel({
  actorName,
  isAdmin = true,
  assignedClasses = [],
}: SendPassportManagerPanelProps) {
  const db = useAfLDatabase();
  const passports = db.settings.schedule.sendPassports ?? {};

  const activeStudents = useMemo(
    () =>
      getVisibleSchoolStudents(db.students)
        .filter((s) => isAdmin || assignedClasses.length === 0 || assignedClasses.includes(s.className))
        .sort(
          (a, b) =>
            a.className.localeCompare(b.className, undefined, { numeric: true }) ||
            a.displayName.localeCompare(b.displayName)
        ),
    [db.students, isAdmin, assignedClasses]
  );

  const [yearFilter, setYearFilter] = useState<'ALL' | YearGroup>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [onlyWithPassport, setOnlyWithPassport] = useState(false);
  const [selectedCode, setSelectedCode] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Editor state
  const [category, setCategory] = useState<SendSupportCategory>('SEND Support');
  const [strategies, setStrategies] = useState<SendStrategyKey[]>(['chunked-steps']);
  const [preferredPcRow, setPreferredPcRow] =
    useState<SendProvisionPassport['preferredPcRow']>('front');
  const [readingOverlay, setReadingOverlay] =
    useState<SendProvisionPassport['readingOverlay']>('none');
  const [keyAdjustmentNote, setKeyAdjustmentNote] = useState('');

  const classList = useMemo(() => {
    const set = new Set<string>();
    activeStudents.forEach((s) => {
      if (yearFilter === 'ALL' || s.yearGroup === yearFilter) set.add(s.className);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [activeStudents, yearFilter]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeStudents.filter((s) => {
      if (yearFilter !== 'ALL' && s.yearGroup !== yearFilter) return false;
      if (classFilter !== 'ALL' && s.className !== classFilter) return false;
      if (onlyWithPassport && !passports[s.code]) return false;
      if (!q) return true;
      return (
        s.displayName.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q)
      );
    });
  }, [activeStudents, yearFilter, classFilter, onlyWithPassport, passports, search]);

  const selectedStudent = useMemo(
    () => activeStudents.find((s) => s.code === selectedCode) ?? null,
    [activeStudents, selectedCode]
  );

  const loadStudentForEdit = (code: string) => {
    setSelectedCode(code);
    const existing = passports[code];
    if (existing) {
      setCategory(existing.category);
      setStrategies(existing.strategies);
      setPreferredPcRow(existing.preferredPcRow ?? 'any');
      setReadingOverlay(existing.readingOverlay ?? 'none');
      setKeyAdjustmentNote(existing.keyAdjustmentNote);
    } else {
      setCategory('SEND Support');
      setStrategies(['chunked-steps']);
      setPreferredPcRow('front');
      setReadingOverlay('none');
      setKeyAdjustmentNote('');
    }
  };

  const toggleStrategy = (key: SendStrategyKey) => {
    setStrategies((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const flash = (msg: string) => {
    setErrorMsg(null);
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg((prev) => (prev === msg ? null : prev)), 3200);
  };

  const handleSave = () => {
    if (!selectedStudent) return;
    try {
      dataService.upsertSendPassport({
        studentCode: selectedStudent.code,
        category,
        strategies,
        preferredPcRow,
        readingOverlay,
        keyAdjustmentNote,
        reviewedAt: new Date().toISOString(),
        updatedBy: actorName || 'Computing Specialist',
      });
      flash(`Saved staff-only provision passport for ${selectedStudent.displayName}.`);
    } catch (err) {
      const detail = err instanceof Error && err.message ? err.message : 'Please check your connection and try again.';
      setStatusMsg(null);
      setErrorMsg(`Could not save provision passport: ${detail}`);
    }
  };

  const handleDelete = () => {
    if (!selectedStudent) return;
    try {
      dataService.deleteSendPassport(selectedStudent.code, actorName || 'Computing Specialist');
      setKeyAdjustmentNote('');
      setStrategies([]);
      flash(`Removed provision passport for ${selectedStudent.displayName}.`);
    } catch (err) {
      const detail = err instanceof Error && err.message ? err.message : 'Please check your connection and try again.';
      setStatusMsg(null);
      setErrorMsg(`Could not remove provision passport: ${detail}`);
    }
  };

  const totalPassports = useMemo(
    () => activeStudents.filter((s) => Boolean(passports[s.code])).length,
    [activeStudents, passports]
  );

  return (
    <div className="space-y-4">
      <section className="studio-card p-5 space-y-4 dark:bg-slate-900 dark:border-slate-700">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-700 pb-3.5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-strand-systems dark:text-blue-400">
              <HeartHandshake className="h-4 w-4" />
              <span>Inclusion &amp; Classroom Provision · Staff Governance</span>
            </div>
            <h3 className="font-display text-lg font-extrabold text-ink-primary dark:text-slate-100">
              SEND / EAL Pupil Provision Passports
            </h3>
            <p className="text-xs text-ink-secondary dark:text-slate-300">
              Record practical classroom adjustments once. Discreet scaffolding defaults auto-apply on pupil desks, Seating Map, Speed-Marking, Supply Cover Packs, and BSO / QNSA disaggregation.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 px-3 py-2 text-xs font-bold text-amber-950 dark:text-amber-200">
            <EyeOff className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
            <span>Clinical Notes Staff-Only · Only parent-safe classroom strategies may surface on Family View</span>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              aria-label="Search pupil name, code, or class"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pupil or code..."
              className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-8 pr-3 text-xs font-medium text-ink-primary dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-strand-systems focus:outline-none"
            />
          </div>
          <PrismSelect
            aria-label="Filter pupils by KS2 year group"
            value={yearFilter}
            onChange={(e) => {
              setYearFilter(e.target.value as 'ALL' | YearGroup);
              setClassFilter('ALL');
            }}
            className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-ink-primary dark:text-slate-100"
          >
            <option value="ALL">All KS2 Years</option>
            <option value="Year 3">Year 3</option>
            <option value="Year 4">Year 4</option>
            <option value="Year 5">Year 5</option>
            <option value="Year 6">Year 6</option>
          </PrismSelect>
          <PrismSelect
            aria-label="Filter pupils by class"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-ink-primary dark:text-slate-100"
          >
            <option value="ALL">All Classes</option>
            {classList.map((c) => (
              <option key={c} value={c}>
                Class {c}
              </option>
            ))}
          </PrismSelect>
          <button
            type="button"
            onClick={() => setOnlyWithPassport((v) => !v)}
            className={`h-9 rounded-xl border px-3 text-xs font-bold transition-colors ${
              onlyWithPassport
                ? 'border-strand-systems bg-strand-systems text-white'
                : 'border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-800 text-ink-primary dark:text-slate-100 hover:bg-white dark:hover:bg-slate-700'
            }`}
          >
            Active Passports Only ({totalPassports})
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2 text-xs font-semibold text-rose-900 dark:text-rose-200"
          >
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-3.5 py-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Two-Column Directory + Editor */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Pupil List */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas/60 dark:bg-slate-900 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-mono font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <span>KS2 Pupils ({filteredStudents.length})</span>
              <span>Provision Status</span>
            </div>
            <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-200/80 dark:divide-slate-800">
              {filteredStudents.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  No matching pupils found for the current filter.
                </div>
              ) : (
                filteredStudents.map((s) => {
                  const pass = passports[s.code];
                  const active = s.code === selectedCode;
                  const shortBadge = pass ? getSendShortBadge(pass.category) : null;
                  return (
                    <button
                      key={s.code}
                      type="button"
                      onClick={() => loadStudentForEdit(s.code)}
                      className={`flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors ${
                        active
                          ? 'bg-strand-systems-tint dark:bg-blue-950/60 ring-1 ring-inset ring-strand-systems/25 dark:ring-blue-500/40'
                          : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-ink-primary dark:text-slate-100 truncate">{s.displayName}</p>
                        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {s.className} · {s.code}
                        </p>
                      </div>
                      {pass ? (
                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-xs font-extrabold ${
                            shortBadge === 'EAL'
                              ? 'bg-sky-100 dark:bg-sky-950 text-sky-900 dark:text-sky-200'
                              : shortBadge === 'EXT'
                                ? 'bg-violet-100 dark:bg-violet-950 text-violet-900 dark:text-violet-200'
                                : 'bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200'
                          }`}
                        >
                          {shortBadge} · {pass.strategies.length}
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">Standard</span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Passport Editor */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 p-4 space-y-4">
            {!selectedStudent ? (
              <div className="flex flex-col items-center justify-center py-14 text-center space-y-2">
                <ShieldAlert className="h-8 w-8 text-slate-300 dark:text-slate-600" />
                <p className="font-display text-sm font-bold text-ink-primary dark:text-slate-100">
                  Select a pupil to view or configure their Provision Passport
                </p>
                <p className="max-w-sm text-xs text-slate-500 dark:text-slate-400">
                  Focus on actionable computing lab strategies (e.g. front-row seating, reading tint, chunked checklists, bilingual vocabulary) rather than clinical diagnosis text.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-3">
                  <div>
                    <h4 className="font-display text-base font-extrabold text-ink-primary dark:text-slate-100">
                      {selectedStudent.displayName}
                    </h4>
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      Class {selectedStudent.className} · {selectedStudent.yearGroup} · {selectedStudent.code}
                    </p>
                  </div>
                  {passports[selectedStudent.code] && (
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-2.5 py-1 text-xs font-bold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove Passport
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="font-bold text-slate-700 dark:text-slate-200">Support Category</span>
                    <PrismSelect
                      value={category}
                      onChange={(e) => setCategory(e.target.value as SendSupportCategory)}
                      className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-900 px-2.5 text-xs font-semibold text-ink-primary dark:text-slate-100"
                    >
                      {SEND_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </PrismSelect>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-bold text-slate-700 dark:text-slate-200">Preferred Lab Seat</span>
                    <PrismSelect
                      value={preferredPcRow ?? 'any'}
                      onChange={(e) =>
                        setPreferredPcRow(
                          e.target.value as SendProvisionPassport['preferredPcRow']
                        )
                      }
                      className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-900 px-2.5 text-xs font-semibold text-ink-primary dark:text-slate-100"
                    >
                      <option value="front">Front Row (PC 01–05)</option>
                      <option value="quiet-corner">Quiet Edge / Corner</option>
                      <option value="any">Any Workstation</option>
                    </PrismSelect>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-bold text-slate-700 dark:text-slate-200">Reading Tint Overlay</span>
                    <PrismSelect
                      value={readingOverlay ?? 'none'}
                      onChange={(e) =>
                        setReadingOverlay(
                          e.target.value as SendProvisionPassport['readingOverlay']
                        )
                      }
                      className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-900 px-2.5 text-xs font-semibold text-ink-primary dark:text-slate-100"
                    >
                      <option value="none">Standard White</option>
                      <option value="cream">Warm Cream</option>
                      <option value="soft-blue">Soft Blue</option>
                      <option value="soft-mint">Soft Mint</option>
                    </PrismSelect>
                  </label>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Active Computing Lab Strategies (Select all that apply)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {SEND_STRATEGY_CATALOG.map((st) => {
                      const checked = strategies.includes(st.key);
                      return (
                        <button
                          key={st.key}
                          type="button"
                          onClick={() => toggleStrategy(st.key)}
                          title={st.classroomTip}
                          className={`rounded-xl border px-2.5 py-2 text-left text-xs transition-colors ${
                            checked
                              ? 'border-strand-systems dark:border-blue-500 bg-strand-systems-tint dark:bg-blue-950/70 text-strand-systems-deep dark:text-blue-200 font-bold'
                              : 'border-slate-200 dark:border-slate-700 bg-canvas/70 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="truncate">{st.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    Practical Classroom Adjustment Note (Staff-Only · Marking &amp; Cover Handover)
                  </span>
                  <textarea
                    rows={3}
                    maxLength={320}
                    value={keyAdjustmentNote}
                    onChange={(e) => setKeyAdjustmentNote(e.target.value)}
                    placeholder="e.g. Check understanding of step 1 verbally; responds best to visual block examples and calm praise."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-900 p-2.5 text-xs text-ink-primary dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-strand-systems focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                  />
                </label>

                <div className="flex items-center justify-between pt-1">
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {passports[selectedStudent.code]?.reviewedAt
                      ? `Last reviewed ${passports[selectedStudent.code].reviewedAt.slice(0, 10)}`
                      : 'Not yet saved'}
                  </span>
                  <button
                    type="button"
                    onClick={handleSave}
                    className="studio-btn-primary h-9 px-4 text-xs"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Provision Passport
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
