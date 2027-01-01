import { useMemo, useState } from 'react';
import {
  deriveReportTitle,
  downloadHouseStylePdf,
  type InlineSegment,
  parseAgentReportBlocks,
  parseInlineSegments,
  printHouseStyleReport,
  reportToCleanPlainText,
} from '../../utils/houseStyleReportFormatter';
import { FourStrandBar, SCHOOL_INFO } from './SchoolBrandMark';

export interface HouseStyleReportViewProps {
  content: string;
  prompt?: string;
  teacherName?: string;
  title?: string;
}

function renderInline(text: string) {
  const segments: InlineSegment[] = parseInlineSegments(text);
  return segments.map((seg, idx) => {
    if (seg.type === 'bold') {
      return (
        <strong key={idx} className="font-bold text-slate-900 dark:text-white">
          {seg.text}
        </strong>
      );
    }
    if (seg.type === 'italic') {
      return (
        <em key={idx} className="italic">
          {seg.text}
        </em>
      );
    }
    if (seg.type === 'code') {
      return (
        <code
          key={idx}
          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[12px] font-medium text-strand-systems-deep dark:bg-slate-800 dark:text-blue-200"
        >
          {seg.text}
        </code>
      );
    }
    return <span key={idx}>{seg.text}</span>;
  });
}

/**
 * Displays Super Agent output as a clean, printable MyComputing House-Style
 * brief with one-click Print A4, Download PDF, Copy Clean Text, and optional
 * Raw Source toggle.
 */
