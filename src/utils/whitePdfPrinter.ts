import { jsPDF } from 'jspdf';
import {
  type HouseStyleCertificatePayload,
  drawHouseStyleCertificatePage,
  exportHouseStyleCertificatesPdf,
  getCachedCertificateAssets,
} from './houseStyleCertificatePdf';
import { HOUSE_STYLE_STRAND_RGB, HOUSE_STYLE_TOKENS, IP_COPYRIGHT } from './ipProtection';

/**
 * Pure-white A4 vector PDF generator powered by jsPDF.
 * Enforces official NIS West Bay / MyComputing House Style (4-strand crown bar,
 * school crest header, subtle preview watermark, and crisp dark-ink copyright footer)
 * on every generated PDF regardless of device dark mode.
 */

export interface WhitePdfOptions {
  title: string;
  subtitle?: string;
  landscape?: boolean;
  showWatermark?: boolean;
}

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** Detect whether text contains Arabic characters requiring Unicode RTL rendering */
export function hasArabicText(text: string): boolean {
  return ARABIC_CHAR_RE.test(text);
}

/** Normalise Unicode punctuation/symbols while preserving both Latin-1 and Arabic script */
export function cleanPdfText(raw: string): string {
  return raw
    .replace(/\u2018|\u2019|\u2032/g, "'")
    .replace(/\u201C|\u201D|\u2033/g, '"')
    .replace(/\u2014/g, ' - ')
    .replace(/\u2013/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00B7|\u2022/g, ' | ')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u2194/g, '<->')
    .replace(/\u2713|\u2714|\u2705/g, '[OK]')
    .replace(/\u00A0/g, ' ')
    // Preserve Latin-1 printable characters plus Arabic Unicode blocks; strip unsupported emojis/icons
    .replace(/[^\x20-\x7E\xA1-\xFF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\n]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function isPrimarilyArabic(text: string): boolean {
  const arabicCount = (text.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/g) ?? []).length;
  const latinCount = (text.match(/[A-Za-z]/g) ?? []).length;
  return arabicCount > 0 && arabicCount >= latinCount;
}

interface CanvasTextRenderResult {
  dataUrl: string;
  widthMm: number;
  heightMm: number;
  lineCount: number;
}

/**
 * Renders Arabic or bilingual EN/AR text using the browser's native HarfBuzz/CoreText
 * font shaping engine onto a crisp high-DPI offscreen canvas for embedding in jsPDF.
 */
function renderUnicodeTextToCanvasImage(opts: {
  text: string;
  maxWidthMm: number;
  fontSizePt: number;
  lineHeightMm: number;
  bold?: boolean;
  colorCss: string;
  align?: 'left' | 'right' | 'center' | 'auto';
}): CanvasTextRenderResult | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const pxPerMm = 6; // ~152 DPI crisp print rendering
  const fontSizePx = Math.max(10, Math.round(opts.fontSizePt * 0.352778 * pxPerMm * 1.12));
  const lineHeightPx = Math.max(fontSizePx + 4, Math.round(opts.lineHeightMm * pxPerMm));
  const maxWidthPx = Math.max(40, Math.round(opts.maxWidthMm * pxPerMm));
  const fontSpec = `${opts.bold ? '700' : '400'} ${fontSizePx}px "Noto Sans Arabic", "Segoe UI", "Geeza Pro", "Tahoma", Arial, sans-serif`;

  ctx.font = fontSpec;
  const rtl = isPrimarilyArabic(opts.text);
  const resolvedAlign: 'left' | 'right' | 'center' =
    opts.align && opts.align !== 'auto' ? opts.align : rtl ? 'right' : 'left';

  // Wrap paragraphs cleanly across maxWidthPx
  const wrappedLines: string[] = [];
  const rawParagraphs = opts.text.split(/\n+/);
  for (const para of rawParagraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidthPx - 4) {
        current = candidate;
      } else {
        wrappedLines.push(current);
        current = words[i];
      }
    }
    wrappedLines.push(current);
  }

  if (wrappedLines.length === 0) return null;

  const padY = 4;
  canvas.width = maxWidthPx;
  canvas.height = wrappedLines.length * lineHeightPx + padY * 2;

  // Re-apply font & styling after resizing canvas
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = fontSpec;
  ctx.fillStyle = opts.colorCss;
  ctx.textBaseline = 'top';
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.textAlign = resolvedAlign;

  const drawX =
    resolvedAlign === 'right'
      ? canvas.width - 2
      : resolvedAlign === 'center'
        ? canvas.width / 2
        : 2;

  wrappedLines.forEach((line, idx) => {
    ctx.fillText(line, drawX, padY + idx * lineHeightPx);
  });

  return {
    dataUrl: canvas.toDataURL('image/png'),
    widthMm: canvas.width / pxPerMm,
    heightMm: canvas.height / pxPerMm,
    lineCount: wrappedLines.length,
  };
}

function getSafeFilename(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `${base || 'mycomputing-document'}.pdf`;
}

