/**
 * Exclusive Intellectual Property & Copyright Ownership Notice.
 * All original platform architecture, curriculum interfaces, assessment engines,
 * visual tools, and educational workflows are the sole intellectual property of Mohammed Omar.
 */
export const IP_COPYRIGHT = {
  ownerName: 'Mohammed Omar',
  yearSpan: '2026–2027',
  shortNotice: '© 2026–2027 Mohammed Omar. All Rights Reserved.',
  fullNotice:
    '© 2026–2027 Mohammed Omar. All Rights Reserved. MyComputing is the exclusive intellectual property of Mohammed Omar. Unauthorised copying, redistribution, commercial reuse, or derivative publishing without prior written permission is strictly prohibited.',
  printFooter:
    '© 2026–2027 Mohammed Omar · Exclusive Intellectual Property · All Rights Reserved · Unauthorised reproduction prohibited',
} as const;

export const HOUSE_STYLE_TOKENS = {
  cobalt: '#2554D4',
  vermilion: '#E04E32',
  emerald: '#0F8B6D',
  marigold: '#D98A16',
  ink: '#111827',
  slate: '#475467',
  paper: '#F7F6F2',
  schoolName: 'Newton International School West Bay',
  department: 'Key Stage 2 Computing Department · Doha, Qatar',
} as const;

export function buildHouseStyleHeaderHtml(params: {
  documentType: string;
  title: string;
  subtitle?: string;
  metaRight?: string[];
  accentColor?: string;
}): string {
  const accent = params.accentColor ?? HOUSE_STYLE_TOKENS.cobalt;
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  return `
    <div class="hs-doc-header" style="margin-bottom:16px;border:1.5px solid #CBD5E1;border-radius:10px;overflow:hidden;background:#FFFFFF;page-break-inside:avoid;">
      <div style="display:grid;grid-template-columns:repeat(4,1fr);height:5px;width:100%;">
        <div style="background:${HOUSE_STYLE_TOKENS.cobalt};"></div>
        <div style="background:${HOUSE_STYLE_TOKENS.vermilion};"></div>
        <div style="background:${HOUSE_STYLE_TOKENS.emerald};"></div>
        <div style="background:${HOUSE_STYLE_TOKENS.marigold};"></div>
      </div>
      <div style="padding:12px 16px;display:flex;justify-content:space-between;align-items:flex-start;gap:14px;">
        <div>
          <div style="font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:${accent};">
            ${esc(HOUSE_STYLE_TOKENS.schoolName)} · ${esc(params.documentType)}
          </div>
          <h1 style="margin:4px 0 2px;font-size:19px;line-height:1.2;color:${HOUSE_STYLE_TOKENS.ink};font-weight:900;">
            ${esc(params.title)}
          </h1>
          ${
            params.subtitle
              ? `<div style="font-size:11.5px;color:${HOUSE_STYLE_TOKENS.slate};font-weight:600;">${esc(params.subtitle)}</div>`
              : ''
          }
        </div>
        <div style="text-align:right;font-size:10.5px;color:${HOUSE_STYLE_TOKENS.slate};white-space:nowrap;border-left:2px solid #E2E8F0;padding-left:12px;">
          <div style="font-weight:800;color:${HOUSE_STYLE_TOKENS.ink};">MyComputing · KS2</div>
          ${(params.metaRight ?? []).map((line) => `<div style="margin-top:2px;">${esc(line)}</div>`).join('')}
          <div style="margin-top:2px;">Printed: ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
        </div>
      </div>
    </div>
  `;
}

export function buildHouseStyleFooterHtml(extraRight?: string): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  return `
    <div class="hs-doc-footer" style="margin-top:20px;padding-top:8px;border-top:2px solid #E2E8F0;display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:9.5px;color:#64748B;">
      <span style="font-weight:700;color:#334155;">${esc(IP_COPYRIGHT.printFooter)}</span>
      <span>${esc(extraRight || HOUSE_STYLE_TOKENS.schoolName)}</span>
    </div>
  `;
}
