import {
  buildHouseStyleFooterHtml,
  buildHouseStyleHeaderHtml,
  buildHouseStylePrintCss,
  buildHouseStyleWatermarkHtml,
  HOUSE_STYLE_TOKENS,
} from './ipProtection';

/**
 * Resilient printing utility that works reliably inside modals, mobile browsers,
 * dark-themed devices (Samsung Browser / Android / iOS), and sandboxed preview iframes.
 * Forces pure white paper, official NIS West Bay House Style crest header, subtle
 * preview watermark, and dark ink regardless of device dark mode.
 */

export interface PrintDocumentOptions {
  title: string;
  subtitle?: string;
  documentType?: string;
  bodyHtml: string;
  landscape?: boolean;
  /** Render subtle diagonal House-Style preview watermark behind text (default true). */
  showWatermark?: boolean;
  /** When true, strictly opens the browser print dialog and NEVER downloads a file. */
  strictPrintOnly?: boolean;
}

export interface PrintElementOptions {
  title: string;
  subtitle?: string;
  documentType?: string;
  landscape?: boolean;
  /** Render subtle diagonal House-Style preview watermark behind text (default true). */
  showWatermark?: boolean;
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

export function buildStandaloneHtml(options: {
  title: string;
  subtitle?: string;
  documentType?: string;
  bodyContent: string;
  includeAppStyles: boolean;
  landscape?: boolean;
  showWatermark?: boolean;
}): string {
  const {
    title,
    subtitle,
    documentType = 'Official Computing Document',
    bodyContent,
    includeAppStyles,
    landscape = false,
    showWatermark = true,
  } = options;
  const stylesBlock = includeAppStyles ? collectDocumentStyles() : '';
  const isCertificateDoc = bodyContent.includes('print-certificate-page');
  const pageOrientation = landscape ? 'A4 landscape' : 'A4 portrait';
  const pageMargin = isCertificateDoc ? '8mm' : '10mm';

  return `<!DOCTYPE html>
<html lang="en" style="color-scheme: only light; background-color: #ffffff; color: #0f172a;">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="only light" />
  <meta name="supported-color-schemes" content="light only" />
  <title>${escapeHtml(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Cormorant+Garamond:ital,wght@0,600;1,700&family=IBM+Plex+Mono:wght@500;700&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet" />
  ${stylesBlock}
  <style>
    @page {
      size: ${pageOrientation};
      margin: ${pageMargin};
    }

    ${buildHouseStylePrintCss()}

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

    /* Force light white-paper surfaces even if the device has Dark Theme / Force Dark enabled
       while preserving the warm archival paper mat on formal House-Style certificates */
    .studio-card,
    .studio-card-interactive,
    .studio-panel,
    .print-home-pack,
    .print-report-page,
    .print-sheet-wrapper,
    article:not(.print-certificate-page),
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
    [class*="bg-[#0D1A3B]"] {
      background-color: #f8fafc !important;
      background-image: none !important;
      color: #0f172a !important;
      border-color: #cbd5e1 !important;
    }

    .fancy-glass-banner *,
    [class*="bg-slate-900"] *,
    [class*="bg-slate-950"] *,
    [class*="bg-[#0D1A3B]"] * {
      color: #0f172a !important;
    }

    /* Keep small numbered step circles & key badges crisp in official NIS West Bay Royal Navy */
    .print-step-num {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      border-radius: 999px;
      background: #1E3A8A !important;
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
      border-bottom: 2px solid #1E3A8A;
      padding-bottom: 8px;
      margin-bottom: 12px;
    }
    .print-only-header h1 {
      margin: 0;
      font-family: 'Bricolage Grotesque', 'Plus Jakarta Sans', system-ui, sans-serif;
      font-size: 19px;
      font-weight: 800;
      color: #111827;
    }
    .print-only-header p {
      margin: 3px 0 0;
      font-size: 12px;
      color: #475467;
    }
    .print-card {
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 10px 12px;
      margin-bottom: 10px;
      background: #ffffff !important;
      color: #111827 !important;
      break-inside: auto;
      page-break-inside: auto;
    }
    .print-note {
      border: 1px solid #BFDBFE;
      border-left: 4px solid #2554D4;
      background: #EEF3FF !important;
      border-radius: 8px;
      padding: 8px 12px;
      margin-bottom: 10px;
      font-size: 13px;
      color: #1E3A8A !important;
    }
    .print-tip {
      border: 1px solid #A7F3D0;
      border-left: 4px solid #0F8B6D;
      background: #ECFBF6 !important;
      border-radius: 8px;
      padding: 8px 12px;
      margin-top: 10px;
      font-size: 13px;
      color: #065F46 !important;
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
      color: #111827 !important;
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
      background: #2554D4;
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
<body style="color-scheme: only light; background-color: #ffffff; color: #111827;">
  ${showWatermark && !isCertificateDoc && !bodyContent.includes('hs-doc-watermark') ? buildHouseStyleWatermarkHtml() : ''}
  <div class="print-container hs-body" style="position:relative;z-index:1;">
    ${
      /hs-doc-header|nis-stp-page|print-certificate-page|print-report-page/.test(bodyContent)
        ? ''
        : buildHouseStyleHeaderHtml({
            documentType,
            title,
            subtitle,
            metaRight: [HOUSE_STYLE_TOKENS.department],
          })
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
    /<div class="print-container"[^>]*>/,
    (match) => `${match}<div class="print-toolbar no-print"><button onclick="window.print()">Print This Sheet</button></div>`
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
 * Restricts jsPDF fallback strictly to Samsung Internet whose Force Dark engine
 * ignores CSS `color-scheme: only light` on HTML printouts.
 * Chrome, Safari, Edge, and Firefox print full NIS West Bay House-Style HTML on
 * pure #FFFFFF paper natively even when OS dark mode is enabled.
 */
export function shouldForceWhitePdfExport(userAgentOverride?: string): boolean {
  if (typeof userAgentOverride === 'string') {
    return /SamsungBrowser/i.test(userAgentOverride);
  }
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /SamsungBrowser/i.test(ua);
}

/**
 * Prints a clean standalone document (Help Sheets, Short Term Plans, Resource Packs).
 * When strictPrintOnly is true, strictly prints and NEVER triggers a download.
 */
export function printHtmlDocument(options: PrintDocumentOptions): void {
  const fullHtml = buildStandaloneHtml({
    title: options.title,
    subtitle: options.subtitle,
    documentType: options.documentType ?? 'Computing Learning Resource',
    bodyContent: options.bodyHtml,
    includeAppStyles: false,
    landscape: options.landscape,
    showWatermark: options.showWatermark ?? true,
  });

  if (!options.strictPrintOnly && shouldForceWhitePdfExport()) {
    void import('./whitePdfPrinter')
      .then(({ exportWhitePaperPdfFromHtml }) => {
        exportWhitePaperPdfFromHtml(options.bodyHtml, {
          title: options.title,
          subtitle: options.subtitle,
          landscape: options.landscape,
          showWatermark: options.showWatermark,
        });
      })
      .catch(() => {
        triggerIframePrint(fullHtml, options.title, false);
      });
    return;
  }

  triggerIframePrint(fullHtml, options.title, Boolean(options.strictPrintOnly));
}

/**
 * Prints a specific live DOM element on pure white paper with continuous page flow
 * and unified NIS West Bay House Style crest header & watermark.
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

  const clone = element.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('.no-print').forEach((el) => el.remove());

  clone.querySelectorAll('.hidden').forEach((el) => {
    const cls = typeof el.className === 'string' ? el.className : '';
    if (cls.includes('print:block')) {
      el.classList.remove('hidden');
    } else {
      el.remove();
    }
  });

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
    subtitle: options.subtitle,
    documentType: options.documentType ?? 'Official Computing Document',
    bodyContent: clone.outerHTML,
    includeAppStyles: true,
    landscape: options.landscape,
    showWatermark: options.showWatermark ?? true,
  });

  if (!options.strictPrintOnly && shouldForceWhitePdfExport()) {
    void import('./whitePdfPrinter')
      .then(({ exportWhitePaperPdfFromNode }) => {
        exportWhitePaperPdfFromNode(element, {
          title: options.title,
          subtitle: options.subtitle,
          landscape: options.landscape,
          showWatermark: options.showWatermark,
        });
      })
      .catch(() => {
        triggerIframePrint(fullHtml, options.title, false);
      });
    return;
  }

  triggerIframePrint(fullHtml, options.title, Boolean(options.strictPrintOnly));
}

/**
 * Helper to safely escape text when composing custom printable HTML blocks.
 */
export { escapeHtml as escapePrintHtml };