export function HouseStyleReportView({
  content,
  prompt,
  teacherName,
  title,
}: HouseStyleReportViewProps) {
  const [copied, setCopied] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [pdfNotice, setPdfNotice] = useState('');

  const generatedAt = useMemo(() => new Date(), [content]);
  const resolvedTitle = useMemo(() => title || deriveReportTitle(content, prompt), [title, content, prompt]);
  const blocks = useMemo(() => parseAgentReportBlocks(content), [content]);
  const dateStr = useMemo(
    () =>
      generatedAt.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    [generatedAt]
  );

  const reportParams = {
    title: resolvedTitle,
    prompt,
    teacherName: teacherName || SCHOOL_INFO.teacherName,
    content,
    generatedAt,
  };

  const handleCopy = async () => {
    const plain = reportToCleanPlainText(reportParams);
    try {
      await navigator.clipboard.writeText(plain);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = plain;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPdf = () => {
    downloadHouseStylePdf(reportParams);
    setPdfNotice('House-style PDF downloaded.');
    window.setTimeout(() => setPdfNotice(''), 2600);
  };

  const handlePrint = () => {
    printHouseStyleReport(reportParams);
  };

  return (
    <div className="space-y-3">
      {/* Action bar — symmetric 44px touch targets */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <button
          type="button"
          onClick={handlePrint}
          className="min-h-[44px] rounded-lg bg-blue-800 px-3.5 text-xs font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          Print A4
        </button>
        <button
          type="button"
          onClick={handleDownloadPdf}
          className="min-h-[44px] rounded-lg border border-blue-200 bg-blue-50 px-3.5 text-xs font-semibold text-blue-900 transition hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-blue-700 dark:bg-blue-950/60 dark:text-blue-200"
        >
          Download PDF
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          {copied ? 'Copied Clean Text' : 'Copy Clean Text'}
        </button>
        <button
          type="button"
          aria-pressed={showRaw}
          onClick={() => setShowRaw((v) => !v)}
          className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {showRaw ? 'House-Style View' : 'View Raw'}
        </button>
      </div>

      {pdfNotice && (
        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300" role="status">
          {pdfNotice}
        </p>
      )}

      {showRaw ? (
        <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border border-slate-300 bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100">
          {content}
        </pre>
      ) : (
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
          {/* House-Style top 4-strand accent bar */}
          <div className="px-5 pt-4">
            <FourStrandBar className="w-full" heightClass="h-1" />
          </div>

          {/* Branded document header */}
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={SCHOOL_INFO.logoUrl}
                alt="MyComputing emblem"
                className="h-10 w-10 shrink-0 object-contain"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-blue-900 dark:text-blue-300">
                  {SCHOOL_INFO.platformName}
                </p>
                <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                  {SCHOOL_INFO.tagline} · {SCHOOL_INFO.schoolName}
                </p>
              </div>
            </div>
            <div className="text-left text-xs text-slate-600 sm:text-right dark:text-slate-400">
              <p className="font-bold text-slate-900 dark:text-slate-100">
                {teacherName || SCHOOL_INFO.teacherName}
              </p>
              <p>{dateStr}</p>
            </div>
          </header>

          {/* Clean formatted report body */}
          <div className="space-y-3.5 px-5 py-5 text-sm leading-relaxed">
            {blocks.map((block, idx) => {
              if (block.type === 'heading') {
                return (
                  <h3
                    key={idx}
                    className={`border-b border-slate-200 pb-1.5 font-extrabold tracking-tight text-blue-900 dark:border-slate-700 dark:text-blue-300 ${
                      block.level === 1 ? 'text-lg' : block.level === 2 ? 'text-base' : 'text-[15px]'
                    } ${idx > 0 ? 'pt-2' : ''}`}
                  >
                    {block.text}
                  </h3>
                );
              }
              if (block.type === 'paragraph') {
                return (
                  <p key={idx} className="text-slate-800 dark:text-slate-200">
                    {renderInline(block.text)}
                  </p>
                );
              }
              if (block.type === 'bullets') {
                return (
                  <ul key={idx} className="space-y-2 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/70">
                    {block.items.map((item, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2.5 text-slate-800 dark:text-slate-200"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-strand-systems-deep dark:bg-blue-400"
                        />
                        <span className="min-w-0 flex-1">
                          {item.label ? (
                            <>
                              <strong className="font-bold text-slate-900 dark:text-white">
                                {item.label}:
                              </strong>{' '}
                              {renderInline(item.value ?? '')}
                            </>
                          ) : (
                            renderInline(item.text)
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                );
              }
              if (block.type === 'numbered') {
                return (
                  <ol key={idx} className="space-y-2 pl-0">
                    {block.items.map((item, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-3 text-slate-800 dark:text-slate-200"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-blue-100 text-xs font-extrabold tabular-nums text-blue-900 dark:bg-blue-900/60 dark:text-blue-200">
                          {i + 1}
                        </span>
                        <span className="min-w-0 flex-1 pt-0.5">
                          {item.label ? (
                            <>
                              <strong className="font-bold text-slate-900 dark:text-white">
                                {item.label}:
                              </strong>{' '}
                              {renderInline(item.value ?? '')}
                            </>
                          ) : (
                            renderInline(item.text)
                          )}
                        </span>
                      </li>
                    ))}
                  </ol>
                );
              }
              if (block.type === 'table') {
                return (
                  <div key={idx} className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-blue-50 text-blue-900 dark:bg-slate-800 dark:text-blue-200">
                          {block.headers.map((h, hi) => (
                            <th key={hi} className="border-b border-slate-200 px-3 py-2 font-bold dark:border-slate-700">
                              {h.replace(/\*\*/g, '')}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {block.rows.map((row, ri) => (
                          <tr
                            key={ri}
                            className={ri % 2 === 1 ? 'bg-slate-50/70 dark:bg-slate-800/40' : ''}
                          >
                            {row.map((cell, ci) => (
                              <td
                                key={ci}
                                className="border-t border-slate-200 px-3 py-2 tabular-nums text-slate-800 dark:border-slate-700 dark:text-slate-200"
                              >
                                {renderInline(cell)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }
              if (block.type === 'code') {
                return (
                  <pre
                    key={idx}
                    className="overflow-x-auto whitespace-pre-wrap rounded-xl bg-slate-900 p-3.5 font-mono text-xs leading-relaxed text-slate-100"
                  >
                    {block.code}
                  </pre>
                );
              }
              return <hr key={idx} className="border-slate-200 dark:border-slate-700" />;
            })}
          </div>

          {/* House-Style footer */}
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400">
            <span>
              {SCHOOL_INFO.platformName} · {SCHOOL_INFO.schoolName}
            </span>
            <span>
              {teacherName || SCHOOL_INFO.teacherName} · {dateStr}
            </span>
          </footer>
        </article>
      )}
    </div>
  );
}

export default HouseStyleReportView;
