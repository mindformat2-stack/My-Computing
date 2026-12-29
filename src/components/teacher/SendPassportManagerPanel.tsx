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
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg((prev) => (prev === msg ? null : prev)), 3200);
  };

  const handleSave = () => {
    if (!selectedStudent) return;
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
  };

  const handleDelete = () => {
    if (!selectedStudent) return;
    dataService.deleteSendPassport(selectedStudent.code);
    setKeyAdjustmentNote('');
    setStrategies([]);
    flash(`Removed provision passport for ${selectedStudent.displayName}.`);
  };

  const totalPassports = Object.keys(passports).length;

  return (
    <div className="space-y-4">
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3.5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-strand-systems">
              <HeartHandshake className="h-4 w-4" />
              <span>Inclusion &amp; Classroom Provision · Staff Only</span>
            </div>
            <h3 className="font-display text-lg font-extrabold text-ink-primary">
              SEND / EAL Pupil Provision Passports
            </h3>
            <p className="text-xs text-ink-secondary">
              Record practical classroom adjustments once. Discreet staff-only cues automatically surface on the 25-PC Seating Map, Speed-Marking Workbench, and Supply Cover Packs.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950">
            <EyeOff className="h-4 w-4 shrink-0 text-amber-700" />
            <span>Strictly Staff-Only · Never Visible to Pupils or Parents</span>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input aria-label="text input"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pupil or code..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs font-medium text-ink-primary focus:border-strand-systems focus:outline-none"
            />
          </div>
          <PrismSelect
            value={yearFilter}
            onChange={(e) => {
              setYearFilter(e.target.value as 'ALL' | YearGroup);
              setClassFilter('ALL');
            }}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-ink-primary"
          >
            <option value="ALL">All KS2 Years</option>
            <option value="Year 3">Year 3</option>
            <option value="Year 4">Year 4</option>
            <option value="Year 5">Year 5</option>
            <option value="Year 6">Year 6</option>
          </PrismSelect>
          <PrismSelect
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-ink-primary"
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
                : 'border-slate-200 bg-canvas text-ink-primary hover:bg-white'
            }`}
          >
            Active Passports Only ({totalPassports})
          </button>
        </div>

        {statusMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Two-Column Directory + Editor */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Pupil List */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-canvas/60 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3.5 py-2 text-xs font-mono font-bold uppercase tracking-wider text-slate-600">
              <span>KS2 Pupils ({filteredStudents.length})</span>
              <span>Provision Status</span>
            </div>
            <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-200/80">
              {filteredStudents.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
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
                          ? 'bg-strand-systems-tint ring-1 ring-inset ring-strand-systems/25'
                          : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-ink-primary truncate">{s.displayName}</p>
                        <p className="font-mono text-xs text-slate-500">
                          {s.className} · {s.code}
                        </p>
                      </div>
                      {pass ? (
                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-xs font-extrabold ${
                            shortBadge === 'EAL'
                              ? 'bg-sky-100 text-sky-900'
                              : shortBadge === 'EXT'
                                ? 'bg-violet-100 text-violet-900'
                                : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {shortBadge} · {pass.strategies.length}
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-slate-400">Standard</span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Passport Editor */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 space-y-4">
            {!selectedStudent ? (
              <div className="flex flex-col items-center justify-center py-14 text-center space-y-2">
                <ShieldAlert className="h-8 w-8 text-slate-300" />
                <p className="font-display text-sm font-bold text-ink-primary">
                  Select a pupil to view or configure their Provision Passport
                </p>
                <p className="max-w-sm text-xs text-slate-500">
                  Focus on actionable computing lab strategies (e.g. front-row seating, reading tint, chunked checklists, bilingual vocabulary) rather than clinical diagnosis text.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h4 className="font-display text-base font-extrabold text-ink-primary">
                      {selectedStudent.displayName}
                    </h4>
                    <p className="font-mono text-xs text-slate-500">
                      Class {selectedStudent.className} · {selectedStudent.yearGroup} · {selectedStudent.code}
                    </p>
                  </div>
                  {passports[selectedStudent.code] && (
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove Passport
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="font-bold text-slate-700">Support Category</span>
                    <PrismSelect
                      value={category}
                      onChange={(e) => setCategory(e.target.value as SendSupportCategory)}
                      className="h-9 w-full rounded-xl border border-slate-200 bg-canvas px-2.5 text-xs font-semibold text-ink-primary"
                    >
                      {SEND_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </PrismSelect>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-bold text-slate-700">Preferred Lab Seat</span>
                    <PrismSelect
                      value={preferredPcRow ?? 'any'}
                      onChange={(e) =>
                        setPreferredPcRow(
                          e.target.value as SendProvisionPassport['preferredPcRow']
                        )
                      }
                      className="h-9 w-full rounded-xl border border-slate-200 bg-canvas px-2.5 text-xs font-semibold text-ink-primary"
                    >
                      <option value="front">Front Row (PC 01–05)</option>
                      <option value="quiet-corner">Quiet Edge / Corner</option>
                      <option value="any">Any Workstation</option>
                    </PrismSelect>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-bold text-slate-700">Reading Tint Overlay</span>
                    <PrismSelect
                      value={readingOverlay ?? 'none'}
                      onChange={(e) =>
                        setReadingOverlay(
                          e.target.value as SendProvisionPassport['readingOverlay']
                        )
                      }
                      className="h-9 w-full rounded-xl border border-slate-200 bg-canvas px-2.5 text-xs font-semibold text-ink-primary"
                    >
                      <option value="none">Standard White</option>
                      <option value="cream">Warm Cream</option>
                      <option value="soft-blue">Soft Blue</option>
                      <option value="soft-mint">Soft Mint</option>
                    </PrismSelect>
                  </label>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-bold text-slate-700">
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
                              ? 'border-strand-systems bg-strand-systems-tint text-strand-systems-deep font-bold'
                              : 'border-slate-200 bg-canvas/70 text-slate-700 hover:bg-white'
                          }`}
                        >
                          <div className="truncate">{st.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-slate-700">
                    Practical Classroom Adjustment Note (for Marking &amp; Cover Handover)
                  </span>
                  <textarea
                    rows={3}
                    maxLength={320}
                    value={keyAdjustmentNote}
                    onChange={(e) => setKeyAdjustmentNote(e.target.value)}
                    placeholder="e.g. Check understanding of step 1 verbally; responds best to visual block examples and calm praise."
                    className="w-full rounded-xl border border-slate-200 bg-canvas p-2.5 text-xs text-ink-primary focus:border-strand-systems focus:bg-white focus:outline-none"
                  />
                </label>

                <div className="flex items-center justify-between pt-1">
                  <span className="font-mono text-xs text-slate-500">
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
