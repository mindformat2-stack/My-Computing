import type { UploadedSchoolTemplate } from '../types/afl';
import { escapePrintHtml } from './printHelper';

export const DEFAULT_EXAM_TEMPLATE: UploadedSchoolTemplate = {
  kind: 'exam-paper',
  fileName: 'NIS_WestBay_Default_Exam_Template.html',
  fileFormat: 'html',
  schoolHeaderTitle: 'Newton International School West Bay',
  departmentLabel: 'Key Stage 2 Computing Department · Doha, Qatar',
  academicYearLabel: 'Academic Year 2026–2027',
  candidateFields: ['Pupil Full Name', 'Class', 'Date', 'Pupil Code'],
  instructions: [
    'Read every question carefully before answering.',
    'Write clearly or tick ONE box for multiple-choice questions.',
    'Check your answers and practical work before submitting.',
  ],
  footerText: 'Newton International School West Bay · KS2 Computing Assessment',
  accentColorHex: '#2554D4',
  uploadedBy: 'System Default',
  uploadedAt: '2026-09-01T08:00:00.000Z',
};

export const DEFAULT_MARK_SCHEME_TEMPLATE: UploadedSchoolTemplate = {
  kind: 'mark-scheme',
  fileName: 'NIS_WestBay_Default_MarkScheme_Template.html',
  fileFormat: 'html',
  schoolHeaderTitle: 'Newton International School West Bay — CONFIDENTIAL MARK SCHEME',
  departmentLabel: 'Key Stage 2 Computing Department · Staff Use Only',
  academicYearLabel: 'Academic Year 2026–2027',
  candidateFields: ['Marker Name', 'Moderation Date', 'Class', 'Cohort Average'],
  instructions: [
    'Accept phonetically recognisable Computing terms where meaning is unambiguous.',
    'Award partial marks for partially correct multi-step answers or debugging explanations.',
    'Record common misconceptions to address in the next starter retrieval.',
  ],
  footerText: 'CONFIDENTIAL · Staff Mark Scheme · Do Not Distribute to Pupils',
  accentColorHex: '#B91C1C',
  uploadedBy: 'System Default',
  uploadedAt: '2026-09-01T08:00:00.000Z',
};

/**
 * Lightweight browser-native ZIP entry extractor for .docx (`word/document.xml`).
 * Supports stored (method 0) and deflated (method 8) ZIP entries via native DecompressionStream.
 */
async function extractDocxDocumentXml(buffer: ArrayBuffer): Promise<string | null> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  let offset = 0;

  while (offset + 30 <= bytes.length) {
    // Local file header signature 0x04034b50
    if (view.getUint32(offset, true) !== 0x04034b50) break;
    const compressionMethod = view.getUint16(offset + 8, true);
    const compressedSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    const nameBytes = bytes.slice(offset + 30, offset + 30 + nameLen);
    const fileName = new TextDecoder().decode(nameBytes);
    const dataStart = offset + 30 + nameLen + extraLen;

    // Handle data descriptor case if compressedSize is 0
    if (fileName === 'word/document.xml' && compressedSize > 0 && dataStart + compressedSize <= bytes.length) {
      const payload = bytes.slice(dataStart, dataStart + compressedSize);
      if (compressionMethod === 0) {
        return new TextDecoder('utf-8').decode(payload);
      }
      if (compressionMethod === 8 && typeof DecompressionStream !== 'undefined') {
        try {
          const stream = new Blob([payload]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
          return await new Response(stream).text();
        } catch {
          return null;
        }
      }
    }

    if (compressedSize === 0) break;
    offset = dataStart + compressedSize;
  }

  return null;
}

function extractLinesFromDocxXml(xml: string): string[] {
  const paragraphs = xml.split(/<\/w:p>/i);
  const lines: string[] = [];
  for (const p of paragraphs) {
    const texts = Array.from(p.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/gi)).map((m) =>
      m[1]
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
    );
    const joined = texts.join('').trim();
    if (joined) lines.push(joined);
  }
  return lines;
}

function extractLinesFromHtmlOrText(text: string): string[] {
  return text
    .replace(/<style[\s\S]*?<\/style>/gi, '\n')
    .replace(/<script[\s\S]*?<\/script>/gi, '\n')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr|td|th|br)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 2);
}