function showWhitePdfToast(filename: string, blobUrl: string): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('computecheck-white-pdf-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.id = 'computecheck-white-pdf-toast';
  toast.className = 'no-print';
  toast.setAttribute('role', 'status');
  toast.style.cssText = [
    'position:fixed',
    'left:50%',
    'bottom:16px',
    'transform:translateX(-50%)',
    'z-index:99999',
    'max-width:92vw',
    'background:#ffffff',
    'color:#0f172a',
    'border:2px solid #1A3DA0',
    'border-radius:14px',
    'padding:10px 14px',
    'box-shadow:0 12px 30px rgba(15,23,42,0.28)',
    'display:flex',
    'align-items:center',
    'gap:10px',
    'font-family:system-ui,-apple-system,sans-serif',
    'font-size:12px',
    'font-weight:600',
  ].join(';');

  const label = document.createElement('span');
  label.textContent = 'White-paper PDF ready (Light Print Mode)';
  toast.appendChild(label);

  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.textContent = 'Download Again';
  link.style.cssText = [
    'background:#2554D4',
    'color:#ffffff',
    'padding:5px 10px',
    'border-radius:8px',
    'text-decoration:none',
    'font-weight:700',
    'white-space:nowrap',
  ].join(';');
  toast.appendChild(link);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = '×';
  closeBtn.setAttribute('aria-label', 'Dismiss notice');
  closeBtn.style.cssText = [
    'background:transparent',
    'border:none',
    'color:#475569',
    'font-size:18px',
    'line-height:1',
    'cursor:pointer',
    'padding:0 2px',
  ].join(';');
  closeBtn.onclick = () => toast.remove();
  toast.appendChild(closeBtn);

  document.body.appendChild(toast);
  window.setTimeout(() => {
    toast.remove();
  }, 8000);
}

class WhitePaperPdfWriter {
  doc: jsPDF;
  pageW: number;
  pageH: number;
  marginX = 12;
  marginTop = 12;
  marginBottom = 14;
  contentW: number;
  y: number;
  showWatermark: boolean;

  constructor(landscape: boolean, showWatermark = true) {
    this.doc = new jsPDF({
      orientation: landscape ? 'landscape' : 'portrait',
      unit: 'mm',
      format: 'a4',
    });
    this.pageW = this.doc.internal.pageSize.getWidth();
    this.pageH = this.doc.internal.pageSize.getHeight();
    this.contentW = this.pageW - this.marginX * 2;
    this.y = this.marginTop;
    this.showWatermark = showWatermark;
    this.paintWhitePageBackground();
  }

  paintWhitePageBackground(): void {
    this.doc.setFillColor(255, 255, 255);
    this.doc.rect(0, 0, this.pageW, this.pageH, 'F');
    if (this.showWatermark) {
      this.doc.saveGraphicsState();
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(24);
      // Whisper-subtle archival tint so watermark never obscures KPI cards or tables
      this.doc.setTextColor(242, 245, 250);
      this.doc.text(HOUSE_STYLE_TOKENS.watermarkLabel, this.pageW / 2, this.pageH / 2 + 8, {
        align: 'center',
        angle: 28,
      });
      this.doc.restoreGraphicsState();
    }
  }

  addPage(): void {
    this.doc.addPage();
    this.paintWhitePageBackground();
    this.y = this.marginTop;
  }

  ensureSpace(heightMm: number): void {
    const usableBottom = this.pageH - this.marginBottom;
    if (this.y + heightMm > usableBottom && this.y > this.marginTop + 4) {
      this.addPage();
    }
  }

  drawDocumentHeader(title: string, subtitle?: string): void {
    const cleanTitle = cleanPdfText(title);
    const cleanSub = subtitle ? cleanPdfText(subtitle) : '';
    const assets = getCachedCertificateAssets();

    // Official 4-Strand House-Style Crown Bar
    const segW = this.contentW / 4;
    HOUSE_STYLE_STRAND_RGB.forEach((rgb, idx) => {
      this.doc.setFillColor(rgb[0], rgb[1], rgb[2]);
      this.doc.rect(this.marginX + idx * segW, this.y, segW, 1.8, 'F');
    });
    this.y += 4.2;

    const headerTop = this.y;
    let textStartX = this.marginX;

    // Official NIS West Bay School Crest (when preloaded in browser cache)
    if (assets.crestPng) {
      try {
        const fmt =
          assets.crestPng.startsWith('data:image/jpeg') || assets.crestPng.startsWith('data:image/jpg')
            ? 'JPEG'
            : 'PNG';
        this.doc.addImage(assets.crestPng, fmt, this.marginX, headerTop, 11.5, 11.5);
        textStartX = this.marginX + 14;
      } catch {
        // Continue gracefully if image encoding unavailable
      }
    }

    const titleAvailW = this.contentW - (textStartX - this.marginX) - 34;

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(7.6);
    this.doc.setTextColor(37, 84, 212);
    this.doc.text(
      cleanPdfText(`${HOUSE_STYLE_TOKENS.schoolName} | KS2 COMPUTING`),
      textStartX,
      headerTop + 3
    );

    const titleMaxW = Math.max(80, titleAvailW);
    let nextY: number;
    if (hasArabicText(cleanTitle)) {
      const renderedTitle = renderUnicodeTextToCanvasImage({
        text: cleanTitle,
        maxWidthMm: titleMaxW,
        fontSizePt: 13,
        lineHeightMm: 5.4,
        bold: true,
        colorCss: '#0f172a',
        align: 'auto',
      });
      if (renderedTitle) {
        this.doc.addImage(
          renderedTitle.dataUrl,
          'PNG',
          textStartX,
          headerTop + 4.4,
          renderedTitle.widthMm,
          renderedTitle.heightMm
        );
        nextY = headerTop + 4.4 + renderedTitle.heightMm + 1.5;
      } else {
        nextY = headerTop + 11.5;
      }
    } else {
      this.doc.setFontSize(13);
      this.doc.setTextColor(15, 23, 42);
      const titleLines = this.doc.splitTextToSize(cleanTitle, titleMaxW) as string[];
      this.doc.text(titleLines, textStartX, headerTop + 8);
      nextY = headerTop + 8 + (titleLines.length - 1) * 5.2 + 3.5;
    }

    // Right brand & date plate
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(8);
    this.doc.setTextColor(30, 58, 138);
    this.doc.text('MyComputing | KS2', this.pageW - this.marginX, headerTop + 3.2, {
      align: 'right',
    });
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(7.2);
    this.doc.setTextColor(100, 116, 139);
    this.doc.text(
      `Printed: ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`,
      this.pageW - this.marginX,
      headerTop + 7.4,
      { align: 'right' }
    );

    if (cleanSub) {
      if (hasArabicText(cleanSub)) {
        const renderedSub = renderUnicodeTextToCanvasImage({
          text: cleanSub,
          maxWidthMm: titleMaxW,
          fontSizePt: 8.5,
          lineHeightMm: 4.0,
          bold: false,
          colorCss: '#475569',
          align: 'auto',
        });
        if (renderedSub) {
          this.doc.addImage(
            renderedSub.dataUrl,
            'PNG',
            textStartX,
            nextY - 2.6,
            renderedSub.widthMm,
            renderedSub.heightMm
          );
          nextY += renderedSub.heightMm;
        }
      } else {
        this.doc.setFont('helvetica', 'normal');
        this.doc.setFontSize(8.5);
        this.doc.setTextColor(71, 85, 105);
        const subLines = this.doc.splitTextToSize(cleanSub, titleMaxW) as string[];
        this.doc.text(subLines, textStartX, nextY);
        nextY += subLines.length * 3.8;
      }
    }

    this.y = Math.max(nextY + 1.5, headerTop + 13.5);
    this.doc.setDrawColor(203, 213, 225);
    this.doc.setLineWidth(0.35);
    this.doc.line(this.marginX, this.y, this.marginX + this.contentW, this.y);
    this.y += 4.5;
  }

