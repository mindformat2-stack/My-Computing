import { jsPDF } from 'jspdf';
import { HOUSE_BRAND, HOUSE_BRAND_RGB, HOUSE_STRANDS } from '../config/houseStyleTheme';
import { HOUSE_STYLE_CRESTS, HOUSE_STYLE_LOGOS } from '../data/houseStyleAssets';
import { IP_COPYRIGHT } from './ipProtection';

export interface CertificateProgressMetric {
  label: string;
  value: string;
  accent?: 'cobalt' | 'emerald' | 'marigold' | 'vermilion';
}

export interface HouseStyleCertificatePayload {
  recipientName: string;
  className: string;
  yearGroup: string;
  categoryLabel: string;
  awardTitle: string;
  citation: string;
  dateLabel: string;
  schoolName?: string;
  signedBy?: string;
  roleTitle?: string;
  metaLine?: string;
  /** Optional formal attainment band pill (e.g., "Expected Standard", "Greater Depth") */
  attainmentBand?: string;
  /** Optional structured honours metrics strip (e.g., Term 1, Term 2, Term 3, Year Avg, Quiz Mastery) */
  progressMetrics?: CertificateProgressMetric[];
  /** Optional formal reference identifier printed in the top-right register */
  certificateRef?: string;
}

interface LoadedBrandImages {
  emblemPng: string | null;
  crestPng: string | null;
}

const STRAND_RGB = {
  cobalt: HOUSE_STRANDS.systems.rgb,
  cobaltDeep: HOUSE_BRAND_RGB.royalBlue,
  vermilion: HOUSE_STRANDS.media.rgb,
  emerald: HOUSE_STRANDS.programming.rgb,
  emeraldDeep: HOUSE_STRANDS.programming.deepRgb,
  marigold: HOUSE_BRAND_RGB.warmGold,
  marigoldDeep: HOUSE_BRAND_RGB.warmGoldDeep,
  ink: HOUSE_BRAND_RGB.deepNavy,
  slate: HOUSE_BRAND_RGB.inkSecondary,
} as const;

let cachedImages: LoadedBrandImages | null = null;
let inflightLoad: Promise<LoadedBrandImages> | null = null;

const CERT_ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

