import QRCode from 'qrcode';
import { HOUSE_BRAND, HOUSE_PRINT_TOKENS, HOUSE_STRANDS } from '../config/houseStyleTheme';
import { SCHOOL_INFO } from '../components/shared/SchoolBrandMark';
import type { AfLDatabase, Student, TermId } from '../types/afl';
import {
  computePupilTermMarkOutOf25,
  computePupilUnitMetrics,
  formatTermMark25,
  getAttainmentBandFromMark25,
} from './aflHelpers';
import { escapePrintHtml, printHtmlDocument } from './printHelper';
import {
  buildOfficialGradingKeyHtml,
  resolvePupilTermAchievement,
  resolvePupilTermEffort,
} from './schoolGradingSystem';
import { buildParentFamilyCode } from './schoolIntelligenceEngine';
import { buildPupilYearbookHtml } from './yearbookPdfEngine';

const TERMS: TermId[] = ['Term 1', 'Term 2', 'Term 3'];

export function buildBulkClassYearbooksHtml(db: AfLDatabase, students: Student[]): string {
  if (students.length === 0) {
    return '<p>No pupils selected for bulk yearbook export.</p>';
  }
  return students
    .map((student, index) => {
      const pageBreak =
        index === 0 ? '' : ' style="page-break-before: always; break-before: page; padding-top: 4px;"';
      return `<div class="bulk-yb-page"${pageBreak}>${buildPupilYearbookHtml(db, student)}</div>`;
    })
    .join('\n');
}

export function printBulkClassYearbooks(
  db: AfLDatabase,
  students: Student[],
  scopeLabel: string
): void {
  const bodyHtml = buildBulkClassYearbooksHtml(db, students);
  printHtmlDocument({
    title: `Computing Yearbooks — ${scopeLabel} (${students.length} Pupils)`,
    subtitle: `${SCHOOL_INFO.schoolName} · KS2 Computing Bulk Portfolio Export · 2026–2027`,
    documentType: 'Bulk Annual Computing Yearbooks',
    bodyHtml,
    landscape: false,
    showWatermark: false,
  });
}

export interface BilingualInviteLetterInput {
  schoolName: string;
  teacherName: string;
  student: Student;
  familyCode: string;
  portalUrl: string;
  qrDataUrl?: string;
}

