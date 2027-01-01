import { SCHOOL_INFO } from '../components/shared/SchoolBrandMark';
import { exportWhitePaperPdfFromHtml } from './whitePdfPrinter';

export interface InlineSegment {
  type: 'text' | 'bold' | 'italic' | 'code';
  text: string;
}

export interface ListEntry {
  text: string;
  label?: string;
  value?: string;
}

export type ReportBlock =
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'bullets'; items: ListEntry[] }
  | { type: 'numbered'; items: ListEntry[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'code'; lang: string; code: string }
  | { type: 'divider' };

export interface HouseStyleReportParams {
  title?: string;
  subtitle?: string;
  prompt?: string;
  teacherName?: string;
  content: string;
  generatedAt?: Date;
}

const HOUSE_STRANDS = {
  systems: '#2554D4',
  media: '#E04E32',
  coding: '#0F8B6D',
  data: '#D98A16',
} as const;

export function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Splits a single line of text into safe inline formatting segments
 * (bold, italic, inline code, plain text) without using raw HTML injection.
 */
export function parseInlineSegments(input: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|(?<!\*)\*[^*\n]+\*(?!\*))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = pattern.exec(input);

  while (match !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', text: input.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      segments.push({ type: 'code', text: token.slice(1, -1) });
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      segments.push({ type: 'bold', text: token.slice(2, -2).trim() });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      segments.push({ type: 'italic', text: token.slice(1, -1).trim() });
    } else {
      segments.push({ type: 'text', text: token });
    }
    lastIndex = pattern.lastIndex;
    match = pattern.exec(input);
  }

  if (lastIndex < input.length) {
    segments.push({ type: 'text', text: input.slice(lastIndex) });
  }
  return segments;
}

/**
 * Normalises messy LLM bullet prefixes such as "* * **Label:** Value" or
 * "•  - Item" and extracts an optional bold key-value pair.
 */
function parseListEntry(rawText: string): ListEntry {
  const cleaned = rawText
    .replace(/^(?:[*\-•]\s+)+/, '')
    .trim();

  // Match "**Label:** rest" or "**Label**: rest"
  const kvMatch = /^\*\*([^*]+?)(?::\*\*|\*\*\s*:)\s*(.*)$/.exec(cleaned);
  if (kvMatch) {
    return {
      text: cleaned,
      label: kvMatch[1].replace(/:$/, '').trim(),
      value: kvMatch[2].trim(),
    };
  }
  return { text: cleaned };
}

