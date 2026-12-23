import {
  buildHouseStyleFooterHtml,
  HOUSE_STYLE_TOKENS,
  IP_COPYRIGHT,
} from './ipProtection';
import {
  exportWhitePaperPdfFromHtml,
  exportWhitePaperPdfFromNode,
} from './whitePdfPrinter';

/**
 * Resilient printing utility that works reliably inside modals, mobile browsers,
 * dark-themed devices (Samsung Browser / Android / iOS), and sandboxed preview iframes.
 * Forces pure white paper & dark ink regardless of device dark mode, and ensures
 * continuous page flow with zero blank pages or awkward gaps.
 */

export interface PrintDocumentOptions {
  title: string;
  subtitle?: string;
  bodyHtml: string;
  landscape?: boolean;
  /** When true, strictly opens the browser print dialog and NEVER downloads a file. */
  strictPrintOnly?: boolean;
}

export interface PrintElementOptions {
  title: string;
  landscape?: boolean;
  /** When true, strictly opens the browser print dialog and NEVER downloads a file. */
  strictPrintOnly?: boolean;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function collectDocumentStyles(): string {
  const parts: string[] = [];
  if (typeof document === 'undefined') return '';
  document.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
    parts.push(node.outerHTML);
  });
  return parts.join('\n');
}

