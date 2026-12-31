import {
  ArrowDownUp,
  BarChart3,
  CheckCircle2,
  Database,
  RotateCcw,
  Search,
  Table2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLSelector } from '../../services/dataService';
import type { Student } from '../../types/afl';
import {
  evaluateSpreadsheetCell,
  KS2_FLAT_FILE_DATASETS,
  KS2_SPREADSHEET_PRESETS,
} from '../../utils/ks2ExcellenceEngine';
import { PrismSelect } from '../shared/PrismSelect';

interface Ks2DataAndSpreadsheetLabProps {
  student?: Student;
}

const CHART_COLOURS = ['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EC4899'];

export function Ks2DataAndSpreadsheetLab({ student }: Ks2DataAndSpreadsheetLabProps) {
  const progress = useAfLSelector((d) =>
    student ? d.settings.schedule.bebrasProgress?.[student.code] : undefined
  );

  const [labMode, setLabMode] = useState<'spreadsheet' | 'database'>('spreadsheet');

  // Spreadsheet state
  const [presetId, setPresetId] = useState<string>(KS2_SPREADSHEET_PRESETS[0].id);
  const [cellsByPreset, setCellsByPreset] = useState<Record<string, Record<string, string>>>(() => ({
    [KS2_SPREADSHEET_PRESETS[0].id]: { ...KS2_SPREADSHEET_PRESETS[0].cells },
  }));
  const [selectedCell, setSelectedCell] = useState<string>('D6');
  const [chartType, setChartType] = useState<'bar' | 'pie'>('bar');
  const [sheetCheckMessage, setSheetCheckMessage] = useState<string | null>(null);

  // Flat-File Database state
  const [datasetId, setDatasetId] = useState<string>(KS2_FLAT_FILE_DATASETS[0].id);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFieldValue, setCategoryFieldValue] = useState<string>('ALL');
  const [sortField, setSortField] = useState<string>('moons');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [questFeedback, setQuestFeedback] = useState<string | null>(null);

  const preset =
    KS2_SPREADSHEET_PRESETS.find((p) => p.id === presetId) ?? KS2_SPREADSHEET_PRESETS[0];
  const cells = cellsByPreset[preset.id] ?? preset.cells;

  const handleSelectPreset = (id: string) => {
    const target = KS2_SPREADSHEET_PRESETS.find((p) => p.id === id) ?? KS2_SPREADSHEET_PRESETS[0];
    setPresetId(target.id);
    setSelectedCell(target.targetCell);
    setSheetCheckMessage(null);
    setCellsByPreset((prev) =>
      prev[target.id] ? prev : { ...prev, [target.id]: { ...target.cells } }
    );
  };

  const updateCellValue = (ref: string, value: string) => {
    setCellsByPreset((prev) => ({
      ...prev,
      [preset.id]: { ...(prev[preset.id] ?? preset.cells), [ref]: value },
    }));
  };

  const chartData = useMemo(() => {
    const rows: Array<{ label: string; value: number; colour: string }> = [];
    for (let r = preset.chartRowStart; r <= preset.chartRowEnd; r += 1) {
      const label = evaluateSpreadsheetCell(`${preset.chartLabelCol}${r}`, cells).display || `Row ${r}`;
      const num = evaluateSpreadsheetCell(`${preset.chartValueCol}${r}`, cells).numeric ?? 0;
      rows.push({
        label,
        value: Math.max(0, num),
        colour: CHART_COLOURS[(r - preset.chartRowStart) % CHART_COLOURS.length],
      });
    }
    return rows;
  }, [preset, cells]);

  const chartMax = Math.max(1, ...chartData.map((d) => d.value));
  const chartSum = chartData.reduce((s, d) => s + d.value, 0) || 1;

  const handleCheckSpreadsheetChallenge = () => {
    const raw = (cells[preset.targetCell] ?? '').trim().toUpperCase();
    const evaluated = evaluateSpreadsheetCell(preset.targetCell, cells);
    if (raw.startsWith(preset.expectedFormulaPrefix) && !evaluated.error && evaluated.numeric !== null) {
      setSheetCheckMessage(
        `Verified! Cell ${preset.targetCell} uses a live formula (${raw}) returning ${evaluated.display}.`
      );
      if (student) {
        dataService.recordPupilDataLabMilestone(student.code, 'spreadsheet', preset.id);
      }
    } else {
      setSheetCheckMessage(
        `Hint: Click cell ${preset.targetCell} and write a formula starting with ${preset.expectedFormulaPrefix}(...)`
      );
    }
  };

  // Database derived rows
  const dataset =
    KS2_FLAT_FILE_DATASETS.find((d) => d.id === datasetId) ?? KS2_FLAT_FILE_DATASETS[0];
  const primaryCategoryField =
    dataset.fields.find((f) => f.type === 'category') ?? dataset.fields[1];
  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    dataset.records.forEach((rec) => set.add(String(rec[primaryCategoryField.key])));
    return Array.from(set);
  }, [dataset, primaryCategoryField]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.records
      .filter((rec) => {
        if (
          categoryFieldValue !== 'ALL' &&
          String(rec[primaryCategoryField.key]) !== categoryFieldValue
        ) {
          return false;
        }
        if (q) {
          const hay = Object.values(rec).join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const av = a[sortField];
        const bv = b[sortField];
        if (typeof av === 'number' && typeof bv === 'number') {
          return sortDir === 'asc' ? av - bv : bv - av;
        }
        return sortDir === 'asc'
          ? String(av ?? '').localeCompare(String(bv ?? ''))
          : String(bv ?? '').localeCompare(String(av ?? ''));
      });
  }, [dataset, categoryFieldValue, primaryCategoryField, searchQuery, sortField, sortDir]);

  const handleVerifyDatabaseQuest = () => {
    const topName = String(filteredRecords[0]?.name ?? '');
    if (topName === dataset.questAnswerName) {
      setQuestFeedback(
        `Brilliant Data Detective! ${topName} is at the top of your filtered and sorted query!`
      );
      if (student) {
        dataService.recordPupilDataLabMilestone(student.code, 'database', dataset.id);
      }
    } else {
      setQuestFeedback(
        `Not quite yet — check your filter and sort order so the top record answers the quest!`
      );
    }
  };

  // Pie chart SVG slices
  const pieSlices = useMemo(() => {
    let cumulative = 0;
    return chartData.map((d) => {
      const startAngle = (cumulative / chartSum) * Math.PI * 2 - Math.PI / 2;
      cumulative += d.value;
      const endAngle = (cumulative / chartSum) * Math.PI * 2 - Math.PI / 2;
      const x1 = 70 + 56 * Math.cos(startAngle);
      const y1 = 70 + 56 * Math.sin(startAngle);
      const x2 = 70 + 56 * Math.cos(endAngle);
      const y2 = 70 + 56 * Math.sin(endAngle);
      const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
      const path =
        d.value <= 0
          ? ''
          : `M 70 70 L ${x1.toFixed(1)} ${y1.toFixed(1)} A 56 56 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
      return { ...d, path };
    });
  }, [chartData, chartSum]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 border border-sky-200">
              <Table2 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                KS2 Spreadsheet &amp; Flat-File Database Lab
              </h2>
              <p className="text-xs text-slate-600">
                Practise live spreadsheet formulas (<code className="font-mono">=SUM</code>,{' '}
                <code className="font-mono">=AVERAGE</code>, <code className="font-mono">=MAX</code>
                ), instant graphs, and multi-field database queries.
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setLabMode('spreadsheet')}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold transition ${
                labMode === 'spreadsheet'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              Mini-Spreadsheet
            </button>
            <button
              type="button"
              onClick={() => setLabMode('database')}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold transition ${
                labMode === 'database'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              Flat-File Database
            </button>
          </div>
        </div>
      </div>

      {labMode === 'spreadsheet' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Spreadsheet Grid + Formula Bar */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {KS2_SPREADSHEET_PRESETS.map((p) => {
                  const done = progress?.spreadsheetChallengesCompleted?.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPreset(p.id)}
                      className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border px-3 text-xs font-extrabold transition ${
                        p.id === preset.id
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                      {p.title}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() =>
                  setCellsByPreset((prev) => ({ ...prev, [preset.id]: { ...preset.cells } }))
                }
                className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Sheet
              </button>
            </div>

            {/* Formula Bar */}
            <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2">
              <span className="rounded-md bg-indigo-600 px-2 py-0.5 font-mono text-xs font-extrabold text-white">
                {selectedCell}
              </span>
              <span className="font-mono text-xs font-bold text-slate-400">fx</span>
              <input
                type="text"
                value={cells[selectedCell] ?? ''}
                onChange={(e) => updateCellValue(selectedCell, e.target.value)}
                aria-label={`Formula bar for cell ${selectedCell}`}
                placeholder="Enter number, text, or formula like =SUM(D2:D5)"
                className="flex-1 bg-transparent font-mono text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none"
              />
            </div>

            {/* Interactive Cells Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200">
                    <th className="w-9 border-r border-slate-200 py-1.5 text-center font-mono text-xs text-slate-500">
                      #
                    </th>
                    {preset.columns.map((col) => (
                      <th
                        key={col}
                        className="border-r last:border-r-0 border-slate-200 py-1.5 text-center font-mono text-xs font-extrabold text-slate-600"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: preset.rows }, (_, idx) => idx + 1).map((rowNum) => (
                    <tr key={rowNum} className="border-b last:border-b-0 border-slate-200">
                      <td className="border-r border-slate-200 bg-slate-50 text-center font-mono text-xs font-bold text-slate-500">
                        {rowNum}
                      </td>
                      {preset.columns.map((col) => {
                        const ref = `${col}${rowNum}`;
                        const active = selectedCell === ref;
                        const evaluated = evaluateSpreadsheetCell(ref, cells);
                        const isFormula = (cells[ref] ?? '').trim().startsWith('=');
                        const isHeader = rowNum === 1;
                        return (
                          <td
                            key={ref}
                            onClick={() => setSelectedCell(ref)}
                            className={`cursor-pointer border-r last:border-r-0 border-slate-200 dark:border-slate-700 px-2.5 py-2 tabular-nums transition ${
                              active
                                ? 'bg-indigo-50 dark:bg-indigo-950/70 ring-2 ring-inset ring-indigo-500'
                                : isHeader
                                ? 'bg-slate-50 dark:bg-slate-800 font-extrabold text-slate-800 dark:text-slate-100'
                                : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800'
                            } ${evaluated.error ? 'text-red-700 dark:text-rose-300 font-bold' : isFormula ? 'text-indigo-800 dark:text-indigo-300 font-bold' : 'text-slate-900 dark:text-slate-100'}`}
                          >
                            {evaluated.display}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl border border-indigo-200 dark:border-indigo-700 bg-indigo-50/50 dark:bg-indigo-950/45 p-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-800 dark:text-slate-100 flex-1">{preset.challengePrompt}</p>
              <button
                type="button"
                onClick={handleCheckSpreadsheetChallenge}
                className="studio-btn-primary min-h-[44px] px-3.5 text-xs shrink-0"
              >
                Check Formula
              </button>
            </div>
            {sheetCheckMessage && (
              <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700 rounded-xl px-3 py-2">
                {sheetCheckMessage}
              </p>
            )}
          </div>

          {/* Right: Live Auto-Updating Chart */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  Live Graph (Updates as you edit cells!)
                </h3>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setChartType('bar')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                    chartType === 'bar'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Bar
                </button>
                <button
                  type="button"
                  onClick={() => setChartType('pie')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                    chartType === 'pie'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Pie
                </button>
              </div>
            </div>

            {chartType === 'bar' ? (
              <div className="space-y-3 pt-2">
                {chartData.map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold text-slate-700">{item.label}</span>
                      <span className="font-extrabold text-slate-900 tabular-nums">
                        {item.value}
                      </span>
                    </div>
                    <div className="h-5 w-full overflow-hidden rounded-lg bg-slate-100">
                      <div
                        className="h-full rounded-lg transition-all duration-300"
                        style={{
                          width: `${Math.max(4, Math.round((item.value / chartMax) * 100))}%`,
                          backgroundColor: item.colour,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center gap-4 pt-2">
                <svg viewBox="0 0 140 140" className="h-36 w-36 shrink-0">
                  {pieSlices.map((sl) =>
                    sl.path ? (
                      <path
                        key={sl.label}
                        d={sl.path}
                        fill={sl.colour}
                        stroke="#ffffff"
                        strokeWidth="1.5"
                      />
                    ) : null
                  )}
                </svg>
                <div className="space-y-1.5 flex-1 w-full">
                  {chartData.map((d) => (
                    <div key={d.label} className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 font-bold text-slate-700">
                        <span
                          className="h-2.5 w-2.5 rounded-xs"
                          style={{ backgroundColor: d.colour }}
                        />
                        {d.label}
                      </span>
                      <span className="font-extrabold text-slate-900 tabular-nums">
                        {Math.round((d.value / chartSum) * 100)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
              <p className="font-extrabold text-slate-800">Supported KS2 Formulas:</p>
              <p className="font-mono">=SUM(D2:D5) · =AVERAGE(D2:D5) · =MIN(B2:B5) · =MAX(B2:B5) · =B2*C2</p>
            </div>
          </div>
        </div>
      ) : (
        /* FLAT-FILE DATABASE EXPLORER */
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {KS2_FLAT_FILE_DATASETS.map((ds) => {
                const done = progress?.databaseQuestsCompleted?.includes(ds.id);
                return (
                  <button
                    key={ds.id}
                    type="button"
                    onClick={() => {
                      setDatasetId(ds.id);
                      setCategoryFieldValue('ALL');
                      setSearchQuery('');
                      setSortField(ds.fields[2]?.key ?? 'name');
                      setSortDir('desc');
                      setQuestFeedback(null);
                    }}
                    className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-xs font-extrabold ${
                      ds.id === dataset.id
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                    {ds.title}
                  </button>
                );
              })}
            </div>
            <span className="text-xs font-bold text-slate-500 tabular-nums">
              Showing {filteredRecords.length} of {dataset.records.length} records
            </span>
          </div>

          <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-bold text-sky-950 flex-1">{dataset.questPrompt}</p>
            <button
              type="button"
              onClick={handleVerifyDatabaseQuest}
              className="studio-btn-primary min-h-[38px] px-4 text-xs shrink-0"
            >
              Check My Query
            </button>
          </div>
          {questFeedback && (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
              {questFeedback}
            </p>
          )}

          {/* Filter & Sort Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input aria-label="Search any record"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any record..."
                className="w-full rounded-xl border border-slate-300 bg-white pl-8 pr-3 py-2 text-xs font-semibold text-slate-900"
              />
            </div>

            <PrismSelect
              value={categoryFieldValue}
              onChange={(e) => setCategoryFieldValue(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
            >
              <option value="ALL">Filter {primaryCategoryField.label}: All</option>
              {categoryOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {primaryCategoryField.label} = {opt}
                </option>
              ))}
            </PrismSelect>

            <div className="flex gap-1.5">
              <PrismSelect
                value={sortField}
                onChange={(e) => setSortField(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
              >
                {dataset.fields.map((f) => (
                  <option key={f.key} value={f.key}>
                    Sort by {f.label}
                  </option>
                ))}
              </PrismSelect>
              <button
                type="button"
                onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-extrabold text-slate-700 hover:bg-slate-100"
              >
                <ArrowDownUp className="h-3.5 w-3.5" />
                {sortDir === 'desc' ? 'High→Low' : 'Low→High'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  {dataset.fields.map((f) => (
                    <th key={f.key} className="px-3 py-2.5 font-extrabold text-slate-700">
                      {f.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((rec) => (
                  <tr key={String(rec.name)} className="bg-white hover:bg-slate-50">
                    {dataset.fields.map((f) => (
                      <td
                        key={f.key}
                        className={`px-3 py-2.5 ${
                          f.key === 'name'
                            ? 'font-extrabold text-slate-900'
                            : f.type === 'number'
                            ? 'font-mono font-bold text-indigo-800 tabular-nums'
                            : 'text-slate-700'
                        }`}
                      >
                        {String(rec[f.key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
