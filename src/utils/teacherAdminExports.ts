import { SCHOOL_INFO } from '../components/shared/SchoolBrandMark';
import { lookupArabicComputingTerm } from '../data/arabicComputingGlossary';
import { HOUSE_STYLE_CRESTS } from '../data/houseStyleAssets';
import type { AfLDatabase, Student, Unit, YearGroup } from '../types/afl';
import {
  computePupilTermMarkOutOf25,
  generateBritishReportComment,
  getAttainmentBand,
  getAttainmentBandFromMark25,
  getVisibleSchoolStudents,
} from './aflHelpers';
import { computePupilAwardsProfile } from './awardsAndLabHelpers';
import { buildUtf8Csv, splitArabicAwareName } from './csvExportHelper';
import { escapePrintHtml, printHtmlDocument } from './printHelper';
import {
  resolvePupilTermAchievement,
  resolvePupilTermEffort,
} from './schoolGradingSystem';

/**
 * Generates a UTF-8 BOM CSV ready for direct import into SIMS 7 / Microsoft Excel,
 * with formula-injection neutralization and Arabic-aware surname splitting.
 */
export function buildSimsMarkbookCsv(params: {
  db: AfLDatabase;
  yearFilter: 'All KS2' | YearGroup;
  termFilter: 'All Terms' | 'Term 1' | 'Term 2' | 'Term 3';
}): { csv: string; rowCount: number } {
  const { db, yearFilter, termFilter } = params;
  const students = getVisibleSchoolStudents(db.students)
    .filter((s) => yearFilter === 'All KS2' || s.yearGroup === yearFilter)
    .sort(
      (a, b) =>
        a.yearGroup.localeCompare(b.yearGroup) ||
        a.className.localeCompare(b.className, undefined, { numeric: true }) ||
        a.displayName.localeCompare(b.displayName)
    );

  const allowedUnitIds = new Set(
    db.units
      .filter(
        (u) =>
          !u.isArchived &&
          (yearFilter === 'All KS2' || u.yearGroup === yearFilter) &&
          (termFilter === 'All Terms' || u.term === termFilter)
      )
      .map((u) => u.id)
  );

  const header = [
    'Pupil Code',
    'Admission No (AdNo)',
    'UPN',
    'Surname',
    'Forename',
    'Class',
    'Year Group',
    'Term',
    'Achievement Grade',
    'Achievement Descriptor',
    'Effort Grade',
    'Effort Descriptor',
    'Practical Mark (/25)',
    'Quiz Best (%)',
    'Attainment Band',
    'Current RAG',
    'Teacher Comment',
  ];

  const rows = students.map((student) => {
    const { surname, forename } = splitArabicAwareName(student);
    const scores = db.gameScores.filter(
      (g) => g.studentCode === student.code && allowedUnitIds.has(g.unitId)
    );
    const quizBest =
      scores.length > 0
        ? Math.round(scores.reduce((acc, g) => acc + g.bestScorePct, 0) / scores.length)
        : null;
    const exceedingCount = scores.filter((g) => g.exceedingComplete).length;
    const mark25 = computePupilTermMarkOutOf25({
      studentCode: student.code,
      term: termFilter,
      units: db.units,
      assessments: db.assessments,
      gameScores: db.gameScores,
      teacherNotes: db.teacherNotes,
      termMarkOverrides: db.settings.schedule.termMarkOverrides,
    }).mark;

    const ach = resolvePupilTermAchievement({
      db,
      studentCode: student.code,
      term: termFilter,
    });
    const eff = resolvePupilTermEffort({
      db,
      studentCode: student.code,
      term: termFilter,
    });

    const band =
      ach.bsoBand ||
      (mark25 !== null && quizBest === null
        ? getAttainmentBandFromMark25(mark25)
        : getAttainmentBand(quizBest, exceedingCount));

    const assessments = db.assessments.filter(
      (a) => a.studentCode === student.code && allowedUnitIds.has(a.unitId) && !a.absent
    );
    const latestRag =
      assessments.length === 0
        ? 'Unrated'
        : assessments.some((a) => a.currentRating === 'red')
          ? 'Red'
          : assessments.some((a) => a.currentRating === 'amber')
            ? 'Amber'
            : 'Green';

    const primaryUnit =
      db.units.find(
        (u) =>
          !u.isArchived &&
          u.yearGroup === student.yearGroup &&
          (termFilter === 'All Terms' || u.term === termFilter)
      ) ?? db.units.find((u) => !u.isArchived && u.yearGroup === student.yearGroup) ?? db.units[0];

    const ragCounts = {
      red: assessments.filter((a) => a.currentRating === 'red').length,
      amber: assessments.filter((a) => a.currentRating === 'amber').length,
      green: assessments.filter((a) => a.currentRating === 'green').length,
      unrated: 0,
    };
    const verifiedGreenCount = assessments.filter((a) => a.verifiedGreen).length;
    const levelledUpCount = assessments.filter(
      (a) => a.initialRating !== 'green' && a.currentRating === 'green'
    ).length;
    const teacherNote = primaryUnit
      ? db.teacherNotes.find((n) => n.studentCode === student.code && n.unitId === primaryUnit.id)
      : undefined;

    const teacherComment = primaryUnit
      ? generateBritishReportComment({
          student,
          unit: primaryUnit,
          unitAvgPct: quizBest,
          termAvgPct: quizBest,
          ragCounts,
          verifiedGreenCount,
          levelledUpCount,
          exceedingCount,
          teacherNote,
        })
      : '';

    return [
      student.code,
      student.admissionNumber ?? '',
      student.upn ?? '',
      surname,
      forename,
      student.className,
      student.yearGroup,
      termFilter,
      ach.code === 'Unassessed' ? '' : ach.code,
      ach.officialDescriptor,
      String(eff.code),
      eff.label,
      mark25 !== null ? String(mark25) : '',
      quizBest !== null ? String(quizBest) : '',
      band,
      latestRag,
      teacherComment,
    ];
  });

  // buildUtf8Csv prepends UTF-8 BOM (\uFEFF), uses CRLF (\r\n), and neutralizes formula injection
  const csv = buildUtf8Csv(header, rows);
  return { csv, rowCount: rows.length };
}

