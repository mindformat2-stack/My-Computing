import { SCHOOL_INFO } from '../components/shared/SchoolBrandMark';
import type { AfLDatabase, Student, YearGroup } from '../types/afl';
import { getVisibleSchoolStudents } from './aflHelpers';
import { escapePrintHtml, printHtmlDocument } from './printHelper';

// ==================== 1. AUTO-GROUPED INTERVENTION & SEATING TABLES ====================

export type InterventionTierId = 'guided-reteach' | 'core-independent' | 'greater-depth-stretch';

export interface InterventionGroupedPupil {
  student: Student;
  greenPct: number;
  quizAvg: number | null;
  redCount: number;
  needsHelpCount: number;
  reason: string;
}

export interface InterventionGroupBucket {
  tier: InterventionTierId;
  title: string;
  tableLabel: string;
  suggestedTask: string;
  pupils: InterventionGroupedPupil[];
}

export function computeInterventionGroups(
  db: AfLDatabase,
  className: string
): InterventionGroupBucket[] {
  const roster = getVisibleSchoolStudents(db.students)
    .filter((s) => s.className === className)
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  const guided: InterventionGroupedPupil[] = [];
  const core: InterventionGroupedPupil[] = [];
  const stretch: InterventionGroupedPupil[] = [];

  for (const student of roster) {
    const studentAssessments = db.assessments.filter(
      (a) => a.studentCode === student.code && !a.absent && a.currentRating
    );
    const greenCount = studentAssessments.filter((a) => a.currentRating === 'green').length;
    const redCount = studentAssessments.filter((a) => a.currentRating === 'red').length;
    const needsHelpCount = studentAssessments.filter((a) => a.needsHelp).length;
    const greenPct =
      studentAssessments.length > 0
        ? Math.round((greenCount / studentAssessments.length) * 100)
        : 50;

    const scores = db.gameScores.filter((g) => g.studentCode === student.code);
    const quizAvg =
      scores.length > 0
        ? Math.round(scores.reduce((sum, g) => sum + g.bestScorePct, 0) / scores.length)
        : null;

    if (
      redCount >= 1 ||
      needsHelpCount >= 1 ||
      (studentAssessments.length >= 3 && greenPct < 35) ||
      (quizAvg !== null && quizAvg < 60)
    ) {
      const reasons: string[] = [];
      if (redCount > 0) reasons.push(`${redCount} Red RAG`);
      if (needsHelpCount > 0) reasons.push('Needs Help flag');
      if (quizAvg !== null && quizAvg < 60) reasons.push(`${quizAvg}% quiz avg`);
      if (reasons.length === 0) reasons.push(`${greenPct}% secure`);
      guided.push({
        student,
        greenPct,
        quizAvg,
        redCount,
        needsHelpCount,
        reason: reasons.join(' · '),
      });
    } else if (
      (studentAssessments.length > 0 && greenPct >= 80 && (quizAvg === null || quizAvg >= 80)) ||
      (quizAvg !== null && quizAvg >= 88 && redCount === 0)
    ) {
      stretch.push({
        student,
        greenPct,
        quizAvg,
        redCount,
        needsHelpCount,
        reason: `${greenPct}% Green${quizAvg !== null ? ` · ${quizAvg}% quiz` : ''}`,
      });
    } else {
      core.push({
        student,
        greenPct,
        quizAvg,
        redCount,
        needsHelpCount,
        reason:
          studentAssessments.length === 0 && quizAvg === null
            ? 'Ready for baseline check'
            : `${greenPct}% Green${quizAvg !== null ? ` · ${quizAvg}% quiz` : ''}`,
      });
    }
  }

  return [
    {
      tier: 'guided-reteach',
      title: 'Guided Reteach & Scaffold',
      tableLabel: 'Table A · PCs 1–8 (Teacher Front Row)',
      suggestedTask:
        'Worked example together on projector, step-by-step vocabulary checklist, then paired rebuild.',
      pupils: guided,
    },
    {
      tier: 'core-independent',
      title: 'Core Independent Practice',
      tableLabel: 'Table B · PCs 9–17 (Middle Lab Rows)',
      suggestedTask:
        'Complete main lesson task independently, run the 3-step self-check, and log 1 Bug Journal reflection.',
      pupils: core,
    },
    {
      tier: 'greater-depth-stretch',
      title: 'Greater Depth Stretch & Peer Mentors',
      tableLabel: 'Table C · PCs 18–25 (Challenge Zone)',
      suggestedTask:
        'Tackle the Greater Depth Extension / Python Transition challenge, optimise loops, and explain code choices.',
      pupils: stretch,
    },
  ];
}

