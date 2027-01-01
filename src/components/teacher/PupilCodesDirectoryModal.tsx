import {
  Check,
  CheckSquare,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  Filter,
  Printer,
  QrCode,
  Search,
  Square,
  Users,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useMemo, useState } from 'react';
import { HOUSE_STYLE_CRESTS } from '../../data/houseStyleAssets';
import { SAMPLE_STUDENT_CODES } from '../../data/seedData';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { dataService } from '../../services/dataService';
import type { Student, YearGroup } from '../../types/afl';
import { buildUtf8Csv } from '../../utils/csvExportHelper';
import { escapePrintHtml, printHtmlDocument } from '../../utils/printHelper';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';
import { PrismSelect } from '../shared/PrismSelect';

interface PupilCodesDirectoryModalProps {
  open: boolean;
  onClose: () => void;
  students: Student[];
  onPreviewPupil?: (student: Student) => void;
}

const YEAR_OPTIONS: Array<YearGroup | 'All'> = ['All', 'Year 3', 'Year 4', 'Year 5', 'Year 6'];

export function PupilCodesDirectoryModal({
  open,
  onClose,
  students,
  onPreviewPupil,
}: PupilCodesDirectoryModalProps) {
  const [yearFilter, setYearFilter] = useState<YearGroup | 'All'>('All');
  const [classFilter, setClassFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'class-name' | 'name' | 'code'>('class-name');
  const [includeSamplesInPrint, setIncludeSamplesInPrint] = useState(false);
  const [includeQrCodes, setIncludeQrCodes] = useState(true);
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [showAllRows, setShowAllRows] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useLockBodyScroll(open);
  useEscapeKey(open, onClose);

  const activeStudents = useMemo(() => students.filter((s) => s.active), [students]);

  const sampleStudents = useMemo(
    () =>
      activeStudents
        .filter((s) => SAMPLE_STUDENT_CODES.has(s.code))
        .sort((a, b) => a.yearGroup.localeCompare(b.yearGroup)),
    [activeStudents]
  );

  const rosterStudents = useMemo(
    () => activeStudents.filter((s) => !SAMPLE_STUDENT_CODES.has(s.code)),
    [activeStudents]
  );

  const availableClasses = useMemo(() => {
    const scoped =
      yearFilter === 'All'
        ? rosterStudents
        : rosterStudents.filter((s) => s.yearGroup === yearFilter);
    const counts = new Map<string, number>();
    scoped.forEach((s) => {
      counts.set(s.className, (counts.get(s.className) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([className, count]) => ({ className, count }))
      .sort((a, b) => a.className.localeCompare(b.className, undefined, { numeric: true }));
  }, [rosterStudents, yearFilter]);

  const effectiveClassFilter = useMemo(() => {
    if (classFilter === 'All') return 'All';
    return availableClasses.some((c) => c.className === classFilter) ? classFilter : 'All';
  }, [availableClasses, classFilter]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = includeSamplesInPrint ? activeStudents : rosterStudents;
    return base
      .filter((s) => {
        if (yearFilter !== 'All' && s.yearGroup !== yearFilter) return false;
        if (effectiveClassFilter !== 'All' && s.className !== effectiveClassFilter) return false;
        if (!q) return true;
        return (
          s.displayName.toLowerCase().includes(q) ||
          s.code.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q) ||
          s.yearGroup.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.displayName.localeCompare(b.displayName);
        if (sortBy === 'code') return a.code.localeCompare(b.code);
        const classCmp = a.className.localeCompare(b.className, undefined, { numeric: true });
        return classCmp !== 0 ? classCmp : a.displayName.localeCompare(b.displayName);
      });
  }, [
    activeStudents,
    rosterStudents,
    includeSamplesInPrint,
    yearFilter,
    effectiveClassFilter,
    searchQuery,
    sortBy,
  ]);

  const visibleStudents = showAllRows ? filteredStudents : filteredStudents.slice(0, 80);

  const selectedSet = useMemo(() => new Set(selectedCodes), [selectedCodes]);

  const targetStudents = useMemo(() => {
    const chosen = filteredStudents.filter((s) => selectedSet.has(s.code));
    return chosen.length > 0 ? chosen : filteredStudents;
  }, [filteredStudents, selectedSet]);

  if (!open) return null;

  const filterSummaryLabel =
    effectiveClassFilter !== 'All'
      ? `Class ${effectiveClassFilter} (${yearFilter === 'All' ? targetStudents[0]?.yearGroup ?? '' : yearFilter})`
      : yearFilter !== 'All'
        ? yearFilter
        : 'All Years & Classes';

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Ignore clipboard failures cleanly
    }
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 1600);
  };

  const toggleSelectPupil = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]
    );
  };

  const selectAllFiltered = () => {
    setSelectedCodes(filteredStudents.map((s) => s.code));
  };

  const clearSelection = () => {
    setSelectedCodes([]);
  };

  const handlePrintLoginCards = async () => {
    if (targetStudents.length === 0) return;
    const dateStr = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());

    const portalOrigin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://mycomputing.ai.studio';
    const qrMap = new Map<string, string>();
    if (includeQrCodes) {
      await Promise.all(
        targetStudents.map(async (pupil) => {
          try {
            const url = `${portalOrigin}/?code=${encodeURIComponent(pupil.code)}`;
            const dataUrl = await QRCode.toDataURL(url, {
              width: 112,
              margin: 1,
              color: { dark: '#111827', light: '#FFFFFF' },
            });
            qrMap.set(pupil.code, dataUrl);
          } catch {
            // Fallback cleanly without QR if canvas generation fails
          }
        })
      );
    }

    const cardsHtml = targetStudents
      .map((pupil) => {
        const qrDataUrl = includeQrCodes ? qrMap.get(pupil.code) : undefined;
        return `
          <div class="login-card">
            <div class="card-top">
              <img src="${HOUSE_STYLE_CRESTS.nisWestBay}" alt="" class="crest" />
              <div class="school-meta">
                <div class="brand">MyComputing</div>
                <div class="school">${escapePrintHtml(SCHOOL_INFO.shortSchoolName)}</div>
              </div>
              <span class="class-badge">${escapePrintHtml(pupil.className)}</span>
            </div>
            <div class="pupil-name">${escapePrintHtml(pupil.displayName)}</div>
            <div class="pupil-sub">${escapePrintHtml(pupil.yearGroup)} · Computing Portal</div>
            <div class="${qrDataUrl ? 'code-qr-row' : ''}">
              <div class="code-box">
                <span class="code-label">MY SECRET CODE</span>
                <span class="code-val">${escapePrintHtml(pupil.code)}</span>
              </div>
              ${
                qrDataUrl
                  ? `<div class="qr-wrap"><img src="${qrDataUrl}" alt="QR login for ${escapePrintHtml(pupil.displayName)}" class="qr-img" /><span class="qr-cap">Scan to Sign In</span></div>`
                  : ''
              }
            </div>
            <div class="card-foot">Keep your code safe · ${escapePrintHtml(SCHOOL_INFO.teacherName)}</div>
          </div>
        `;
      })
      .join('');

    const bodyHtml = `
      <div class="crown-bar">
        <span style="background:#2554D4;"></span>
        <span style="background:#E04E32;"></span>
        <span style="background:#0F8B6D;"></span>
        <span style="background:#F59E0B;"></span>
      </div>
      <div class="sheet-header">
        <div>
          <h1>Pupil Login Cards — ${escapePrintHtml(filterSummaryLabel)}</h1>
          <p>${targetStudents.length} pupil card${targetStudents.length === 1 ? '' : 's'} · ${dateStr} · ${includeQrCodes ? 'QR Quick-Login Enabled · ' : ''}Cut along the dashed lines</p>
        </div>
        <img src="${HOUSE_STYLE_CRESTS.nisWestBay}" alt="" style="height:40px;width:auto;object-fit:contain;" />
      </div>
      <div class="cards-grid">${cardsHtml}</div>
    `;

    const extraStyles = `
      .crown-bar {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        height: 5px;
        border-radius: 4px 4px 0 0;
        overflow: hidden;
        margin-bottom: 6px;
      }
      .sheet-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-bottom: 2px solid #1E3A8A;
        padding-bottom: 8px;
        margin-bottom: 14px;
      }
      .sheet-header h1 { margin: 0; font-size: 16px; font-weight: 900; color: #0F172A; }
      .sheet-header p { margin: 2px 0 0; font-size: 11px; color: #475569; }
      .cards-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
      }
      .login-card {
        border: 1.5px dashed #94a3b8;
        border-radius: 12px;
        padding: 10px 12px;
        background: #ffffff;
        page-break-inside: avoid;
        break-inside: avoid;
      }
      .card-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        margin-bottom: 8px;
      }
      .crest { height: 26px; width: auto; object-fit: contain; }
      .school-meta { flex: 1; min-width: 0; }
      .brand { font-size: 11px; font-weight: 900; color: #1E3A8A; line-height: 1.1; }
      .school { font-size: 9px; color: #475569; }
      .class-badge {
        background: #1E3A8A;
        color: #ffffff;
        font-size: 10px;
        font-weight: 800;
        padding: 2px 7px;
        border-radius: 6px;
      }
      .pupil-name {
        font-size: 13px;
        font-weight: 900;
        color: #111827;
        margin-bottom: 2px;
        overflow-wrap: anywhere;
      }
      .pupil-sub {
        font-size: 10px;
        color: #475467;
        margin-bottom: 8px;
      }
      .code-qr-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 6px;
      }
      .code-qr-row .code-box {
        flex: 1;
        margin-bottom: 0;
      }
      .qr-wrap {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        padding: 3px;
        background: #ffffff;
        flex-shrink: 0;
      }
      .qr-img {
        width: 56px;
        height: 56px;
        display: block;
      }
      .qr-cap {
        font-size: 7px;
        font-weight: 800;
        color: #475467;
        text-transform: uppercase;
        margin-top: 1px;
      }
      .code-box {
        background: #EFF6FF;
        border: 2px solid #2554D4;
        border-radius: 8px;
        padding: 6px 8px;
        text-align: center;
        margin-bottom: 6px;
      }
      .code-label {
        display: block;
        font-size: 8px;
        font-weight: 800;
        letter-spacing: 0.12em;
        color: #1E3A8A;
      }
      .code-val {
        display: block;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 16px;
        font-weight: 900;
        letter-spacing: 0.14em;
        color: #111827;
        margin-top: 2px;
      }
      .card-foot {
        font-size: 8.5px;
        color: #64748b;
        text-align: center;
      }
    `;

    dataService.logPlatformActivity({
      actorRole: 'teacher',
      actorName: SCHOOL_INFO.teacherName,
      category: 'teacher',
      action: `Printed ${targetStudents.length} Pupil Login Cards`,
      detail: filterSummaryLabel,
    });

    setStatusNote(`Sent ${targetStudents.length} login cards to your printer.`);
    printHtmlDocument({
      title: `Pupil Login Cards — ${filterSummaryLabel}`,
      bodyHtml: `<style>${extraStyles}</style>${bodyHtml}`,
      strictPrintOnly: true,
    });
  };

  const handlePrintRegister = () => {
    if (targetStudents.length === 0) return;
    const dateStr = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());

    const rowsHtml = targetStudents
      .map(
        (pupil, idx) => `
          <tr>
            <td class="num">${idx + 1}</td>
            <td class="name">${escapePrintHtml(pupil.displayName)}</td>
            <td>${escapePrintHtml(pupil.yearGroup)}</td>
            <td><strong>${escapePrintHtml(pupil.className)}</strong></td>
            <td class="mono">${escapePrintHtml(pupil.code)}</td>
            <td class="tick"></td>
          </tr>
        `
      )
      .join('');

    const bodyHtml = `
      <div class="reg-header">
        <div style="display:flex;align-items:center;gap:10px;">
          <img src="${HOUSE_STYLE_CRESTS.nisWestBay}" alt="" style="height:44px;width:auto;object-fit:contain;" />
          <div>
            <h1>Pupil Passcode Register — ${escapePrintHtml(filterSummaryLabel)}</h1>
            <p>${escapePrintHtml(SCHOOL_INFO.schoolName)} · ${targetStudents.length} pupils · Printed ${dateStr}</p>
          </div>
        </div>
        <div style="font-size:11px;font-weight:700;color:#475467;">${escapePrintHtml(SCHOOL_INFO.teacherName)}</div>
      </div>
      <table>
        <thead>
          <tr>
            <th style="width:36px;">#</th>
            <th>Pupil Name</th>
            <th style="width:80px;">Year</th>
            <th style="width:72px;">Class</th>
            <th style="width:130px;">Login Code</th>
            <th style="width:80px;">Check</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

    const extraStyles = `
      .reg-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-bottom: 2.5px solid #0F8B6D;
        padding-bottom: 10px;
        margin-bottom: 14px;
      }
      .reg-header h1 { margin: 0; font-size: 16px; font-weight: 900; color: #111827; }
      .reg-header p { margin: 2px 0 0; font-size: 11px; color: #475467; }
      table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
      th {
        background: #F1F5F9;
        color: #111827;
        font-weight: 800;
        text-align: left;
        padding: 7px 8px;
        border: 1px solid #cbd5e1;
      }
      td { padding: 6px 8px; border: 1px solid #cbd5e1; color: #111827; }
      tr:nth-child(even) td { background: #F8FAFC; }
      .num { text-align: center; color: #64748b; }
      .name { font-weight: 700; }
      .mono {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-weight: 800;
        color: #1E3A8A;
        letter-spacing: 0.08em;
      }
      .tick { text-align: center; }
    `;

    dataService.logPlatformActivity({
      actorRole: 'teacher',
      actorName: SCHOOL_INFO.teacherName,
      category: 'teacher',
      action: `Printed Class Passcode Register (${targetStudents.length} pupils)`,
      detail: filterSummaryLabel,
    });

    setStatusNote(`Sent class register (${targetStudents.length} pupils) to your printer.`);
    printHtmlDocument({
      title: `Pupil Register — ${filterSummaryLabel}`,
      bodyHtml: `<style>${extraStyles}</style>${bodyHtml}`,
      strictPrintOnly: true,
    });
  };

  const handleExportCsv = () => {
    if (targetStudents.length === 0) return;
    const header = ['Pupil Name', 'Year Group', 'Class', 'Login Code'];
    const csv = buildUtf8Csv(
      header,
      targetStudents.map((s) => [s.displayName, s.yearGroup, s.className, s.code])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const slug = filterSummaryLabel.replace(/[^a-z0-9]+/gi, '_').toLowerCase();
    link.href = url;
    link.download = `MyComputing_Pupil_Codes_${slug}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setStatusNote(`Downloaded CSV with ${targetStudents.length} pupil codes.`);
  };

  const selectedFilteredCount = filteredStudents.filter((s) => selectedSet.has(s.code)).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-4 backdrop-blur-xs no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Students and Pupil Codes Directory"
    >
      <div
        className="studio-card flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b-2 border-strand-systems/20 bg-blue-50/75 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-strand-systems text-white shadow-xs">
              <Users className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-ink-primary truncate">
                Students &amp; Pupil Codes · Filter &amp; Print Centre
              </h2>
              <p className="text-xs font-semibold text-strand-systems-deep truncate">
                Filter by Year Group and Class, select individual pupils, and print desk login cards or registers
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pupil codes modal"
            className="studio-btn-secondary p-1.5 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sticky Filter & Print Control Bar */}
        <div className="shrink-0 border-b border-slate-200 bg-white px-4 sm:px-6 py-3.5 space-y-3">
          {/* Row 1: Year Group Filter + Print Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-slate-500 mr-1">
                <Filter className="h-3.5 w-3.5" />
                Year:
              </span>
              {YEAR_OPTIONS.map((yg) => {
                const count =
                  yg === 'All'
                    ? rosterStudents.length
                    : rosterStudents.filter((s) => s.yearGroup === yg).length;
                const active = yearFilter === yg;
                return (
                  <button
                    key={yg}
                    type="button"
                    onClick={() => {
                      setYearFilter(yg);
                      setClassFilter('All');
                      setShowAllRows(false);
                    }}
                    className={`shrink-0 rounded-xl border-2 px-2.5 py-1 text-xs font-extrabold transition-colors whitespace-nowrap ${
                      active
                        ? 'border-strand-systems bg-strand-systems text-white shadow-xs'
                        : 'border-slate-200 bg-canvas text-slate-700 hover:border-strand-systems/50'
                    }`}
                  >
                    {yg === 'All' ? 'All Years' : yg}{' '}
                    <span className={active ? 'text-blue-100' : 'text-slate-400'}>({count})</span>
                  </button>
                );
              })}
            </div>

            {/* Print & Export Controls (Strict Print vs Download Separation) */}
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setIncludeQrCodes((prev) => !prev)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 px-2.5 py-1.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                  includeQrCodes
                    ? 'border-strand-systems bg-blue-50 text-strand-systems-deep'
                    : 'border-slate-300 bg-slate-50 text-slate-600'
                }`}
                title="Toggle scannable QR quick-login codes on printable pupil cards"
              >
                <QrCode className="h-3.5 w-3.5 shrink-0" />
                <span>QR: {includeQrCodes ? 'On' : 'Off'}</span>
              </button>
              <button
                type="button"
                disabled={targetStudents.length === 0}
                onClick={() => void handlePrintLoginCards()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-strand-systems px-3 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-strand-systems-deep disabled:opacity-40 whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5 shrink-0" />
                <span>Print Login Cards ({targetStudents.length})</span>
              </button>
              <button
                type="button"
                disabled={targetStudents.length === 0}
                onClick={handlePrintRegister}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-strand-programming bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-strand-programming-deep hover:bg-emerald-100 disabled:opacity-40 whitespace-nowrap"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
                <span>Print Register</span>
              </button>
              <button
                type="button"
                disabled={targetStudents.length === 0}
                onClick={handleExportCsv}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-slate-300 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-800 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Row 2: Dynamic Class Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <span className="shrink-0 text-xs font-extrabold uppercase tracking-wider text-slate-500 mr-1">
              Class:
            </span>
            <button
              type="button"
              onClick={() => {
                setClassFilter('All');
                setShowAllRows(false);
              }}
              className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors whitespace-nowrap ${
                effectiveClassFilter === 'All'
                  ? 'border-strand-programming bg-strand-programming text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-strand-programming/50'
              }`}
            >
              All Classes ({availableClasses.length})
            </button>
            {availableClasses.map((cls) => {
              const active = effectiveClassFilter === cls.className;
              return (
                <button
                  key={cls.className}
                  type="button"
                  onClick={() => {
                    setClassFilter(cls.className);
                    setShowAllRows(false);
                  }}
                  className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-extrabold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-strand-programming bg-strand-programming text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-emerald-50 hover:border-strand-programming/40'
                  }`}
                >
                  {cls.className}{' '}
                  <span className={active ? 'text-emerald-100' : 'text-slate-400'}>
                    ({cls.count})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Row 3: Search, Sort, Selection Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input aria-label="Search pupil name, class, or login code…"
                type="search"
                placeholder="Search pupil name, class, or login code…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="studio-input w-full pl-9 py-1.5 text-xs sm:text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <PrismSelect
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'class-name' | 'name' | 'code')}
                aria-label="Sort pupils"
                className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700"
              >
                <option value="class-name">Sort: Class &amp; Name</option>
                <option value="name">Sort: Name A–Z</option>
                <option value="code">Sort: Passcode</option>
              </PrismSelect>

              <button
                type="button"
                onClick={selectAllFiltered}
                className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-extrabold text-strand-systems-deep hover:bg-blue-100 whitespace-nowrap"
              >
                <CheckSquare className="h-3.5 w-3.5" />
                Select Shown ({filteredStudents.length})
              </button>

              {selectedFilteredCount > 0 && (
                <button
                  type="button"
                  onClick={clearSelection}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Square className="h-3.5 w-3.5" />
                  Clear ({selectedFilteredCount})
                </button>
              )}

              <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={includeSamplesInPrint}
                  onChange={(e) => setIncludeSamplesInPrint(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-strand-systems"
                />
                <span>Include Samples</span>
              </label>
            </div>
          </div>

          {statusNote && (
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900">
              <span>{statusNote}</span>
              <button
                type="button"
                onClick={() => setStatusNote(null)}
                className="text-emerald-700 hover:text-emerald-950"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 space-y-5">
          {/* Quick Preview Sample Students Strip */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Quick Preview Sample Accounts (Years 3–6)
              </h3>
              <span className="text-xs font-semibold text-slate-500">
                Preview any year group’s pupil experience in one click
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {sampleStudents.map((sample) => (
                <div
                  key={sample.code}
                  className="flex items-center justify-between gap-2 rounded-xl border-2 border-blue-200/80 bg-strand-systems-tint/50 p-2.5 min-w-0"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-strand-systems px-1.5 py-0.5 text-xs font-extrabold text-white">
                        {sample.yearGroup}
                      </span>
                      <span className="font-mono text-xs font-bold text-strand-systems-deep truncate">
                        {sample.code}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-extrabold text-slate-900 truncate">
                      {sample.displayName}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyCode(sample.code)}
                      title="Copy sample code"
                      className="studio-btn-secondary p-1.5"
                    >
                      {copiedCode === sample.code ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    {onPreviewPupil && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onPreviewPupil(sample);
                        }}
                        title={`Preview as ${sample.displayName}`}
                        className="studio-btn-primary px-2 py-1.5 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Filtered School Roster Grid with Selection Checkboxes */}
          <section className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="font-display text-sm font-extrabold text-slate-900">
                  {filterSummaryLabel}
                </h3>
                <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
                  {filteredStudents.length} pupils
                </span>
                {selectedFilteredCount > 0 && (
                  <span className="rounded-lg bg-blue-100 px-2 py-0.5 font-mono text-xs font-extrabold text-strand-systems-deep">
                    {selectedFilteredCount} ticked for print
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-slate-500">
                {selectedFilteredCount > 0
                  ? 'Printing will include only your ticked pupils.'
                  : 'Tip: Tick individual pupils or print all filtered pupils straight away.'}
              </p>
            </div>

            {filteredStudents.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
                No active pupils match this Year Group, Class, or search term.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleStudents.map((pupil) => {
                    const isChecked = selectedSet.has(pupil.code);
                    return (
                      <div
                        key={pupil.code}
                        className={`flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 transition-colors min-w-0 ${
                          isChecked
                            ? 'border-strand-systems bg-blue-50/70'
                            : 'border-slate-200 bg-slate-50/75 hover:border-slate-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleSelectPupil(pupil.code)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              isChecked
                                ? 'border-strand-systems bg-strand-systems text-white'
                                : 'border-slate-400 bg-white'
                            }`}
                          >
                            {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                              {pupil.displayName}
                            </p>
                            <p className="text-xs text-slate-600 truncate">
                              <span className="font-bold text-strand-programming">{pupil.className}</span> ·{' '}
                              {pupil.yearGroup} ·{' '}
                              <span className="font-mono font-extrabold text-strand-systems-deep">
                                {pupil.code}
                              </span>
                            </p>
                          </div>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopyCode(pupil.code)}
                            title="Copy code"
                            className="studio-btn-secondary p-1.5 text-xs"
                          >
                            {copiedCode === pupil.code ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                          {onPreviewPupil && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onPreviewPupil(pupil);
                              }}
                              title="Preview as pupil"
                              className="studio-btn-primary px-2 py-1.5 text-xs"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {!showAllRows && filteredStudents.length > visibleStudents.length && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAllRows(true)}
                      className="studio-btn-secondary text-xs px-4 py-2"
                    >
                      Show All {filteredStudents.length} Matching Pupils
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