export function exportSimsMarkbookCsv(params: {
  db: AfLDatabase;
  yearFilter: 'All KS2' | YearGroup;
  termFilter: 'All Terms' | 'Term 1' | 'Term 2' | 'Term 3';
}): number {
  const { csv, rowCount } = buildSimsMarkbookCsv(params);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  const slug = `${params.yearFilter}_${params.termFilter}`
    .replace(/[^a-z0-9]+/gi, '_')
    .toLowerCase();
  link.href = url;
  link.download = `SIMS7_MyComputing_Markbook_${slug}_${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return rowCount;
}

/**
 * Builds a copyable Friday Parent Digest for Microsoft Outlook (Rich HTML) and ClassDojo (Plain Text),
 * including "3 Questions to Ask at Dinner" drawn directly from the unit's Word Wall.
 */
export function buildFridayParentDigest(params: {
  unit: Unit;
  weekLabel?: string;
  classLabel?: string;
  teacherName?: string;
  includeArabic?: boolean;
}): { subject: string; plainText: string; richHtml: string } {
  const {
    unit,
    weekLabel = 'This Week',
    classLabel,
    teacherName,
    includeArabic = false,
  } = params;
  const educatorSignature = `${teacherName?.trim() || 'Mr. Mohammed Omar'} — KS2 Computing Specialist, Newton International School West Bay`;

  const topTerms = unit.wordWall.slice(0, 3);
  const dinnerQuestions =
    topTerms.length > 0
      ? topTerms.map(
          (w, idx) =>
            `${idx + 1}. "Can you teach me what '${w.term}' means in Computing?" (Hint: ${w.definition})`
        )
      : [
          '1. "What Computing skill did you build in the 25-PC Lab this week?"',
          '2. "Did you spot and fix any bugs? How did you debug it?"',
          '3. "How can we stay safe and kind when using technology at home?"',
        ];

  const arabicVocabLines = includeArabic
    ? topTerms
        .map((w) => {
          const ar = lookupArabicComputingTerm(w.term);
          return ar ? `• ${w.term} — ${ar.arabic} (${ar.phonetic}): ${ar.simpleArabicDef}` : null;
        })
        .filter((line): line is string => Boolean(line))
    : [];

  const scopeTitle = classLabel ? `${classLabel} (${unit.yearGroup})` : unit.yearGroup;
  const subject = `NIS West Bay Computing Weekly Digest — ${scopeTitle}: ${unit.title}`;

  const portalUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://mycomputing.ai.studio';

  const arabicPlainBlock = includeArabic
    ? [
        '',
        '--- ملخص الحوسبة الأسبوعي (العربية) ---',
        `أولياء الأمور الكرام (${scopeTitle})،`,
        `درس أبناؤكم هذا الأسبوع وحدة: ${unit.title}.`,
        ...(arabicVocabLines.length > 0
          ? ['أهم مصطلحات الوحدة للنقاش في المنزل:', ...arabicVocabLines]
          : []),
        `للمراجعة المنزلية عبر بوابة MyComputing: ${portalUrl}`,
      ]
    : [];

  const plainText = [
    `Dear ${scopeTitle} Parents & Carers,`,
    '',
    `Here is a quick update from our Computing Lab for ${weekLabel}!`,
    `Current Unit: ${unit.title}${unit.softwareTool ? ` (${unit.softwareTool})` : ''}`,
    '',
    '3 Questions to Ask at Dinner:',
    ...dinnerQuestions,
    ...arabicPlainBlock,
    '',
    `Home Practice Tip: Pupils can sign in anytime at ${portalUrl} with their personal Computing code to review slides, practise the Word Wall, and earn Aviary rewards.`,
    '',
    'Warm regards,',
    educatorSignature,
  ].join('\n');

  const arabicHtmlBlock = includeArabic
    ? `
      <div dir="rtl" lang="ar" style="background:#FFFBEB; border-right:4px solid #D98A16; padding:12px 16px; margin:14px 0; border-radius:6px; text-align:right;">
        <p style="margin:0 0 6px; font-weight:bold; color:#92400E;">ملخص الحوسبة الأسبوعي (باللغة العربية)</p>
        <p style="margin:0 0 8px;">درس طلاب ${escapePrintHtml(scopeTitle)} هذا الأسبوع وحدة <strong>${escapePrintHtml(unit.title)}</strong>.</p>
        ${
          arabicVocabLines.length > 0
            ? `<ul style="margin:0; padding-right:18px;">${arabicVocabLines
                .map(
                  (line) =>
                    `<li style="margin-bottom:4px;">${escapePrintHtml(line.replace(/^•\s*/, ''))}</li>`
                )
                .join('')}</ul>`
            : ''
        }
      </div>
    `
    : '';

  const richHtml = `
    <div style="font-family: Calibri, 'Segoe UI', Arial, sans-serif; color: #111827; line-height: 1.55;">
      <p>Dear ${escapePrintHtml(scopeTitle)} Parents &amp; Carers,</p>
      <p>Here is a quick update from our Computing Lab for <strong>${escapePrintHtml(weekLabel)}</strong>!</p>
      <p><strong>Current Unit:</strong> ${escapePrintHtml(unit.title)}${
        unit.softwareTool ? ` <em>(${escapePrintHtml(unit.softwareTool)})</em>` : ''
      }</p>
      <div style="background:#EFF6FF; border-left:4px solid #2554D4; padding:12px 16px; margin:14px 0; border-radius:6px;">
        <p style="margin:0 0 8px; font-weight:bold; color:#1E3A8A;">3 Questions to Ask at Dinner:</p>
        <ol style="margin:0; padding-left:18px;">
          ${dinnerQuestions
            .map((q) => `<li style="margin-bottom:4px;">${escapePrintHtml(q.replace(/^\d+\.\s*/, ''))}</li>`)
            .join('')}
        </ol>
      </div>
      ${arabicHtmlBlock}
      <p><strong>Home Practice:</strong> Pupils can sign in anytime at <a href="${escapePrintHtml(portalUrl)}">${escapePrintHtml(portalUrl)}</a> with their personal Computing code to review slides, practise key vocabulary, and build their skills.</p>
      <p>Warm regards,<br/><strong>${escapePrintHtml(educatorSignature)}</strong></p>
    </div>
  `.trim();

  return { subject, plainText, richHtml };
}

/**
 * Generates a personalized Star of the Week parent commendation email for Microsoft Outlook.
 */
export function buildStarOfWeekOutlookEmail(params: {
  student: Student;
  unitTitle?: string;
  reason?: string;
  teacherName?: string;
}): { subject: string; body: string; mailtoUrl: string } {
  const { student, unitTitle, reason, teacherName } = params;
  const educatorSignature = `${teacherName?.trim() || 'Mr. Mohammed Omar'} — KS2 Computing Specialist, Newton International School West Bay`;
  const firstName = student.firstName?.trim() || student.displayName.split(/\s+/)[0] || student.displayName;
  const subject = `Computing Star of the Week Commendation — ${student.displayName} (${student.className})`;
  const highlight =
    reason?.trim() ||
    `outstanding effort, curiosity, and digital problem-solving during our ${unitTitle || 'KS2 Computing'} lessons`;

  const portalUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://mycomputing.ai.studio';

  const body = [
    `Dear Parents/Carers of ${student.displayName},`,
    '',
    `I am delighted to share that ${firstName} has been recognised as our Computing Star of the Week in Class ${student.className} (${student.yearGroup})!`,
    '',
    `This week, ${firstName} stood out for ${highlight}. Their positive attitude, focus in the Computing Lab, and willingness to think carefully through challenges set a wonderful example for the whole class.`,
    '',
    `Please join me in celebrating ${firstName}'s achievement at home. You can also view their digital badges and progress together on MyComputing (${portalUrl}).`,
    '',
    'Kind regards,',
    educatorSignature,
  ].join('\n');

  const mailtoUrl = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, mailtoUrl };
}