export function printInterventionGroupingCard(
  className: string,
  groups: InterventionGroupBucket[]
): void {
  const columnsHtml = groups
    .map(
      (g) => `
      <div class="ig-col ig-${escapePrintHtml(g.tier)}">
        <div class="ig-head">
          <h2>${escapePrintHtml(g.title)} (${g.pupils.length})</h2>
          <div class="ig-table">${escapePrintHtml(g.tableLabel)}</div>
        </div>
        <p class="ig-task"><strong>Suggested Lab Focus:</strong> ${escapePrintHtml(g.suggestedTask)}</p>
        <ul class="ig-list">
          ${
            g.pupils.length === 0
              ? '<li class="ig-empty">No pupils currently assigned to this table.</li>'
              : g.pupils
                  .map(
                    (p) =>
                      `<li><strong>${escapePrintHtml(p.student.displayName)}</strong> <span>(${escapePrintHtml(p.reason)})</span></li>`
                  )
                  .join('')
          }
        </ul>
      </div>`
    )
    .join('');

  const bodyHtml = `<style>
    .ig-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; font-family: 'Plus Jakarta Sans', sans-serif; }
    .ig-col { border: 1.5px solid #CBD5E1; border-radius: 12px; padding: 12px; background: #FFFFFF; }
    .ig-guided-reteach { border-top: 5px solid #E04E32; }
    .ig-core-independent { border-top: 5px solid #2554D4; }
    .ig-greater-depth-stretch { border-top: 5px solid #0F8B6D; }
    .ig-head h2 { margin: 0 0 2px 0; font-size: 13px; color: #0F172A; }
    .ig-table { font-size: 10px; font-weight: 700; color: #475569; margin-bottom: 8px; }
    .ig-task { font-size: 10.5px; color: #334155; background: #F8FAFC; border-radius: 8px; padding: 7px 8px; margin: 0 0 10px 0; }
    .ig-list { margin: 0; padding-left: 16px; font-size: 11px; line-height: 1.55; }
    .ig-list li span { color: #64748B; font-size: 10px; }
    .ig-empty { color: #94A3B8; font-style: italic; list-style: none; margin-left: -14px; }
  </style>
  <div class="ig-grid">${columnsHtml}</div>`;

  printHtmlDocument({
    title: `Live Lab Intervention Groups — Class ${className}`,
    subtitle: `${SCHOOL_INFO.schoolName} · Auto-Grouped from Live RAG & Quiz Evidence`,
    documentType: 'Differentiated Lab Seating Card',
    bodyHtml,
    landscape: true,
    showWatermark: false,
  });
}

// ==================== 2. DfE KS2 NATIONAL CURRICULUM COVERAGE MATRIX ====================

export interface DfeStatementDefinition {
  code: string;
  strand: 'CS' | 'IT' | 'DL';
  shortLabel: string;
  statutoryText: string;
  keywords: string[];
}

