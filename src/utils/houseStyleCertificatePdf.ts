import { jsPDF } from 'jspdf';
import { HOUSE_STYLE_CRESTS, HOUSE_STYLE_LOGOS } from '../data/houseStyleAssets';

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
  metaLine?: string;
}

interface LoadedBrandImages {
  emblemPng: string | null;
  crestJpg: string | null;
}

const STRAND_RGB = {
  cobalt: [37, 84, 212] as const,
  vermilion: [224, 78, 50] as const,
  emerald: [15, 139, 109] as const,
  marigold: [217, 138, 22] as const,
};

let cachedImages: LoadedBrandImages | null = null;
let inflightLoad: Promise<LoadedBrandImages> | null = null;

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
    .replace(/[^\x20-\x7E\xA1-\xFF\n]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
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
    ]).then(([emblemPng, crestJpg]) => {
      cachedImages = { emblemPng, crestJpg };
      return cachedImages;
    });
  }
  return inflightLoad;
}

export function getCachedCertificateAssets(): LoadedBrandImages {
  return cachedImages ?? { emblemPng: null, crestJpg: null };
}

// Warm the image cache quietly in browser environments
if (typeof window !== 'undefined') {
  void preloadCertificateAssets();
}

function drawFourStrandBar(
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  height: number,
  gap = 1.2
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
    doc.roundedRect(x + idx * (segW + gap), y, segW, height, height / 2, height / 2, 'F');
  });
}

/**
 * Renders a single landscape A4 page matching the MyComputing Daylight Atelier
 * house style (Four-Strand crown bar, Logic Prism logo, NIS West Bay crest,
 * four-colour corner brackets, strand spectrum strip, and italic serif teacher plate).
 */