  drawHeading(text: string, level: 1 | 2 | 3): void {
    const clean = cleanPdfText(text);
    if (!clean) return;

    const fontSize = level === 1 ? 12.5 : level === 2 ? 11 : 9.8;
    const lineH = level === 1 ? 5.2 : level === 2 ? 4.6 : 4.2;

    if (hasArabicText(clean)) {
      const rendered = renderUnicodeTextToCanvasImage({
        text: clean,
        maxWidthMm: this.contentW,
        fontSizePt: fontSize,
        lineHeightMm: lineH + 0.5,
        bold: true,
        colorCss: level <= 2 ? '#1E3A8A' : '#111827',
        align: 'auto',
      });
      if (rendered) {
        this.ensureSpace(rendered.heightMm + 6);
        if (this.y > this.marginTop + 6) {
          this.y += level === 1 ? 3.5 : 2.5;
        }
        this.doc.addImage(
          rendered.dataUrl,
          'PNG',
          this.marginX,
          this.y - 3.2,
          rendered.widthMm,
          rendered.heightMm
        );
        this.y += rendered.heightMm;
        if (level === 1) {
          this.doc.setDrawColor(199, 210, 254);
          this.doc.setLineWidth(0.3);
          this.doc.line(this.marginX, this.y - 0.8, this.marginX + this.contentW, this.y - 0.8);
          this.y += 2;
        } else {
          this.y += 1.2;
        }
        return;
      }
    }

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(fontSize);
    const lines = this.doc.splitTextToSize(clean, this.contentW) as string[];
    const needed = lines.length * lineH + 8;
    this.ensureSpace(needed);

    if (this.y > this.marginTop + 6) {
      this.y += level === 1 ? 3.5 : 2.5;
    }

    if (level <= 2) {
      this.doc.setTextColor(30, 27, 75);
    } else {
      this.doc.setTextColor(15, 23, 42);
    }
    this.doc.text(lines, this.marginX, this.y);
    this.y += lines.length * lineH;

    if (level === 1) {
      this.doc.setDrawColor(199, 210, 254);
      this.doc.setLineWidth(0.3);
      this.doc.line(this.marginX, this.y - 1.2, this.marginX + this.contentW, this.y - 1.2);
      this.y += 2;
    } else {
      this.y += 1.2;
    }
  }

  drawParagraph(text: string, options?: { bold?: boolean; muted?: boolean; indent?: number }): void {
    const clean = cleanPdfText(text);
    if (!clean) return;

    const indent = options?.indent ?? 0;
    const width = Math.max(40, this.contentW - indent);

    if (hasArabicText(clean)) {
      const chunks = clean.split(/\n+/).filter(Boolean);
      for (const chunk of chunks) {
        const rendered = renderUnicodeTextToCanvasImage({
          text: chunk,
          maxWidthMm: width,
          fontSizePt: 9.5,
          lineHeightMm: 4.8,
          bold: Boolean(options?.bold),
          colorCss: options?.muted ? '#475569' : '#0f172a',
          align: 'auto',
        });
        if (rendered) {
          this.ensureSpace(rendered.heightMm + 2);
          this.doc.addImage(
            rendered.dataUrl,
            'PNG',
            this.marginX + indent,
            this.y - 2.6,
            rendered.widthMm,
            rendered.heightMm
          );
          this.y += rendered.heightMm + 1.2;
        }
      }
      this.y += 1;
      return;
    }

    this.doc.setFont('helvetica', options?.bold ? 'bold' : 'normal');
    this.doc.setFontSize(9.5);
    this.doc.setTextColor(options?.muted ? 71 : 15, options?.muted ? 85 : 23, options?.muted ? 105 : 42);

    const lines = this.doc.splitTextToSize(clean, width) as string[];
    const lineH = 4.3;
    const usableBottom = this.pageH - this.marginBottom;

    for (const line of lines) {
      if (this.y + lineH > usableBottom) {
        this.addPage();
        this.doc.setFont('helvetica', options?.bold ? 'bold' : 'normal');
        this.doc.setFontSize(9.5);
        this.doc.setTextColor(options?.muted ? 71 : 15, options?.muted ? 85 : 23, options?.muted ? 105 : 42);
      }
      this.doc.text(line, this.marginX + indent, this.y);
      this.y += lineH;
    }
    this.y += 1.6;
  }

