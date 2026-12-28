import { Award } from 'lucide-react';
import { useState } from 'react';
import type { CertificateProgressMetric } from '../../utils/houseStyleCertificatePdf';
import { IP_COPYRIGHT } from '../../utils/ipProtection';
import {
  LogicPrismLogo,
  SCHOOL_INFO,
  STRAND_PALETTE,
} from './SchoolBrandMark';

export interface CertificateSpec {
  recipientName: string;
  className: string;
  yearGroup: string;
  categoryLabel: string; // e.g., "Certificate of Achievement" or "Annual Computing Progress Certificate"
  awardTitle: string; // e.g., "Computing Star of the Week" or "Level 5: Logic Builder"
  citation: string;
  dateLabel: string;
  signedBy?: string;
  roleTitle?: string;
  metaLine?: string; // e.g., "650 XP · 7 Badges Unlocked"
  attainmentBand?: string;
  progressMetrics?: CertificateProgressMetric[];
  certificateRef?: string;
}

interface PrintableCertificateCardProps {
  spec: CertificateSpec;
  compactPreview?: boolean;
}

export function PrintableCertificateCard({
  spec,
  compactPreview = false,
}: PrintableCertificateCardProps) {
  const [sealFailed, setSealFailed] = useState(false);

  const formalHeading = spec.categoryLabel.toLowerCase().includes('certificate')
    ? spec.categoryLabel
    : 'Certificate of Achievement';

  const hasMetrics = Array.isArray(spec.progressMetrics) && spec.progressMetrics.length > 0;
  const signerName = spec.signedBy || SCHOOL_INFO.teacherName;
  const signerRole = spec.roleTitle || 'KS2 Computing Specialist';

  return (
    <article
      data-cert-recipient={spec.recipientName}
      data-cert-class={spec.className}
      data-cert-year={spec.yearGroup}
      data-cert-category={spec.categoryLabel}
      data-cert-title={spec.awardTitle}
      data-cert-citation={spec.citation}
      data-cert-date={spec.dateLabel}
      data-cert-signed-by={signerName}
      data-cert-role={signerRole}
      data-cert-meta={spec.metaLine || ''}
      data-cert-band={spec.attainmentBand || ''}
      data-cert-ref={spec.certificateRef || ''}
      data-cert-metrics={hasMetrics ? JSON.stringify(spec.progressMetrics) : ''}
      className={`print-certificate-page hs-doc-header hs-doc-footer relative overflow-hidden rounded-2xl border-2 border-strand-systems-deep/25 bg-canvas text-ink-primary shadow-sm ${
        compactPreview ? 'p-3 sm:p-4' : 'p-4 sm:p-6'
      }`}
    >
      {/* Pure White Formal Diploma Sheet with Deep Cobalt Navy Outer Frame */}
      <div className="relative overflow-hidden rounded-lg border-[3px] border-strand-systems-deep bg-white shadow-xs">
        {/* Full-Width Four-Strand Crown Ribbon */}
        <div className="grid grid-cols-4 h-2 w-full" aria-hidden="true">
          <span className="bg-strand-systems" />
          <span className="bg-strand-media" />
          <span className="bg-strand-programming" />
          <span className="bg-strand-data" />
        </div>

        {/* Double Formal Gold Inner Border Frame */}
        <div className={compactPreview ? 'p-3 sm:p-5' : 'p-4 sm:p-6'}>
          <div className="relative border-2 border-strand-data/85 p-1.5">
            <div className="relative border border-slate-300/80 bg-white px-5 py-6 sm:px-9 sm:py-7">
              {/* Four-Strand Formal Corner Ornaments */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1.5 left-1.5 h-5 w-5 border-t-[3px] border-l-[3px] border-strand-systems"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1.5 right-1.5 h-5 w-5 border-t-[3px] border-r-[3px] border-strand-media"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-1.5 left-1.5 h-5 w-5 border-b-[3px] border-l-[3px] border-strand-programming"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-1.5 bottom-1.5 h-5 w-5 border-r-[3px] border-b-[3px] border-strand-data"
              />

              {/* Top Register: MyComputing Emblem | Centred Official Crest | Cohort & Year */}
              <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-3">
                <div className="flex items-center justify-center gap-2.5 sm:justify-start min-w-0">
                  <LogicPrismLogo size="sm" />
                  <div className="min-w-0 text-left">
                    <span className="block font-display text-sm font-extrabold tracking-tight text-ink-primary">
                      {SCHOOL_INFO.platformName}
                    </span>
                    <span className="block font-mono text-xs font-bold tracking-wider text-ink-secondary uppercase">
                      Think · Code · Create
                    </span>
                  </div>
                </div>

                {/* Centred Official School Crest */}
                <div className="flex items-center justify-center gap-3">
                  <span className="hidden h-px flex-1 bg-strand-data/70 sm:block" aria-hidden="true" />
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center">
                    {!sealFailed ? (
                      <img
                        src={SCHOOL_INFO.schoolCrestUrl}
                        alt="Newton International School West Bay Official Crest"
                        onError={() => setSealFailed(true)}
                        className="h-full w-full object-contain drop-shadow-[0_2px_4px_rgba(17,24,39,0.12)]"
                      />
                    ) : (
                      <Award className="h-10 w-10 text-strand-data-deep" />
                    )}
                  </div>
                  <span className="hidden h-px flex-1 bg-strand-data/70 sm:block" aria-hidden="true" />
                </div>

                <div className="text-center sm:text-right">
                  <p className="font-mono text-xs font-bold tracking-wider text-strand-systems-deep uppercase tabular-nums">
                    {spec.yearGroup}
                    {spec.className ? ` · Class ${spec.className}` : ''}
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-medium text-ink-secondary">
                    {spec.certificateRef || 'Academic Year 2026–2027'}
                  </p>
                </div>
              </div>

              {/* Ceremonial School & Diploma Masthead */}
              <div className="mt-3 text-center">
                <p className="text-xs font-extrabold tracking-[0.16em] text-strand-systems-deep uppercase">
                  {SCHOOL_INFO.schoolName} · Doha, Qatar
                </p>
                <p className="mt-0.5 font-mono text-xs font-bold tracking-[0.14em] text-ink-secondary uppercase">
                  Key Stage 2 Computing Department
                </p>
                <h2
                  className="mt-2.5 text-2xl sm:text-3xl font-bold tracking-wide text-ink-primary uppercase"
                  style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                >
                  {formalHeading}
                </h2>
                <div className="mx-auto mt-2 flex max-w-xs items-center justify-center gap-2" aria-hidden="true">
                  <span className="h-[1.5px] flex-1 bg-strand-data" />
                  <span className="h-2 w-2 rotate-45 bg-strand-systems-deep" />
                  <span className="h-[1.5px] flex-1 bg-strand-data" />
                </div>
              </div>

              {/* Recipient Presentation Block */}
              <div className="mt-4 text-center space-y-2.5">
                <p
                  className="text-base italic text-ink-secondary"
                  style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                >
                  This certificate is proudly presented to
                </p>

                <div className="inline-block max-w-full border-b-2 border-strand-data px-4 pb-1">
                  <h3
                    className="text-3xl sm:text-4xl font-bold tracking-tight text-strand-systems-deep leading-tight break-words"
                    style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                  >
                    {spec.recipientName}
                  </h3>
                </div>

                <p className="text-xs font-extrabold tracking-wide text-strand-programming-deep">
                  {spec.yearGroup}
                  {spec.className ? ` · Class ${spec.className}` : ''}
                  {spec.attainmentBand ? ` · Attainment Band: ${spec.attainmentBand}` : ''}
                </p>

                <div className="pt-1">
                  <span className="inline-block rounded-lg border border-strand-systems/50 bg-strand-systems-tint px-4 py-1.5 font-display text-sm sm:text-base font-extrabold text-strand-systems-deep">
                    {spec.awardTitle}
                  </span>
                </div>

                <p
                  className="mx-auto max-w-2xl text-sm sm:text-[15px] leading-relaxed text-slate-800"
                  style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                >
                  {spec.citation}
                </p>
              </div>

              {/* Structured Honours Summary Table (Annual Progress) OR Four-Strand Curriculum Strip */}
              {hasMetrics && spec.progressMetrics ? (
                <div className="mx-auto mt-5 max-w-2xl overflow-hidden rounded-lg border border-blue-200">
                  <div
                    className="grid divide-x divide-blue-200 text-center"
                    style={{
                      gridTemplateColumns: `repeat(${Math.min(6, spec.progressMetrics.length)}, minmax(0, 1fr))`,
                    }}
                  >
                    {spec.progressMetrics.slice(0, 6).map((m) => {
                      const valCls =
                        m.accent === 'emerald'
                          ? 'text-strand-programming-deep'
                          : m.accent === 'marigold'
                            ? 'text-strand-data-deep'
                            : m.accent === 'vermilion'
                              ? 'text-strand-media-deep'
                              : m.accent === 'cobalt'
                                ? 'text-strand-systems-deep'
                                : 'text-ink-primary';
                      return (
                        <div key={m.label} className="min-w-0">
                          <div className="bg-strand-systems-tint px-2 py-1.5 text-xs font-extrabold text-strand-systems-deep border-b border-blue-200 truncate">
                            {m.label}
                          </div>
                          <div className={`bg-white px-2 py-2 font-mono text-sm font-black tabular-nums ${valCls}`}>
                            {m.value}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {spec.metaLine && (
                    <p className="text-center font-mono text-xs font-bold text-ink-secondary tabular-nums">
                      {spec.metaLine}
                    </p>
                  )}
                  <div className="mx-auto grid max-w-2xl grid-cols-2 gap-2 sm:grid-cols-4">
                    {Object.values(STRAND_PALETTE).map((strand) => (
                      <div
                        key={strand.name}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-canvas px-2.5 py-1.5 min-w-0"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-[3px] shrink-0"
                          style={{ backgroundColor: strand.hex }}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-bold text-ink-primary truncate">
                          {strand.name}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Ceremonial 3-Column Footer: Signature | Embossed Gold Seal | Date */}
              <div className="mt-6 grid grid-cols-1 items-center gap-5 border-t border-slate-200 pt-5 sm:grid-cols-3">
                <div className="text-center">
                  <p
                    className="text-2xl font-bold italic text-ink-primary leading-none"
                    style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                  >
                    {signerName}
                  </p>
                  <div className="mx-auto mt-1.5 h-px w-40 bg-strand-systems-deep/70" />
                  <p className="mt-1.5 text-xs font-extrabold text-ink-primary">{signerName}</p>
                  <p className="font-mono text-xs text-ink-secondary">{signerRole}</p>
                </div>

                {/* Official Gold Embossed Department Seal */}
                <div className="flex justify-center">
                  <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full border-[3px] border-strand-data bg-strand-data-tint p-1 text-center shadow-xs">
                    <div className="flex h-full w-full flex-col items-center justify-center rounded-full border border-strand-systems-deep/70 px-1.5">
                      <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-strand-data-deep leading-tight">
                        Official Seal
                      </span>
                      <span
                        className="mt-0.5 text-xs font-bold text-strand-systems-deep leading-tight"
                        style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                      >
                        NIS WEST BAY
                      </span>
                      <span className="text-[9px] font-extrabold text-strand-programming-deep uppercase tracking-wide leading-tight">
                        KS2 Computing
                      </span>
                      <span className="font-mono text-[9px] font-bold text-strand-data-deep leading-tight">
                        2026–2027
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-center">
                  <p
                    className="text-lg font-bold text-ink-primary leading-none tabular-nums"
                    style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                  >
                    {spec.dateLabel}
                  </p>
                  <div className="mx-auto mt-2 h-px w-40 bg-strand-systems-deep/70" />
                  <p className="mt-1.5 text-xs font-extrabold text-ink-primary">Date Awarded</p>
                  <p className="font-mono text-xs text-ink-secondary">Academic Year 2026–2027</p>
                </div>
              </div>

              {/* Archival Micro-Footer */}
              <p className="mt-4 text-center text-xs font-medium text-slate-500">
                {SCHOOL_INFO.schoolName} · mycomputing.ai.studio · {IP_COPYRIGHT.shortNotice}
              </p>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
