import {
  buildHouseStyleFooterHtml,
  buildHouseStyleHeaderHtml,
  buildHouseStylePrintCss,
  buildHouseStyleWatermarkHtml,
  HOUSE_STYLE_TOKENS,
} from './ipProtection';

/**
 * Resilient printing utility that works reliably inside modals, mobile browsers,
 * dark-themed devices, and sandboxed preview iframes.
 * Forces pure white paper, official NIS West Bay House Style crest header, subtle
 * preview watermark, repeating Royal Navy table headers, and dark ink regardless of device dark mode.
 */

export interface PrintDocumentOptions {
  title: string;
  subtitle?: string;
  documentType?: string;
  bodyHtml: string;
  landscape?: boolean;
  /** Render subtle diagonal House-Style preview watermark behind text (default true). */
  showWatermark?: boolean;
  /** Skip the default top crest header when bodyHtml provides its own header per page. */
  omitDefaultHeader?: boolean;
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
  /** Skip the default top crest header when the element already includes one. */
  omitDefaultHeader?: boolean;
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
  omitDefaultHeader?: boolean;
}): string {
  const {
    title,
    subtitle,
    documentType = 'Official Computing Document',
    bodyContent,
    includeAppStyles,
    landscape = false,
    showWatermark = true,
    omitDefaultHeader = false,
  } = options;
  const stylesBlock = includeAppStyles ? collectDocumentStyles() : '';
  const isCertificateDoc = bodyContent.includes('print-certificate-page');
  const hasOwnHeader =
    omitDefaultHeader ||
    /hs-doc-header|nis-stp-page|print-certificate-page|print-report-page/.test(bodyContent);
  const hasOwnFooter = bodyContent.includes('hs-doc-footer');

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
  <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Cormorant+Garamond:ital,wght@0,600;1,700&family=IBM+Plex+Mono:wght@500;700&family=Noto+Sans+Arabic:wght@500;700;800&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet" />
  ${stylesBlock}
  <style>
    ${buildHouseStylePrintCss({ landscape })}

    .print-toolbar {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-bottom: 12px;
      padding: 8px 12px;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
    }
    .print-toolbar button {
      background: #1e3a8a;
      color: #ffffff;
      border: 1px solid #0f172a;
      border-radius: 8px;
      padding: 6px 14px;
      font-weight: 700;
      font-size: 12px;
      cursor: pointer;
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

    /* Flatten screen glass cards cleanly when printing live DOM nodes */
    .studio-card,
    .studio-card-interactive,
    .studio-panel,
    .modern-bento-tile,
    .liquid-glass,
    .liquid-glass-card,
    .liquid-glass-pro {
      background-color: #ffffff !important;
      background-image: none !important;
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
      box-shadow: none !important;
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
      background: #1e3a8a !important;
      color: #ffffff !important;
      font-weight: 700;
      font-size: 11px;
      flex-shrink: 0;
    }

    .print-container {
      width: 100%;
      max-width: 100%;
      padding: 0;
      margin: 0;
      background: #ffffff;
      color: #0f172a;
      break-inside: auto;
      page-break-inside: auto;
    }

    .no-print {
      display: none !important;
    }

    @media screen {
      body {
        padding: 18px;
        background: #f1f5f9 !important;
      }
      .print-container {
        max-width: ${landscape ? '297mm' : '210mm'};
        margin: 0 auto;
        padding: 12mm;
        background: #ffffff !important;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        box-shadow: 0 8px 30px rgba(15, 23, 42, 0.12);
      }
      .no-print.print-toolbar {
        display: flex !important;
      }
    }

    @media print {
      .no-print,
      button:not(.print-keep-btn),
      nav {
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
      hasOwnHeader
        ? ''
        : buildHouseStyleHeaderHtml({
            documentType,
            title,
            subtitle,
            metaRight: [HOUSE_STYLE_TOKENS.department],
          })
    }
    ${bodyContent}
    ${hasOwnFooter ? '' : buildHouseStyleFooterHtml()}
  </div>
</body>
</html>`;
}

function downloadPrintableHtml(title: string, fullHtml: string): void {
  const safeName =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'printable-sheet';
  const htmlWithToolbar = fullHtml.replace(
    /<div class="print-container"[^>]*>/,
    (match) =>
      `${match}<div class="print-toolbar no-print"><button onclick="window.print()">Print This Sheet</button></div>`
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

    const sanitisedHtml = fullHtml
      .replace(/<script\b[\s\S]*?<\/script>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1=$2#$2');

    frameDoc.open();
    frameDoc.write(sanitisedHtml);
    frameDoc.close();

    let printTriggered = false;
    const runPrint = () => {
      if (printTriggered) return;
      printTriggered = true;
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
            downloadPrintableHtml(title, sanitisedHtml);
          }
        }
      }
    };

    const waitForReadyAndPrint = () => {
      const fontsReady =
        'fonts' in frameDoc && frameDoc.fonts?.ready
          ? frameDoc.fonts.ready.catch(() => {})
          : Promise.resolve();
      const imgs = Array.from(frameDoc.querySelectorAll('img'));
      const imgReady = Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : typeof img.decode === 'function'
              ? img.decode().catch(() => {})
              : new Promise<void>((res) => {
                  img.addEventListener('load', () => res(), { once: true });
                  img.addEventListener('error', () => res(), { once: true });
                })
        )
      );
      void Promise.race([
        Promise.all([fontsReady, imgReady]),
        new Promise<void>((res) => window.setTimeout(res, 1200)),
      ]).then(() => window.setTimeout(runPrint, 60));
    };

    if (frameDoc.readyState === 'complete') {
      waitForReadyAndPrint();
    } else {
      iframe.onload = waitForReadyAndPrint;
      window.setTimeout(runPrint, 1500);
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
 * Strictly detects Samsung Internet browser whose Force Dark engine turns HTML printouts
 * black even with `color-scheme: only light`. All desktop/iOS/Android Chrome/Safari/Edge/Firefox
 * browsers (including OS Dark Mode!) print the full formatted House-Style HTML on pure white paper.
 */
export function shouldForceWhitePdfExport(userAgentOverride?: string): boolean {
  if (typeof userAgentOverride === 'string') {
    return /SamsungBrowser/i.test(userAgentOverride);
  }
  if (typeof navigator === 'undefined') return false;
  return /SamsungBrowser/i.test(navigator.userAgent || '');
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
    omitDefaultHeader: options.omitDefaultHeader,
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
  clone
    .querySelectorAll('.no-print, nav, button:not(.print-keep-btn), input, select, textarea')
    .forEach((el) => el.remove());

  clone.querySelectorAll('.hidden').forEach((el) => {
    const cls = typeof el.className === 'string' ? el.className : '';
    if (cls.includes('print:block')) {
      el.classList.remove('hidden');
    } else {
      el.remove();
    }
  });

  clone.querySelectorAll<HTMLElement>('[style]').forEach((el) => {
    if (el.style.backdropFilter) el.style.backdropFilter = 'none';
    if (
      el.style.overflow === 'auto' ||
      el.style.overflow === 'scroll' ||
      el.style.overflowY === 'auto'
    ) {
      el.style.overflow = 'visible';
      el.style.overflowY = 'visible';
    }
    if (el.style.maxHeight) el.style.maxHeight = 'none';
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
    omitDefaultHeader: options.omitDefaultHeader,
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