function buildStandaloneHtml(options: {
  title: string;
  bodyContent: string;
  includeAppStyles: boolean;
  landscape?: boolean;
}): string {
  const { title, bodyContent, includeAppStyles, landscape = false } = options;
  const stylesBlock = includeAppStyles ? collectDocumentStyles() : '';
  const pageOrientation = landscape ? 'A4 landscape' : 'A4 portrait';

  return `<!DOCTYPE html>
<html lang="en" style="color-scheme: only light; background-color: #ffffff; color: #0f172a;">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="only light" />
  <meta name="supported-color-schemes" content="light only" />
  <title>${escapeHtml(title)}</title>
  ${stylesBlock}
  <style>
    @page {
      size: ${pageOrientation};
      margin: 10mm;
    }

    :root,
    html,
    body {
      color-scheme: only light !important;
      forced-color-adjust: none !important;
      margin: 0 !important;
      padding: 0 !important;
      position: static !important;
      overflow: visible !important;
      height: auto !important;
      min-height: 0 !important;
      width: auto !important;
      background: #ffffff !important;
      background-color: #ffffff !important;
      color: #0f172a !important;
      font-family: 'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif;
      line-height: 1.45;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    *, *::before, *::after {
      box-sizing: border-box;
      color-scheme: only light !important;
      forced-color-adjust: none !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    .print-container {
      width: 100%;
      max-width: 100%;
      padding: 0;
      margin: 0;
      background: #ffffff !important;
      color: #0f172a !important;
    }

    .no-print {
      display: none !important;
    }

    /* Force light white-paper surfaces even if the device has Dark Theme / Force Dark enabled */
    .studio-card,
    .studio-card-interactive,
    .studio-panel,
    .print-home-pack,
    .print-report-page,
    .print-sheet-wrapper,
    article,
    section,
    main,
    aside {
      background-color: #ffffff !important;
      background-image: none !important;
      color: #0f172a !important;
      box-shadow: none !important;
    }

    /* Keep dark screen-only banners readable on white paper without giant black ink blocks */
    .fancy-glass-banner,
    [class*="bg-slate-900"],
    [class*="bg-slate-950"],
    [class*="bg-indigo-950"] {
      background-color: #f8fafc !important;
      background-image: none !important;
      color: #0f172a !important;
      border-color: #cbd5e1 !important;
    }

    .fancy-glass-banner *,
    [class*="bg-slate-900"] *,
    [class*="bg-slate-950"] *,
    [class*="bg-indigo-950"] * {
      color: #0f172a !important;
    }

    /* Keep small numbered step circles & key badges crisp */
    .print-step-num {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      border-radius: 999px;
      background: #312e81 !important;
      color: #ffffff !important;
      font-weight: 700;
      font-size: 11px;
      flex-shrink: 0;
    }

    /* Continuous multi-page flow: NEVER push large sections onto a blank next page */
    .print-container,
    .print-home-pack,
    .print-report-page,
    .studio-card,
    .studio-panel,
    article,
    section,
    main,
    aside,
    div,
    ol,
    ul,
    table,
    tbody {
      break-inside: auto !important;
      page-break-inside: auto !important;
    }

    /* Keep headings glued to the first lines beneath them */
    h1, h2, h3, h4 {
      break-after: avoid !important;
      page-break-after: avoid !important;
      color: #0f172a !important;
    }

    /* Only small atomic items avoid splitting mid-line */
    li,
    tr,
    .print-code-card,
    .print-exit-slip,
    .print-certificate-page,
    .print-keep-together {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }

    /* Eliminate screen-only fixed/min heights that create empty voids on paper */
    [class*="min-h-"],
    [class*="max-h-"],
    .overflow-y-auto,
    .overflow-x-auto,
    .overflow-hidden {
      overflow: visible !important;
      min-height: 0 !important;
      max-height: none !important;
      height: auto !important;
    }

    /* Compact vertical rhythm for dense, gap-free continuous pages */
    .print-home-pack > * + *,
    .print-home-pack > div > * + *,
    .print-report-page > * + * {
      margin-top: 10px !important;
    }

    .print-home-pack section,
    .print-report-page section,
    .print-home-pack .studio-card,
    .print-report-page .studio-card {
      padding: 10px 12px !important;
      margin-bottom: 8px !important;
      border: 1px solid #cbd5e1 !important;
      border-radius: 8px !important;
    }

    .print-only-header {
      border-bottom: 2px solid #1e1b4b;
      padding-bottom: 8px;
      margin-bottom: 12px;
    }
    .print-only-header h1 {
      margin: 0;
      font-size: 19px;
      font-weight: 800;
      color: #0f172a;
    }
    .print-only-header p {
      margin: 3px 0 0;
      font-size: 12px;
      color: #475569;
    }
    .print-card {
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 10px 12px;
      margin-bottom: 10px;
      background: #ffffff !important;
      color: #0f172a !important;
      break-inside: auto;
      page-break-inside: auto;
    }
    .print-note {
      border: 1px solid #c7d2fe;
      background: #eef2ff !important;
      border-radius: 8px;
      padding: 8px 12px;
      margin-bottom: 10px;
      font-size: 13px;
      color: #1e1b4b !important;
    }
    .print-tip {
      border: 1px solid #a7f3d0;
      background: #ecfdf5 !important;
      border-radius: 8px;
      padding: 8px 12px;
      margin-top: 10px;
      font-size: 13px;
      color: #064e3b !important;
    }
    .print-steps {
      list-style: none;
      padding: 0;
      margin: 10px 0;
    }
    .print-steps li {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 8px 10px;
      margin-bottom: 6px;
      font-size: 13px;
      background: #ffffff !important;
      color: #0f172a !important;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .print-toolbar {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-bottom: 12px;
      padding-bottom: 8px;
      border-bottom: 1px dashed #cbd5e1;
    }
    .print-toolbar button {
      background: #312e81;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      padding: 8px 14px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .hidden.print\\:block {
      display: block !important;
    }
    img, svg {
      max-width: 100% !important;
      height: auto;
      break-inside: avoid;
    }

    @media print {
      .print-toolbar, .no-print {
        display: none !important;
      }
      button:not(.print-keep-btn) {
        display: none !important;
      }
      button.print-keep-btn {
        display: flex !important;
        background: transparent !important;
        border: none !important;
        padding: 0 !important;
        color: #0f172a !important;
        text-align: left !important;
        box-shadow: none !important;
      }
    }
  </style>
</head>
<body style="color-scheme: only light; background-color: #ffffff; color: #0f172a;">
  <div class="print-container">
    ${
      bodyContent.includes('hs-doc-header')
        ? ''
        : `<div class="hs-doc-header" style="margin-bottom:14px;border:1.5px solid #cbd5e1;border-radius:10px;overflow:hidden;background:#ffffff;page-break-inside:avoid;">
            <div style="display:grid;grid-template-columns:repeat(4,1fr);height:5px;width:100%;">
              <div style="background:${HOUSE_STYLE_TOKENS.cobalt};"></div>
              <div style="background:${HOUSE_STYLE_TOKENS.vermilion};"></div>
              <div style="background:${HOUSE_STYLE_TOKENS.emerald};"></div>
              <div style="background:${HOUSE_STYLE_TOKENS.marigold};"></div>
            </div>
            <div style="padding:10px 14px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
              <div>
                <div style="font-size:9.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:${HOUSE_STYLE_TOKENS.cobalt};">
                  ${escapeHtml(HOUSE_STYLE_TOKENS.schoolName)} · ${escapeHtml(HOUSE_STYLE_TOKENS.department)}
                </div>
                <div style="font-size:15px;font-weight:900;color:${HOUSE_STYLE_TOKENS.ink};margin-top:2px;">
                  ${escapeHtml(title)}
                </div>
              </div>
              <div style="text-align:right;font-size:10px;color:${HOUSE_STYLE_TOKENS.slate};white-space:nowrap;">
                <div style="font-weight:800;color:${HOUSE_STYLE_TOKENS.ink};">MyComputing · KS2</div>
                <div>${escapeHtml(IP_COPYRIGHT.shortNotice)}</div>
              </div>
            </div>
          </div>`
    }
    ${bodyContent}
    ${bodyContent.includes('hs-doc-footer') ? '' : buildHouseStyleFooterHtml()}
  </div>
</body>
</html>`;
}