export const DFE_KS2_STATEMENTS: DfeStatementDefinition[] = [
  {
    code: 'DfE-KS2-1',
    strand: 'CS',
    shortLabel: 'Design, write & debug programs',
    statutoryText:
      'Design, write and debug programs that accomplish specific goals, including controlling or simulating physical systems; solve problems by decomposing them into smaller parts.',
    keywords: ['program', 'code', 'coding', 'scratch', 'debug', 'micro:bit', 'algorithm', 'game', 'sprite', 'decompose', 'python'],
  },
  {
    code: 'DfE-KS2-2',
    strand: 'CS',
    shortLabel: 'Sequence, selection, repetition & variables',
    statutoryText:
      'Use sequence, selection, and repetition in programs; work with variables and various forms of input and output.',
    keywords: ['sequence', 'selection', 'loop', 'repeat', 'repetition', 'variable', 'input', 'output', 'if', 'sensor', 'score', 'timer', 'event'],
  },
  {
    code: 'DfE-KS2-3',
    strand: 'CS',
    shortLabel: 'Logical reasoning & debugging',
    statutoryText:
      'Use logical reasoning to explain how some simple algorithms work and to detect and correct errors in algorithms and programs.',
    keywords: ['logic', 'reason', 'debug', 'error', 'fix', 'predict', 'trace', 'algorithm', 'flowchart', 'test'],
  },
  {
    code: 'DfE-KS2-4',
    strand: 'CS',
    shortLabel: 'Computer networks & the Internet',
    statutoryText:
      'Understand computer networks including the internet; how they can provide multiple services, such as the world wide web; and the opportunities they offer for communication and collaboration.',
    keywords: ['network', 'internet', 'web', 'www', 'router', 'packet', 'server', 'ip', 'dns', 'html', 'website', 'email', 'collaborat', 'cloud', 'systems'],
  },
  {
    code: 'DfE-KS2-5',
    strand: 'IT',
    shortLabel: 'Search technologies & ranking',
    statutoryText:
      'Use search technologies effectively, appreciate how results are selected and ranked, and be discerning in evaluating digital content.',
    keywords: ['search', 'rank', 'web', 'evaluate', 'reliable', 'fake', 'source', 'research', 'browser', 'keyword', 'fact'],
  },
  {
    code: 'DfE-KS2-6',
    strand: 'IT',
    shortLabel: 'Select & combine software for data & media',
    statutoryText:
      'Select, use and combine a variety of software (including internet services) on a range of digital devices to design and create a range of programs, systems and content that accomplish given goals, including collecting, analysing, evaluating and presenting data and information.',
    keywords: ['data', 'spreadsheet', 'database', 'chart', 'graph', 'video', 'audio', 'animation', 'media', 'desktop', 'publish', '3d', 'vector', 'photo', 'edit', 'document', 'presentation', 'slide', 'form'],
  },
  {
    code: 'DfE-KS2-7',
    strand: 'DL',
    shortLabel: 'Safe, respectful & responsible technology use',
    statutoryText:
      'Use technology safely, respectfully and responsibly; recognise acceptable/unacceptable behaviour; identify a range of ways to report concerns about content and contact.',
    keywords: ['safe', 'e-safety', 'esafety', 'online', 'password', 'privacy', 'respect', 'cyber', 'report', 'digital citizen', 'footprint', 'consent', 'copyright'],
  },
];

export interface DfeCoverageRow {
  statement: DfeStatementDefinition;
  byYear: Record<YearGroup, string[]>;
  totalUnits: number;
  totalLessons: number;
  status: 'covered' | 'partial' | 'gap';
}

const KS2_YEARS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];

/**
 * Authoritative Teach Computing (NCCE) / UK DfE KS2 statutory mapping for all 24 seeded units.
 * Prevents false-positive coverage inflation (e.g., Stop-Frame Animation or 3D Modelling
 * claiming Computer Networks or Selection & Variables) during BSO / Ofsted inspection audits.
 */
export const UNIT_DFE_STATUTORY_MAP: Record<string, DfeStatementDefinition['code'][]> = {
  // Year 3
  'y3-u1-connecting': ['DfE-KS2-2', 'DfE-KS2-4', 'DfE-KS2-6', 'DfE-KS2-7'],
  'y3-u2-animation': ['DfE-KS2-6', 'DfE-KS2-7'],
  'y3-u3-sequencing': ['DfE-KS2-1', 'DfE-KS2-2', 'DfE-KS2-3'],
  'y3-u4-branching': ['DfE-KS2-6', 'DfE-KS2-7'],
  'y3-u5-dtp': ['DfE-KS2-6', 'DfE-KS2-7'],
  'y3-u6-events': ['DfE-KS2-1', 'DfE-KS2-2', 'DfE-KS2-3'],
  // Year 4
  'y4-u1-internet': ['DfE-KS2-4', 'DfE-KS2-5', 'DfE-KS2-7'],
  'y4-u2-audio': ['DfE-KS2-6', 'DfE-KS2-7'],
  'y4-u3-logo': ['DfE-KS2-1', 'DfE-KS2-2', 'DfE-KS2-3'],
  'y4-u4-datalogging': ['DfE-KS2-2', 'DfE-KS2-6'],
  'y4-u5-photo': ['DfE-KS2-6', 'DfE-KS2-7'],
  'y4-u6-rep-games': ['DfE-KS2-1', 'DfE-KS2-2', 'DfE-KS2-3'],
  // Year 5
  'y5-u1-systems': ['DfE-KS2-4', 'DfE-KS2-5', 'DfE-KS2-7'],
  'y5-u2-video': ['DfE-KS2-6', 'DfE-KS2-7'],
  'y5-u3-physical': ['DfE-KS2-1', 'DfE-KS2-2', 'DfE-KS2-3'],
  'y5-u4-flatfile': ['DfE-KS2-5', 'DfE-KS2-6', 'DfE-KS2-7'],
  'y5-u5-vector': ['DfE-KS2-6'],
  'y5-u6-quizzes': ['DfE-KS2-1', 'DfE-KS2-2', 'DfE-KS2-3', 'DfE-KS2-7'],
  // Year 6
  'y6-u1-communication': ['DfE-KS2-4', 'DfE-KS2-5', 'DfE-KS2-7'],
  'y6-u2-webpage': ['DfE-KS2-5', 'DfE-KS2-6', 'DfE-KS2-7'],
  'y6-u3-variables': ['DfE-KS2-1', 'DfE-KS2-2', 'DfE-KS2-3'],
  'y6-u4-spreadsheets': ['DfE-KS2-6', 'DfE-KS2-7'],
  'y6-u5-3dmodelling': ['DfE-KS2-6'],
  'y6-u6-sensing': ['DfE-KS2-1', 'DfE-KS2-2', 'DfE-KS2-3'],
};