function cleanCertText(raw: string): string {
  return (raw || '')
    .replace(/\u2018|\u2019|\u2032/g, "'")
    .replace(/\u201C|\u201D|\u2033/g, '"')
    .replace(/\u2014/g, ' - ')
    .replace(/\u2013/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00B7|\u2022/g, ' | ')
    .replace(/\u2192/g, '->')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\xA1-\xFF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\n]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function renderCertUnicodeText(opts: {
  text: string;
  maxWidthMm: number;
  fontSizePt: number;
  bold?: boolean;
  colorCss: string;
  maxLines?: number;
}): { dataUrl: string; widthMm: number; heightMm: number; lineCount: number } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const pxPerMm = 6;
  const fontSizePx = Math.max(12, Math.round(opts.fontSizePt * 0.352778 * pxPerMm * 1.12));
  const lineHeightPx = Math.round(fontSizePx * 1.38);
  const maxWidthPx = Math.max(60, Math.round(opts.maxWidthMm * pxPerMm));
  const fontSpec = `${opts.bold ? '700' : '400'} ${fontSizePx}px "Noto Sans Arabic", "Segoe UI", "Tahoma", Arial, sans-serif`;
  ctx.font = fontSpec;
  const words = opts.text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i += 1) {
    const next = `${current} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidthPx - 8) {
      current = next;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  const visible = opts.maxLines ? lines.slice(0, opts.maxLines) : lines;
  const padY = 6;
  canvas.width = maxWidthPx;
  canvas.height = visible.length * lineHeightPx + padY * 2;
  ctx.font = fontSpec;
  ctx.fillStyle = opts.colorCss;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  visible.forEach((line, idx) => {
    ctx.fillText(line, maxWidthPx / 2, padY + idx * lineHeightPx);
  });
  return {
    dataUrl: canvas.toDataURL('image/png'),
    widthMm: canvas.width / pxPerMm,
    heightMm: canvas.height / pxPerMm,
    lineCount: visible.length,
  };
}

async function fetchImageAsDataUrl(url: string): Promise<string | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function preloadCertificateAssets(): Promise<LoadedBrandImages> {
  if (cachedImages) return cachedImages;
  if (!inflightLoad) {
    inflightLoad = Promise.all([
      fetchImageAsDataUrl(HOUSE_STYLE_LOGOS.emblem),
      fetchImageAsDataUrl(HOUSE_STYLE_CRESTS.nisWestBay),
    ]).then(([emblemPng, crestPng]) => {
      cachedImages = { emblemPng, crestPng };
      return cachedImages;
    });
  }
  return inflightLoad;
}

export function getCachedCertificateAssets(): LoadedBrandImages {
  return cachedImages ?? { emblemPng: null, crestPng: null };
}

if (typeof window !== 'undefined') {
  void preloadCertificateAssets();
}

function getImageFormat(dataUrl: string): 'PNG' | 'JPEG' {
  return dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')
    ? 'JPEG'
    : 'PNG';
}

function drawFourStrandBar(
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  height: number,
  gap = 1.0
): void {
  const colors = [
    STRAND_RGB.cobalt,
    STRAND_RGB.vermilion,
    STRAND_RGB.emerald,
    STRAND_RGB.marigold,
  ];
  const segW = (width - gap * 3) / 4;
  colors.forEach((rgb, idx) => {
    doc.setFillColor(rgb[0], rgb[1], rgb[2]);
    doc.rect(x + idx * (segW + gap), y, segW, height, 'F');
  });
}

function drawFormalCornerOrnament(
  doc: jsPDF,
  cx: number,
  cy: number,
  dirX: 1 | -1,
  dirY: 1 | -1,
  rgb: readonly [number, number, number]
): void {
  const outerLen = 9.5;
  const innerLen = 5.2;
  doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
  doc.setLineWidth(1.05);
  doc.line(cx, cy, cx + dirX * outerLen, cy);
  doc.line(cx, cy, cx, cy + dirY * outerLen);

  doc.setDrawColor(...STRAND_RGB.marigold);
  doc.setLineWidth(0.4);
  doc.line(cx + dirX * 2.2, cy + dirY * 2.2, cx + dirX * (2.2 + innerLen), cy + dirY * 2.2);
  doc.line(cx + dirX * 2.2, cy + dirY * 2.2, cx + dirX * 2.2, cy + dirY * (2.2 + innerLen));

  doc.setFillColor(rgb[0], rgb[1], rgb[2]);
  doc.circle(cx + dirX * 1.1, cy + dirY * 1.1, 0.75, 'F');
}

function drawGoldEmbossedSeal(doc: jsPDF, cx: number, cy: number, radius = 12.2): void {
  // Subtle Warm Gold tint halo (#FFFBEB)
  doc.setFillColor(...HOUSE_STRANDS.data.tintRgb);
  doc.setDrawColor(...STRAND_RGB.marigold);
  doc.setLineWidth(0.85);
  doc.circle(cx, cy, radius, 'FD');

  // Inner engraved gold double ring
  doc.setDrawColor(...STRAND_RGB.marigoldDeep);
  doc.setLineWidth(0.3);
  doc.circle(cx, cy, radius - 1.7, 'S');

  // Inner Cobalt academic medallion ring
  doc.setDrawColor(...STRAND_RGB.cobaltDeep);
  doc.setLineWidth(0.35);
  doc.circle(cx, cy, radius - 3.3, 'S');

  // Four tiny cardinal accent dots on seal perimeter
  const dotR = radius - 0.85;
  const cardinalColors = [
    STRAND_RGB.cobalt,
    STRAND_RGB.vermilion,
    STRAND_RGB.emerald,
    STRAND_RGB.marigoldDeep,
  ];
  [
    [0, -dotR],
    [dotR, 0],
    [0, dotR],
    [-dotR, 0],
  ].forEach(([dx, dy], idx) => {
    const c = cardinalColors[idx];
    doc.setFillColor(c[0], c[1], c[2]);
    doc.circle(cx + dx, cy + dy, 0.55, 'F');
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.setTextColor(...STRAND_RGB.marigoldDeep);
  doc.text('OFFICIAL SEAL', cx, cy - 4.3, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(...STRAND_RGB.cobaltDeep);
  doc.text('NIS WEST BAY', cx, cy - 0.2, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.3);
  doc.setTextColor(...STRAND_RGB.emeraldDeep);
  doc.text('KS2 COMPUTING', cx, cy + 3.4, { align: 'center' });

  doc.setFont('courier', 'bold');
  doc.setFontSize(5.2);
  doc.setTextColor(...STRAND_RGB.marigoldDeep);
  doc.text('2026-2027', cx, cy + 6.4, { align: 'center' });
}

/**
 * Renders a high-formatted, formal British international school A4 landscape
 * certificate featuring:
 * - Warm archival mat + crisp ivory/white formal diploma border
 * - Outer deep Cobalt Navy frame + 4-strand crown bar + double Marigold Gold inner frame
 * - Centred official NIS West Bay crest, formal serif typography, and recipient presentation plate
 * - Optional structured honours table (Term 1–3, Year Average, Quiz Mastery) for Annual Progress Certificates
 * - Ceremonial 3-column footer with italic serif signature, embossed gold department seal, and date plate
 */
export function drawHouseStyleCertificatePage(
  doc: jsPDF,
  spec: HouseStyleCertificatePayload,
  assets: LoadedBrandImages
): void {
  const pageW = doc.internal.pageSize.getWidth(); // 297mm
  const pageH = doc.internal.pageSize.getHeight(); // 210mm
  const centerX = pageW / 2;
  const schoolName = cleanCertText(spec.schoolName || 'Newton International School West Bay');
  const signedBy = cleanCertText(spec.signedBy || 'Mr. Mohammed Omar');
  const roleTitle = cleanCertText(spec.roleTitle || 'KS2 Computing Specialist');

  // 1. Warm Archival Paper Outer Mat (#F7F6F2)
  doc.setFillColor(247, 246, 242);
  doc.rect(0, 0, pageW, pageH, 'F');

  // 2. Pure White Formal Diploma Sheet with Deep Cobalt Navy Outer Frame
  const sheetX = 9;
  const sheetY = 8.5;
  const sheetW = pageW - 18;
  const sheetH = pageH - 17;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...STRAND_RGB.cobaltDeep);
  doc.setLineWidth(1.35);
  doc.rect(sheetX, sheetY, sheetW, sheetH, 'FD');

  // Top Full-Width 4-Strand House-Style Crown Ribbon (flush inside outer frame)
  const crownH = 3.2;
  const segW = (sheetW - 1.4) / 4;
  [STRAND_RGB.cobalt, STRAND_RGB.vermilion, STRAND_RGB.emerald, STRAND_RGB.marigold].forEach(
    (rgb, idx) => {
      doc.setFillColor(rgb[0], rgb[1], rgb[2]);
      doc.rect(sheetX + 0.7 + idx * segW, sheetY + 0.7, segW, crownH, 'F');
    }
  );

  // 3. Double Formal Marigold Gold & Slate Inner Border Frame
  const inX = sheetX + 5.5;
  const inY = sheetY + 7.2;
  const inW = sheetW - 11;
  const inH = sheetH - 12.7;

  doc.setDrawColor(...STRAND_RGB.marigold);
  doc.setLineWidth(0.55);
  doc.rect(inX, inY, inW, inH, 'S');

  doc.setDrawColor(214, 219, 226);
  doc.setLineWidth(0.22);
  doc.rect(inX + 2.2, inY + 2.2, inW - 4.4, inH - 4.4, 'S');

  // 4. Four-Strand Formal Corner Ornaments
  drawFormalCornerOrnament(doc, inX + 1.1, inY + 1.1, 1, 1, STRAND_RGB.cobalt);
  drawFormalCornerOrnament(doc, inX + inW - 1.1, inY + 1.1, -1, 1, STRAND_RGB.vermilion);
  drawFormalCornerOrnament(doc, inX + 1.1, inY + inH - 1.1, 1, -1, STRAND_RGB.emerald);
  drawFormalCornerOrnament(doc, inX + inW - 1.1, inY + inH - 1.1, -1, -1, STRAND_RGB.marigold);

  // Subtle whisper-faint centred watermark crest text (never obscures foreground ink)
  doc.setFont('times', 'bold');
  doc.setFontSize(46);
  doc.setTextColor(246, 247, 250);
  doc.text('NIS WEST BAY', centerX, pageH / 2 + 6, { align: 'center' });

  const contentLeft = inX + 12;
  const contentRight = inX + inW - 12;
  const contentW = contentRight - contentLeft;

  // 5. Top Institutional Register (Left: MyComputing Emblem | Centre: NIS Crest | Right: Class & Academic Year)
  const topY = inY + 6.5;

  // Top-left MyComputing emblem & department label
  let leftTextX = contentLeft;
  if (assets.emblemPng) {
    try {
      doc.addImage(assets.emblemPng, getImageFormat(assets.emblemPng), contentLeft, topY, 12.5, 12.5);
      leftTextX = contentLeft + 14.5;
    } catch {
      drawFourStrandBar(doc, contentLeft, topY + 2, 11, 7, 0.7);
      leftTextX = contentLeft + 13.5;
    }
  } else {
    drawFourStrandBar(doc, contentLeft, topY + 2, 11, 7, 0.7);
    leftTextX = contentLeft + 13.5;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...STRAND_RGB.ink);
  doc.text('MyComputing', leftTextX, topY + 5.2);
  doc.setFont('courier', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...STRAND_RGB.slate);
  doc.text('THINK | CODE | CREATE', leftTextX, topY + 9.6);

  // Top-right Formal Cohort & Reference Plate
  const cohortText = cleanCertText(
    spec.className ? `${spec.yearGroup} | Class ${spec.className}` : spec.yearGroup
  );
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...STRAND_RGB.cobaltDeep);
  doc.text(cohortText.toUpperCase(), contentRight, topY + 5.2, { align: 'right' });

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...STRAND_RGB.slate);
  const refLine = cleanCertText(spec.certificateRef || 'Academic Year 2026-2027');
  doc.text(refLine, contentRight, topY + 9.6, { align: 'right' });

  // Centred Official NIS West Bay School Crest
  const crestSize = 21;
  if (assets.crestPng) {
    try {
      doc.addImage(
        assets.crestPng,
        getImageFormat(assets.crestPng),
        centerX - crestSize / 2,
        topY - 1.5,
        crestSize,
        crestSize
      );
    } catch {
      doc.setFont('times', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...STRAND_RGB.cobaltDeep);
      doc.text('N.I.S. WEST BAY', centerX, topY + 10, { align: 'center' });
    }
  } else {
    doc.setFont('times', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...STRAND_RGB.cobaltDeep);
    doc.text('N.I.S. WEST BAY', centerX, topY + 10, { align: 'center' });
  }

  // Ornamental gold hairlines flanking the school crest
  doc.setDrawColor(...STRAND_RGB.marigold);
  doc.setLineWidth(0.35);
  doc.line(centerX - 58, topY + 9, centerX - 15, topY + 9);
  doc.line(centerX + 15, topY + 9, centerX + 58, topY + 9);

  // 6. Formal Ceremonial School & Diploma Masthead
  const schoolLineY = topY + 24.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(...STRAND_RGB.cobaltDeep);
  doc.text(
    cleanCertText(`${schoolName.toUpperCase()}  |  DOHA, QATAR`),
    centerX,
    schoolLineY,
    { align: 'center' }
  );

  doc.setFont('courier', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(...STRAND_RGB.slate);
  doc.text('KEY STAGE 2 COMPUTING DEPARTMENT', centerX, schoolLineY + 4.4, { align: 'center' });

  // Main Formal Diploma Title
  const cleanCategory = cleanCertText(spec.categoryLabel || 'Certificate of Achievement');
  const formalHeading =
    cleanCategory.toLowerCase().includes('certificate')
      ? cleanCategory.toUpperCase()
      : 'CERTIFICATE OF ACHIEVEMENT';
  const headingSize = formalHeading.length > 34 ? 20 : 23.5;

  const headingY = schoolLineY + 13.5;
  doc.setFont('times', 'bold');
  doc.setFontSize(headingSize);
  doc.setTextColor(...STRAND_RGB.ink);
  doc.text(formalHeading, centerX, headingY, { align: 'center' });

  // Ornamental gold rule + centred diamond beneath diploma heading
  const ruleY = headingY + 3.8;
  doc.setDrawColor(...STRAND_RGB.marigold);
  doc.setLineWidth(0.5);
  doc.line(centerX - 66, ruleY, centerX - 4, ruleY);
  doc.line(centerX + 4, ruleY, centerX + 66, ruleY);
  doc.setFillColor(...STRAND_RGB.cobaltDeep);
  doc.circle(centerX, ruleY, 1.1, 'F');

  // 7. Recipient Presentation Block
  const presentY = ruleY + 8;
  doc.setFont('times', 'italic');
  doc.setFontSize(11.5);
  doc.setTextColor(...STRAND_RGB.slate);
  doc.text('This certificate is proudly presented to', centerX, presentY, { align: 'center' });

  const cleanRecipient = cleanCertText(spec.recipientName);
  const nameSize =
    cleanRecipient.length > 30 ? 23 : cleanRecipient.length > 22 ? 27 : 31;
  const nameY = presentY + 12.5;
  const arabicNameImg = CERT_ARABIC_RE.test(cleanRecipient)
    ? renderCertUnicodeText({
        text: cleanRecipient,
        maxWidthMm: contentW - 24,
        fontSizePt: nameSize,
        bold: true,
        colorCss: HOUSE_BRAND.royalBlue,
        maxLines: 1,
      })
    : null;
  if (arabicNameImg) {
    doc.addImage(
      arabicNameImg.dataUrl,
      'PNG',
      centerX - arabicNameImg.widthMm / 2,
      nameY - arabicNameImg.heightMm * 0.78,
      arabicNameImg.widthMm,
      arabicNameImg.heightMm
    );
  } else {
    doc.setFont('times', 'bold');
    doc.setFontSize(nameSize);
    doc.setTextColor(...STRAND_RGB.cobaltDeep);
    doc.text(cleanRecipient, centerX, nameY, { align: 'center' });
  }

  // Elegant gold rule beneath recipient name
  const nameRuleW = Math.min(148, Math.max(78, cleanRecipient.length * 4.5));
  doc.setDrawColor(...STRAND_RGB.marigold);
  doc.setLineWidth(0.55);
  doc.line(centerX - nameRuleW / 2, nameY + 2.8, centerX + nameRuleW / 2, nameY + 2.8);

  // Cohort + Attainment Band subline
  const subParts = [spec.yearGroup];
  if (spec.className) subParts.push(`Class ${spec.className}`);
  if (spec.attainmentBand && spec.attainmentBand.trim().length > 0) {
    subParts.push(`Attainment Band: ${spec.attainmentBand.trim()}`);
  }
  const subLineY = nameY + 8.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...STRAND_RGB.emeraldDeep);
  doc.text(cleanCertText(subParts.join('  |  ')), centerX, subLineY, { align: 'center' });

  // Award Title / Distinction Banner
  const cleanAwardTitle = cleanCertText(spec.awardTitle);
  const awardBoxY = subLineY + 3.8;
  const awardTitleSize = cleanAwardTitle.length > 44 ? 12 : 13.8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(awardTitleSize);
  const awardTextW = doc.getTextWidth(cleanAwardTitle);
  const plateW = Math.min(contentW - 14, Math.max(88, awardTextW + 18));
  doc.setFillColor(238, 243, 255);
  doc.setDrawColor(...STRAND_RGB.cobalt);
  doc.setLineWidth(0.4);
  doc.roundedRect(centerX - plateW / 2, awardBoxY, plateW, 9.2, 2, 2, 'FD');

  doc.setTextColor(...STRAND_RGB.cobaltDeep);
  doc.text(cleanAwardTitle, centerX, awardBoxY + 6.2, { align: 'center' });

  // 8. Citation & Optional Formal Academic Metrics Strip
  const hasMetrics = Array.isArray(spec.progressMetrics) && spec.progressMetrics.length > 0;
  const citeStartY = awardBoxY + 14.5;

  const cleanCite = cleanCertText(spec.citation);
  const maxCiteLines = hasMetrics ? 2 : 3;
  const citeWidthMm = Math.min(contentW - 24, 206);
  const arabicCiteImg = CERT_ARABIC_RE.test(cleanCite)
    ? renderCertUnicodeText({
        text: cleanCite,
        maxWidthMm: citeWidthMm,
        fontSizePt: 10.8,
        colorCss: '#1E293B',
        maxLines: maxCiteLines,
      })
    : null;
  let afterCiteY = citeStartY + 10;
  if (arabicCiteImg) {
    doc.addImage(
      arabicCiteImg.dataUrl,
      'PNG',
      centerX - arabicCiteImg.widthMm / 2,
      citeStartY - 3.6,
      arabicCiteImg.widthMm,
      arabicCiteImg.heightMm
    );
    afterCiteY = citeStartY + arabicCiteImg.heightMm - 1.2;
  } else {
    doc.setFont('times', 'normal');
    doc.setFontSize(10.8);
    doc.setTextColor(30, 41, 59);
    const wrappedCite = doc.splitTextToSize(cleanCite, citeWidthMm) as string[];
    const visibleCiteLines = wrappedCite.slice(0, maxCiteLines);
    doc.text(visibleCiteLines, centerX, citeStartY, { align: 'center' });
    afterCiteY = citeStartY + visibleCiteLines.length * 4.9 + 2;
  }

  if (hasMetrics && spec.progressMetrics) {
    // Formal Centred Honours Table (Term 1, Term 2, Term 3, Year Average, Quiz Mastery)
    const metrics = spec.progressMetrics.slice(0, 6);
    const tableW = Math.min(contentW - 8, 224);
    const tableX = centerX - tableW / 2;
    const colW = tableW / metrics.length;
    const headerH = 6.6;
    const valH = 9.2;
    const tableY = afterCiteY + 0.5;

    metrics.forEach((m, idx) => {
      const x = tableX + idx * colW;
      // Header cell
      doc.setFillColor(238, 243, 255);
      doc.setDrawColor(191, 207, 238);
      doc.setLineWidth(0.3);
      doc.rect(x, tableY, colW, headerH, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.6);
      doc.setTextColor(...STRAND_RGB.cobaltDeep);
      doc.text(cleanCertText(m.label), x + colW / 2, tableY + 4.5, { align: 'center' });

      // Value cell
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(191, 207, 238);
      doc.rect(x, tableY + headerH, colW, valH, 'FD');

      const valColor =
        m.accent === 'emerald'
          ? STRAND_RGB.emeraldDeep
          : m.accent === 'marigold'
            ? STRAND_RGB.marigoldDeep
            : m.accent === 'vermilion'
              ? STRAND_RGB.vermilion
              : m.accent === 'cobalt'
                ? STRAND_RGB.cobaltDeep
                : STRAND_RGB.ink;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(valColor[0], valColor[1], valColor[2]);
      doc.text(cleanCertText(m.value), x + colW / 2, tableY + headerH + 6.2, { align: 'center' });
    });
  } else {
    // Optional Meta Honours Line + Subtle Four-Strand Curriculum Strip
    let stripY = afterCiteY + 1;
    if (spec.metaLine) {
      doc.setFont('courier', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...STRAND_RGB.slate);
      doc.text(cleanCertText(spec.metaLine), centerX, stripY + 2, { align: 'center' });
      stripY += 6.2;
    }

    const stripW = Math.min(contentW - 14, 214);
    const stripX = centerX - stripW / 2;
    const gap = 3;
    const itemW = (stripW - gap * 3) / 4;
    const strandMeta = [
      { label: 'Systems & Networks', rgb: STRAND_RGB.cobalt },
      { label: 'Creating Media', rgb: STRAND_RGB.vermilion },
      { label: 'Programming', rgb: STRAND_RGB.emerald },
      { label: 'Data & Information', rgb: STRAND_RGB.marigold },
    ];
    strandMeta.forEach((s, idx) => {
      const sx = stripX + idx * (itemW + gap);
      doc.setFillColor(247, 246, 242);
      doc.setDrawColor(220, 224, 232);
      doc.setLineWidth(0.25);
      doc.roundedRect(sx, stripY, itemW, 7.6, 1.4, 1.4, 'FD');
      doc.setFillColor(s.rgb[0], s.rgb[1], s.rgb[2]);
      doc.roundedRect(sx + 2.2, stripY + 2.3, 2.8, 2.8, 0.5, 0.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.1);
      doc.setTextColor(51, 65, 85);
      doc.text(s.label, sx + 6.6, stripY + 5.0);
    });
  }

  // 9. Ceremonial 3-Column Formal Footer (Signature | Embossed Gold Seal | Date Awarded)
  const footerTopY = inY + inH - 33.5;
  doc.setDrawColor(214, 219, 226);
  doc.setLineWidth(0.32);
  doc.line(contentLeft, footerTopY, contentRight, footerTopY);

  // Left: Formal Signature Plate
  const sigCenterX = contentLeft + 44;
  doc.setFont('times', 'bolditalic');
  doc.setFontSize(17.5);
  doc.setTextColor(...STRAND_RGB.ink);
  doc.text(signedBy, sigCenterX, footerTopY + 11.2, { align: 'center' });

  doc.setDrawColor(...STRAND_RGB.cobaltDeep);
  doc.setLineWidth(0.38);
  doc.line(sigCenterX - 36, footerTopY + 13.8, sigCenterX + 36, footerTopY + 13.8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...STRAND_RGB.ink);
  doc.text(signedBy, sigCenterX, footerTopY + 18.2, { align: 'center' });

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...STRAND_RGB.slate);
  doc.text(roleTitle, sigCenterX, footerTopY + 22.0, { align: 'center' });

  // Centre: Embossed Gold Official Department Seal
  drawGoldEmbossedSeal(doc, centerX, footerTopY + 14.2, 11.8);

  // Right: Formal Date & Academic Year Plate
  const dateCenterX = contentRight - 44;
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...STRAND_RGB.ink);
  doc.text(cleanCertText(spec.dateLabel), dateCenterX, footerTopY + 11.2, { align: 'center' });

  doc.setDrawColor(...STRAND_RGB.cobaltDeep);
  doc.setLineWidth(0.38);
  doc.line(dateCenterX - 36, footerTopY + 13.8, dateCenterX + 36, footerTopY + 13.8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...STRAND_RGB.ink);
  doc.text('Date Awarded', dateCenterX, footerTopY + 18.2, { align: 'center' });

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...STRAND_RGB.slate);
  doc.text('Academic Year 2026-2027', dateCenterX, footerTopY + 22.0, { align: 'center' });

  // 10. Subtle Archival Copyright & Attribution Micro-Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.6);
  doc.setTextColor(120, 130, 145);
  doc.text(
    cleanCertText(`${schoolName} | mycomputing.ai.studio | ${IP_COPYRIGHT.shortNotice}`),
    centerX,
    inY + inH - 3.6,
    { align: 'center' }
  );
}

function showCertificatePdfToast(count: number, filename: string, blobUrl: string): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('mycomputing-cert-pdf-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.id = 'mycomputing-cert-pdf-toast';
  toast.className = 'no-print';
  toast.setAttribute('role', 'status');
  toast.style.cssText = [
    'position:fixed',
    'left:50%',
    'bottom:18px',
    'transform:translateX(-50%)',
    'z-index:99999',
    'max-width:92vw',
    'background:#ffffff',
    `color:${HOUSE_BRAND.deepNavy}`,
    `border:2px solid ${HOUSE_BRAND.royalBlue}`,
    'border-radius:14px',
    'padding:10px 14px',
    'box-shadow:0 12px 30px rgba(15,23,42,0.25)',
    'display:flex',
    'align-items:center',
    'gap:10px',
    'font-family:system-ui,-apple-system,sans-serif',
    'font-size:12px',
    'font-weight:700',
  ].join(';');

  const label = document.createElement('span');
  label.textContent =
    count === 1
      ? 'Formal A4 certificate PDF downloaded.'
      : `Bulk PDF ready (${count} formal A4 certificates).`;
  toast.appendChild(label);

  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.textContent = 'Download Again';
  link.style.cssText = [
    `background:${HOUSE_BRAND.royalBlue}`,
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
  closeBtn.style.cssText =
    'background:transparent;border:none;color:#475467;font-size:18px;line-height:1;cursor:pointer;padding:0 2px;';
  closeBtn.onclick = () => toast.remove();
  toast.appendChild(closeBtn);

  document.body.appendChild(toast);
  window.setTimeout(() => toast.remove(), 9000);
}

export async function exportHouseStyleCertificatesPdf(
  specs: HouseStyleCertificatePayload[],
  baseFilename: string
): Promise<{ count: number; filename: string } | null> {
  if (specs.length === 0) return null;
  const assets = await preloadCertificateAssets();
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  specs.forEach((spec, idx) => {
    if (idx > 0) doc.addPage();
    drawHouseStyleCertificatePage(doc, spec, assets);
  });

  const safe = baseFilename
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  const filename = `${safe || 'mycomputing-certificate'}.pdf`;

  if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
    const blob = doc.output('blob');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showCertificatePdfToast(specs.length, filename, url);
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  return { count: specs.length, filename };
}