/**
 * Pure heuristic mapper converting extracted school template lines into structured fields.
 */
export function buildSchoolTemplateFromLines(params: {
  kind: 'exam-paper' | 'mark-scheme';
  fileName: string;
  fileFormat: 'html' | 'docx' | 'pdf' | 'txt';
  lines: string[];
  rawHtml?: string;
  uploadedBy: string;
}): UploadedSchoolTemplate {
  const base = params.kind === 'mark-scheme' ? DEFAULT_MARK_SCHEME_TEMPLATE : DEFAULT_EXAM_TEMPLATE;
  const cleanLines = params.lines.filter((l) => l.length >= 2 && l.length <= 220);

  const schoolLine =
    cleanLines.find((l) => /school|academy|college|newton|international/i.test(l)) ??
    cleanLines[0] ??
    base.schoolHeaderTitle;

  const deptLine =
    cleanLines.find((l) => /computing|department|ict|key stage|ks2|mark scheme|staff/i.test(l) && l !== schoolLine) ??
    cleanLines[1] ??
    base.departmentLabel;

  const yearLine =
    cleanLines.find((l) => /202\d|academic year|term\s+[123]/i.test(l)) ?? base.academicYearLabel;

  const candidateMatches = cleanLines
    .filter((l) => /(name|class|date|code|teacher|marker|score|total)/i.test(l) && l.length <= 45)
    .map((l) => l.replace(/[:_]+$/g, '').trim())
    .filter(Boolean);

  const instructionMatches = cleanLines.filter(
    (l) =>
      /(read |write |answer |tick |check |accept |award |marks?|do not |instructions|complete )/i.test(l) &&
      l.length >= 16 &&
      l.length <= 160
  );

  const footerLine =
    cleanLines.find((l) => /confidential|page|footer|©|copyright|all rights/i.test(l)) ??
    base.footerText;

  const hasCustomPlaceholders =
    Boolean(params.rawHtml) &&
    /\{\{\s*(CONTENT|QUESTIONS_SECTION|MARK_SCHEME_TABLE)\s*\}\}/i.test(params.rawHtml || '');

  // Strip script tags if user uploaded custom HTML template
  const safeCustomHtml = hasCustomPlaceholders
    ? (params.rawHtml || '').replace(/<script[\s\S]*?<\/script>/gi, '')
    : undefined;

  return {
    kind: params.kind,
    fileName: params.fileName,
    fileFormat: params.fileFormat,
    schoolHeaderTitle: schoolLine,
    departmentLabel: deptLine,
    academicYearLabel: yearLine,
    candidateFields:
      candidateMatches.length >= 2 ? Array.from(new Set(candidateMatches)).slice(0, 6) : base.candidateFields,
    instructions:
      instructionMatches.length >= 1
        ? Array.from(new Set(instructionMatches)).slice(0, 5)
        : base.instructions,
    footerText: footerLine,
    accentColorHex: base.accentColorHex,
    customHtmlTemplate: safeCustomHtml,
    extractedPreviewLines: cleanLines.slice(0, 12),
    uploadedBy: params.uploadedBy,
    uploadedAt: new Date().toISOString(),
  };
}

/**
 * Parses an uploaded .docx, .html, .htm, .txt, or .pdf template file into an UploadedSchoolTemplate.
 */
