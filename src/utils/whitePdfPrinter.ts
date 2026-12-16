import { jsPDF } from 'jspdf';
import {
  type HouseStyleCertificatePayload,
  drawHouseStyleCertificatePage,
  exportHouseStyleCertificatesPdf,
  getCachedCertificateAssets,
} from './houseStyleCertificatePdf';

/**
 * Pure-white A4 vector PDF generator powered by jsPDF.
 * Completely bypasses Samsung Internet / Android / OS Force Dark Mode because it
 * paints explicit #FFFFFF vector pages and crisp dark-ink typography into a real
 * PDF file, flowing content continuously with zero blank pages or large gaps.
 */

export interface WhitePdfOptions {
  title: string;
  subtitle?: string;
  landscape?: boolean;
}

/** Normalise Unicode punctuation/symbols to WinAnsi-safe text for jsPDF Helvetica */
function cleanPdfText(raw: string): string {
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
    // Strip non-Latin1 emojis/icons that jsPDF Helvetica cannot render
    .replace(/[^\x20-\x7E\xA1-\xFF\n]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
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
    'border:2px solid #312e81',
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
    'background:#312e81',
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

  constructor(landscape: boolean) {
    this.doc = new jsPDF({
      orientation: landscape ? 'landscape' : 'portrait',
      unit: 'mm',
      format: 'a4',
    });
    this.pageW = this.doc.internal.pageSize.getWidth();
    this.pageH = this.doc.internal.pageSize.getHeight();
    this.contentW = this.pageW - this.marginX * 2;
    this.y = this.marginTop;
    this.paintWhitePageBackground();
  }

  paintWhitePageBackground(): void {
    this.doc.setFillColor(255, 255, 255);
    this.doc.rect(0, 0, this.pageW, this.pageH, 'F');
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

    // Indigo accent top bar
    this.doc.setFillColor(49, 46, 129);
    this.doc.rect(this.marginX, this.y, this.contentW, 1.4, 'F');
    this.y += 5;

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(14);
    this.doc.setTextColor(15, 23, 42);
    const titleLines = this.doc.splitTextToSize(cleanTitle, this.contentW) as string[];
    this.doc.text(titleLines, this.marginX, this.y);
    this.y += titleLines.length * 5.8;

    if (cleanSub) {
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(9);
      this.doc.setTextColor(71, 85, 105);
      const subLines = this.doc.splitTextToSize(cleanSub, this.contentW) as string[];
      this.doc.text(subLines, this.marginX, this.y);
      this.y += subLines.length * 4.2;
    }

    this.doc.setDrawColor(203, 213, 225);
    this.doc.setLineWidth(0.35);
    this.doc.line(this.marginX, this.y + 1, this.marginX + this.contentW, this.y + 1);
    this.y += 5.5;
  }

  drawHeading(text: string, level: 1 | 2 | 3): void {
    const clean = cleanPdfText(text);
    if (!clean) return;

    const fontSize = level === 1 ? 12.5 : level === 2 ? 11 : 9.8;
    const lineH = level === 1 ? 5.2 : level === 2 ? 4.6 : 4.2;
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

    const palette = {
      indigo: { bg: [238, 242, 255], border: [165, 180, 252], fg: [30, 27, 75] },
      emerald: { bg: [236, 253, 245], border: [110, 231, 183], fg: [6, 78, 59] },
      amber: { bg: [255, 251, 235], border: [252, 211, 77], fg: [120, 53, 15] },
      slate: { bg: [248, 250, 252], border: [203, 213, 225], fg: [15, 23, 42] },
    }[tone];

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
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.2);
    const textW = this.contentW - badgeW - padX * 2;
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

    const headerRow = rowsData[0]?.isHeader ? rowsData[0] : null;

    const drawSingleRow = (row: { isHeader: boolean; cells: string[] }) => {
      const fontSize = row.isHeader ? 8.3 : 8.2;
      this.doc.setFont('helvetica', row.isHeader ? 'bold' : 'normal');
      this.doc.setFontSize(fontSize);

      const wrappedCells = row.cells.map((txt) =>
        this.doc.splitTextToSize(txt || ' ', Math.max(12, colW - padX * 2)) as string[]
      );
      const maxLines = Math.max(1, ...wrappedCells.map((l) => l.length));
      const rowH = maxLines * lineH + padY * 2;

      const usableBottom = this.pageH - this.marginBottom;
      if (this.y + rowH > usableBottom && this.y > this.marginTop + 4) {
        this.addPage();
        if (headerRow && !row.isHeader) {
          drawSingleRow(headerRow);
        }
        this.doc.setFont('helvetica', row.isHeader ? 'bold' : 'normal');
        this.doc.setFontSize(fontSize);
      }

      for (let i = 0; i < maxCols; i++) {
        const x = this.marginX + i * colW;
        if (row.isHeader) {
          this.doc.setFillColor(238, 242, 255);
        } else {
          this.doc.setFillColor(255, 255, 255);
        }
        this.doc.setDrawColor(203, 213, 225);
        this.doc.setLineWidth(0.25);
        this.doc.rect(x, this.y, colW, rowH, 'FD');

        this.doc.setTextColor(row.isHeader ? 30 : 15, row.isHeader ? 27 : 23, row.isHeader ? 75 : 42);
        const cellLines = wrappedCells[i] ?? [];
        if (cellLines.length > 0) {
          this.doc.text(cellLines, x + padX, this.y + padY + 2.9);
        }
      }
      this.y += rowH;
    };

    for (const row of rowsData) {
      drawSingleRow(row);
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

  extractCertificateSpec(certEl: HTMLElement): HouseStyleCertificatePayload {
    const recipient = certEl.getAttribute('data-cert-recipient')?.trim();
    const awardTitle = certEl.getAttribute('data-cert-title')?.trim();
    if (recipient && awardTitle) {
      return {
        recipientName: recipient,
        className: certEl.getAttribute('data-cert-class')?.trim() || '',
        yearGroup: certEl.getAttribute('data-cert-year')?.trim() || 'KS2',
        categoryLabel:
          certEl.getAttribute('data-cert-category')?.trim() ||
          'Computing Excellence Award',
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
        metaLine: certEl.getAttribute('data-cert-meta')?.trim() || undefined,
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
      categoryLabel: uniqueLines[0] || 'Computing Excellence Award',
      awardTitle: uniqueLines[3] || uniqueLines[1] || 'Certificate of Achievement',
      citation: uniqueLines.slice(4).join(' '),
      dateLabel: new Date().toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
      signedBy: 'Mr. Mohammed Omar',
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
    if (cls.includes('no-print')) return;

    // Specialised layout handlers
    if (cls.includes('print-code-grid')) {
      this.drawCodeCardGrid(node);
      return;
    }

    if (cls.includes('print-certificate-page')) {
      this.drawCertificate(node, this.y <= this.marginTop + 10);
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
        } else if (cls.includes('bg-indigo-50')) {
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
      this.doc.setFontSize(7.8);
      this.doc.setTextColor(100, 116, 139);
      this.doc.text(
        'Newton International School West Bay | MyComputing · Think · Code · Create',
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
    const tempWriter = new WhitePaperPdfWriter(true);
    const specs = certNodes.map((el) => tempWriter.extractCertificateSpec(el));
    void exportHouseStyleCertificatesPdf(specs, options.title);
    return;
  }

  const writer = new WhitePaperPdfWriter(Boolean(options.landscape));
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
  if (typeof document === 'undefined') return;
  const host = document.createElement('div');
  host.innerHTML = bodyHtml;
  exportWhitePaperPdfFromNode(host, options);
}
