import { HOUSE_BRAND, HOUSE_STRANDS } from '../config/houseStyleTheme';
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
  cobalt: HOUSE_STRANDS.systems.hex,
  vermilion: HOUSE_STRANDS.media.hex,
  emerald: HOUSE_STRANDS.programming.hex,
  marigold: HOUSE_STRANDS.data.hex,
  royalNavy: HOUSE_BRAND.royalBlue,
  deepNavy: HOUSE_BRAND.deepNavy,
  gold: HOUSE_BRAND.warmGold,
  ink: HOUSE_BRAND.inkPrimary,
  slate: HOUSE_BRAND.inkSecondary,
  paper: HOUSE_BRAND.canvasPaper,
  schoolName: HOUSE_BRAND.schoolName,
  department: HOUSE_BRAND.department,
  watermarkLabel: HOUSE_BRAND.watermarkLabel,
} as const;

export const HOUSE_STYLE_STRAND_RGB = [
  HOUSE_STRANDS.systems.rgb,
  HOUSE_STRANDS.media.rgb,
  HOUSE_STRANDS.programming.rgb,
  HOUSE_STRANDS.data.rgb,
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
 * Generates a single-page A4 landscape formal House-Style Certificate HTML document matching
 * PrintableCertificateCard.tsx & houseStyleCertificatePdf.ts (double Cobalt/Gold border,
 * 4-strand crown ribbon, centred NIS West Bay crest, MyComputing emblem, Cormorant Garamond
 * formal serif typography, optional honours metrics table, official gold seal, and IP footer).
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
  attainmentBand?: string;
  certificateRef?: string;
  progressMetrics?: Array<{
    label: string;
    value: string;
    accent?: 'cobalt' | 'emerald' | 'marigold' | 'vermilion';
  }>;
}): string {
  const crestUrl = resolveBrandAssetUrl(HOUSE_STYLE_CRESTS.nisWestBay);
  const logoUrl = resolveBrandAssetUrl(HOUSE_STYLE_LOGOS.emblem);
  const roleTitle = spec.roleTitle || 'KS2 Computing Specialist';
  const formalHeading = spec.categoryLabel.toLowerCase().includes('certificate')
    ? spec.categoryLabel
    : 'Certificate of Achievement';
  const hasMetrics = Array.isArray(spec.progressMetrics) && spec.progressMetrics.length > 0;
  const metricsAttr = hasMetrics ? escapeBrandHtml(JSON.stringify(spec.progressMetrics)) : '';

  const metricsHtml =
    hasMetrics && spec.progressMetrics
      ? `
        <table class="hs-cert-table" style="width:100%;max-width:740px;margin:12px auto 0;border-collapse:collapse;border:1px solid #BFCFEE;font-size:11.5px;">
          <thead>
            <tr style="background:#EEF3FF;">
              ${spec.progressMetrics
                .slice(0, 6)
                .map(
                  (m) =>
                    `<th style="padding:6px 8px;border:1px solid #BFCFEE;background:#EEF3FF;color:#1A3DA0;font-weight:800;text-align:center;">${escapeBrandHtml(m.label)}</th>`
                )
                .join('')}
            </tr>
          </thead>
          <tbody>
            <tr>
              ${spec.progressMetrics
                .slice(0, 6)
                .map((m) => {
                  const color =
                    m.accent === 'emerald'
                      ? '#0B6650'
                      : m.accent === 'marigold'
                        ? '#9A5D0A'
                        : m.accent === 'vermilion'
                          ? '#B2361F'
                          : m.accent === 'cobalt'
                            ? '#1A3DA0'
                            : '#111827';
                  return `<td style="padding:7px 8px;border:1px solid #BFCFEE;text-align:center;font-family:'IBM Plex Mono',monospace;font-size:13.5px;font-weight:800;color:${color};background:#FFFFFF;">${escapeBrandHtml(m.value)}</td>`;
                })
                .join('')}
            </tr>
          </tbody>
        </table>
      `
      : `
        ${
          spec.metaLine
            ? `<div style="margin-top:8px;text-align:center;font-family:'IBM Plex Mono',monospace;font-size:10.5px;font-weight:700;color:#475467;">${escapeBrandHtml(spec.metaLine)}</div>`
            : ''
        }
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;max-width:740px;margin:11px auto 0;">
          ${[
            ['Systems & Networks', HOUSE_STYLE_TOKENS.cobalt],
            ['Creating Media', HOUSE_STYLE_TOKENS.vermilion],
            ['Programming', HOUSE_STYLE_TOKENS.emerald],
            ['Data & Information', HOUSE_STYLE_TOKENS.marigold],
          ]
            .map(
              ([label, color]) => `
                <div style="display:flex;align-items:center;gap:6px;background:#F7F6F2;border:1px solid rgba(17,24,39,0.1);border-radius:7px;padding:5px 8px;font-size:10px;font-weight:700;color:#111827;">
                  <span style="width:9px;height:9px;border-radius:2px;background:${color};flex-shrink:0;"></span>
                  <span>${label}</span>
                </div>
              `
            )
            .join('')}
        </div>
      `;

  return `
    <article
      class="print-certificate-page hs-doc-header hs-doc-footer"
      data-cert-recipient="${escapeBrandHtml(spec.recipientName)}"
      data-cert-class="${escapeBrandHtml(spec.className)}"
      data-cert-year="${escapeBrandHtml(spec.yearGroup)}"
      data-cert-category="${escapeBrandHtml(spec.categoryLabel)}"
      data-cert-title="${escapeBrandHtml(spec.awardTitle)}"
      data-cert-citation="${escapeBrandHtml(spec.citation)}"
      data-cert-date="${escapeBrandHtml(spec.dateLabel)}"
      data-cert-signed-by="${escapeBrandHtml(spec.signedBy)}"
      data-cert-role="${escapeBrandHtml(roleTitle)}"
      data-cert-meta="${escapeBrandHtml(spec.metaLine || '')}"
      data-cert-band="${escapeBrandHtml(spec.attainmentBand || '')}"
      data-cert-ref="${escapeBrandHtml(spec.certificateRef || '')}"
      data-cert-metrics="${metricsAttr}"
      style="max-width:1010px;margin:0 auto;padding:12px;background:#F7F6F2;border:1.5px solid rgba(26,61,160,0.25);border-radius:12px;color:#111827;font-family:'Plus Jakarta Sans',Arial,sans-serif;page-break-inside:avoid;break-inside:avoid;"
    >
      <div style="border:3px solid #1A3DA0;border-radius:8px;overflow:hidden;background:#FFFFFF;">
        <div style="display:grid;grid-template-columns:repeat(4,1fr);height:7px;width:100%;">
          <div style="background:${HOUSE_STYLE_TOKENS.cobalt};"></div>
          <div style="background:${HOUSE_STYLE_TOKENS.vermilion};"></div>
          <div style="background:${HOUSE_STYLE_TOKENS.emerald};"></div>
          <div style="background:${HOUSE_STYLE_TOKENS.marigold};"></div>
        </div>
        <div style="padding:12px 16px;background:#FFFFFF;">
          <div style="border:2px solid ${HOUSE_STYLE_TOKENS.marigold};padding:5px;">
            <div style="position:relative;border:1px solid #CBD5E1;padding:16px 24px;background:#FFFFFF;">
              <span style="position:absolute;top:5px;left:5px;width:18px;height:18px;border-top:3px solid ${HOUSE_STYLE_TOKENS.cobalt};border-left:3px solid ${HOUSE_STYLE_TOKENS.cobalt};"></span>
              <span style="position:absolute;top:5px;right:5px;width:18px;height:18px;border-top:3px solid ${HOUSE_STYLE_TOKENS.vermilion};border-right:3px solid ${HOUSE_STYLE_TOKENS.vermilion};"></span>
              <span style="position:absolute;bottom:5px;left:5px;width:18px;height:18px;border-bottom:3px solid ${HOUSE_STYLE_TOKENS.emerald};border-left:3px solid ${HOUSE_STYLE_TOKENS.emerald};"></span>
              <span style="position:absolute;bottom:5px;right:5px;width:18px;height:18px;border-bottom:3px solid ${HOUSE_STYLE_TOKENS.marigold};border-right:3px solid ${HOUSE_STYLE_TOKENS.marigold};"></span>

              <div style="display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;">
                <div style="display:flex;align-items:center;gap:9px;">
                  <img src="${logoUrl}" alt="MyComputing Emblem" style="width:36px;height:36px;object-fit:contain;" />
                  <div>
                    <div style="font-family:'Bricolage Grotesque',sans-serif;font-size:14px;font-weight:800;color:#111827;">MyComputing</div>
                    <div style="font-family:'IBM Plex Mono',monospace;font-size:8.5px;font-weight:700;color:#475467;">THINK · CODE · CREATE</div>
                  </div>
                </div>
                <div style="text-align:center;">
                  <img src="${crestUrl}" alt="NIS West Bay Official Crest" style="width:56px;height:56px;object-fit:contain;margin:0 auto;display:block;" />
                </div>
                <div style="text-align:right;">
                  <div style="font-family:'IBM Plex Mono',monospace;font-size:10.5px;font-weight:800;text-transform:uppercase;color:#1A3DA0;">${escapeBrandHtml(spec.yearGroup)}${spec.className ? ` · Class ${escapeBrandHtml(spec.className)}` : ''}</div>
                  <div style="font-family:'IBM Plex Mono',monospace;font-size:9.5px;color:#475467;margin-top:2px;">${escapeBrandHtml(spec.certificateRef || 'Academic Year 2026–2027')}</div>
                </div>
              </div>

              <div style="text-align:center;margin-top:8px;">
                <div style="font-size:10.5px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:#1A3DA0;">${escapeBrandHtml(HOUSE_STYLE_TOKENS.schoolName)} · Doha, Qatar</div>
                <div style="font-family:'IBM Plex Mono',monospace;font-size:9.5px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#475467;margin-top:2px;">Key Stage 2 Computing Department</div>
                <h1 style="font-family:'Cormorant Garamond',Georgia,serif;font-size:29px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#111827;margin:7px 0 5px;line-height:1.12;">${escapeBrandHtml(formalHeading)}</h1>
                <div style="height:2px;width:200px;background:${HOUSE_STYLE_TOKENS.marigold};margin:0 auto;"></div>
              </div>

              <div style="text-align:center;margin-top:11px;">
                <div style="font-family:'Cormorant Garamond',Georgia,serif;font-style:italic;font-size:15px;color:#475467;">This certificate is proudly presented to</div>
                <div style="display:inline-block;border-bottom:2px solid ${HOUSE_STYLE_TOKENS.marigold};padding:0 16px 3px;margin:4px 0 6px;">
                  <div style="font-family:'Cormorant Garamond',Georgia,serif;font-size:34px;font-weight:700;color:#1A3DA0;line-height:1.1;">${escapeBrandHtml(spec.recipientName)}</div>
                </div>
                <div style="font-size:11.5px;font-weight:800;color:#0B6650;">
                  ${escapeBrandHtml(spec.yearGroup)}${spec.className ? ` · Class ${escapeBrandHtml(spec.className)}` : ''}${spec.attainmentBand ? ` · Attainment Band: ${escapeBrandHtml(spec.attainmentBand)}` : ''}
                </div>
                <div style="margin-top:8px;">
                  <span style="display:inline-block;background:#EEF3FF;border:1px solid #2554D4;border-radius:8px;padding:5px 16px;font-family:'Bricolage Grotesque',sans-serif;font-size:15px;font-weight:800;color:#1A3DA0;">${escapeBrandHtml(spec.awardTitle)}</span>
                </div>
                <p style="max-width:720px;margin:9px auto 0;font-family:'Cormorant Garamond',Georgia,serif;font-size:15px;line-height:1.4;color:#1E293B;">${escapeBrandHtml(spec.citation)}</p>
              </div>

              ${metricsHtml}

              <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:16px;align-items:center;border-top:1px solid #CBD5E1;margin-top:14px;padding-top:12px;font-size:10.5px;">
                <div style="text-align:center;">
                  <div style="font-family:'Cormorant Garamond',Georgia,serif;font-style:italic;font-size:22px;font-weight:700;color:#111827;line-height:1;">${escapeBrandHtml(spec.signedBy)}</div>
                  <div style="height:1px;width:160px;background:#1A3DA0;margin:5px auto 4px;"></div>
                  <div style="font-weight:800;color:#111827;">${escapeBrandHtml(spec.signedBy)}</div>
                  <div style="font-family:'IBM Plex Mono',monospace;font-size:9.5px;color:#475467;">${escapeBrandHtml(roleTitle)}</div>
                </div>

                <div style="width:76px;height:76px;border-radius:999px;border:3px solid ${HOUSE_STYLE_TOKENS.marigold};background:#FFF8EB;padding:3px;display:flex;align-items:center;justify-content:center;text-align:center;">
                  <div style="width:100%;height:100%;border-radius:999px;border:1px solid #1A3DA0;display:flex;flex-direction:column;align-items:center;justify-content:center;">
                    <span style="font-family:'IBM Plex Mono',monospace;font-size:6.5px;font-weight:700;color:#9A5D0A;text-transform:uppercase;">Official Seal</span>
                    <span style="font-family:'Cormorant Garamond',Georgia,serif;font-size:9.5px;font-weight:700;color:#1A3DA0;line-height:1.1;margin-top:1px;">NIS WEST BAY</span>
                    <span style="font-size:6.5px;font-weight:800;color:#0B6650;text-transform:uppercase;">KS2 Computing</span>
                    <span style="font-family:'IBM Plex Mono',monospace;font-size:6.5px;font-weight:700;color:#9A5D0A;">2026–2027</span>
                  </div>
                </div>

                <div style="text-align:center;">
                  <div style="font-family:'Cormorant Garamond',Georgia,serif;font-size:17px;font-weight:700;color:#111827;line-height:1;">${escapeBrandHtml(spec.dateLabel)}</div>
                  <div style="height:1px;width:160px;background:#1A3DA0;margin:6px auto 4px;"></div>
                  <div style="font-weight:800;color:#111827;">Date Awarded</div>
                  <div style="font-family:'IBM Plex Mono',monospace;font-size:9.5px;color:#475467;">Academic Year 2026–2027</div>
                </div>
              </div>

              <div style="margin-top:10px;text-align:center;font-size:8.5px;color:#64748B;font-weight:600;">
                ${escapeBrandHtml(IP_COPYRIGHT.printFooter)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  `;
}

