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
 * Resolves a local /assets/... path to an absolute origin URL so standalone printouts,
 * downloaded HTML files, and Google Drive previews always display official crests & emblems.
 */
export function resolveBrandAssetUrl(path: string): string {
  if (/^https?:\/\//i.test(path) || path.startsWith('data:')) return path;
  const origin =
    typeof window !== 'undefined' && window.location?.origin && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://mycomputing.ai.studio';
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`;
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
  const crestUrl = resolveBrandAssetUrl(HOUSE_STYLE_CRESTS.nisWestBay);
  const logoUrl = resolveBrandAssetUrl(HOUSE_STYLE_LOGOS.emblem);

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
                  <img src="${crestUrl}" alt="NIS West Bay Crest" style="width:42px;height:42px;object-fit:contain;border-radius:6px;border:1px solid #E2E8F0;background:#FFFFFF;padding:2px;" onerror="this.style.display='none'" />
                  <img src="${logoUrl}" alt="MyComputing Emblem" style="width:30px;height:30px;object-fit:contain;" onerror="this.style.display='none'" />
                </div>`
              : ''
          }
          <div style="min-width:0;">
            <div style="font-size:9.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:${accent};">
              ${escapeBrandHtml(HOUSE_STYLE_TOKENS.schoolName)} · ${escapeBrandHtml(params.documentType)}
            </div>
            <h1 style="margin:3px 0 2px;font-family:'Bricolage Grotesque','Plus Jakarta Sans',system-ui,sans-serif;font-size:18px;line-height:1.2;color:${HOUSE_STYLE_TOKENS.ink};font-weight:900;">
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
    <div class="hs-doc-footer" style="position:relative;z-index:2;margin-top:18px;padding-top:8px;border-top:2px solid #E2E8F0;display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:9.5px;color:#64748B;page-break-inside:avoid;">
      <span style="font-weight:700;color:#334155;">${escapeBrandHtml(IP_COPYRIGHT.printFooter)}</span>
      <span style="font-weight:700;color:${HOUSE_STYLE_TOKENS.royalNavy};">${escapeBrandHtml(extraRight || HOUSE_STYLE_TOKENS.schoolName)}</span>
    </div>
  `;
}

/**
 * Generates a single-page A4 landscape House-Style Certificate HTML document matching
 * PrintableCertificateCard.tsx (4-strand crown bar, 4 corner brackets, dual NIS crest +
 * MyComputing emblem, Cormorant Garamond teacher signature, and IP copyright footer).
 * Tagged with hs-doc-header and hs-doc-footer so printHelper never adds duplicate headers.
 */
export function buildHouseStyleCertificateHtml(spec: {
  recipientName: string;
  className: string;
  yearGroup: string;
  categoryLabel: string;
  awardTitle: string;
  citation: string;
  dateLabel: string;
  signedBy: string;
  roleTitle?: string;
  metaLine?: string;
}): string {
  const crestUrl = resolveBrandAssetUrl(HOUSE_STYLE_CRESTS.nisWestBay);
  const logoUrl = resolveBrandAssetUrl(HOUSE_STYLE_LOGOS.emblem);

  return `
    <article class="print-certificate-page hs-doc-header hs-doc-footer" style="max-width:960px;margin:0 auto;border:2px solid #111827;border-radius:16px;overflow:hidden;background:#FFFFFF;color:#111827;font-family:'Plus Jakarta Sans',Arial,sans-serif;page-break-inside:avoid;">
      <div style="display:grid;grid-template-columns:repeat(4,1fr);height:10px;width:100%;">
        <div style="background:${HOUSE_STYLE_TOKENS.cobalt};"></div>
        <div style="background:${HOUSE_STYLE_TOKENS.vermilion};"></div>
        <div style="background:${HOUSE_STYLE_TOKENS.emerald};"></div>
        <div style="background:${HOUSE_STYLE_TOKENS.marigold};"></div>
      </div>
      <div style="padding:26px 32px;position:relative;background:#FFFFFF;">
        <div style="position:relative;border:1px solid rgba(17,24,39,0.16);border-radius:12px;padding:24px 28px;background:#FFFFFF;">
          <span style="position:absolute;top:8px;left:8px;width:22px;height:22px;border-top:3px solid ${HOUSE_STYLE_TOKENS.cobalt};border-left:3px solid ${HOUSE_STYLE_TOKENS.cobalt};"></span>
          <span style="position:absolute;top:8px;right:8px;width:22px;height:22px;border-top:3px solid ${HOUSE_STYLE_TOKENS.vermilion};border-right:3px solid ${HOUSE_STYLE_TOKENS.vermilion};"></span>
          <span style="position:absolute;bottom:8px;left:8px;width:22px;height:22px;border-bottom:3px solid ${HOUSE_STYLE_TOKENS.emerald};border-left:3px solid ${HOUSE_STYLE_TOKENS.emerald};"></span>
          <span style="position:absolute;bottom:8px;right:8px;width:22px;height:22px;border-bottom:3px solid ${HOUSE_STYLE_TOKENS.marigold};border-right:3px solid ${HOUSE_STYLE_TOKENS.marigold};"></span>

          <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;border-bottom:1.5px solid rgba(17,24,39,0.12);padding-bottom:14px;">
            <div style="display:flex;align-items:center;gap:12px;">
              <img src="${logoUrl}" alt="MyComputing Logo" style="width:52px;height:52px;object-fit:contain;" />
              <div>
                <div style="display:flex;align-items:baseline;gap:8px;">
                  <span style="font-family:'Bricolage Grotesque',sans-serif;font-size:18px;font-weight:800;color:#111827;">MyComputing</span>
                  <span style="font-family:'IBM Plex Mono',monospace;font-size:10.5px;font-weight:700;color:#475467;">THINK · CODE · CREATE</span>
                </div>
                <div style="font-size:12.5px;font-weight:700;color:#111827;margin-top:2px;">${escapeBrandHtml(HOUSE_STYLE_TOKENS.schoolName)}</div>
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-family:'IBM Plex Mono',monospace;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:${HOUSE_STYLE_TOKENS.cobalt};">${escapeBrandHtml(spec.categoryLabel)}</div>
              <div style="font-family:'IBM Plex Mono',monospace;font-size:11px;color:#475467;margin-top:2px;">${escapeBrandHtml(spec.yearGroup)} · Class ${escapeBrandHtml(spec.className)}</div>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 164px;gap:24px;align-items:center;margin-top:22px;">
            <div>
              <div style="font-family:'IBM Plex Mono',monospace;font-size:10.5px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#475467;">Certificate of Computing Achievement</div>
              <div style="font-size:13px;color:#475467;margin-top:6px;">This certificate is proudly presented to</div>
              <h1 style="font-family:'Bricolage Grotesque',sans-serif;font-size:34px;font-weight:900;color:#111827;margin:8px 0 10px;line-height:1.12;">${escapeBrandHtml(spec.recipientName)}</h1>
              <div style="display:inline-block;border-top:3px solid ${HOUSE_STYLE_TOKENS.cobalt};border-bottom:1px solid rgba(17,24,39,0.2);padding:6px 0;margin-bottom:12px;">
                <span style="font-family:'Bricolage Grotesque',sans-serif;font-size:20px;font-weight:800;color:${HOUSE_STYLE_TOKENS.cobalt};">${escapeBrandHtml(spec.awardTitle)}</span>
              </div>
              <div style="background:#F7F6F2;border:1px solid rgba(17,24,39,0.12);border-left:4px solid ${HOUSE_STYLE_TOKENS.emerald};border-radius:10px;padding:12px 14px;font-size:13px;line-height:1.55;color:#111827;">
                <div>${escapeBrandHtml(spec.citation)}</div>
                ${spec.metaLine ? `<div style="margin-top:6px;font-family:'IBM Plex Mono',monospace;font-size:11px;font-weight:700;color:#475467;">${escapeBrandHtml(spec.metaLine)}</div>` : ''}
              </div>
            </div>
            <div style="border:2px solid ${HOUSE_STYLE_TOKENS.marigold};border-radius:14px;background:#F7F6F2;padding:14px;text-align:center;">
              <img src="${crestUrl}" alt="NIS West Bay Official Crest" style="width:108px;height:108px;object-fit:contain;margin:0 auto;display:block;" />
              <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:3px;width:92px;margin:10px auto 6px;height:3px;">
                <span style="background:${HOUSE_STYLE_TOKENS.cobalt};border-radius:99px;"></span>
                <span style="background:${HOUSE_STYLE_TOKENS.vermilion};border-radius:99px;"></span>
                <span style="background:${HOUSE_STYLE_TOKENS.emerald};border-radius:99px;"></span>
                <span style="background:${HOUSE_STYLE_TOKENS.marigold};border-radius:99px;"></span>
              </div>
              <div style="font-family:'IBM Plex Mono',monospace;font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:#475467;">Official School Seal</div>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:18px;">
            ${[
              ['Computing Systems', HOUSE_STYLE_TOKENS.cobalt],
              ['Creating Media', HOUSE_STYLE_TOKENS.vermilion],
              ['Programming', HOUSE_STYLE_TOKENS.emerald],
              ['Data & Information', HOUSE_STYLE_TOKENS.marigold],
            ]
              .map(
                ([label, color]) => `
                  <div style="display:flex;align-items:center;gap:6px;background:#F7F6F2;border:1px solid rgba(17,24,39,0.1);border-radius:8px;padding:6px 9px;font-size:10px;font-weight:700;color:#111827;">
                    <span style="width:9px;height:9px;border-radius:2px;background:${color};flex-shrink:0;"></span>
                    <span>${label}</span>
                  </div>
                `
              )
              .join('')}
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px;align-items:end;border-top:1px solid rgba(17,24,39,0.14);margin-top:18px;padding-top:12px;font-size:11px;">
            <div>
              <div style="font-family:'Cormorant Garamond',Georgia,serif;font-style:italic;font-size:18px;font-weight:700;color:#111827;">${escapeBrandHtml(spec.signedBy)}</div>
              <div style="color:#475467;font-weight:600;">${escapeBrandHtml(spec.roleTitle || 'Computing Teacher')}</div>
            </div>
            <div style="text-align:center;color:#475467;">
              <div style="font-weight:800;color:#111827;">${escapeBrandHtml(HOUSE_STYLE_TOKENS.schoolName)}</div>
              <div style="font-family:'IBM Plex Mono',monospace;font-size:9.5px;margin-top:2px;">mycomputing.ai.studio · 2026–2027</div>
            </div>
            <div style="text-align:right;">
              <div style="font-family:'IBM Plex Mono',monospace;font-weight:800;color:#111827;">${escapeBrandHtml(spec.dateLabel)}</div>
              <div style="height:1px;width:120px;background:rgba(17,24,39,0.28);margin:4px 0 3px auto;"></div>
              <div style="color:#475467;font-size:10px;">Date Awarded</div>
            </div>
          </div>

          <div style="margin-top:12px;text-align:center;font-size:8.5px;color:#64748B;font-weight:600;">
            ${escapeBrandHtml(IP_COPYRIGHT.printFooter)}
          </div>
        </div>
      </div>
    </article>
  `;
}