function isTableSeparatorRow(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = trimmed
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function splitTableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

/**
 * Converts raw agent Markdown output (including double-bullet quirks like
 * "* * **Field:** Value") into clean structured blocks for house-style UI and
 * A4 printable reports.
 */
export function parseAgentReportBlocks(markdown: string): ReportBlock[] {
  const lines = String(markdown ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n');

  const blocks: ReportBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal divider
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'divider' });
      i += 1;
      continue;
    }

    // ATX headings (#, ##, ###)
    const headingMatch = /^(#{1,6})\s+(.+?)\s*#*$/.exec(trimmed);
    if (headingMatch) {
      const level = Math.min(3, headingMatch[1].length) as 1 | 2 | 3;
      const cleanHeading = headingMatch[2].replace(/\*\*/g, '').trim();
      blocks.push({ type: 'heading', level, text: cleanHeading });
      i += 1;
      continue;
    }

    // Markdown table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparatorRow(lines[i + 1])) {
      const headers = splitTableCells(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(splitTableCells(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Bullet list (handles "* ", "- ", "• ", and malformed "* * ")
    if (/^(?:[*\-•]\s+)+/.test(trimmed)) {
      const items: ListEntry[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (!cur) break;
        if (/^(?:[*\-•]\s+)+/.test(cur)) {
          items.push(parseListEntry(cur));
          i += 1;
        } else if (items.length > 0 && /^\s{2,}\S/.test(lines[i])) {
          // Continuation line indented under previous bullet
          const last = items[items.length - 1];
          if (last.value !== undefined) {
            last.value = `${last.value} ${cur}`.trim();
          }
          last.text = `${last.text} ${cur}`.trim();
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: 'bullets', items });
      continue;
    }

    // Numbered list
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: ListEntry[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        const numMatch = /^\d+[.)]\s+(.*)$/.exec(cur);
        if (numMatch) {
          items.push(parseListEntry(numMatch[1]));
          i += 1;
        } else if (items.length > 0 && /^\s{2,}\S/.test(lines[i])) {
          const last = items[items.length - 1];
          if (last.value !== undefined) {
            last.value = `${last.value} ${cur}`.trim();
          }
          last.text = `${last.text} ${cur}`.trim();
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: 'numbered', items });
      continue;
    }

    // Regular paragraph (merge consecutive plain lines)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        !next ||
        next.startsWith('```') ||
        /^(#{1,6})\s+/.test(next) ||
        /^(?:[*\-•]\s+)+/.test(next) ||
        /^\d+[.)]\s+/.test(next) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(next) ||
        (next.includes('|') && i + 1 < lines.length && isTableSeparatorRow(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(next);
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return blocks;
}

export function deriveReportTitle(markdown: string, prompt?: string): string {
  const blocks = parseAgentReportBlocks(markdown);
  const firstHeading = blocks.find((b) => b.type === 'heading');
  if (firstHeading && firstHeading.type === 'heading') {
    return firstHeading.text;
  }
  const cleanPrompt = (prompt ?? '').trim();
  if (cleanPrompt) {
    return cleanPrompt.length > 68 ? `${cleanPrompt.slice(0, 65).trim()}...` : cleanPrompt;
  }
  return 'MyComputing Operations Report';
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

/**
 * Produces clean, ready-to-paste plain text (for email, Google Docs, or SIMS notes)
 * with all raw Markdown symbols stripped cleanly.
 */
export function reportToCleanPlainText(params: HouseStyleReportParams): string {
  const blocks = parseAgentReportBlocks(params.content);
  const title = params.title || deriveReportTitle(params.content, params.prompt);
  const dateStr = (params.generatedAt ?? new Date()).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const out: string[] = [
    `${SCHOOL_INFO.platformName} — ${title}`,
    `${SCHOOL_INFO.schoolName} · ${params.teacherName || SCHOOL_INFO.teacherName} · ${dateStr}`,
    '',
  ];

  for (const block of blocks) {
    if (block.type === 'heading') {
      out.push(block.text.toUpperCase());
      out.push('');
    } else if (block.type === 'paragraph') {
      out.push(stripInlineMarkdown(block.text));
      out.push('');
    } else if (block.type === 'bullets') {
      for (const item of block.items) {
        if (item.label) {
          out.push(`• ${item.label}: ${stripInlineMarkdown(item.value ?? '')}`);
        } else {
          out.push(`• ${stripInlineMarkdown(item.text)}`);
        }
      }
      out.push('');
    } else if (block.type === 'numbered') {
      block.items.forEach((item, idx) => {
        if (item.label) {
          out.push(`${idx + 1}. ${item.label}: ${stripInlineMarkdown(item.value ?? '')}`);
        } else {
          out.push(`${idx + 1}. ${stripInlineMarkdown(item.text)}`);
        }
      });
      out.push('');
    } else if (block.type === 'table') {
      out.push(block.headers.map(stripInlineMarkdown).join(' | '));
      for (const row of block.rows) {
        out.push(row.map(stripInlineMarkdown).join(' | '));
      }
      out.push('');
    } else if (block.type === 'code') {
      out.push(block.code);
      out.push('');
    } else if (block.type === 'divider') {
      out.push('—'.repeat(40));
      out.push('');
    }
  }

  return out.join('\n').trim();
}

function inlineSegmentsToHtml(text: string): string {
  return parseInlineSegments(text)
    .map((seg) => {
      const safe = escapeHtml(seg.text);
      if (seg.type === 'bold') return `<strong style="color:#0F172A;font-weight:700;">${safe}</strong>`;
      if (seg.type === 'italic') return `<em>${safe}</em>`;
      if (seg.type === 'code') {
        return `<code style="font-family:'IBM Plex Mono',ui-monospace,SFMono-Regular,Menlo,monospace;font-size:0.9em;background:#F1F5F9;padding:1px 5px;border-radius:4px;color:#1E3A8A;">${safe}</code>`;
      }
      return safe;
    })
    .join('');
}

function blocksToHouseStyleBodyHtml(blocks: ReportBlock[]): string {
  return blocks
    .map((block) => {
      if (block.type === 'heading') {
        const size = block.level === 1 ? '18px' : block.level === 2 ? '15.5px' : '14px';
        return `<h${block.level} style="margin:18px 0 8px;padding-bottom:4px;border-bottom:1.5px solid #E2E8F0;font-size:${size};font-weight:800;color:#1E3A8A;letter-spacing:-0.01em;">${escapeHtml(block.text)}</h${block.level}>`;
      }
      if (block.type === 'paragraph') {
        return `<p style="margin:0 0 10px;font-size:12.5px;line-height:1.62;color:#1E293B;">${inlineSegmentsToHtml(block.text)}</p>`;
      }
      if (block.type === 'bullets') {
        const itemsHtml = block.items
          .map((item) => {
            if (item.label) {
              return `<li style="margin:0 0 6px;font-size:12.5px;line-height:1.55;color:#1E293B;"><strong style="color:#0F172A;font-weight:700;">${escapeHtml(item.label)}:</strong> ${inlineSegmentsToHtml(item.value ?? '')}</li>`;
            }
            return `<li style="margin:0 0 6px;font-size:12.5px;line-height:1.55;color:#1E293B;">${inlineSegmentsToHtml(item.text)}</li>`;
          })
          .join('');
        return `<ul style="margin:0 0 12px;padding-left:20px;">${itemsHtml}</ul>`;
      }
      if (block.type === 'numbered') {
        const itemsHtml = block.items
          .map((item) => {
            if (item.label) {
              return `<li style="margin:0 0 6px;font-size:12.5px;line-height:1.55;color:#1E293B;"><strong style="color:#0F172A;font-weight:700;">${escapeHtml(item.label)}:</strong> ${inlineSegmentsToHtml(item.value ?? '')}</li>`;
            }
            return `<li style="margin:0 0 6px;font-size:12.5px;line-height:1.55;color:#1E293B;">${inlineSegmentsToHtml(item.text)}</li>`;
          })
          .join('');
        return `<ol style="margin:0 0 12px;padding-left:22px;">${itemsHtml}</ol>`;
      }
      if (block.type === 'table') {
        const headCells = block.headers
          .map(
            (h) =>
              `<th style="text-align:left;padding:7px 9px;background:#EFF6FF;color:#1E3A8A;border:1px solid #CBD5E1;font-size:11.5px;font-weight:700;">${escapeHtml(stripInlineMarkdown(h))}</th>`
          )
          .join('');
        const bodyRows = block.rows
          .map((row, rIdx) => {
            const bg = rIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
            const tds = row
              .map(
                (cell) =>
                  `<td style="padding:6px 9px;border:1px solid #E2E8F0;font-size:11.5px;color:#1E293B;">${inlineSegmentsToHtml(cell)}</td>`
              )
              .join('');
            return `<tr style="background:${bg};">${tds}</tr>`;
          })
          .join('');
        return `<table style="width:100%;border-collapse:collapse;margin:0 0 14px;"><thead><tr>${headCells}</tr></thead><tbody>${bodyRows}</tbody></table>`;
      }
      if (block.type === 'code') {
        return `<pre style="margin:0 0 12px;padding:10px 12px;border-radius:8px;background:#0F172A;color:#F8FAFC;font-family:'IBM Plex Mono',ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;line-height:1.5;white-space:pre-wrap;">${escapeHtml(block.code)}</pre>`;
      }
      return `<hr style="border:0;border-top:1px solid #CBD5E1;margin:14px 0;"/>`;
    })
    .join('');
}

/**
 * Generates a full standalone A4 House-Style printable HTML document matching
 * MyComputing branding (4-strand colour bar, crest header, clean typography,
 * and teacher footer).
 */
export function buildHouseStylePrintHtml(params: HouseStyleReportParams): string {
  const title = params.title || deriveReportTitle(params.content, params.prompt);
  const teacherName = params.teacherName || SCHOOL_INFO.teacherName;
  const dateStr = (params.generatedAt ?? new Date()).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const logoAbs =
    typeof window !== 'undefined'
      ? new URL(SCHOOL_INFO.logoUrl, window.location.origin).toString()
      : SCHOOL_INFO.logoUrl;
  const blocks = parseAgentReportBlocks(params.content);
  const bodyContent = blocksToHouseStyleBodyHtml(blocks);

  const promptHtml = params.prompt?.trim()
    ? `<div style="margin:0 0 14px;padding:9px 12px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;font-size:11.5px;color:#475569;"><strong style="color:#1E3A8A;">Brief / Query:</strong> ${escapeHtml(params.prompt.trim())}</div>`
    : '';

  return `<!doctype html>
<html lang="en-GB">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(title)} — ${escapeHtml(SCHOOL_INFO.platformName)}</title>
    <style>
      @page { size: A4 portrait; margin: 14mm; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        font-family: "Plus Jakarta Sans", "Noto Sans Arabic", "Segoe UI", system-ui, -apple-system, sans-serif;
        color: #0F172A;
        background: #FFFFFF;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .sheet {
        max-width: 100%;
        margin: 0 auto;
      }
      .strand-bar {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 6px;
        margin-bottom: 14px;
      }
      .strand-bar span {
        display: block;
        height: 4px;
        border-radius: 999px;
      }
      .brand-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding-bottom: 12px;
        border-bottom: 1.5px solid #CBD5E1;
        margin-bottom: 16px;
      }
      .brand-left {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .brand-logo {
        width: 44px;
        height: 44px;
        object-fit: contain;
      }
      .brand-name {
        font-size: 15px;
        font-weight: 800;
        color: #1E3A8A;
        margin: 0;
      }
      .brand-sub {
        font-size: 10.5px;
        color: #475569;
        margin: 2px 0 0;
      }
      .doc-meta {
        text-align: right;
        font-size: 10.5px;
        color: #475569;
        line-height: 1.45;
      }
      .doc-title {
        font-size: 20px;
        font-weight: 800;
        color: #0F172A;
        margin: 0 0 4px;
        letter-spacing: -0.02em;
      }
      .doc-subtitle {
        font-size: 11.5px;
        color: #475569;
        margin: 0 0 14px;
      }
      .sheet-footer {
        margin-top: 22px;
        padding-top: 10px;
        border-top: 1px solid #CBD5E1;
        display: flex;
        justify-content: space-between;
        gap: 12px;
        font-size: 10px;
        color: #64748B;
      }
      h1, h2, h3, table, pre { page-break-inside: avoid; }
    </style>
  </head>
  <body>
    <article class="sheet">
      <div class="strand-bar">
        <span style="background:${HOUSE_STRANDS.systems};"></span>
        <span style="background:${HOUSE_STRANDS.media};"></span>
        <span style="background:${HOUSE_STRANDS.coding};"></span>
        <span style="background:${HOUSE_STRANDS.data};"></span>
      </div>
      <header class="brand-header">
        <div class="brand-left">
          <img class="brand-logo" src="${escapeHtml(logoAbs)}" alt="MyComputing logo" />
          <div>
            <p class="brand-name">${escapeHtml(SCHOOL_INFO.platformName)}</p>
            <p class="brand-sub">${escapeHtml(SCHOOL_INFO.tagline)} · ${escapeHtml(SCHOOL_INFO.schoolName)}</p>
          </div>
        </div>
        <div class="doc-meta">
          <div><strong style="color:#0F172A;">${escapeHtml(teacherName)}</strong></div>
          <div>${escapeHtml(SCHOOL_INFO.teacherRole)}</div>
          <div>${escapeHtml(dateStr)}</div>
        </div>
      </header>
      <h1 class="doc-title">${escapeHtml(title)}</h1>
      <p class="doc-subtitle">${escapeHtml(params.subtitle || 'Operations Summary · Prepared in MyComputing House Style')}</p>
      ${promptHtml}
      <main>${bodyContent}</main>
      <footer class="sheet-footer">
        <span>${escapeHtml(SCHOOL_INFO.platformName)} · ${escapeHtml(SCHOOL_INFO.schoolName)}</span>
        <span>${escapeHtml(teacherName)} · ${escapeHtml(dateStr)}</span>
      </footer>
    </article>
  </body>
</html>`;
}

/**
 * Prints the formatted A4 House-Style report via a hidden iframe (safe inside
 * embedded previews without calling window.open).
 */
export function printHouseStyleReport(params: HouseStyleReportParams): void {
  if (typeof document === 'undefined') return;
  const html = buildHouseStylePrintHtml(params);
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1500);
  };

  iframe.onload = () => {
    try {
      const win = iframe.contentWindow;
      if (win) {
        win.focus();
        win.print();
      }
    } finally {
      cleanup();
    }
  };

  iframe.srcdoc = html;
}

/**
 * Exports the formatted House-Style A4 report directly to PDF using the
 * platform's built-in whitePdfPrinter pipeline.
 */
export function downloadHouseStylePdf(params: HouseStyleReportParams): void {
  const title = params.title || deriveReportTitle(params.content, params.prompt);
  const subtitle =
    params.subtitle ||
    `${SCHOOL_INFO.schoolName} · ${params.teacherName || SCHOOL_INFO.teacherName} · ${(
      params.generatedAt ?? new Date()
    ).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })}`;
  const blocks = parseAgentReportBlocks(params.content);
  const bodyHtml = blocksToHouseStyleBodyHtml(blocks);
  exportWhitePaperPdfFromHtml(bodyHtml, {
    title,
    subtitle,
    showWatermark: true,
  });
}