/**
 * Canonical NIS West Bay / MyComputing House-Style Print CSS System.
 * Uses low-specificity `:where(.print-container)` semantic defaults so every printout,
 * downloaded HTML file, Drive archive, and Word export renders cleanly with Royal Navy
 * repeating table headers, crisp zebra rows, Bauhaus tokens, and A4 pagination — while
 * allowing custom uploaded school exam templates to override individual rules freely.
 */
export function buildHouseStylePrintCss(options?: { landscape?: boolean }): string {
  const orientation = options?.landscape ? 'A4 landscape' : 'A4 portrait';
  return `
    @page {
      size: ${orientation};
      margin: 12mm;
    }

    :root {
      color-scheme: only light !important;
      --studio-canvas: #ffffff !important;
      --studio-surface: #ffffff !important;
      --ink-primary: #0f172a !important;
      --ink-secondary: #475569 !important;
      --hs-navy: ${HOUSE_STYLE_TOKENS.royalNavy};
      --hs-royal: ${HOUSE_STYLE_TOKENS.cobalt};
      --hs-coral: ${HOUSE_STYLE_TOKENS.vermilion};
      --hs-gold: ${HOUSE_STYLE_TOKENS.marigold};
      --hs-emerald: ${HOUSE_STYLE_TOKENS.emerald};
      --hs-ink: #0f172a;
      --hs-muted: #475569;
      --hs-border: #cbd5e1;
      --hs-tint: #f8fafc;
    }

    html,
    body {
      color-scheme: only light !important;
      forced-color-adjust: none !important;
      margin: 0;
      padding: 0;
      background: #ffffff !important;
      background-color: #ffffff !important;
      color: #0f172a !important;
      font-family: 'Plus Jakarta Sans', 'Noto Sans Arabic', system-ui, -apple-system, 'Segoe UI', sans-serif;
      font-size: 9.75pt;
      line-height: 1.48;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    *, *::before, *::after {
      box-sizing: border-box;
      color-scheme: only light !important;
      forced-color-adjust: none !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    tr,
    .hs-keep-together {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    :where(.print-container) h1,
    :where(.print-container) h2,
    :where(.print-container) h3,
    :where(.print-container) h4 {
      font-family: 'Bricolage Grotesque', 'Plus Jakarta Sans', 'Noto Sans Arabic', system-ui, sans-serif;
      color: #0f172a;
      break-after: avoid;
      page-break-after: avoid;
      margin-top: 12px;
      margin-bottom: 6px;
      line-height: 1.25;
    }
    :where(.print-container) h1 { font-size: 16pt; font-weight: 800; }
    :where(.print-container) h2 {
      font-size: 12pt;
      font-weight: 800;
      color: ${HOUSE_STYLE_TOKENS.royalNavy};
      border-bottom: 1.5px solid #e2e8f0;
      padding-bottom: 3px;
    }
    :where(.print-container) h3 { font-size: 10.5pt; font-weight: 700; color: #1e293b; }
    :where(.print-container) p { margin: 0 0 7px; orphans: 3; widows: 3; }
    :where(.print-container) ul,
    :where(.print-container) ol { margin: 4px 0 8px; padding-left: 18px; }
    :where(.print-container) li { margin-bottom: 3px; break-inside: avoid; page-break-inside: avoid; }
    :where(.print-container) code {
      font-family: 'IBM Plex Mono', ui-monospace, monospace;
      font-size: 8.75pt;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 1px 4px;
      color: #0f172a;
    }

    :where(.print-container) table {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 12px;
      font-size: 9pt;
    }
    :where(.print-container) thead {
      display: table-header-group;
    }
    :where(.print-container) thead th {
      background: ${HOUSE_STYLE_TOKENS.royalNavy};
      color: #ffffff;
      font-weight: 800;
      text-align: left;
      border: 1px solid ${HOUSE_STYLE_TOKENS.royalNavy};
      padding: 6px 8px;
      font-size: 8.5pt;
      letter-spacing: 0.02em;
    }
    :where(.print-container) tbody td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      vertical-align: top;
      color: #0f172a;
    }
    :where(.print-container) tbody tr:nth-child(even) td {
      background: #f8fafc;
    }
    :where(.print-container) tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    :where(.print-container) hr {
      border: none;
      border-top: 1px solid #e2e8f0;
      margin: 12px 0;
    }

    /* Reusable House-Style Print Layout Primitives */
    .hs-meta-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 10px 16px;
      padding: 8px 12px;
      margin: 0 0 12px;
      border: 1px solid #cbd5e1;
      border-left: 4px solid ${HOUSE_STYLE_TOKENS.cobalt};
      border-radius: 6px;
      background: #f8fafc;
      font-size: 9pt;
      color: #1e293b;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .hs-kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
      margin: 8px 0 12px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .hs-kpi-card {
      border: 1px solid #cbd5e1;
      border-top: 3px solid ${HOUSE_STYLE_TOKENS.cobalt};
      border-radius: 6px;
      padding: 8px 10px;
      background: #ffffff;
    }
    .hs-kpi-label {
      font-size: 7.5pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #475569;
    }
    .hs-kpi-value {
      font-family: 'IBM Plex Mono', monospace;
      font-size: 14pt;
      font-weight: 700;
      color: #0f172a;
      margin-top: 2px;
    }
    .hs-section {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 10px 12px;
      margin: 0 0 10px;
      background: #ffffff;
    }
    .hs-callout {
      border: 1px solid #cbd5e1;
      border-left: 4px solid ${HOUSE_STYLE_TOKENS.cobalt};
      border-radius: 6px;
      padding: 8px 12px;
      background: #eef3ff;
      color: #1e3a8a;
      font-size: 9pt;
      margin: 8px 0;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .hs-callout-green { border-left-color: ${HOUSE_STYLE_TOKENS.emerald}; background: #ecfbf6; color: #0b6650; }
    .hs-callout-amber { border-left-color: ${HOUSE_STYLE_TOKENS.marigold}; background: #fff8eb; color: #9a5d0a; }
    .hs-callout-red { border-left-color: ${HOUSE_STYLE_TOKENS.vermilion}; background: #fff1ee; color: #b2361f; }
    .hs-badge {
      display: inline-block;
      border-radius: 999px;
      padding: 2px 7px;
      font-size: 7.5pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      border: 1px solid #cbd5e1;
      background: #f1f5f9;
      color: #0f172a;
    }
    .hs-sig-row {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 24px;
      margin-top: 18px;
      padding-top: 10px;
      border-top: 1px dashed #cbd5e1;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .hs-page-break {
      page-break-before: always;
      break-before: page;
    }

    /* Preserve the clean 3-column A4 Class Code Card layout */
    .print-code-grid {
      display: grid !important;
      grid-template-columns: repeat(3, 1fr) !important;
      gap: 5mm !important;
    }
    .print-code-card {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
      border: 1.5px dashed #334155 !important;
      border-radius: 6px !important;
      padding: 5mm !important;
      background: #ffffff !important;
    }

    /* Standalone print cards (Cover Lesson Packs, SEND adjustments, seating & handover sheets) */
    .print-card {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 10px 12px;
      margin-bottom: 10px;
      background: #ffffff;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .print-card h2,
    .print-card h3 {
      break-after: avoid;
      page-break-after: avoid;
    }
  `;
}