function matchesWholeWordKeyword(haystack: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(haystack);
}

export function computeDfeCoverageMatrix(db: AfLDatabase): DfeCoverageRow[] {
  const activeUnits = db.units.filter((u) => !u.isArchived);

  return DFE_KS2_STATEMENTS.map((statement) => {
    const byYear: Record<YearGroup, string[]> = {
      'Year 3': [],
      'Year 4': [],
      'Year 5': [],
      'Year 6': [],
    };
    let totalLessons = 0;

    for (const unit of activeUnits) {
      const unitLessons = db.lessons.filter((l) => l.unitId === unit.id);
      const explicitCodes = UNIT_DFE_STATUTORY_MAP[unit.id];
      let matched = false;

      if (explicitCodes) {
        matched = explicitCodes.includes(statement.code);
      } else {
        // Fallback for custom teacher-authored units using whole-word boundary matching
        const haystack = [
          unit.title,
          unit.strand,
          ...unitLessons.map((l) =>
            [
              l.title,
              l.learningObjective ?? '',
              ...l.objectives.map((o) => o.text),
            ].join(' ')
          ),
        ]
          .join(' ')
          .toLowerCase();

        const keywordHit = statement.keywords.some((kw) => matchesWholeWordKeyword(haystack, kw));
        const strandFallback =
          (statement.code === 'DfE-KS2-7' && unit.strand === 'DL') ||
          (statement.code === 'DfE-KS2-6' && unit.strand === 'IT');
        matched = keywordHit || strandFallback;
      }

      if (matched) {
        if (!byYear[unit.yearGroup].includes(unit.title)) {
          byYear[unit.yearGroup].push(unit.title);
        }
        totalLessons += unitLessons.length;
      }
    }

    const totalUnits = KS2_YEARS.reduce((sum, y) => sum + byYear[y].length, 0);
    const yearsCovered = KS2_YEARS.filter((y) => byYear[y].length > 0).length;
    const status: DfeCoverageRow['status'] =
      yearsCovered >= 3 || totalUnits >= 4 ? 'covered' : totalUnits >= 1 ? 'partial' : 'gap';

    return {
      statement,
      byYear,
      totalUnits,
      totalLessons,
      status,
    };
  });
}