export function buildBilingualFamilyInviteLetterHtml(input: BilingualInviteLetterInput): string {
  const safeQr =
    input.qrDataUrl && /^data:image\/(png|svg\+xml);base64,/i.test(input.qrDataUrl)
      ? `<img src="${escapePrintHtml(input.qrDataUrl)}" alt="Parent Portal QR Code" class="qr-img" />`
      : `<div class="qr-fallback">${escapePrintHtml(input.familyCode)}</div>`;

  return `<div class="invite-sheet">
  <div class="invite-grid">
    <div class="invite-col en-col">
      <p class="inv-eyebrow">${escapePrintHtml(input.schoolName)} · KS2 COMPUTING</p>
      <h2>Family Progress Portal Invitation</h2>
      <p>Dear Parent / Guardian of <strong>${escapePrintHtml(input.student.displayName)}</strong> (${escapePrintHtml(input.student.yearGroup)} · Class ${escapePrintHtml(input.student.className)}),</p>
      <p>We are delighted to invite you to view your child’s live <strong>Read-Only KS2 Computing Progress Portal</strong>. You can see weekly learning objectives, practical project highlights, teacher feedback (WWW / EBI), school notices, and sign your termly read receipt in English or Arabic.</p>
      <ol class="inv-steps">
        <li>Scan the QR code below with your phone camera, or open: <span class="mono-url">${escapePrintHtml(input.portalUrl)}</span></li>
        <li>Your private Family Code is: <strong class="fam-pill">${escapePrintHtml(input.familyCode)}</strong></li>
        <li>Tap <strong>العربية / English</strong> in the top bar at any time to switch language.</li>
      </ol>
      <p class="inv-sign">Warm regards,<br /><strong>${escapePrintHtml(input.teacherName)}</strong> · Computing Department</p>
    </div>

    <div class="invite-col ar-col" dir="rtl" lang="ar">
      <p class="inv-eyebrow">${escapePrintHtml(input.schoolName)} · قسم الحوسبة للمرحلة الابتدائية</p>
      <h2>دعوة لبوابة ولي الأمر لمتابعة التقدم</h2>
      <p>ولي أمر الطالب/ة <strong>${escapePrintHtml(input.student.displayName)}</strong> (${escapePrintHtml(input.student.yearGroup)} · صف ${escapePrintHtml(input.student.className)}) المحترم،</p>
      <p>يسرّنا دعوتكم للاطلاع على <strong>بوابة متابعة تقدم الطالب في مادة الحوسبة (للقراءة فقط)</strong>. يمكنكم متابعة أهداف التعلم الأسبوعية، أبرز المشاريع العملية، ملاحظات المعلم، إعلانات القسم، وتأكيد الاطلاع على التقرير الفصلي باللغتين العربية والإنجليزية.</p>
      <ol class="inv-steps">
        <li>امسح رمز الاستجابة السريعة (QR) أدناه بكاميرا الهاتف، أو افتح الرابط الظاهر أسفله.</li>
        <li>رمز الأسرة الخاص بكم هو: <strong class="fam-pill" dir="ltr">${escapePrintHtml(input.familyCode)}</strong></li>
        <li>اضغط على زر <strong>العربية</strong> في أعلى الصفحة للعرض باللغة العربية.</li>
      </ol>
      <p class="inv-sign">مع خالص التحية والتقدير،<br /><strong>${escapePrintHtml(input.teacherName)}</strong> · قسم الحوسبة</p>
    </div>
  </div>

  <div class="qr-strip">
    <div class="qr-box">${safeQr}</div>
    <div class="qr-meta">
      <div class="qr-title">Scan to Open ${escapePrintHtml(input.student.displayName)}’s Family Portal</div>
      <div class="qr-title" dir="rtl" lang="ar">امسح الرمز لفتح بوابة ولي الأمر للطالب/ة ${escapePrintHtml(input.student.displayName)}</div>
      <div class="qr-code-line">Family Access Code / <span dir="rtl" lang="ar">رمز الأسرة</span>: <strong class="fam-pill" dir="ltr">${escapePrintHtml(input.familyCode)}</strong></div>
      <div class="qr-url" dir="ltr">${escapePrintHtml(input.portalUrl)}</div>
      <div class="qr-privacy">Private Read-Only Access · No password required · Do not share outside your family</div>
      <div class="qr-privacy" dir="rtl" lang="ar">دخول خاص للقراءة فقط · لا يلزم كلمة مرور · يُرجى عدم مشاركة الرمز خارج الأسرة</div>
    </div>
  </div>
</div>`;
}