/**
 * Prints an A4 1-page keepsake Digital Computing Passport for one or more pupils.
 */
export function printDigitalComputingPassports(params: {
  db: AfLDatabase;
  students: Student[];
  termLabel?: string;
}): void {
  const { db, students, termLabel = '2026–2027' } = params;
  if (students.length === 0) return;

  const dateStr = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const pagesHtml = students
    .map((student) => {
      const profile = computePupilAwardsProfile(db, student);
      const gam = db.settings.schedule.pupilGamification?.[student.code];
      const birds = gam?.hatchedBirds ?? [];
      const earnedBadges = profile.badges.filter((b) => b.unlocked);
      const assessments = db.assessments.filter(
        (a) => a.studentCode === student.code && !a.absent
      );
      const greenCount = assessments.filter((a) => a.currentRating === 'green').length;
      const amberCount = assessments.filter((a) => a.currentRating === 'amber').length;
      const redCount = assessments.filter((a) => a.currentRating === 'red').length;
      const verifiedCount = assessments.filter((a) => a.verifiedGreen).length;
      const mark25 = computePupilTermMarkOutOf25({
        studentCode: student.code,
        term: 'All Terms',
        units: db.units,
        assessments: db.assessments,
        gameScores: db.gameScores,
        teacherNotes: db.teacherNotes,
        termMarkOverrides: db.settings.schedule.termMarkOverrides,
      }).mark;

      return `
        <section class="passport-page">
          <div class="strand-bar">
            <span style="background:#2554D4"></span>
            <span style="background:#E04E32"></span>
            <span style="background:#0F8B6D"></span>
            <span style="background:#D98A16"></span>
          </div>

          <div class="passport-header hs-doc-header">
            <div style="display:flex;align-items:center;gap:14px;">
              <img src="${HOUSE_STYLE_CRESTS.nisWestBay}" alt="" style="height:64px;width:auto;object-fit:contain;" />
              <div>
                <div class="eyebrow">${escapePrintHtml(SCHOOL_INFO.schoolName)}</div>
                <h1>Digital Computing Passport</h1>
                <div class="sub">${escapePrintHtml(SCHOOL_INFO.platformName)} · ${escapePrintHtml(SCHOOL_INFO.tagline)} · ${escapePrintHtml(termLabel)}</div>
              </div>
            </div>
            <div class="rank-pill">
              <div class="rank-lv">Level ${profile.rank.level}</div>
              <div class="rank-title">${escapePrintHtml(profile.rank.title)}</div>
            </div>
          </div>

          <div class="identity-grid">
            <div><span class="lbl">Pupil Name</span><strong>${escapePrintHtml(student.displayName)}</strong></div>
            <div><span class="lbl">Year &amp; Class</span><strong>${escapePrintHtml(student.yearGroup)} · ${escapePrintHtml(student.className)}</strong></div>
            <div><span class="lbl">Practical Mark</span><strong>${mark25 !== null ? `${mark25} / 25` : 'In Progress'}</strong></div>
            <div><span class="lbl">Date Issued</span><strong>${escapePrintHtml(dateStr)}</strong></div>
          </div>

          <div class="section-box">
            <h2>1. Assessment for Learning (RAG) Progress</h2>
            <div class="kpi-row">
              <div class="kpi green"><div class="num">${greenCount}</div><div class="k-lbl">Green Goals</div></div>
              <div class="kpi gold"><div class="num">${verifiedCount}</div><div class="k-lbl">Verified Green</div></div>
              <div class="kpi amber"><div class="num">${amberCount}</div><div class="k-lbl">Amber Growing</div></div>
              <div class="kpi red"><div class="num">${redCount}</div><div class="k-lbl">Needs Support</div></div>
            </div>
          </div>

          <div class="two-col">
            <div class="section-box">
              <h2>2. Earned Computing Badges (${earnedBadges.length}/${profile.badges.length})</h2>
              ${
                earnedBadges.length > 0
                  ? `<div class="chip-wrap">${earnedBadges
                      .slice(0, 12)
                      .map((b) => `<span class="chip badge-chip">★ ${escapePrintHtml(b.title)}</span>`)
                      .join('')}</div>`
                  : `<p class="muted">Complete lessons and Check-Ins to earn official Computing badges!</p>`
              }
            </div>

            <div class="section-box">
              <h2>3. Hatched Aviary Companions (${birds.length})</h2>
              ${
                birds.length > 0
                  ? `<div class="chip-wrap">${birds
                      .slice(0, 10)
                      .map((b) => `<span class="chip bird-chip">${escapePrintHtml(b.name)} (${escapePrintHtml(b.rarity)})</span>`)
                      .join('')}</div>`
                  : `<p class="muted">Crack your Magical Egg through Computing lessons to hatch your first bird!</p>`
              }
            </div>
          </div>

          <div class="sig-row">
            <div class="sig-box">
              <div class="sig-line"></div>
              <div class="sig-name">Mr. Mohammed Omar</div>
              <div class="sig-role">KS2 Computing Specialist · ${escapePrintHtml(SCHOOL_INFO.schoolName)}</div>
            </div>
            <div class="sig-box">
              <div class="sig-line"></div>
              <div class="sig-name">Pupil Reflection &amp; Signature</div>
              <div class="sig-role">${escapePrintHtml(student.displayName)} · Class ${escapePrintHtml(student.className)}</div>
            </div>
          </div>
        </section>
      `;
    })
    .join('');

  const styles = `
    .passport-page {
      border: 3px solid #2554D4;
      border-radius: 18px;
      padding: 20px 24px;
      background: #ffffff;
      color: #111827;
      margin-bottom: 18px;
      page-break-after: always;
      break-after: page;
    }
    .passport-page:last-child { page-break-after: auto; break-after: auto; }
    .strand-bar { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-bottom: 14px; }
    .strand-bar span { height: 6px; border-radius: 99px; display: block; }
    .passport-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; border-bottom: 2px solid #e2e8f0; padding-bottom: 14px; margin-bottom: 14px; }
    .eyebrow { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.12em; color: #2554D4; }
    .passport-header h1 { margin: 2px 0; font-size: 24px; font-weight: 900; color: #111827; }
    .sub { font-size: 11px; color: #475467; font-weight: 600; }
    .rank-pill { background: #EFF6FF; border: 2px solid #2554D4; border-radius: 12px; padding: 8px 14px; text-align: center; }
    .rank-lv { font-size: 10px; font-weight: 800; text-transform: uppercase; color: #2554D4; }
    .rank-title { font-size: 14px; font-weight: 900; color: #111827; }
    .identity-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; background: #F7F6F2; border: 1px solid #cbd5e1; border-radius: 12px; padding: 12px; margin-bottom: 14px; }
    .identity-grid .lbl { display: block; font-size: 9px; font-weight: 800; text-transform: uppercase; color: #64748b; }
    .identity-grid strong { font-size: 13px; color: #111827; }
    .section-box { border: 1.5px solid #cbd5e1; border-radius: 12px; padding: 12px 14px; margin-bottom: 14px; }
    .section-box h2 { margin: 0 0 10px; font-size: 13px; font-weight: 900; color: #1E3A8A; text-transform: uppercase; letter-spacing: 0.04em; }
    .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
    .kpi { border-radius: 10px; padding: 10px; text-align: center; border: 1.5px solid #cbd5e1; }
    .kpi.green { background: #ECFDF5; border-color: #0F8B6D; }
    .kpi.gold { background: #FEF9C3; border-color: #D98A16; }
    .kpi.amber { background: #FFFBEB; border-color: #F59E0B; }
    .kpi.red { background: #FEF2F2; border-color: #E04E32; }
    .kpi .num { font-size: 22px; font-weight: 900; color: #111827; }
    .kpi .k-lbl { font-size: 10px; font-weight: 700; color: #475467; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .chip-wrap { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip { font-size: 10.5px; font-weight: 700; padding: 3px 8px; border-radius: 8px; }
    .badge-chip { background: #EFF6FF; border: 1px solid #93C5FD; color: #1E3A8A; }
    .bird-chip { background: #ECFDF5; border: 1px solid #6EE7B7; color: #065F46; }
    .muted { margin: 0; font-size: 11px; color: #64748b; }
    .sig-row { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 22px; padding-top: 12px; border-top: 1px dashed #cbd5e1; }
    .sig-box { padding-top: 24px; }
    .sig-line { border-bottom: 1.5px solid #111827; margin-bottom: 6px; }
    .sig-name { font-size: 12px; font-weight: 800; color: #111827; }
    .sig-role { font-size: 10px; color: #475467; }
  `;

  printHtmlDocument({
    title:
      students.length === 1
        ? `Digital Computing Passport — ${students[0].displayName}`
        : `Digital Computing Passports (${students.length} pupils)`,
    subtitle: 'Newton International School West Bay · KS2 Computing Portfolio & Mastery Record',
    documentType: 'Digital Computing Passport',
    bodyHtml: `<style>${styles}</style>${pagesHtml}`,
    omitDefaultHeader: true,
    strictPrintOnly: true,
  });
}