export function printDfeCoverageMatrixProof(db: AfLDatabase, rows: DfeCoverageRow[]): void {
  const tableRows = rows
    .map(
      (r) => `<tr>
      <td><strong>${escapePrintHtml(r.statement.code)}</strong><br /><span class="dfe-strand">${escapePrintHtml(r.statement.strand)}</span></td>
      <td><strong>${escapePrintHtml(r.statement.shortLabel)}</strong><div class="dfe-full">${escapePrintHtml(r.statement.statutoryText)}</div></td>
      ${KS2_YEARS.map(
        (y) =>
          `<td>${
            r.byYear[y].length > 0
              ? r.byYear[y].map((u) => `<div class="u-chip">${escapePrintHtml(u)}</div>`).join('')
              : '<span class="muted">—</span>'
          }</td>`
      ).join('')}
      <td><strong>${r.status === 'covered' ? 'Full Coverage' : r.status === 'partial' ? 'Partial' : 'Gap'}</strong><br />${r.totalUnits} units · ${r.totalLessons} lessons</td>
    </tr>`
    )
    .join('');

  const bodyHtml = `<style>
    .dfe-tbl { width: 100%; border-collapse: collapse; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 10.5px; }
    .dfe-tbl th, .dfe-tbl td { border: 1px solid #CBD5E1; padding: 7px 8px; vertical-align: top; text-align: left; }
    .dfe-tbl th { background: #1E3A8A; color: #FFFFFF; font-weight: 800; }
    .dfe-strand { display: inline-block; margin-top: 3px; padding: 1px 6px; border-radius: 4px; background: #EEF3FF; color: #1E3A8A; font-size: 9px; font-weight: 800; }
    .dfe-full { font-size: 9.5px; color: #475569; margin-top: 3px; line-height: 1.4; }
    .u-chip { background: #F0FDF4; border: 1px solid #BBF7D0; color: #166534; border-radius: 5px; padding: 2px 5px; margin-bottom: 3px; font-size: 9.5px; font-weight: 700; }
    .muted { color: #94A3B8; }
  </style>
  <table class="dfe-tbl">
    <thead>
      <tr>
        <th style="width:9%">Code</th>
        <th style="width:27%">Statutory DfE KS2 Statement</th>
        <th style="width:13%">Year 3</th>
        <th style="width:13%">Year 4</th>
        <th style="width:13%">Year 5</th>
        <th style="width:13%">Year 6</th>
        <th style="width:12%">Audit Status</th>
      </tr>
    </thead>
    <tbody>${tableRows}</tbody>
  </table>`;

  printHtmlDocument({
    title: 'DfE KS2 National Curriculum Computing Coverage Matrix',
    subtitle: `${db.settings.teacherProfile?.schoolName || SCHOOL_INFO.schoolName} · Ofsted / BSO Statutory Curriculum Audit`,
    documentType: 'Statutory Curriculum Coverage Proof',
    bodyHtml,
    landscape: true,
    showWatermark: false,
  });
}

// ==================== 3. LOCAL FULL-SCHOOL BACKUP VALIDATOR ====================

export interface BackupValidationPreview {
  valid: boolean;
  error?: string;
  exportedAt?: string;
  schoolName?: string;
  counts?: {
    students: number;
    units: number;
    lessons: number;
    assessments: number;
    gameScores: number;
    homeworkAssignments: number;
    qaRecords: number;
    parentNotices: number;
    esafetyPledges: number;
  };
}

export function validateSchoolBackupPayload(rawJson: string): BackupValidationPreview {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'Backup file must contain a valid JSON object.' };
    }
    const candidate =
      'database' in parsed && parsed.database && typeof parsed.database === 'object'
        ? (parsed.database as Partial<AfLDatabase>)
        : (parsed as Partial<AfLDatabase>);

    if (
      !Array.isArray(candidate.students) ||
      !Array.isArray(candidate.units) ||
      !Array.isArray(candidate.lessons) ||
      !Array.isArray(candidate.assessments) ||
      !candidate.settings ||
      typeof candidate.settings !== 'object'
    ) {
      return {
        valid: false,
        error:
          'Missing required school collections (students, units, lessons, assessments, or settings).',
      };
    }

    const sched = candidate.settings.schedule;
    return {
      valid: true,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : undefined,
      schoolName:
        typeof parsed.schoolName === 'string'
          ? parsed.schoolName
          : typeof candidate.settings.teacherProfile?.schoolName === 'string'
            ? candidate.settings.teacherProfile.schoolName
            : 'MyComputing School Backup',
      counts: {
        students: candidate.students.length,
        units: candidate.units.length,
        lessons: candidate.lessons.length,
        assessments: candidate.assessments.length,
        gameScores: Array.isArray(candidate.gameScores) ? candidate.gameScores.length : 0,
        homeworkAssignments: Array.isArray(sched?.homeworkAssignments)
          ? sched.homeworkAssignments.length
          : 0,
        qaRecords: Array.isArray(sched?.qaRecords) ? sched.qaRecords.length : 0,
        parentNotices: Array.isArray(sched?.parentNotices) ? sched.parentNotices.length : 0,
        esafetyPledges: Array.isArray(sched?.esafetyPledges) ? sched.esafetyPledges.length : 0,
      },
    };
  } catch {
    return { valid: false, error: 'Could not parse JSON. Ensure the file is a valid .json archive.' };
  }
}

// ==================== 4. YEAR 6 "BLOCKS -> PYTHON" TRANSPILER & SAFE PARSER ====================