export async function printBilingualFamilyInviteLetters(
  db: AfLDatabase,
  students: Student[],
  scopeLabel: string
): Promise<void> {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://mycomputing.niswestbay.edu.qa';

  const pagesHtml = await Promise.all(
    students.map(async (student, index) => {
      const familyCode = buildParentFamilyCode(student.code);
      const portalUrl = `${origin}/#/parent/${familyCode}`;
      let qrDataUrl = '';
      try {
        qrDataUrl = await QRCode.toDataURL(portalUrl, {
          width: 180,
          margin: 1,
          color: { dark: '#0F172A', light: '#FFFFFF' },
        });
      } catch {
        qrDataUrl = '';
      }
      const pageBreak =
        index === 0 ? '' : ' style="page-break-before: always; break-before: page;"';
      return `<div${pageBreak}>${buildBilingualFamilyInviteLetterHtml({
        schoolName: db.settings.teacherProfile?.schoolName || SCHOOL_INFO.schoolName,
        teacherName: SCHOOL_INFO.teacherName,
        student,
        familyCode,
        portalUrl,
        qrDataUrl,
      })}</div>`;
    })
  );

  const styleBlock = `<style>
    .invite-sheet { font-family: ${HOUSE_PRINT_TOKENS.fontFamilyLtr}; color: ${HOUSE_PRINT_TOKENS.inkPrimary}; }
    .invite-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }
    .invite-col { border: 1.5px solid ${HOUSE_PRINT_TOKENS.borderSoft}; border-radius: 12px; padding: 14px 16px; background: #FFFFFF; font-size: 11.5px; line-height: 1.55; }
    .en-col { border-top: 4px solid ${HOUSE_BRAND.royalBlue}; }
    .ar-col { border-top: 4px solid ${HOUSE_BRAND.warmGold}; font-family: ${HOUSE_PRINT_TOKENS.fontFamilyRtl}; }
    .inv-eyebrow { font-size: 9.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: ${HOUSE_BRAND.royalBlue}; margin: 0 0 4px 0; }
    .ar-col .inv-eyebrow { color: ${HOUSE_BRAND.warmGoldDeep}; letter-spacing: 0; }
    .invite-col h2 { font-size: 15px; margin: 0 0 8px 0; color: ${HOUSE_PRINT_TOKENS.inkPrimary}; }
    .inv-steps { padding-left: 18px; margin: 8px 0; }
    .ar-col .inv-steps { padding-left: 0; padding-right: 18px; }
    .inv-steps li { margin-bottom: 5px; }
    .fam-pill { display: inline-block; font-family: ${HOUSE_PRINT_TOKENS.monoFamily}; background: ${HOUSE_STRANDS.systems.tintHex}; border: 1px solid #BFDBFE; color: ${HOUSE_BRAND.royalBlue}; padding: 1px 6px; border-radius: 6px; font-size: 12px; }
    .mono-url { font-family: ${HOUSE_PRINT_TOKENS.monoFamily}; font-size: 10px; color: ${HOUSE_BRAND.royalBlue}; word-break: break-all; }
    .inv-sign { margin-top: 10px; color: ${HOUSE_PRINT_TOKENS.borderStrong}; }
    .qr-strip { display: flex; align-items: center; gap: 16px; border: 2px dashed ${HOUSE_BRAND.royalBlue}; border-radius: 12px; background: ${HOUSE_PRINT_TOKENS.zebraBg}; padding: 12px 16px; break-inside: avoid; page-break-inside: avoid; }
    .qr-box { width: 116px; height: 116px; flex-shrink: 0; background: #FFFFFF; border: 1px solid ${HOUSE_PRINT_TOKENS.borderSoft}; border-radius: 10px; display: flex; align-items: center; justify-content: center; padding: 6px; }
    .qr-img { width: 100%; height: 100%; object-fit: contain; display: block; }
    .qr-fallback { font-family: ${HOUSE_PRINT_TOKENS.monoFamily}; font-size: 12px; font-weight: 800; color: ${HOUSE_BRAND.royalBlue}; }
    .qr-meta { flex: 1; }
    .qr-title { font-size: 13px; font-weight: 800; color: ${HOUSE_PRINT_TOKENS.inkPrimary}; margin-bottom: 4px; }
    .qr-code-line { font-size: 12px; margin-bottom: 4px; }
    .qr-url { font-family: ${HOUSE_PRINT_TOKENS.monoFamily}; font-size: 10.5px; color: ${HOUSE_PRINT_TOKENS.borderStrong}; word-break: break-all; margin-bottom: 4px; }
    .qr-privacy { font-size: 10px; color: ${HOUSE_PRINT_TOKENS.inkSecondary}; }
  </style>`;

  printHtmlDocument({
    title: `Bilingual Family Portal Letters — ${scopeLabel}`,
    subtitle: `${students.length} English & Arabic QR Invitation Letters`,
    documentType: 'Family Portal Invitation Pack',
    bodyHtml: `${styleBlock}\n${pagesHtml.join('\n')}`,
    landscape: false,
    showWatermark: false,
  });
}

