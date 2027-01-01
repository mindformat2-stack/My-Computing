import { jsPDF } from 'jspdf';
import { HOUSE_BRAND_RGB, HOUSE_STRANDS } from '../config/houseStyleTheme';
import type { StarOfTheWeekRecord, Student, TermId } from '../types/afl';
import {
  exportHouseStyleCertificatesPdf,
  getCachedCertificateAssets,
} from './houseStyleCertificatePdf';
import { HOUSE_STYLE_STRAND_RGB, HOUSE_STYLE_TOKENS, IP_COPYRIGHT } from './ipProtection';

function cleanText(raw: string): string {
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

function downloadPdf(doc: jsPDF, baseName: string): void {
  const safe = baseName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  const filename = `${safe || 'mycomputing-export'}.pdf`;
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

// ============================================================================
// 1. END-OF-TERM PUPIL SUMMARY SHEET (PURE WHITE A4 PDF)
// ============================================================================
export interface PupilTermSummaryPdfData {
  schoolName: string;
  teacherName: string;
  term: TermId;
  student: Student;
  markOutOf25: number | null;
  practicalOutOf15: number | null;
  checksOutOf10: number | null;
  greenCount: number;
  verifiedGreenCount: number;
  gamesCompleted: number;
  avgGamePct: number | null;
  classroomPoints: number;
  rankTitle: string;
  badgeCount: number;
  unitHighlights: Array<{ unitTitle: string; greenObjectives: number; totalObjectives: number; avgScorePct: number | null }>;
  teacherComment: string;
}

export function exportTermPupilSummaryPdf(data: PupilTermSummaryPdfData): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentW = pageW - margin * 2;

  const paintWhite = () => {
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageW, pageH, 'F');
    // Subtle House-Style preview watermark
    doc.saveGraphicsState();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(26);
    doc.setTextColor(232, 238, 248);
    doc.text(HOUSE_STYLE_TOKENS.watermarkLabel, pageW / 2, pageH / 2 + 8, {
      align: 'center',
      angle: 28,
    });
    doc.restoreGraphicsState();
  };
  paintWhite();

  let y = 14;
  const assets = getCachedCertificateAssets();

  // Official 4-Strand House-Style Crown Bar
  const segW = contentW / 4;
  HOUSE_STYLE_STRAND_RGB.forEach((rgb, idx) => {
    doc.setFillColor(rgb[0], rgb[1], rgb[2]);
    doc.rect(margin + idx * segW, y, segW, 2, 'F');
  });
  y += 2;

  // Crisp Top Header Band with NIS West Bay School Crest
  doc.setFillColor(...HOUSE_BRAND_RGB.zebraBg);
  doc.setDrawColor(...HOUSE_BRAND_RGB.royalBlue);
  doc.setLineWidth(0.5);
  doc.roundedRect(margin, y, contentW, 25, 2, 2, 'FD');

  let headerTextX = margin + 5;
  if (assets.crestPng) {
    try {
      const crestFmt = assets.crestPng.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(assets.crestPng, crestFmt, margin + 4, y + 4.5, 16, 16);
      headerTextX = margin + 23;
    } catch {
      // Fall back gracefully
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...HOUSE_STRANDS.systems.rgb);
  doc.text(cleanText(`${data.schoolName} | MYCOMPUTING`), headerTextX, y + 7.5);

  doc.setFontSize(15);
  doc.setTextColor(...HOUSE_BRAND_RGB.deepNavy);
  doc.text(cleanText(`End-of-Term Computing Summary - ${data.term}`), headerTextX, y + 15.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  doc.text(
    cleanText(`100% Practical & Ongoing AfL Assessment (25 Marks) | Teacher: ${data.teacherName}`),
    headerTextX,
    y + 21.2
  );

  y += 30;

  // Pupil Identity Row
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, y, contentW, 18, 2.5, 2.5, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(cleanText(data.student.displayName), margin + 5, y + 8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const houseLabel = data.student.profile?.houseTeam
    ? ` | House: ${data.student.profile.houseTeam}`
    : '';
  doc.text(
    cleanText(
      `Class ${data.student.className} | ${data.student.yearGroup} | Code: ${data.student.code}${houseLabel}`
    ),
    margin + 5,
    y + 14
  );

  y += 24;

  // 4 KPI Metric Cards
  const cardGap = 3.5;
  const cardW = (contentW - cardGap * 3) / 4;
  const kpis = [
    {
      label: 'PRACTICAL MARK',
      value: data.markOutOf25 !== null ? `${data.markOutOf25} / 25` : 'Pending',
      sub:
        data.practicalOutOf15 !== null && data.checksOutOf10 !== null
          ? `Lab ${data.practicalOutOf15}/15 | Checks ${data.checksOutOf10}/10`
          : 'Ongoing AfL',
    },
    {
      label: 'MASTERED OBJECTIVES',
      value: `${data.greenCount} Green`,
      sub: `${data.verifiedGreenCount} Verified Gold`,
    },
    {
      label: 'CLASSROOM POINTS',
      value: `${data.classroomPoints} pts`,
      sub: `${data.gamesCompleted} activities done`,
    },
    {
      label: 'COMPUTING RANK',
      value: cleanText(data.rankTitle).slice(0, 18),
      sub: `${data.badgeCount} badges unlocked`,
    },
  ];

  kpis.forEach((k, idx) => {
    const cx = margin + idx * (cardW + cardGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(cx, y, cardW, 22, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(k.label, cx + 3.5, y + 6);

    doc.setFontSize(12);
    doc.setTextColor(...HOUSE_BRAND_RGB.royalBlue);
    doc.text(cleanText(k.value), cx + 3.5, y + 13.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(71, 85, 105);
    doc.text(cleanText(k.sub), cx + 3.5, y + 19);
  });

  y += 29;

  // Unit Progress Section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`Computing Units Progress (${data.term})`, margin, y);
  y += 5;

  // Table header
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentW, 8, 'FD');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text('Unit Title', margin + 3, y + 5.5);
  doc.text('Green Objectives', margin + 108, y + 5.5);
  doc.text('Activity Avg', margin + 148, y + 5.5);
  y += 8;

  doc.setFont('helvetica', 'normal');
  const rows =
    data.unitHighlights.length > 0
      ? data.unitHighlights
      : [{ unitTitle: `No assessed units recorded yet for ${data.term}`, greenObjectives: 0, totalObjectives: 0, avgScorePct: null }];

  for (const row of rows) {
    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, y, contentW, 9, 'S');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(cleanText(row.unitTitle).slice(0, 56), margin + 3, y + 6);
    doc.text(
      row.totalObjectives > 0 ? `${row.greenObjectives} / ${row.totalObjectives}` : '-',
      margin + 108,
      y + 6
    );
    doc.text(
      row.avgScorePct !== null ? `${row.avgScorePct}%` : '-',
      margin + 148,
      y + 6
    );
    y += 9;
  }

  y += 10;

  // Teacher Comment Box
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Teacher Comment & Next Step', margin, y);
  y += 4;

  const commentText =
    cleanText(data.teacherComment) ||
    `${data.student.displayName} has participated positively in Computing this term. Continue practising key Computing vocabulary and independent problem-solving in class.`;
  const wrapped = doc.splitTextToSize(commentText, contentW - 10) as string[];
  const boxH = Math.max(28, wrapped.length * 5.2 + 12);

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(148, 163, 184);
  doc.roundedRect(margin, y, contentW, boxH, 2.5, 2.5, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text(wrapped, margin + 5, y + 8);

  y += boxH + 14;

  // Signature Row
  doc.setDrawColor(148, 163, 184);
  doc.line(margin, y + 8, margin + 65, y + 8);
  doc.line(pageW - margin - 55, y + 8, pageW - margin, y + 8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(cleanText(data.teacherName), margin, y + 13);
  doc.text(
    `Date: ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`,
    pageW - margin - 55,
    y + 13
  );

  // Unified House-Style Footer
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(margin, pageH - 14, pageW - margin, pageH - 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(100, 116, 139);
  doc.text(
    cleanText(`${data.schoolName} | ${IP_COPYRIGHT.shortNotice}`),
    margin,
    pageH - 9.5
  );
  doc.text('Page 1 of 1', pageW - margin, pageH - 9.5, { align: 'right' });

  downloadPdf(doc, `computing-term-summary-${data.student.className}-${data.student.displayName}`);
}

// ============================================================================
// 2. PRINTABLE STUDENT PASSCODE / LOGIN CARDS SHEET (PURE WHITE A4, 8 PER PAGE)
// ============================================================================
export function exportClassLoginCardsPdf(params: {
  schoolName: string;
  teacherName: string;
  className: string;
  students: Student[];
}): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 12;
  const marginTop = 20;
  const gapX = 6;
  const gapY = 6;
  const cols = 2;
  const rowsPerPage = 4;
  const perPage = cols * rowsPerPage;
  const cardW = (pageW - marginX * 2 - gapX) / cols;
  const cardH = (pageH - marginTop - 18 - gapY * (rowsPerPage - 1)) / rowsPerPage;

  const paintPageFrame = (pageNum: number, totalPages: number) => {
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageW, pageH, 'F');
    // 4-Strand House-Style top rule
    const segW = (pageW - marginX * 2) / 4;
    HOUSE_STYLE_STRAND_RGB.forEach((rgb, idx) => {
      doc.setFillColor(rgb[0], rgb[1], rgb[2]);
      doc.rect(marginX + idx * segW, 6.5, segW, 1.5, 'F');
    });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(
      cleanText(
        `${params.schoolName} | MyComputing Login Cards - Class ${params.className} (${params.students.length} pupils)`
      ),
      marginX,
      13.5
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      cleanText(`Cut along dashed borders | Page ${pageNum} of ${totalPages}`),
      pageW - marginX,
      13.5,
      { align: 'right' }
    );
    doc.text(
      cleanText(`${IP_COPYRIGHT.shortNotice} | ${HOUSE_STYLE_TOKENS.schoolName}`),
      marginX,
      pageH - 7
    );
  };

  const totalPages = Math.max(1, Math.ceil(params.students.length / perPage));

  params.students.forEach((student, idx) => {
    const slot = idx % perPage;
    if (slot === 0) {
      if (idx > 0) doc.addPage();
      paintPageFrame(Math.floor(idx / perPage) + 1, totalPages);
    }
    const col = slot % cols;
    const row = Math.floor(slot / cols);
    const x = marginX + col * (cardW + gapX);
    const y = marginTop + row * (cardH + gapY);

    // Cuttable white card with dashed border
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.35);
    doc.setLineDashPattern([2, 1.5], 0);
    doc.roundedRect(x, y, cardW, cardH, 3, 3, 'FD');
    doc.setLineDashPattern([], 0);

    // Top Royal Blue house header stripe with Warm Gold trim
    doc.setFillColor(...HOUSE_BRAND_RGB.royalBlue);
    doc.roundedRect(x + 2, y + 2, cardW - 4, 9, 1.5, 1.5, 'F');
    doc.setFillColor(...HOUSE_BRAND_RGB.warmGold);
    doc.rect(x + 2, y + 10.2, cardW - 4, 0.9, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(255, 255, 255);
    doc.text(cleanText(`${params.schoolName}`), x + 4.5, y + 7.7);
    doc.text(cleanText(`Class ${student.className}`), x + cardW - 4.5, y + 7.7, {
      align: 'right',
    });

    // Student Name
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(...HOUSE_BRAND_RGB.deepNavy);
    doc.text(cleanText(student.displayName).slice(0, 28), x + 5, y + 20);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...HOUSE_BRAND_RGB.inkSecondary);
    doc.text(cleanText(`${student.yearGroup} Computing Portal Passcode`), x + 5, y + 25.5);

    // Huge Passcode Box
    doc.setFillColor(...HOUSE_BRAND_RGB.zebraBg);
    doc.setDrawColor(...HOUSE_BRAND_RGB.royalBlue);
    doc.setLineWidth(0.5);
    doc.roundedRect(x + 5, y + 29, cardW - 10, 15, 2, 2, 'FD');

    doc.setFont('courier', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(...HOUSE_BRAND_RGB.royalBlue);
    doc.text(cleanText(student.code), x + cardW / 2, y + 39, { align: 'center' });

    // Footer tip
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      cleanText(`Keep your passcode private | Teacher: ${params.teacherName}`),
      x + 5,
      y + cardH - 4.5
    );
  });

  downloadPdf(doc, `login-cards-class-${params.className}`);
}

// ============================================================================
// 3. COMPUTING STAR OF THE WEEK CERTIFICATE (HOUSE-STYLE LANDSCAPE A4 PDF)
// ============================================================================
export function exportStarOfTheWeekCertificatePdf(params: {
  schoolName: string;
  teacherName: string;
  record: StarOfTheWeekRecord;
}): void {
  const dateLabel = new Date(params.record.awardedAt).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  void exportHouseStyleCertificatesPdf(
    [
      {
        recipientName: params.record.studentName,
        className: params.record.className,
        yearGroup: params.record.yearGroup,
        categoryLabel: `Computing Star of the Week · ${params.record.weekLabel}`,
        awardTitle: `Computing Star of the Week — ${params.record.yearGroup}`,
        citation: params.record.reason,
        metaLine: params.record.breakdown,
        dateLabel,
        schoolName: params.schoolName,
        signedBy: params.teacherName,
      },
    ],
    `star-of-the-week-${params.record.yearGroup}-${params.record.studentName}`
  );
}