export type SandboxBlockKind =
  | 'move'
  | 'turn-right'
  | 'turn-left'
  | 'pen-color'
  | 'repeat-start'
  | 'repeat-end'
  | 'say';

export interface TranspilableBlock {
  kind: SandboxBlockKind;
  value: number | string;
}

export function transpileBlocksToPython(blocks: TranspilableBlock[]): string {
  const lines: string[] = [
    '# KS2 Year 6 Python Turtle Transition',
    'import turtle',
    't = turtle.Turtle()',
    '',
  ];

  let indent = '';
  for (const b of blocks) {
    if (b.kind === 'repeat-start') {
      const times = Math.max(1, Math.min(20, Number(b.value) || 4));
      lines.push(`${indent}for i in range(${times}):`);
      indent = '    ';
    } else if (b.kind === 'repeat-end') {
      indent = '';
    } else if (b.kind === 'move') {
      lines.push(`${indent}t.forward(${Number(b.value) || 45})`);
    } else if (b.kind === 'turn-right') {
      lines.push(`${indent}t.right(${Number(b.value) || 90})`);
    } else if (b.kind === 'turn-left') {
      lines.push(`${indent}t.left(${Number(b.value) || 90})`);
    } else if (b.kind === 'pen-color') {
      lines.push(`${indent}t.pencolor("${String(b.value || '#0F8B6D').replace(/"/g, '')}")`);
    } else if (b.kind === 'say') {
      lines.push(`${indent}print("${String(b.value || 'Hello KS2!').replace(/"/g, '')}")`);
    }
  }

  return lines.join('\n');
}

export function parseSafePythonTurtle(code: string): {
  blocks: TranspilableBlock[];
  errors: string[];
} {
  const rawLines = code.split(/\r?\n/);
  const blocks: TranspilableBlock[] = [];
  const errors: string[] = [];
  let inLoop = false;

  const parseSimpleStatement = (trimmed: string, lineNumber: number): TranspilableBlock | null => {
    const moveMatch = trimmed.match(/^(?:t\.)?(?:forward|fd)\(\s*(-?\d+(?:\.\d+)?)\s*\)$/);
    if (moveMatch) return { kind: 'move', value: Number(moveMatch[1]) };

    const rightMatch = trimmed.match(/^(?:t\.)?(?:right|rt)\(\s*(-?\d+(?:\.\d+)?)\s*\)$/);
    if (rightMatch) return { kind: 'turn-right', value: Number(rightMatch[1]) };

    const leftMatch = trimmed.match(/^(?:t\.)?(?:left|lt)\(\s*(-?\d+(?:\.\d+)?)\s*\)$/);
    if (leftMatch) return { kind: 'turn-left', value: Number(leftMatch[1]) };

    const colorMatch = trimmed.match(/^(?:t\.)?(?:pencolor|color)\(\s*["']([^"']+)["']\s*\)$/);
    if (colorMatch) return { kind: 'pen-color', value: colorMatch[1] };

    const printMatch = trimmed.match(/^print\(\s*["']([^"']*)["']\s*\)$/);
    if (printMatch) return { kind: 'say', value: printMatch[1] };

    errors.push(`Line ${lineNumber}: Try t.forward(50), t.right(90), t.left(90), t.pencolor("#0F8B6D"), or for i in range(4):`);
    return null;
  };

  for (let idx = 0; idx < rawLines.length; idx += 1) {
    const line = rawLines[idx];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed === 'import turtle' || trimmed === 't = turtle.Turtle()') {
      continue;
    }

    const isIndented = /^\s{2,}|\t/.test(line);
    if (inLoop && !isIndented) {
      blocks.push({ kind: 'repeat-end', value: 0 });
      inLoop = false;
    }

    const loopMatch = trimmed.match(/^for\s+[a-zA-Z_]\w*\s+in\s+range\(\s*(\d+)\s*\)\s*:$/);
    if (loopMatch) {
      if (inLoop) {
        blocks.push({ kind: 'repeat-end', value: 0 });
      }
      blocks.push({ kind: 'repeat-start', value: Math.max(1, Math.min(20, Number(loopMatch[1]))) });
      inLoop = true;
      continue;
    }

    const stmt = parseSimpleStatement(trimmed, idx + 1);
    if (stmt) blocks.push(stmt);
  }

  if (inLoop) {
    blocks.push({ kind: 'repeat-end', value: 0 });
  }

  return { blocks, errors };
}