export function drawHouseStyleCertificatePage(
  doc: jsPDF,
  spec: HouseStyleCertificatePayload,
  assets: LoadedBrandImages
): void {
  const pageW = doc.internal.pageSize.getWidth(); // 297mm
  const pageH = doc.internal.pageSize.getHeight(); // 210mm
  const schoolName = cleanCertText(spec.schoolName || 'Newton International School West Bay');
  const signedBy = cleanCertText(spec.signedBy || 'Mr. Mohammed Omar');

  // 1. Warm Drafting Paper Outer Mat (#F7F6F2)
  doc.setFillColor(247, 246, 242);
  doc.rect(0, 0, pageW, pageH, 'F');

  // Subtle architectural drafting ticks along outer mat
  doc.setDrawColor(218, 215, 206);
  doc.setLineWidth(0.15);
  for (let gx = 12; gx < pageW; gx += 12) {
    doc.line(gx, 0, gx, 4);
    doc.line(gx, pageH - 4, gx, pageH);
  }

  // 2. Pure White Main Certificate Sheet
  const cardX = 10;
  const cardY = 9;
  const cardW = pageW - 20;
  const cardH = pageH - 18;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(17, 24, 39);
  doc.setLineWidth(0.65);
  doc.roundedRect(cardX, cardY, cardW, cardH, 4.5, 4.5, 'FD');

  // 3. Full-Width Four-Strand Crown Bar along Top Edge of Sheet
  const barH = 3.8;
  const segW = cardW / 4;
  const topColors = [
    STRAND_RGB.cobalt,
    STRAND_RGB.vermilion,
    STRAND_RGB.emerald,
    STRAND_RGB.marigold,
  ];
  topColors.forEach((rgb, idx) => {
    doc.setFillColor(rgb[0], rgb[1], rgb[2]);
    doc.rect(cardX + idx * segW, cardY, segW, barH, 'F');
  });

  // 4. Inner Swiss-Bauhaus Academic Frame + 4 Strand Corner Brackets
  const inX = cardX + 6;
  const inY = cardY + 9;
  const inW = cardW - 12;
  const inH = cardH - 15;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.roundedRect(inX, inY, inW, inH, 3, 3, 'S');

  const cornerLen = 7.5;
  doc.setLineWidth(1.3);
  // Top-left (Cobalt)
  doc.setDrawColor(...STRAND_RGB.cobalt);
  doc.line(inX + 2.5, inY + 2.5, inX + 2.5 + cornerLen, inY + 2.5);
  doc.line(inX + 2.5, inY + 2.5, inX + 2.5, inY + 2.5 + cornerLen);
  // Top-right (Vermilion)
  doc.setDrawColor(...STRAND_RGB.vermilion);
  doc.line(inX + inW - 2.5 - cornerLen, inY + 2.5, inX + inW - 2.5, inY + 2.5);
  doc.line(inX + inW - 2.5, inY + 2.5, inX + inW - 2.5, inY + 2.5 + cornerLen);
  // Bottom-left (Emerald)
  doc.setDrawColor(...STRAND_RGB.emerald);
  doc.line(inX + 2.5, inY + inH - 2.5, inX + 2.5 + cornerLen, inY + inH - 2.5);
  doc.line(inX + 2.5, inY + inH - 2.5 - cornerLen, inX + 2.5, inY + inH - 2.5);
  // Bottom-right (Marigold)
  doc.setDrawColor(...STRAND_RGB.marigold);
  doc.line(inX + inW - 2.5 - cornerLen, inY + inH - 2.5, inX + inW - 2.5, inY + inH - 2.5);
  doc.line(inX + inW - 2.5, inY + inH - 2.5 - cornerLen, inX + inW - 2.5, inY + inH - 2.5);

  // 5. Institutional Header Row (Logic Prism Emblem + Single-Line School Name + Category)
  const headY = inY + 7;
  const contentLeft = inX + 10;
  const contentRight = inX + inW - 10;

  let textStartX = contentLeft;
  if (assets.emblemPng) {
    try {
      doc.addImage(assets.emblemPng, 'PNG', contentLeft, headY - 1, 16, 16);
      textStartX = contentLeft + 19.5;
    } catch {
      // Fallback vector four-strand square emblem
      drawFourStrandBar(doc, contentLeft, headY + 2, 14, 10, 0.8);
      textStartX = contentLeft + 17.5;
    }
  } else {
    drawFourStrandBar(doc, contentLeft, headY + 2, 14, 10, 0.8);
    textStartX = contentLeft + 17.5;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(17, 24, 39);
  doc.text('MyComputing', textStartX, headY + 5.5);

  doc.setFont('courier', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 84, 103);
  doc.text('Think | Code | Create', textStartX + 35, headY + 5.3);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(17, 24, 39);
  doc.text(schoolName, textStartX, headY + 12.2);

  // Right-aligned category & class metadata
  doc.setFont('courier', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...STRAND_RGB.cobalt);
  doc.text(cleanCertText(spec.categoryLabel).toUpperCase(), contentRight, headY + 5.5, {
    align: 'right',
  });

  doc.setFont('courier', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(71, 84, 103);
  doc.text(
    cleanCertText(`${spec.yearGroup} | Class ${spec.className}`),
    contentRight,
    headY + 11.8,
    { align: 'right' }
  );

  // Header divider hairline
  const dividerY = headY + 18.5;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(contentLeft, dividerY, contentRight, dividerY);

  // 6. Main Certificate Body (Left Typographic Hierarchy + Right Official Crest Seal)
  const sealBoxW = 48;
  const sealBoxX = contentRight - sealBoxW;
  const sealBoxY = dividerY + 8;
  const sealBoxH = 66;
  const bodyMaxW = sealBoxX - contentLeft - 10;

  // Eyebrow kicker
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 84, 103);
  doc.text('CERTIFICATE OF COMPUTING ACHIEVEMENT', contentLeft, dividerY + 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(71, 84, 103);
  doc.text('This certificate is proudly presented to', contentLeft, dividerY + 19.5);

  // Oversized Recipient Name (auto-sized so long names never collide with seal)
  const cleanRecipient = cleanCertText(spec.recipientName);
  const nameSize = cleanRecipient.length > 26 ? 22 : cleanRecipient.length > 19 ? 25 : 29;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(nameSize);
  doc.setTextColor(17, 24, 39);
  doc.text(cleanRecipient, contentLeft, dividerY + 32.5);

  // Award Title Plate (top thick Cobalt bar + bottom hairline)
  const titlePlateY = dividerY + 38.5;
  doc.setDrawColor(...STRAND_RGB.cobalt);
  doc.setLineWidth(1.0);
  doc.line(contentLeft, titlePlateY, contentLeft + Math.min(bodyMaxW, 155), titlePlateY);

  const cleanAwardTitle = cleanCertText(spec.awardTitle);
  const awardFontSize = cleanAwardTitle.length > 36 ? 13.5 : 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(awardFontSize);
  doc.setTextColor(...STRAND_RGB.cobalt);
  doc.text(cleanAwardTitle, contentLeft, titlePlateY + 8.5);

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.line(contentLeft, titlePlateY + 12, contentLeft + Math.min(bodyMaxW, 155), titlePlateY + 12);

  // Citation Box on Warm Drafting Paper (#F7F6F2)
  const citeY = titlePlateY + 17;
  const citeH = 31;
  doc.setFillColor(247, 246, 242);
  doc.setDrawColor(214, 219, 226);
  doc.setLineWidth(0.35);
  doc.roundedRect(contentLeft, citeY, bodyMaxW, citeH, 2.5, 2.5, 'FD');

  // Left vertical strand stripe on citation card
  doc.setFillColor(...STRAND_RGB.emerald);
  doc.roundedRect(contentLeft, citeY, 2.2, citeH, 1, 1, 'F');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.2);
  doc.setTextColor(30, 41, 59);
  const wrappedCite = doc.splitTextToSize(cleanCertText(spec.citation), bodyMaxW - 11) as string[];
  doc.text(wrappedCite.slice(0, 3), contentLeft + 6.5, citeY + 8.5);

  if (spec.metaLine) {
    doc.setFont('courier', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(71, 84, 103);
    doc.text(cleanCertText(spec.metaLine), contentLeft + 6.5, citeY + citeH - 4.5);
  }

  // Right Official School Crest Medallion Box
  doc.setFillColor(247, 246, 242);
  doc.setDrawColor(...STRAND_RGB.marigold);
  doc.setLineWidth(0.6);
  doc.roundedRect(sealBoxX, sealBoxY, sealBoxW, sealBoxH, 3.5, 3.5, 'FD');

  // Inner white medallion for crisp crest presentation
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(sealBoxX + 4, sealBoxY + 4, sealBoxW - 8, 42, 2.5, 2.5, 'FD');

  if (assets.crestJpg) {
    try {
      doc.addImage(assets.crestJpg, 'JPEG', sealBoxX + 8, sealBoxY + 7, 32, 36);
    } catch {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...STRAND_RGB.marigold);
      doc.text('NIS WEST BAY', sealBoxX + sealBoxW / 2, sealBoxY + 26, { align: 'center' });
    }
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...STRAND_RGB.marigold);
    doc.text('NIS WEST BAY', sealBoxX + sealBoxW / 2, sealBoxY + 26, { align: 'center' });
  }

  drawFourStrandBar(doc, sealBoxX + 9, sealBoxY + 50.5, sealBoxW - 18, 1.8, 1.0);
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(71, 84, 103);
  doc.text('OFFICIAL SCHOOL SEAL', sealBoxX + sealBoxW / 2, sealBoxY + 58.5, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(17, 24, 39);
  doc.text('N.I.S. WEST BAY', sealBoxX + sealBoxW / 2, sealBoxY + 63, { align: 'center' });

  // 7. Four-Strand Mini Spectrum Graphic Strip
  const stripY = citeY + citeH + 6.5;
  const stripGap = 3.5;
  const stripW = (contentRight - contentLeft - stripGap * 3) / 4;
  const strandMeta = [
    { label: 'Systems & Networks', rgb: STRAND_RGB.cobalt },
    { label: 'Creating Media', rgb: STRAND_RGB.vermilion },
    { label: 'Programming', rgb: STRAND_RGB.emerald },
    { label: 'Data & Information', rgb: STRAND_RGB.marigold },
  ];
  strandMeta.forEach((s, idx) => {
    const sx = contentLeft + idx * (stripW + stripGap);
    doc.setFillColor(247, 246, 242);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.roundedRect(sx, stripY, stripW, 8.5, 1.5, 1.5, 'FD');
    doc.setFillColor(s.rgb[0], s.rgb[1], s.rgb[2]);
    doc.roundedRect(sx + 2.2, stripY + 2.6, 3.2, 3.2, 0.7, 0.7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text(s.label, sx + 7.2, stripY + 5.6);
  });

  // 8. Institutional Footer Signature Plate (matching house-style certificate template)
  const footerLineY = inY + inH - 25.5;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(contentLeft, footerLineY, contentRight, footerLineY);

  // Left: Slim Four-Strand Bar + Italic Serif Educator Name + Computing Teacher
  drawFourStrandBar(doc, contentLeft, footerLineY + 4.2, 38, 1.6, 1.0);
  doc.setFont('times', 'bolditalic');
  doc.setFontSize(16.5);
  doc.setTextColor(17, 24, 39);
  doc.text(signedBy, contentLeft, footerLineY + 13.5);

  doc.setFont('courier', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 84, 103);
  doc.text('Computing Teacher', contentLeft, footerLineY + 18.8);

  // Centre: Single-Line School Attribution
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(17, 24, 39);
  doc.text(schoolName, pageW / 2, footerLineY + 11.5, { align: 'center' });
  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 84, 103);
  doc.text('mycomputing.ai.studio | Academic Year 2026-2027', pageW / 2, footerLineY + 17.5, {
    align: 'center',
  });

  // Right: Date Awarded Plate
  doc.setFont('courier', 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(17, 24, 39);
  doc.text(cleanCertText(spec.dateLabel), contentRight, footerLineY + 10.5, { align: 'right' });

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.35);
  doc.line(contentRight - 46, footerLineY + 13.2, contentRight, footerLineY + 13.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 84, 103);
  doc.text('Date Awarded', contentRight, footerLineY + 18.2, { align: 'right' });
}

export async function exportHouseStyleCertificatesPdf(
  specs: HouseStyleCertificatePayload[],
  baseFilename: string
): Promise<void> {
  if (specs.length === 0) return;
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
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