  drawCallout(text: string, tone: 'indigo' | 'emerald' | 'amber' | 'slate'): void {
    const clean = cleanPdfText(text);
    if (!clean) return;

    const padX = 3.5;
    const padY = 3;
    const palette = {
      indigo: { bg: [238, 243, 255], border: [191, 219, 254], fg: [30, 58, 138], fgCss: '#1E3A8A' },
      emerald: { bg: [236, 253, 245], border: [110, 231, 183], fg: [6, 78, 59], fgCss: '#064e3b' },
      amber: { bg: [255, 251, 235], border: [252, 211, 77], fg: [120, 53, 15], fgCss: '#78350f' },
      slate: { bg: [248, 250, 252], border: [203, 213, 225], fg: [15, 23, 42], fgCss: '#0f172a' },
    }[tone];

    if (hasArabicText(clean)) {
      const rendered = renderUnicodeTextToCanvasImage({
        text: clean,
        maxWidthMm: this.contentW - padX * 2,
        fontSizePt: 9.2,
        lineHeightMm: 4.7,
        bold: false,
        colorCss: palette.fgCss,
        align: 'auto',
      });
      if (rendered) {
        const boxH = rendered.heightMm + padY * 2;
        if (boxH > this.pageH - this.marginTop - this.marginBottom) {
          this.drawParagraph(clean);
          return;
        }
        this.ensureSpace(boxH + 2);
        this.doc.setFillColor(palette.bg[0], palette.bg[1], palette.bg[2]);
        this.doc.setDrawColor(palette.border[0], palette.border[1], palette.border[2]);
        this.doc.setLineWidth(0.3);
        this.doc.roundedRect(this.marginX, this.y, this.contentW, boxH, 2, 2, 'FD');
        this.doc.addImage(
          rendered.dataUrl,
          'PNG',
          this.marginX + padX,
          this.y + padY,
          rendered.widthMm,
          rendered.heightMm
        );
        this.y += boxH + 2.5;
        return;
      }
    }

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.2);
    const lines = this.doc.splitTextToSize(clean, this.contentW - padX * 2) as string[];
    const lineH = 4.2;
    const boxH = lines.length * lineH + padY * 2;

    if (boxH > this.pageH - this.marginTop - this.marginBottom) {
      this.drawParagraph(clean);
      return;
    }
    this.ensureSpace(boxH + 2);

    this.doc.setFillColor(palette.bg[0], palette.bg[1], palette.bg[2]);
    this.doc.setDrawColor(palette.border[0], palette.border[1], palette.border[2]);
    this.doc.setLineWidth(0.3);
    this.doc.roundedRect(this.marginX, this.y, this.contentW, boxH, 2, 2, 'FD');

