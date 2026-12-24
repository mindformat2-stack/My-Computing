import { HOUSE_STYLE_CRESTS, HOUSE_STYLE_LOGOS } from '../data/houseStyleAssets';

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
  royalNavy: '#1E3A8A',
  gold: '#C59B27',
  ink: '#111827',
  slate: '#475467',
  paper: '#F7F6F2',
  schoolName: 'Newton International School West Bay',
  department: 'Key Stage 2 Computing Department · Doha, Qatar',
  watermarkLabel: 'NIS WEST BAY · MYCOMPUTING',
} as const;

export const HOUSE_STYLE_STRAND_RGB = [
  [37, 84, 212], // Cobalt
  [224, 78, 50], // Vermilion
  [15, 139, 109], // Emerald
  [217, 138, 22], // Marigold
] as const;

function escapeBrandHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a subtle diagonal NIS West Bay House-Style watermark layer
 * positioned safely behind printed/PDF content so dark-ink legibility remains 100% crisp.
 */
export function buildHouseStyleWatermarkHtml(label?: string): string {
  const text = escapeBrandHtml(label || HOUSE_STYLE_TOKENS.watermarkLabel);
  return `
    <div class="hs-doc-watermark" aria-hidden="true" style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:0;overflow:hidden;">
      <div style="transform:rotate(-28deg);font-family:'Bricolage Grotesque','Plus Jakarta Sans',system-ui,sans-serif;font-size:44px;font-weight:900;letter-spacing:0.18em;color:rgba(30,58,138,0.055);white-space:nowrap;text-transform:uppercase;user-select:none;">
        ${text}
      </div>
    </div>
  `;
}

/**
 * Official NIS West Bay / MyComputing House-Style Document Header
 * featuring the 4-Strand Crown Bar, School Crest, MyComputing Emblem, and structured metadata block.
 */
export function buildHouseStyleHeaderHtml(params: {
  documentType: string;
  title: string;
  subtitle?: string;
  metaRight?: string[];
  accentColor?: string;
  showCrest?: boolean;
}): string {
  const accent = params.accentColor ?? HOUSE_STYLE_TOKENS.cobalt;
  const showCrest = params.showCrest !== false;

  return `
    <div class="hs-doc-header" style="position:relative;z-index:2;margin-bottom:16px;border:1.5px solid #CBD5E1;border-radius:10px;overflow:hidden;background:#FFFFFF;page-break-inside:avoid;">
      <div style="display:grid;grid-template-columns:repeat(4,1fr);height:5px;width:100%;">
        <div style="background:${HOUSE_STYLE_TOKENS.cobalt};"></div>
        <div style="background:${HOUSE_STYLE_TOKENS.vermilion};"></div>
        <div style="background:${HOUSE_STYLE_TOKENS.emerald};"></div>
        <div style="background:${HOUSE_STYLE_TOKENS.marigold};"></div>
      </div>
      <div style="padding:12px 16px;display:flex;justify-content:space-between;align-items:center;gap:14px;">
        <div style="display:flex;align-items:center;gap:12px;min-width:0;">
          ${
            showCrest
              ? `<div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                  <img src="${HOUSE_STYLE_CRESTS.nisWestBay}" alt="NIS West Bay Crest" style="width:42px;height:42px;object-fit:contain;border-radius:6px;border:1px solid #E2E8F0;background:#FFFFFF;padding:2px;" onerror="this.style.display='none'" />
                  <img src="${HOUSE_STYLE_LOGOS.emblem}" alt="MyComputing Emblem" style="width:30px;height:30px;object-fit:contain;" onerror="this.style.display='none'" />
                </div>`
              : ''
          }
          <div style="min-width:0;">
            <div style="font-size:9.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:${accent};">
              ${escapeBrandHtml(HOUSE_STYLE_TOKENS.schoolName)} · ${escapeBrandHtml(params.documentType)}
            </div>
            <h1 style="margin:3px 0 2px;font-size:18px;line-height:1.2;color:${HOUSE_STYLE_TOKENS.ink};font-weight:900;">
              ${escapeBrandHtml(params.title)}
            </h1>
            ${
              params.subtitle
                ? `<div style="font-size:11px;color:${HOUSE_STYLE_TOKENS.slate};font-weight:600;">${escapeBrandHtml(params.subtitle)}</div>`
                : ''
            }
          </div>
        </div>
        <div style="text-align:right;font-size:10px;color:${HOUSE_STYLE_TOKENS.slate};white-space:nowrap;border-left:2px solid #E2E8F0;padding-left:12px;flex-shrink:0;">
          <div style="font-weight:800;color:${HOUSE_STYLE_TOKENS.royalNavy};">MyComputing · KS2</div>
          <div style="font-size:9px;color:${HOUSE_STYLE_TOKENS.gold};font-weight:700;">THINK · CODE · CREATE</div>
          ${(params.metaRight ?? []).map((line) => `<div style="margin-top:2px;">${escapeBrandHtml(line)}</div>`).join('')}
          <div style="margin-top:2px;">Printed: ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
        </div>
      </div>
    </div>
  `;
}

export function buildHouseStyleFooterHtml(extraRight?: string): string {
  return `
    <div class="hs-doc-footer" style="position:relative;z-index:2;margin-top:18px;padding-top:8px;border-top:2px solid #E2E8F0;display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:9.5px;color:#64748B;">
      <span style="font-weight:700;color:#334155;">${escapeBrandHtml(IP_COPYRIGHT.printFooter)}</span>
      <span style="font-weight:700;color:${HOUSE_STYLE_TOKENS.royalNavy};">${escapeBrandHtml(extraRight || HOUSE_STYLE_TOKENS.schoolName)}</span>
    </div>
  `;
}