function downloadPrintableHtml(title: string, fullHtml: string): void {
  const safeName = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'printable-sheet';
  const htmlWithToolbar = fullHtml.replace(
    '<div class="print-container">',
    `<div class="print-container"><div class="print-toolbar no-print"><button onclick="window.print()">Print This Sheet</button></div>`
  );
  const blob = new Blob([htmlWithToolbar], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${safeName}.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function triggerIframePrint(
  fullHtml: string,
  title: string,
  strictPrintOnly = false
): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  try {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.title = title;
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '1px';
    iframe.style.height = '1px';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.style.border = '0';
    iframe.style.colorScheme = 'only light';
    iframe.style.backgroundColor = '#ffffff';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentDocument || iframe.contentWindow?.document;
    const frameWin = iframe.contentWindow;
    if (!frameDoc || !frameWin) {
      iframe.remove();
      if (strictPrintOnly) {
        try {
          window.print();
        } catch {
          // Strict print-only mode never triggers a file download
        }
      } else {
        downloadPrintableHtml(title, fullHtml);
      }
      return;
    }

    let cleanedUp = false;
    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      window.setTimeout(() => {
        iframe.remove();
      }, 1000);
    };

    frameDoc.open();
    frameDoc.write(fullHtml);
    frameDoc.close();

    const runPrint = () => {
      try {
        frameWin.focus();
        frameWin.onafterprint = cleanup;
        frameWin.print();
        window.setTimeout(cleanup, 15000);
      } catch {
        cleanup();
        try {
          window.print();
        } catch {
          if (!strictPrintOnly) {
            downloadPrintableHtml(title, fullHtml);
          }
        }
      }
    };

    if (frameDoc.readyState === 'complete') {
      window.setTimeout(runPrint, 280);
    } else {
      iframe.onload = () => window.setTimeout(runPrint, 280);
      window.setTimeout(runPrint, 900);
    }
  } catch {
    try {
      window.print();
    } catch {
      if (!strictPrintOnly) {
        downloadPrintableHtml(title, fullHtml);
      }
    }
  }
}

/**
 * Detects devices/browsers whose Force Dark / Dark Theme engine turns HTML printouts
 * black (notably Samsung Internet on Android and mobile browsers in dark mode).
 */
function shouldForceWhitePdfExport(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isSamsungBrowser = /SamsungBrowser/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const prefersDark =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  return isSamsungBrowser || prefersDark || isAndroid;
}

/**
 * Prints a clean standalone document (Help Sheets, Short Term Plans, Resource Packs).
 * When strictPrintOnly is true, strictly prints and NEVER triggers a download.
 */
export function printHtmlDocument(options: PrintDocumentOptions): void {
  if (!options.strictPrintOnly && shouldForceWhitePdfExport()) {
    try {
      exportWhitePaperPdfFromHtml(options.bodyHtml, {
        title: options.title,
        subtitle: options.subtitle,
        landscape: options.landscape,
      });
      return;
    } catch {
      // Fall back to iframe print below if PDF generation encounters an issue
    }
  }

  const headerHtml = `
    <div class="print-only-header">
      <h1>${escapeHtml(options.title)}</h1>
      ${options.subtitle ? `<p>${escapeHtml(options.subtitle)}</p>` : ''}
    </div>
  `;
  const fullHtml = buildStandaloneHtml({
    title: options.title,
    bodyContent: `${headerHtml}${options.bodyHtml}`,
    includeAppStyles: false,
    landscape: options.landscape,
  });
  triggerIframePrint(fullHtml, options.title, Boolean(options.strictPrintOnly));
}

/**
 * Prints a specific live DOM element on pure white paper with continuous page flow.
 * When strictPrintOnly is true, strictly prints and NEVER triggers a file download.
 */
export function printDomElement(
  element: HTMLElement | null,
  options: PrintElementOptions
): void {
  if (!element) {
    try {
      window.print();
    } catch {
      // Ignore if unavailable
    }
    return;
  }

  if (!options.strictPrintOnly && shouldForceWhitePdfExport()) {
    try {
      exportWhitePaperPdfFromNode(element, {
        title: options.title,
        landscape: options.landscape,
      });
      return;
    } catch {
      // Fall back to iframe print below if PDF generation encounters an issue
    }
  }

  const clone = element.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('.no-print').forEach((el) => el.remove());

  // Make hidden print:block sections visible inside the printed snapshot; strip remaining hidden blocks
  clone.querySelectorAll('.hidden').forEach((el) => {
    const cls = typeof el.className === 'string' ? el.className : '';
    if (cls.includes('print:block')) {
      el.classList.remove('hidden');
    } else {
      el.remove();
    }
  });

  // Remove empty wrapper divs left behind after stripping .no-print children so no blank gaps appear
  clone.querySelectorAll('div, section, aside').forEach((el) => {
    if (
      el.children.length === 0 &&
      (!el.textContent || el.textContent.trim().length === 0)
    ) {
      el.remove();
    }
  });

  const fullHtml = buildStandaloneHtml({
    title: options.title,
    bodyContent: clone.outerHTML,
    includeAppStyles: true,
    landscape: options.landscape,
  });
  triggerIframePrint(fullHtml, options.title, Boolean(options.strictPrintOnly));
}

/**
 * Helper to safely escape text when composing custom printable HTML blocks.
 */
export { escapeHtml as escapePrintHtml };