export function buildParentsEveningPrepSheetHtml(db: AfLDatabase, student: Student): string {
  const studentUnits = db.units.filter((u) => !u.isArchived && u.yearGroup === student.yearGroup);
  const termSummaries = TERMS.map((term) => {
    const res = computePupilTermMarkOutOf25({
      studentCode: student.code,
      term,
      units: studentUnits,
      assessments: db.assessments,
      gameScores: db.gameScores,
      teacherNotes: db.teacherNotes,
      termMarkOverrides: db.settings.schedule.termMarkOverrides,
    });
    const ach = resolvePupilTermAchievement({ db, studentCode: student.code, term });
    const eff = resolvePupilTermEffort({ db, studentCode: student.code, term });
    return {
      term,
      mark: res.mark,
      formatted: formatTermMark25(res.mark),
      band: getAttainmentBandFromMark25(res.mark),
      achievementCode: ach.code,
      achievementDescriptor: ach.officialDescriptor,
      effortCode: eff.code,
      effortLabel: eff.label,
    };
  });

  const unitMetrics = studentUnits.map((u) => {
    const m = computePupilUnitMetrics(student.code, u.id, db.lessons, db.assessments, db.gameScores);
    const total = m.ragCounts.green + m.ragCounts.amber + m.ragCounts.red;
    const greenPct = total > 0 ? Math.round((m.ragCounts.green / total) * 100) : null;
    return { unit: u, greenPct, quizPct: m.unitAvgPct, redCount: m.ragCounts.red };
  });

  const assessedUnits = unitMetrics.filter((u) => u.greenPct !== null);
  const strongestUnit = [...assessedUnits].sort((a, b) => (b.greenPct ?? 0) - (a.greenPct ?? 0))[0];
  const focusUnit = [...assessedUnits].sort((a, b) => (a.greenPct ?? 100) - (b.greenPct ?? 100))[0];

  const scores = db.gameScores.filter((g) => g.studentCode === student.code);
  const quizAvg =
    scores.length > 0
      ? Math.round(scores.reduce((sum, s) => sum + s.bestScorePct, 0) / scores.length)
      : null;

  const submissions = (db.settings.schedule.pupilSubmissions ?? []).filter(
    (s) => s.studentCode === student.code
  );
  const verifiedCount = submissions.filter((s) => s.verifiedByTeacher).length;
  const latestFeedback = (db.settings.schedule.lessonFeedback ?? []).find(
    (f) => f.studentCode === student.code
  );
  const pledge = (db.settings.schedule.esafetyPledges ?? []).find(
    (p) => p.studentCode === student.code
  );
  const familyCode = buildParentFamilyCode(student.code);

  const talkingPoints = [
    strongestUnit
      ? `Celebrate strength in "${strongestUnit.unit.title}" (${strongestUnit.greenPct}% objectives secure).`
      : `Celebrate positive engagement in ${student.yearGroup} Computing lessons.`,
    focusUnit && (focusUnit.greenPct ?? 100) < 80
      ? `Target next step: build independence in "${focusUnit.unit.title}" (${focusUnit.greenPct}% secure).`
      : `Stretch target: encourage Greater Depth debugging and explaining code choices aloud.`,
    pledge
      ? `E-Safety Lab Licence verified (${pledge.quizScore}/${pledge.quizTotal} safety check).`
      : `Action: complete the annual KS2 E-Safety Pledge & Computing Lab Licence in class.`,
  ];

  const parentQuestions = [
    `Which Computing activity or coding project has ${student.displayName.split(' ')[0]} enjoyed talking about most at home?`,
    `Does ${student.displayName.split(' ')[0]} have occasional supervised access to a laptop/tablet at home to practise typing or logic puzzles?`,
    `Would you like us to share the Bilingual Family Portal code (${familyCode}) so you can view portfolio pieces and notices each week?`,
  ];

  return `<div class="pe-sheet">
  <style>
    .pe-sheet { font-family: ${HOUSE_PRINT_TOKENS.fontFamilyLtr}; color: ${HOUSE_PRINT_TOKENS.inkPrimary}; font-size: 11.5px; line-height: 1.5; }
    .pe-top { border: 2px solid ${HOUSE_BRAND.royalBlue}; border-top: 5px solid ${HOUSE_BRAND.warmGold}; border-radius: 12px; padding: 12px 16px; background: ${HOUSE_PRINT_TOKENS.zebraBg}; display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    .pe-top h1 { font-family: ${HOUSE_PRINT_TOKENS.displayFamily}; margin: 2px 0; font-size: 18px; color: ${HOUSE_PRINT_TOKENS.inkPrimary}; }
    .pe-eyebrow { font-size: 9.5px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: ${HOUSE_STRANDS.systems.hex}; margin: 0; }
    .pe-kpis { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 12px; }
    .pe-kpi { border: 1px solid ${HOUSE_PRINT_TOKENS.borderSoft}; border-radius: 10px; padding: 8px; text-align: center; background: #FFFFFF; break-inside: avoid; page-break-inside: avoid; }
    .pe-kpi-lbl { font-size: 9px; font-weight: 800; text-transform: uppercase; color: ${HOUSE_PRINT_TOKENS.inkSecondary}; }
    .pe-kpi-val { font-family: ${HOUSE_PRINT_TOKENS.monoFamily}; font-size: 15px; font-weight: 800; color: ${HOUSE_BRAND.royalBlue}; margin: 2px 0; }
    .pe-kpi-sub { font-size: 9.5px; color: ${HOUSE_PRINT_TOKENS.inkSecondary}; }
    .pe-grade-pill { display: inline-block; margin-top: 3px; padding: 1px 6px; border-radius: 6px; font-family: ${HOUSE_PRINT_TOKENS.monoFamily}; font-size: 9.5px; font-weight: 800; background: ${HOUSE_STRANDS.systems.tintHex}; color: ${HOUSE_BRAND.royalBlue}; border: 1px solid #BFDBFE; }
    .pe-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px; }
    .pe-box { border: 1px solid ${HOUSE_PRINT_TOKENS.borderSoft}; border-radius: 10px; padding: 12px; background: #FFFFFF; break-inside: avoid; page-break-inside: avoid; }
    .pe-box h2 { font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.08em; color: ${HOUSE_STRANDS.programming.deepHex}; margin: 0 0 8px 0; border-bottom: 1px solid ${HOUSE_PRINT_TOKENS.borderLight}; padding-bottom: 4px; }
    .pe-box ul { margin: 0; padding-left: 16px; }
    .pe-box li { margin-bottom: 5px; }
    .pe-notes { border: 1.5px dashed #94A3B8; border-radius: 10px; padding: 12px; min-height: 70px; background: ${HOUSE_PRINT_TOKENS.zebraBg}; margin-bottom: 12px; break-inside: avoid; page-break-inside: avoid; }
    .pe-notes-title { font-size: 10px; font-weight: 800; text-transform: uppercase; color: ${HOUSE_PRINT_TOKENS.inkSecondary}; margin-bottom: 6px; }
  </style>

  <div class="pe-top hs-keep-together">
    <div>
      <p class="pe-eyebrow">Parents’ Evening · 5-Minute Consultation Sheet</p>
      <h1>${escapePrintHtml(student.displayName)} — ${escapePrintHtml(student.yearGroup)} (Class ${escapePrintHtml(student.className)})</h1>
      <div>Family Portal Code: <strong>${escapePrintHtml(familyCode)}</strong> · E-Safety Licence: <strong>${pledge ? 'Active' : 'Pending'}</strong></div>
    </div>
    <div style="text-align:right; font-size:11px; color:#334155;">
      <div><strong>Teacher:</strong> ${escapePrintHtml(SCHOOL_INFO.teacherName)}</div>
      <div><strong>Date:</strong> ${escapePrintHtml(new Date().toLocaleDateString('en-GB'))}</div>
    </div>
  </div>

  <div class="pe-kpis">
    ${termSummaries
      .map(
        (t) => `<div class="pe-kpi">
          <div class="pe-kpi-lbl">${escapePrintHtml(t.term)}</div>
          <div class="pe-kpi-val">${escapePrintHtml(t.formatted)}</div>
          <div class="pe-kpi-sub">${escapePrintHtml(t.band)}</div>
          <div class="pe-grade-pill"><bdi dir="ltr">${escapePrintHtml(t.achievementCode === 'Unassessed' ? '—' : t.achievementCode)} · Eff ${escapePrintHtml(String(t.effortCode))}</bdi></div>
        </div>`
      )
      .join('')}
    <div class="pe-kpi">
      <div class="pe-kpi-lbl">Quiz Avg</div>
      <div class="pe-kpi-val">${quizAvg !== null ? `${quizAvg}%` : '—'}</div>
      <div class="pe-kpi-sub">${scores.length} quizzes</div>
    </div>
    <div class="pe-kpi">
      <div class="pe-kpi-lbl">Portfolio</div>
      <div class="pe-kpi-val">${submissions.length}</div>
      <div class="pe-kpi-sub">${verifiedCount} verified</div>
    </div>
  </div>

  <div class="pe-cols">
    <div class="pe-box">
      <h2>Key Strengths &amp; Targets to Share</h2>
      <ul>
        ${talkingPoints.map((pt) => `<li>${escapePrintHtml(pt)}</li>`).join('')}
      </ul>
      ${
        latestFeedback
          ? `<div style="margin-top:8px; padding-top:8px; border-top:1px solid #E2E8F0; font-size:10.5px;">
              <div><strong>Latest WWW:</strong> ${escapePrintHtml(latestFeedback.www)}</div>
              <div><strong>Latest EBI:</strong> ${escapePrintHtml(latestFeedback.ebi)}</div>
            </div>`
          : ''
      }
    </div>

    <div class="pe-box">
      <h2>Suggested Questions for Parents</h2>
      <ul>
        ${parentQuestions.map((q) => `<li>${escapePrintHtml(q)}</li>`).join('')}
      </ul>
    </div>
  </div>

  <div class="pe-notes">
    <div class="pe-notes-title">Meeting Notes &amp; Agreed Home-School Actions</div>
  </div>

  ${buildOfficialGradingKeyHtml({ lang: 'bilingual' })}
</div>`;
}

export function printParentsEveningPrepSheet(db: AfLDatabase, student: Student): void {
  const bodyHtml = buildParentsEveningPrepSheetHtml(db, student);
  printHtmlDocument({
    title: `Parents’ Evening Sheet — ${student.displayName}`,
    subtitle: `${student.yearGroup} · Class ${student.className} · 5-Minute Consultation Summary`,
    documentType: 'Parents’ Evening Talking Points',
    bodyHtml,
    landscape: false,
    showWatermark: false,
  });
}
