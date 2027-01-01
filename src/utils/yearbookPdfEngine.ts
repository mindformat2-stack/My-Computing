import { HOUSE_BRAND, HOUSE_PRINT_TOKENS, HOUSE_STRANDS } from '../config/houseStyleTheme';
import type { AfLDatabase, Student, TermId } from '../types/afl';
import {
  computePupilTermMarkOutOf25,
  computePupilUnitMetrics,
  formatTermMark25,
  getAttainmentBandFromMark25,
} from './aflHelpers';
import { computePupilAwardsProfile } from './awardsAndLabHelpers';
import { escapePrintHtml, printHtmlDocument } from './printHelper';
import {
  buildOfficialGradingKeyHtml,
  resolvePupilTermAchievement,
  resolvePupilTermEffort,
} from './schoolGradingSystem';
import { buildParentFamilyCode } from './schoolIntelligenceEngine';
import { SCHOOL_INFO } from '../components/shared/SchoolBrandMark';

const TERMS: TermId[] = ['Term 1', 'Term 2', 'Term 3'];

export function buildPupilYearbookHtml(db: AfLDatabase, student: Student): string {
  const academicYear = db.settings.schedule.longTermPlan?.academicYearLabel || '2026–2027';
  const studentUnits = db.units.filter(
    (u) => !u.isArchived && u.yearGroup === student.yearGroup
  );
  const termMarks = TERMS.map((term) => {
    const summary = computePupilTermMarkOutOf25({
      studentCode: student.code,
      term,
      units: studentUnits,
      assessments: db.assessments,
      gameScores: db.gameScores,
      teacherNotes: db.teacherNotes,
      termMarkOverrides: db.settings.schedule.termMarkOverrides,
    });
    const band = getAttainmentBandFromMark25(summary.mark);
    const ach = resolvePupilTermAchievement({ db, studentCode: student.code, term });
    const eff = resolvePupilTermEffort({ db, studentCode: student.code, term });
    return {
      term,
      mark: summary.mark,
      band,
      achievementCode: ach.code,
      achievementLabel: ach.shortLabel,
      effortCode: eff.code,
      effortLabel: eff.label,
      formatted: formatTermMark25(summary.mark),
    };
  });

  const validMarks = termMarks.map((t) => t.mark).filter((m): m is number => m !== null);
  const yearAvg =
    validMarks.length > 0
      ? Math.round((validMarks.reduce((a, b) => a + b, 0) / validMarks.length) * 10) / 10
      : null;

  const scores = db.gameScores.filter((g) => g.studentCode === student.code);
  const quizAvg =
    scores.length > 0
      ? Math.round(scores.reduce((s, g) => s + g.bestScorePct, 0) / scores.length)
      : null;

  const unitRows = studentUnits.map((unit) => {
    const m = computePupilUnitMetrics(
      student.code,
      unit.id,
      db.lessons,
      db.assessments,
      db.gameScores
    );
    const totalAssessed = m.ragCounts.green + m.ragCounts.amber + m.ragCounts.red;
    const greenPct = totalAssessed > 0 ? Math.round((m.ragCounts.green / totalAssessed) * 100) : 0;
    return {
      term: unit.term,
      title: unit.title,
      greenPct,
      quizAvg: m.unitAvgPct,
      assessed: totalAssessed,
    };
  });

  const submissions = (db.settings.schedule.pupilSubmissions ?? [])
    .filter((s) => s.studentCode === student.code)
    .slice(0, 6);

  const feedbackItems = (db.settings.schedule.lessonFeedback ?? [])
    .filter((f) => f.studentCode === student.code)
    .slice(0, 5);

  const awardsProfile = computePupilAwardsProfile(db, student);
  const teacherAwards = (db.settings.schedule.teacherAwards ?? [])
    .filter((a) => a.studentCode === student.code)
    .slice(0, 8);

  const familyCode = buildParentFamilyCode(student.code);
  const printedDate = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const termCellsHtml = termMarks
    .map(
      (t) => `
      <div class="stat-box">
        <div class="stat-label">${escapePrintHtml(t.term)}</div>
        <div class="stat-val"><bdi dir="ltr">${escapePrintHtml(t.achievementCode === 'Unassessed' ? t.formatted : `${t.achievementCode} · Eff ${t.effortCode}`)}</bdi></div>
        <div class="stat-sub">${escapePrintHtml(t.achievementCode === 'Unassessed' ? t.band : `${t.achievementLabel} (${t.formatted})`)}</div>
      </div>`
    )
    .join('');

  const unitTableHtml = unitRows
    .map(
      (u) => `
      <tr>
        <td><strong>${escapePrintHtml(u.term)}</strong></td>
        <td>${escapePrintHtml(u.title)}</td>
        <td>${u.assessed > 0 ? `${u.greenPct}% Green` : 'In Progress'}</td>
        <td>${u.quizAvg !== null ? `${u.quizAvg}%` : '—'}</td>
      </tr>`
    )
    .join('');

  const showcaseHtml =
    submissions.length === 0
      ? `<p class="muted">Practical lab projects and digital creations will appear here as they are submitted across the academic year.</p>`
      : `<div class="gallery-grid">${submissions
          .map((sub) => {
            const safeImg =
              sub.snapshotDataUrl && /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(sub.snapshotDataUrl)
                ? `<img src="${escapePrintHtml(sub.snapshotDataUrl)}" alt="${escapePrintHtml(sub.toolName)}" class="proj-img" />`
                : `<div class="proj-placeholder">${escapePrintHtml(sub.toolName)}</div>`;
            return `
              <div class="proj-card">
                ${safeImg}
                <div class="proj-body">
                  <div class="proj-title">${escapePrintHtml(sub.toolName)}${sub.verifiedByTeacher ? ' · Verified' : ''}</div>
                  ${sub.fileName ? `<div class="proj-meta">${escapePrintHtml(sub.fileName)}</div>` : ''}
                  ${sub.reflection ? `<p class="proj-note">“${escapePrintHtml(sub.reflection)}”</p>` : ''}
                </div>
              </div>`;
          })
          .join('')}</div>`;

  const feedbackHtml =
    feedbackItems.length === 0
      ? `<p class="muted">Teacher WWW / EBI written feedback entries will be compiled here automatically.</p>`
      : feedbackItems
          .map(
            (f) => `
            <div class="fb-card">
              <div class="fb-www"><strong>What Went Well:</strong> ${escapePrintHtml(f.www)}</div>
              <div class="fb-ebi"><strong>Even Better If:</strong> ${escapePrintHtml(f.ebi)}</div>
              <div class="fb-meta">${escapePrintHtml(f.createdBy)} · ${escapePrintHtml(
                new Date(f.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
              )}</div>
            </div>`
          )
          .join('');

  const awardsHtml =
    teacherAwards.length === 0
      ? `<span class="badge-pill">Rank: ${escapePrintHtml(awardsProfile.rank.title)} · ${awardsProfile.xp} XP · ${awardsProfile.unlockedBadgeCount} Badges</span>`
      : [
          `<span class="badge-pill">Rank: ${escapePrintHtml(awardsProfile.rank.title)} · ${awardsProfile.xp} XP</span>`,
          ...teacherAwards.map(
            (a) =>
              `<span class="badge-pill badge-gold">${escapePrintHtml(a.title)}${
                a.citation ? ` — ${escapePrintHtml(a.citation)}` : ''
              }</span>`
          ),
        ].join(' ');

  return `<div class="yb-doc">
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    .yb-doc { font-family: ${HOUSE_PRINT_TOKENS.fontFamilyLtr}; color: ${HOUSE_PRINT_TOKENS.inkPrimary}; line-height: 1.45; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .yb-hero { border: 2px solid ${HOUSE_BRAND.royalBlue}; border-top: 5px solid ${HOUSE_BRAND.warmGold}; border-radius: 12px; padding: 14px 18px; background: ${HOUSE_PRINT_TOKENS.zebraBg}; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; gap: 14px; }
    .yb-eyebrow { font-size: 10px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: ${HOUSE_BRAND.royalBlue}; margin: 0 0 3px 0; }
    .yb-hero h1 { font-family: ${HOUSE_PRINT_TOKENS.displayFamily}; font-size: 20px; margin: 0 0 4px 0; color: ${HOUSE_PRINT_TOKENS.inkPrimary}; }
    .yb-subtitle { font-size: 12px; color: ${HOUSE_PRINT_TOKENS.inkSecondary}; margin: 0; }
    .yb-meta-right { text-align: end; font-size: 11px; color: ${HOUSE_PRINT_TOKENS.borderStrong}; }
    .stat-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 14px; }
    .stat-box { border: 1px solid ${HOUSE_PRINT_TOKENS.borderSoft}; border-radius: 10px; padding: 8px; background: #FFFFFF; text-align: center; }
    .stat-label { font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: ${HOUSE_PRINT_TOKENS.inkSecondary}; }
    .stat-val { font-family: ${HOUSE_PRINT_TOKENS.monoFamily}; font-size: 15px; font-weight: 800; color: ${HOUSE_BRAND.royalBlue}; margin: 2px 0; }
    .stat-sub { font-size: 10px; color: ${HOUSE_PRINT_TOKENS.inkSecondary}; }
    .yb-doc h2 { font-size: 12.5px; text-transform: uppercase; letter-spacing: 0.08em; color: ${HOUSE_BRAND.royalBlue}; border-bottom: 2px solid ${HOUSE_BRAND.warmGold}; padding-bottom: 4px; margin: 14px 0 8px 0; }
    .yb-doc table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 12px; }
    .yb-doc thead { display: table-header-group; }
    .yb-doc tr { break-inside: avoid; page-break-inside: avoid; }
    .yb-doc th, .yb-doc td { border: 1px solid ${HOUSE_PRINT_TOKENS.borderSoft}; padding: 6px 8px; text-align: start; }
    .yb-doc th { background: ${HOUSE_BRAND.royalBlue}; font-weight: 800; color: #FFFFFF; }
    .gallery-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
    .proj-card { border: 1px solid ${HOUSE_PRINT_TOKENS.borderSoft}; border-radius: 10px; overflow: hidden; break-inside: avoid; page-break-inside: avoid; }
    .proj-img { width: 100%; height: 105px; object-fit: cover; display: block; background: ${HOUSE_PRINT_TOKENS.zebraBg}; }
    .proj-placeholder { height: 64px; display: flex; align-items: center; justify-content: center; background: ${HOUSE_STRANDS.systems.tintHex}; color: ${HOUSE_BRAND.royalBlue}; font-weight: 800; font-size: 12px; }
    .proj-body { padding: 8px 10px; }
    .proj-title { font-size: 11px; font-weight: 800; color: ${HOUSE_PRINT_TOKENS.inkPrimary}; }
    .proj-meta { font-size: 10px; color: ${HOUSE_PRINT_TOKENS.inkSecondary}; }
    .proj-note { font-size: 10.5px; color: ${HOUSE_PRINT_TOKENS.borderStrong}; margin: 4px 0 0 0; font-style: italic; }
    .fb-card { border-inline-start: 4px solid ${HOUSE_BRAND.royalBlue}; background: ${HOUSE_PRINT_TOKENS.zebraBg}; border-radius: 8px; padding: 8px 10px; margin-bottom: 8px; font-size: 11px; break-inside: avoid; page-break-inside: avoid; }
    .fb-www { color: ${HOUSE_STRANDS.programming.deepHex}; margin-bottom: 2px; }
    .fb-ebi { color: ${HOUSE_BRAND.warmGoldDeep}; margin-bottom: 2px; }
    .fb-meta { font-size: 9.5px; color: ${HOUSE_PRINT_TOKENS.inkSecondary}; }
    .badges-wrap { display: flex; flex-wrap: wrap; gap: 6px; }
    .badge-pill { display: inline-block; border: 1px solid ${HOUSE_PRINT_TOKENS.borderSoft}; background: ${HOUSE_PRINT_TOKENS.zebraBg}; border-radius: 999px; padding: 4px 10px; font-size: 10.5px; font-weight: 700; color: ${HOUSE_BRAND.royalBlue}; }
    .badge-gold { border-color: ${HOUSE_BRAND.warmGold}; background: ${HOUSE_BRAND.warmGoldTint}; color: ${HOUSE_BRAND.warmGoldDeep}; }
    .muted { font-size: 11px; color: ${HOUSE_PRINT_TOKENS.inkSecondary}; font-style: italic; }
  </style>

  <div class="yb-hero">
    <div>
      <p class="yb-eyebrow">${escapePrintHtml(SCHOOL_INFO.schoolName)} · KS2 Computing Annual Portfolio</p>
      <h1>${escapePrintHtml(student.displayName)} — Computing Yearbook</h1>
      <p class="yb-subtitle">
        ${escapePrintHtml(student.yearGroup)} · Class ${escapePrintHtml(student.className)} · Academic Year ${escapePrintHtml(academicYear)}
      </p>
    </div>
    <div class="yb-meta-right">
      <div><strong>Teacher:</strong> ${escapePrintHtml(SCHOOL_INFO.teacherName)}</div>
      <div><strong>Parent Portal Code:</strong> ${escapePrintHtml(familyCode)}</div>
      <div><strong>Issued:</strong> ${escapePrintHtml(printedDate)}</div>
    </div>
  </div>

  <div class="stat-row">
    ${termCellsHtml}
    <div class="stat-box">
      <div class="stat-label">Year Mean</div>
      <div class="stat-val"><bdi dir="ltr">${yearAvg !== null ? `${yearAvg}/25` : '—'}</bdi></div>
      <div class="stat-sub">Practical Mark</div>
    </div>
    <div class="stat-box">
      <div class="stat-label">Quiz Mastery</div>
      <div class="stat-val"><bdi dir="ltr">${quizAvg !== null ? `${quizAvg}%` : '—'}</bdi></div>
      <div class="stat-sub">${scores.length} check-ins</div>
    </div>
  </div>

  <h2>1. Key Stage 2 Curriculum Unit Journey</h2>
  <table>
    <thead>
      <tr>
        <th style="width: 14%">Term</th>
        <th style="width: 48%">Curriculum Unit</th>
        <th style="width: 20%">Objective Mastery</th>
        <th style="width: 18%">Quiz Average</th>
      </tr>
    </thead>
    <tbody>
      ${unitTableHtml || '<tr><td colspan="4">Curriculum units will appear here.</td></tr>'}
    </tbody>
  </table>

  <h2>2. Practical Portfolio &amp; Project Highlights</h2>
  ${showcaseHtml}

  <h2>3. Teacher Feedback Highlights (WWW / EBI)</h2>
  ${feedbackHtml}

  <h2>4. Computing Stars &amp; Department Awards</h2>
  <div class="badges-wrap">
    ${awardsHtml}
  </div>

  <h2>5. Official School Grading &amp; Effort Key / <span dir="rtl" lang="ar">مفتاح التقييم والجهد المدرسي الرسمي</span></h2>
  ${buildOfficialGradingKeyHtml({ lang: 'bilingual' })}
</div>`;
}

export function printPupilComputingYearbook(
  db: AfLDatabase,
  student: Student,
  options?: { lang?: 'en' | 'ar' }
): void {
  const academicYear = db.settings.schedule.longTermPlan?.academicYearLabel || '2026–2027';
  const bodyHtml = buildPupilYearbookHtml(db, student);
  const lang = options?.lang ?? 'en';
  printHtmlDocument({
    title: `Computing Yearbook — ${student.displayName}`,
    subtitle: `${student.yearGroup} · Class ${student.className} · Academic Year ${academicYear}`,
    documentType: 'KS2 Computing Annual Portfolio',
    bodyHtml,
    landscape: false,
    showWatermark: false,
    omitDefaultHeader: true,
    lang,
    dir: lang === 'ar' ? 'rtl' : 'ltr',
  });
}