export async function parseUploadedSchoolTemplateFile(
  file: File,
  kind: 'exam-paper' | 'mark-scheme',
  uploadedBy: string
): Promise<UploadedSchoolTemplate> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();

  if (ext === 'docx') {
    const buffer = await file.arrayBuffer();
    const xml = await extractDocxDocumentXml(buffer);
    const lines = xml ? extractLinesFromDocxXml(xml) : [];
    return buildSchoolTemplateFromLines({
      kind,
      fileName: file.name,
      fileFormat: 'docx',
      lines,
      uploadedBy,
    });
  }

  if (ext === 'html' || ext === 'htm') {
    const rawHtml = await file.text();
    const lines = extractLinesFromHtmlOrText(rawHtml);
    return buildSchoolTemplateFromLines({
      kind,
      fileName: file.name,
      fileFormat: 'html',
      lines,
      rawHtml,
      uploadedBy,
    });
  }

  if (ext === 'pdf') {
    // Extract readable ASCII text runs from PDF header/metadata safely
    const rawBytes = new Uint8Array(await file.arrayBuffer());
    const decoded = new TextDecoder('latin1').decode(rawBytes.slice(0, 120_000));
    const matches = Array.from(decoded.matchAll(/\(([A-Za-z0-9 ,.:;'\-&/()]{6,120})\)/g))
      .map((m) => m[1].trim())
      .filter((s) => /[A-Za-z]{3,}/.test(s) && !/^PDF|^obj|^endobj/i.test(s));
    return buildSchoolTemplateFromLines({
      kind,
      fileName: file.name,
      fileFormat: 'pdf',
      lines: matches.slice(0, 40),
      uploadedBy,
    });
  }

  const text = await file.text();
  const lines = extractLinesFromHtmlOrText(text);
  return buildSchoolTemplateFromLines({
    kind,
    fileName: file.name,
    fileFormat: 'txt',
    lines,
    uploadedBy,
  });
}

/**
 * Wraps generated exam or mark-scheme body HTML into the uploaded school template
 * (supporting both placeholder-based custom HTML templates and structured school header/cover layouts).
 */
export function applySchoolTemplateToHtml(params: {
  template?: UploadedSchoolTemplate | null;
  kind: 'exam-paper' | 'mark-scheme';
  title: string;
  subtitle: string;
  durationMinutes: number;
  totalMarks: number;
  bodyHtml: string;
}): string {
  const tpl =
    params.template ??
    (params.kind === 'mark-scheme' ? DEFAULT_MARK_SCHEME_TEMPLATE : DEFAULT_EXAM_TEMPLATE);

  if (tpl.customHtmlTemplate) {
    return tpl.customHtmlTemplate
      .replace(/\{\{\s*TITLE\s*\}\}/gi, escapePrintHtml(params.title))
      .replace(/\{\{\s*SUBTITLE\s*\}\}/gi, escapePrintHtml(params.subtitle))
      .replace(/\{\{\s*SCHOOL_NAME\s*\}\}/gi, escapePrintHtml(tpl.schoolHeaderTitle))
      .replace(/\{\{\s*DURATION\s*\}\}/gi, `${params.durationMinutes} minutes`)
      .replace(/\{\{\s*TOTAL_MARKS\s*\}\}/gi, `${params.totalMarks} marks`)
      .replace(/\{\{\s*(CONTENT|QUESTIONS_SECTION|MARK_SCHEME_TABLE)\s*\}\}/gi, params.bodyHtml);
  }

  const accent = tpl.accentColorHex || (params.kind === 'mark-scheme' ? '#B91C1C' : '#2554D4');
  const bgTint = params.kind === 'mark-scheme' ? '#FEF2F2' : '#F8FAFC';

  const fieldsHtml = tpl.candidateFields
    .map(
      (field) =>
        `<div style="flex:1 1 180px;border:1px solid #CBD5E1;border-radius:6px;padding:7px 10px;background:#FFFFFF;">
          <span style="font-size:10px;font-weight:800;color:#475569;text-transform:uppercase;">${escapePrintHtml(field)}:</span>
          <span style="display:inline-block;min-width:90px;border-bottom:1px dotted #94A3B8;margin-left:6px;">&nbsp;</span>
        </div>`
    )
    .join('');

  const instructionsHtml =
    tpl.instructions.length > 0
      ? `<div style="margin:12px 0 18px;padding:10px 14px;border-left:4px solid ${accent};background:${bgTint};border-radius:6px;font-size:12px;">
          <div style="font-weight:800;color:${accent};margin-bottom:4px;text-transform:uppercase;font-size:10px;">
            ${params.kind === 'mark-scheme' ? 'Marking Guidance & Standardisation' : 'Instructions to Candidates'}
          </div>
          <ul style="margin:0;padding-left:18px;line-height:1.5;">
            ${tpl.instructions.map((ins) => `<li>${escapePrintHtml(ins)}</li>`).join('')}
          </ul>
        </div>`
      : '';

  return `
    <div style="font-family:Inter,Arial,sans-serif;color:#111827;max-width:860px;margin:0 auto;">
      <div style="border:2px solid ${accent};border-radius:10px;padding:14px 18px;margin-bottom:14px;background:#FFFFFF;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;border-bottom:2px solid #E2E8F0;padding-bottom:10px;margin-bottom:10px;">
          <div>
            <div style="font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:${accent};">
              ${escapePrintHtml(tpl.schoolHeaderTitle)}
            </div>
            <div style="font-size:11px;color:#475569;margin-top:2px;">
              ${escapePrintHtml(tpl.departmentLabel)} · ${escapePrintHtml(tpl.academicYearLabel)}
            </div>
            <h1 style="margin:6px 0 2px;font-size:20px;line-height:1.2;color:#111827;">${escapePrintHtml(params.title)}</h1>
            <div style="font-size:12px;color:#475569;">${escapePrintHtml(params.subtitle)}</div>
          </div>
          <div style="text-align:right;font-size:12px;white-space:nowrap;border:1px solid #CBD5E1;border-radius:8px;padding:8px 12px;background:${bgTint};">
            <div><strong>Time Allowed:</strong> ${params.durationMinutes} min</div>
            <div style="margin-top:3px;"><strong>Total Marks:</strong> ${params.totalMarks}</div>
            ${params.kind === 'exam-paper' ? '<div style="margin-top:4px;font-weight:800;color:' + accent + ';">Score: _____ / ' + params.totalMarks + '</div>' : ''}
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">${fieldsHtml}</div>
      </div>

      ${instructionsHtml}

      <div>${params.bodyHtml}</div>

      <div style="margin-top:24px;padding-top:10px;border-top:1px solid #CBD5E1;display:flex;justify-content:space-between;font-size:10px;color:#64748B;">
        <span>${escapePrintHtml(tpl.footerText)}</span>
        <span>Template: ${escapePrintHtml(tpl.fileName)}</span>
      </div>
    </div>
  `;
}

/**
 * Generates an editable starter HTML template file teachers can customise in Word/HTML and re-upload.
 */
export function buildStarterTemplateDownloadHtml(kind: 'exam-paper' | 'mark-scheme'): string {
  const isMark = kind === 'mark-scheme';
  const accent = isMark ? '#B91C1C' : '#2554D4';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Newton International School West Bay — ${isMark ? 'Mark Scheme' : 'Exam Paper'} Template</title>
</head>
<body style="font-family:Arial,sans-serif;color:#111827;margin:24px;">
  <div style="border:2px solid ${accent};padding:16px;border-radius:8px;margin-bottom:16px;">
    <h2 style="margin:0;color:${accent};">{{SCHOOL_NAME}}</h2>
    <p style="margin:4px 0 0;font-size:13px;color:#475569;">Key Stage 2 Computing Department · Academic Year 2026–2027</p>
    <h1 style="margin:10px 0 4px;font-size:22px;">{{TITLE}}</h1>
    <p style="margin:0;font-size:13px;">{{SUBTITLE}} | Time: {{DURATION}} | Total Marks: {{TOTAL_MARKS}}</p>
    ${
      isMark
        ? '<p style="margin-top:8px;font-weight:bold;color:#B91C1C;">CONFIDENTIAL — FOR STAFF MARKING &amp; MODERATION ONLY</p>'
        : '<table style="width:100%;margin-top:12px;border-collapse:collapse;"><tr><td style="border:1px solid #94A3B8;padding:6px;">Pupil Name:</td><td style="border:1px solid #94A3B8;padding:6px;">Class:</td><td style="border:1px solid #94A3B8;padding:6px;">Date:</td></tr></table>'
    }
  </div>
  <div>
    ${isMark ? '{{MARK_SCHEME_TABLE}}' : '{{QUESTIONS_SECTION}}'}
  </div>
  <footer style="margin-top:24px;border-top:1px solid #CBD5E1;padding-top:8px;font-size:11px;color:#64748B;">
    Newton International School West Bay · Whole-School Official Assessment Template
  </footer>
</body>
</html>`;
}