    this.doc.setTextColor(palette.fg[0], palette.fg[1], palette.fg[2]);
    this.doc.text(lines, this.marginX + padX, this.y + padY + 3.1);
    this.y += boxH + 2.5;
  }

  drawListItem(text: string, indexNumber?: number): void {
    const clean = cleanPdfText(text);
    if (!clean) return;

    const badgeW = 7.5;
    const padX = 3;
    const padY = 2.4;
    const textW = this.contentW - badgeW - padX * 2;

    if (hasArabicText(clean)) {
      const rendered = renderUnicodeTextToCanvasImage({
        text: clean,
        maxWidthMm: textW,
        fontSizePt: 9.2,
        lineHeightMm: 4.7,
        bold: false,
        colorCss: '#0f172a',
        align: 'auto',
      });
      if (rendered) {
        const boxH = Math.max(8, rendered.heightMm + padY * 2);
        this.ensureSpace(boxH + 1.8);
        this.doc.setFillColor(248, 250, 252);
        this.doc.setDrawColor(203, 213, 225);
        this.doc.setLineWidth(0.25);
        this.doc.roundedRect(this.marginX, this.y, this.contentW, boxH, 1.8, 1.8, 'FD');

        if (typeof indexNumber === 'number') {
          this.doc.setFillColor(49, 46, 129);
          this.doc.circle(this.marginX + padX + 2.6, this.y + padY + 2.2, 2.5, 'F');
          this.doc.setFont('helvetica', 'bold');
          this.doc.setFontSize(7.5);
          this.doc.setTextColor(255, 255, 255);
          this.doc.text(String(indexNumber), this.marginX + padX + 2.6, this.y + padY + 3.1, {
            align: 'center',
          });
        } else {
          this.doc.setFillColor(49, 46, 129);
          this.doc.circle(this.marginX + padX + 2, this.y + padY + 2.1, 0.9, 'F');
        }

        this.doc.addImage(
          rendered.dataUrl,
          'PNG',
          this.marginX + padX + badgeW,
          this.y + padY,
          rendered.widthMm,
          rendered.heightMm
        );
        this.y += boxH + 1.8;
        return;
      }
    }

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.2);
    const lines = this.doc.splitTextToSize(clean, textW) as string[];
    const lineH = 4.2;
    const boxH = Math.max(7.5, lines.length * lineH + padY * 2);

    this.ensureSpace(boxH + 1.8);

    this.doc.setFillColor(248, 250, 252);
    this.doc.setDrawColor(203, 213, 225);
    this.doc.setLineWidth(0.25);
    this.doc.roundedRect(this.marginX, this.y, this.contentW, boxH, 1.8, 1.8, 'FD');

    if (typeof indexNumber === 'number') {
      this.doc.setFillColor(49, 46, 129);
      this.doc.circle(this.marginX + padX + 2.6, this.y + padY + 2.2, 2.5, 'F');
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(7.5);
      this.doc.setTextColor(255, 255, 255);
      this.doc.text(String(indexNumber), this.marginX + padX + 2.6, this.y + padY + 3.1, {
        align: 'center',
      });
    } else {
      this.doc.setFillColor(49, 46, 129);
      this.doc.circle(this.marginX + padX + 2, this.y + padY + 2.1, 0.9, 'F');
    }

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.2);
    this.doc.setTextColor(15, 23, 42);
    this.doc.text(lines, this.marginX + padX + badgeW, this.y + padY + 3);
    this.y += boxH + 1.8;
  }

  drawTable(tableEl: HTMLTableElement): void {
    const rawRows = Array.from(tableEl.querySelectorAll('tr'));
    if (rawRows.length === 0) return;

    const rowsData = rawRows
      .map((tr) => {
        const cells = Array.from(tr.querySelectorAll('th, td'));
        const isHeader =
          tr.parentElement?.tagName === 'THEAD' ||
          (cells.length > 0 && cells.every((c) => c.tagName === 'TH'));
        return {
          isHeader,
          cells: cells.map((c) => cleanPdfText(c.textContent || '')),
        };
      })
      .filter((r) => r.cells.some((c) => c.length > 0));

    if (rowsData.length === 0) return;

    const maxCols = Math.max(...rowsData.map((r) => r.cells.length));
    if (maxCols <= 0) return;
    const colW = this.contentW / maxCols;
    const padX = 2;
    const padY = 2;
    const lineH = 3.9;
    const innerCellW = Math.max(12, colW - padX * 2);

    const headerRow = rowsData[0]?.isHeader ? rowsData[0] : null;

    const drawSingleRow = (row: { isHeader: boolean; cells: string[] }, bodyRowIndex: number) => {
      const fontSize = row.isHeader ? 8.3 : 8.2;
      this.doc.setFont('helvetica', row.isHeader ? 'bold' : 'normal');
      this.doc.setFontSize(fontSize);

      const cellSpecs = row.cells.map((txt) => {
        if (hasArabicText(txt)) {
          const rendered = renderUnicodeTextToCanvasImage({
            text: txt,
            maxWidthMm: innerCellW,
            fontSizePt: fontSize,
            lineHeightMm: 4.3,
            bold: row.isHeader,
            colorCss: row.isHeader ? '#ffffff' : '#0f172a',
            align: 'auto',
          });
          if (rendered) {
            return { kind: 'image' as const, rendered, heightMm: rendered.heightMm };
          }
        }
        const lines = this.doc.splitTextToSize(txt || ' ', innerCellW) as string[];
        return { kind: 'text' as const, lines, heightMm: Math.max(1, lines.length) * lineH };
      });

      const maxContentH = Math.max(lineH, ...cellSpecs.map((s) => s.heightMm));
      const rowH = maxContentH + padY * 2;

      const usableBottom = this.pageH - this.marginBottom;
      if (this.y + rowH > usableBottom && this.y > this.marginTop + 4) {
        this.addPage();
        if (headerRow && !row.isHeader) {
          drawSingleRow(headerRow, -1);
        }
        this.doc.setFont('helvetica', row.isHeader ? 'bold' : 'normal');
        this.doc.setFontSize(fontSize);
      }

      for (let i = 0; i < maxCols; i++) {
        const x = this.marginX + i * colW;
        if (row.isHeader) {
          this.doc.setFillColor(30, 58, 138); // Royal Navy #1E3A8A
          this.doc.setDrawColor(30, 58, 138);
        } else {
          if (bodyRowIndex % 2 === 1) {
            this.doc.setFillColor(248, 250, 252); // Zebra #F8FAFC
          } else {
            this.doc.setFillColor(255, 255, 255);
          }
          this.doc.setDrawColor(203, 213, 225);
        }
        this.doc.setLineWidth(0.25);
        this.doc.rect(x, this.y, colW, rowH, 'FD');

        const spec = cellSpecs[i];
        if (!spec) continue;
        if (spec.kind === 'image') {
          this.doc.addImage(
            spec.rendered.dataUrl,
            'PNG',
            x + padX,
            this.y + padY,
            spec.rendered.widthMm,
            spec.rendered.heightMm
          );
        } else if (spec.lines.length > 0) {
          if (row.isHeader) {
            this.doc.setTextColor(255, 255, 255);
          } else {
            this.doc.setTextColor(15, 23, 42);
          }
          this.doc.text(spec.lines, x + padX, this.y + padY + 2.9);
        }
      }
      this.y += rowH;
    };

    let bodyIdx = 0;
    for (const row of rowsData) {
      drawSingleRow(row, row.isHeader ? -1 : bodyIdx++);
    }
    this.y += 3;
  }

  drawCodeCardGrid(gridEl: HTMLElement): void {
    const cards = Array.from(gridEl.querySelectorAll('.print-code-card'));
    if (cards.length === 0) return;

    const cols = 3;
    const gap = 4;
    const cardW = (this.contentW - gap * (cols - 1)) / cols;
    const cardH = 38;

    for (let i = 0; i < cards.length; i += cols) {
      this.ensureSpace(cardH + gap);
      const rowCards = cards.slice(i, i + cols);
      rowCards.forEach((card, colIdx) => {
        const x = this.marginX + colIdx * (cardW + gap);
        const y = this.y;

        this.doc.setFillColor(255, 255, 255);
        this.doc.setDrawColor(100, 116, 139);
        this.doc.setLineWidth(0.35);
        this.doc.rect(x, y, cardW, cardH, 'FD');

        const lines = cleanPdfText(card.textContent || '')
          .split(/\n+/)
          .map((s) => s.trim())
          .filter(Boolean);

        // Extract student code token if present (e.g., NIS-3A-01 or Y6-...)
        const codeEl = card.querySelector('.print-code-box, .font-mono');
        const codeText = cleanPdfText(codeEl?.textContent || '');
        const titleEl = card.querySelector('.font-display.text-base, h3, strong');
        const nameText = cleanPdfText(titleEl?.textContent || lines[0] || 'Pupil');

        this.doc.setFont('helvetica', 'normal');
        this.doc.setFontSize(7.2);
        this.doc.setTextColor(71, 85, 105);
        this.doc.text('Newton International School West Bay', x + cardW / 2, y + 6.5, {
          align: 'center',
        });

        this.doc.setFont('helvetica', 'bold');
        this.doc.setFontSize(10.5);
        this.doc.setTextColor(15, 23, 42);
        const nameLines = this.doc.splitTextToSize(nameText, cardW - 6) as string[];
        this.doc.text(nameLines.slice(0, 2), x + cardW / 2, y + 14.5, { align: 'center' });

        if (codeText) {
          this.doc.setFillColor(248, 250, 252);
          this.doc.setDrawColor(15, 23, 42);
          this.doc.setLineWidth(0.4);
          this.doc.rect(x + 6, y + 23, cardW - 12, 9.5, 'FD');
          this.doc.setFont('courier', 'bold');
          this.doc.setFontSize(11);
          this.doc.setTextColor(15, 23, 42);
          this.doc.text(codeText, x + cardW / 2, y + 29.2, { align: 'center' });
        }
      });
      this.y += cardH + gap;
    }
  }

  drawKpiCardGrid(gridEl: HTMLElement): void {
    const cards = Array.from(gridEl.querySelectorAll<HTMLElement>('.print-kpi-card'));
    if (cards.length === 0) return;

    const cols = this.pageW > 240 ? 4 : 2;
    const gap = 3.5;
    const cardW = (this.contentW - gap * (cols - 1)) / cols;

    for (let i = 0; i < cards.length; i += cols) {
      const rowCards = cards.slice(i, i + cols);
      const parsedRow = rowCards.map((card) => {
        const label = cleanPdfText(
          card.getAttribute('data-kpi-label') ||
            card.children[0]?.textContent ||
            'Metric'
        );
        const value = cleanPdfText(
          card.getAttribute('data-kpi-value') ||
            card.children[1]?.textContent ||
            '—'
        );
        const detail = cleanPdfText(
          card.getAttribute('data-kpi-detail') ||
            card.children[2]?.textContent ||
            ''
        );
        const status = (card.getAttribute('data-kpi-status') || 'on-track').toLowerCase();
        this.doc.setFont('helvetica', 'normal');
        this.doc.setFontSize(7.4);
        const detailLines = detail
          ? (this.doc.splitTextToSize(detail, cardW - 7.5) as string[]).slice(0, 3)
          : [];
        return { label, value, detailLines, status };
      });

      const maxDetailLines = Math.max(1, ...parsedRow.map((r) => r.detailLines.length));
      const cardH = Math.max(22, 16.5 + maxDetailLines * 3.2);
      this.ensureSpace(cardH + gap);

      parsedRow.forEach((item, colIdx) => {
        const x = this.marginX + colIdx * (cardW + gap);
        const y = this.y;

        const accentRgb: readonly [number, number, number] =
          item.status === 'exceeding'
            ? [15, 139, 109]
            : item.status === 'action-needed'
              ? [224, 78, 50]
              : [37, 84, 212];
        const valRgb: readonly [number, number, number] =
          item.status === 'exceeding'
            ? [11, 102, 80]
            : item.status === 'action-needed'
              ? [178, 54, 31]
              : [26, 61, 160];
        const statusLabel =
          item.status === 'exceeding'
            ? 'TARGET MET'
            : item.status === 'action-needed'
              ? 'ACTION NEEDED'
              : 'ON TRACK';

        // Crisp bordered card box
        this.doc.setFillColor(249, 250, 252);
        this.doc.setDrawColor(203, 213, 225);
        this.doc.setLineWidth(0.3);
        this.doc.roundedRect(x, y, cardW, cardH, 2, 2, 'FD');

        // Left House-Style semantic status accent bar
        this.doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
        this.doc.rect(x, y + 0.6, 1.8, cardH - 1.2, 'F');

        // KPI Label
        this.doc.setFont('helvetica', 'bold');
        this.doc.setFontSize(8);
        this.doc.setTextColor(51, 65, 85);
        const labelLines = this.doc.splitTextToSize(item.label, cardW - 26) as string[];
        this.doc.text(labelLines[0] || item.label, x + 4.2, y + 5.2);

        // Status tag (top right)
        this.doc.setFont('helvetica', 'bold');
        this.doc.setFontSize(6.2);
        this.doc.setTextColor(valRgb[0], valRgb[1], valRgb[2]);
        this.doc.text(statusLabel, x + cardW - 3, y + 5.0, { align: 'right' });

        // Primary Large Metric Value
        this.doc.setFont('helvetica', 'bold');
        this.doc.setFontSize(14.5);
        this.doc.setTextColor(valRgb[0], valRgb[1], valRgb[2]);
        this.doc.text(item.value, x + 4.2, y + 12.2);

        // Benchmark & Detail text
        if (item.detailLines.length > 0) {
          this.doc.setFont('helvetica', 'normal');
          this.doc.setFontSize(7.4);
          this.doc.setTextColor(71, 85, 105);
          this.doc.text(item.detailLines, x + 4.2, y + 16.4);
        }
      });

      this.y += cardH + gap;
    }
    this.y += 2;
  }

  extractCertificateSpec(certEl: HTMLElement): HouseStyleCertificatePayload {
    const recipient = certEl.getAttribute('data-cert-recipient')?.trim();
    const awardTitle = certEl.getAttribute('data-cert-title')?.trim();
    if (recipient && awardTitle) {
      let progressMetrics: HouseStyleCertificatePayload['progressMetrics'];
      const rawMetrics = certEl.getAttribute('data-cert-metrics')?.trim();
      if (rawMetrics) {
        try {
          const parsed = JSON.parse(rawMetrics);
          if (Array.isArray(parsed)) {
            progressMetrics = parsed.filter(
              (m): m is { label: string; value: string; accent?: 'cobalt' | 'emerald' | 'marigold' | 'vermilion' } =>
                Boolean(m && typeof m.label === 'string' && typeof m.value === 'string')
            );
          }
        } catch {
          // Ignore malformed metrics attribute
        }
      }

      return {
        recipientName: recipient,
        className: certEl.getAttribute('data-cert-class')?.trim() || '',
        yearGroup: certEl.getAttribute('data-cert-year')?.trim() || 'KS2',
        categoryLabel:
          certEl.getAttribute('data-cert-category')?.trim() ||
          'Certificate of Achievement',
        awardTitle,
        citation: certEl.getAttribute('data-cert-citation')?.trim() || '',
        dateLabel:
          certEl.getAttribute('data-cert-date')?.trim() ||
          new Date().toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }),
        signedBy: certEl.getAttribute('data-cert-signed-by')?.trim() || 'Mr. Mohammed Omar',
        roleTitle: certEl.getAttribute('data-cert-role')?.trim() || 'KS2 Computing Specialist',
        metaLine: certEl.getAttribute('data-cert-meta')?.trim() || undefined,
        attainmentBand: certEl.getAttribute('data-cert-band')?.trim() || undefined,
        certificateRef: certEl.getAttribute('data-cert-ref')?.trim() || undefined,
        progressMetrics,
      };
    }

    const rawLines = Array.from(certEl.querySelectorAll('h1, h2, h3, p'))
      .map((el) => cleanPdfText(el.textContent || ''))
      .filter((t) => t.length > 0);
    const uniqueLines = Array.from(new Set(rawLines));
    return {
      recipientName: uniqueLines[2] || uniqueLines[1] || 'Computing Pupil',
      className: '',
      yearGroup: 'MyComputing',
      categoryLabel: uniqueLines[0] || 'Certificate of Achievement',
      awardTitle: uniqueLines[3] || uniqueLines[1] || 'Certificate of Achievement',
      citation: uniqueLines.slice(4).join(' '),
      dateLabel: new Date().toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
      signedBy: 'Mr. Mohammed Omar',
      roleTitle: 'KS2 Computing Specialist',
    };
  }

  drawCertificate(certEl: HTMLElement, isFirst: boolean): void {
    if (!isFirst) this.addPage();
    const spec = this.extractCertificateSpec(certEl);
    drawHouseStyleCertificatePage(this.doc, spec, getCachedCertificateAssets());
  }

  walkNode(node: HTMLElement): void {
    const tag = node.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'SVG') return;

    const cls = typeof node.className === 'string' ? node.className : '';
    if (cls.includes('no-print') || cls.includes('hs-doc-watermark')) return;

    // Specialised layout handlers
    if (cls.includes('print-certificate-page')) {
      this.drawCertificate(node, this.y <= this.marginTop + 10);
      return;
    }

    // Skip HTML-only House-Style headers & footers since WhitePaperPdfWriter draws crisp vector ones
    if (cls.includes('hs-doc-header') || cls.includes('hs-doc-footer')) {
      return;
    }

    if (cls.includes('print-kpi-grid')) {
      this.drawKpiCardGrid(node);
      return;
    }

    if (cls.includes('print-code-grid')) {
      this.drawCodeCardGrid(node);
      return;
    }

    if (tag === 'TABLE') {
      this.drawTable(node as HTMLTableElement);
      return;
    }

    if (tag === 'H1') {
      this.drawHeading(node.textContent || '', 1);
      return;
    }
    if (tag === 'H2') {
      this.drawHeading(node.textContent || '', 2);
      return;
    }
    if (tag === 'H3' || tag === 'H4') {
      this.drawHeading(node.textContent || '', 3);
      return;
    }

    if (cls.includes('print-note')) {
      this.drawCallout(node.textContent || '', 'indigo');
      return;
    }
    if (cls.includes('print-tip')) {
      this.drawCallout(node.textContent || '', 'emerald');
      return;
    }

    if (tag === 'OL' || tag === 'UL') {
      const items = Array.from(node.children).filter((c) => c.tagName === 'LI');
      items.forEach((li, idx) => {
        const text = cleanPdfText(li.textContent || '').replace(/^\d+\s+/, '');
        this.drawListItem(text, tag === 'OL' ? idx + 1 : undefined);
      });
      this.y += 1.5;
      return;
    }

    if (tag === 'P') {
      const text = cleanPdfText(node.textContent || '');
      if (!text) return;
      const isMuted = cls.includes('text-slate-500') || cls.includes('text-xs');
      const isBold = cls.includes('font-bold') || cls.includes('font-extrabold');
      this.drawParagraph(text, { bold: isBold, muted: isMuted });
      return;
    }

    // Recurse through structural containers; emit direct text if leaf block
    const elementChildren = Array.from(node.children) as HTMLElement[];
    if (elementChildren.length === 0) {
      const text = cleanPdfText(node.textContent || '');
      if (text && text.length > 1) {
        this.drawParagraph(text);
      }
      return;
    }

    // If a leaf-like box only contains inline spans/strong tags (no block descendants), render it as one crisp block
    const hasBlockChild = elementChildren.some((c) =>
      ['DIV', 'SECTION', 'ARTICLE', 'HEADER', 'MAIN', 'ASIDE', 'P', 'UL', 'OL', 'TABLE', 'H1', 'H2', 'H3', 'H4', 'FORM'].includes(
        c.tagName
      )
    );
    if (!hasBlockChild) {
      const text = cleanPdfText(node.textContent || '');
      if (text && text.length > 1) {
        if (cls.includes('bg-emerald-50')) {
          this.drawCallout(text, 'emerald');
        } else if (cls.includes('bg-[#EEF3FF]')) {
          this.drawCallout(text, 'indigo');
        } else if (cls.includes('bg-amber-50')) {
          this.drawCallout(text, 'amber');
        } else {
          this.drawParagraph(text);
        }
      }
      return;
    }

    for (const child of elementChildren) {
      this.walkNode(child);
    }
  }

  addPageFooters(): void {
    const totalPages = this.doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      this.doc.setPage(i);
      this.doc.setDrawColor(226, 232, 240);
      this.doc.setLineWidth(0.25);
      this.doc.line(
        this.marginX,
        this.pageH - 10,
        this.pageW - this.marginX,
        this.pageH - 10
      );
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(7.4);
      this.doc.setTextColor(100, 116, 139);
      this.doc.text(
        cleanPdfText(
          `${HOUSE_STYLE_TOKENS.schoolName} | ${IP_COPYRIGHT.shortNotice}`
        ),
        this.marginX,
        this.pageH - 6
      );
      this.doc.text(
        `Page ${i} of ${totalPages}`,
        this.pageW - this.marginX,
        this.pageH - 6,
        { align: 'right' }
      );
    }
  }

  save(title: string): void {
    this.addPageFooters();
    const filename = getSafeFilename(title);
    const blob = this.doc.output('blob');
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();

    showWhitePdfToast(filename, url);
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}

/**
 * Generates and downloads a pure-white, continuous-flow A4 PDF from any DOM node
 * or HTML string. Guaranteed pure #FFFFFF paper even on Samsung Browser Dark Theme.
 */
export function exportWhitePaperPdfFromNode(
  rootNode: HTMLElement,
  options: WhitePdfOptions
): void {
  const certNodes: HTMLElement[] = [];
  if (typeof rootNode.className === 'string' && rootNode.className.includes('print-certificate-page')) {
    certNodes.push(rootNode);
  } else {
    rootNode.querySelectorAll<HTMLElement>('.print-certificate-page').forEach((el) => {
      certNodes.push(el);
    });
  }

  // Dedicated async house-style certificate PDF pipeline (ensures logos & school crest are loaded)
  if (certNodes.length > 0) {
    const tempWriter = new WhitePaperPdfWriter(true, false);
    const specs = certNodes.map((el) => tempWriter.extractCertificateSpec(el));
    void exportHouseStyleCertificatesPdf(specs, options.title);
    return;
  }

  const writer = new WhitePaperPdfWriter(
    Boolean(options.landscape),
    options.showWatermark !== false
  );
  writer.drawDocumentHeader(options.title, options.subtitle);

  const clone = rootNode.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('.no-print, button:not(.print-keep-btn), nav, input, select, textarea').forEach((el) => {
    el.remove();
  });
  clone.querySelectorAll('.hidden').forEach((el) => {
    const cls = typeof el.className === 'string' ? el.className : '';
    if (cls.includes('print:block')) {
      el.classList.remove('hidden');
    } else {
      el.remove();
    }
  });

  writer.walkNode(clone);
  writer.save(options.title);
}

export function exportWhitePaperPdfFromHtml(
  bodyHtml: string,
  options: WhitePdfOptions
): void {
  if (typeof document === 'undefined' || typeof DOMParser === 'undefined') return;
  const parsedDoc = new DOMParser().parseFromString(bodyHtml, 'text/html');
  parsedDoc.querySelectorAll('script, iframe, object, embed').forEach((el) => el.remove());
  exportWhitePaperPdfFromNode(parsedDoc.body, options);
}
