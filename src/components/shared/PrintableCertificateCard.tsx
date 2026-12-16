import { Award } from 'lucide-react';
import { useState } from 'react';
import {
  EducatorAttribution,
  FourStrandBar,
  LogicPrismLogo,
  SCHOOL_INFO,
  STRAND_PALETTE,
} from './SchoolBrandMark';

export interface CertificateSpec {
  recipientName: string;
  className: string;
  yearGroup: string;
  categoryLabel: string; // e.g., "Computing Excellence Award"
  awardTitle: string; // e.g., "Computing Star of the Week" or "Level 5: Logic Builder"
  citation: string;
  dateLabel: string;
  signedBy?: string;
  metaLine?: string; // e.g., "650 XP · 7 Badges Unlocked"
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

  return (
    <article
      data-cert-recipient={spec.recipientName}
      data-cert-class={spec.className}
      data-cert-year={spec.yearGroup}
      data-cert-category={spec.categoryLabel}
      data-cert-title={spec.awardTitle}
      data-cert-citation={spec.citation}
      data-cert-date={spec.dateLabel}
      data-cert-signed-by={spec.signedBy || SCHOOL_INFO.teacherName}
      data-cert-meta={spec.metaLine || ''}
      className={`print-certificate-page relative overflow-hidden rounded-2xl border-2 border-[#111827]/20 bg-[#F7F6F2] text-[#111827] shadow-sm ${
        compactPreview ? 'p-3 sm:p-4' : 'p-4 sm:p-6'
      }`}
    >
      {/* Pure White Main Certificate Sheet */}
      <div className="relative overflow-hidden rounded-xl border-2 border-[#111827]/85 bg-white shadow-xs">
        {/* Full-Width Four-Strand Crown Bar */}
        <div className="grid grid-cols-4 h-2.5 w-full" aria-hidden="true">
          <span className="bg-[#2554D4]" />
          <span className="bg-[#E04E32]" />
          <span className="bg-[#0F8B6D]" />
          <span className="bg-[#D98A16]" />
        </div>

        {/* Inner Swiss-Bauhaus Academic Frame */}
        <div className={compactPreview ? 'p-4 sm:p-6' : 'p-5 sm:p-8'}>
          <div className="relative rounded-xl border border-[#111827]/15 bg-white p-5 sm:p-7">
            {/* 4 Thick House-Style Geometric Corner Brackets */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 left-2 h-5 w-5 border-t-[3px] border-l-[3px] border-[#2554D4]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 right-2 h-5 w-5 border-t-[3px] border-r-[3px] border-[#E04E32]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 left-2 h-5 w-5 border-b-[3px] border-l-[3px] border-[#0F8B6D]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-2 bottom-2 h-5 w-5 border-r-[3px] border-b-[3px] border-[#D98A16]"
            />

            {/* Header Row: Logic Prism + School Brand + Award Category */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#111827]/12 pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <LogicPrismLogo size="md" />
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[#111827]">
                      {SCHOOL_INFO.platformName}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#475467]">
                      {SCHOOL_INFO.tagline}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs sm:text-[13px] font-bold text-[#111827] whitespace-nowrap">
                    {SCHOOL_INFO.schoolName}
                  </p>
                </div>
              </div>

              <div className="text-right">
                <p className="font-mono text-[11px] font-bold tracking-wider text-[#2554D4] uppercase">
                  {spec.categoryLabel}
                </p>
                <p className="mt-0.5 font-mono text-xs font-medium text-[#475467] tabular-nums">
                  {spec.yearGroup} · Class {spec.className}
                </p>
              </div>
            </div>

            {/* Main Body + Official Crest Medallion */}
            <div className="mt-6 grid grid-cols-1 items-center gap-6 sm:grid-cols-[1fr_auto]">
              <div className="space-y-3 text-center sm:text-left min-w-0">
                <p className="font-mono text-[11px] font-bold tracking-[0.14em] text-[#475467] uppercase">
                  Certificate of Computing Achievement
                </p>
                <p className="text-sm font-medium text-[#475467]">
                  This certificate is proudly presented to
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#111827] leading-tight">
                  {spec.recipientName}
                </h2>
                <div className="inline-block border-t-[3px] border-b border-t-[#2554D4] border-b-[#111827]/20 py-2">
                  <p className="font-display text-lg sm:text-xl font-extrabold text-[#2554D4]">
                    {spec.awardTitle}
                  </p>
                </div>

                {/* Warm Drafting Paper Citation Box */}
                <div className="rounded-xl border border-[#111827]/12 border-l-4 border-l-[#0F8B6D] bg-[#F7F6F2] px-4 py-3 text-left space-y-1.5">
                  <p className="text-sm leading-relaxed text-[#111827]">{spec.citation}</p>
                  {spec.metaLine && (
                    <p className="font-mono text-[11px] font-semibold text-[#475467] tabular-nums">
                      {spec.metaLine}
                    </p>
                  )}
                </div>
              </div>

              {/* Official NIS West Bay Transparent Crest Medallion */}
              <div className="mx-auto flex flex-col items-center justify-center rounded-2xl border-2 border-[#D98A16]/70 bg-[#F7F6F2] p-3.5 sm:mx-0 w-40 shrink-0">
                <div className="flex h-28 w-28 items-center justify-center bg-transparent p-1">
                  {!sealFailed ? (
                    <img
                      src={SCHOOL_INFO.schoolCrestUrl}
                      alt="Newton International School West Bay Official Crest"
                      onError={() => setSealFailed(true)}
                      className="h-full w-full object-contain drop-shadow-[0_2px_4px_rgba(17,24,39,0.12)]"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-[#111827]">
                      <Award className="h-10 w-10 text-[#D98A16]" />
                      <span className="mt-1 font-mono text-[10px] font-bold uppercase">NIS Crest</span>
                    </div>
                  )}
                </div>
                <FourStrandBar className="mt-2.5 w-24" heightClass="h-[2.5px]" />
                <span className="mt-1.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#475467]">
                  Official School Seal
                </span>
              </div>
            </div>

            {/* Four-Strand Mini Spectrum Graphic Strip */}
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Object.values(STRAND_PALETTE).map((strand) => (
                <div
                  key={strand.name}
                  className="flex items-center gap-2 rounded-lg border border-[#111827]/10 bg-[#F7F6F2] px-2.5 py-1.5 min-w-0"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-[3px] shrink-0"
                    style={{ backgroundColor: strand.hex }}
                    aria-hidden="true"
                  />
                  <span className="text-[10.5px] font-bold text-[#111827] truncate">
                    {strand.name}
                  </span>
                </div>
              ))}
            </div>

            {/* Institutional Footer Signature Row */}
            <div className="mt-6 grid grid-cols-2 items-end gap-4 border-t border-[#111827]/12 pt-4 text-xs sm:grid-cols-3">
              <div>
                <EducatorAttribution
                  compact
                  teacherName={spec.signedBy || SCHOOL_INFO.teacherName}
                  roleTitle={SCHOOL_INFO.teacherRole}
                />
              </div>

              <div className="hidden text-center sm:block">
                <p className="font-bold text-[#111827] whitespace-nowrap">
                  {SCHOOL_INFO.schoolName}
                </p>
                <p className="mt-0.5 font-mono text-[10.5px] text-[#475467]">
                  mycomputing.ai.studio · Academic Year 2026–2027
                </p>
              </div>

              <div className="text-right">
                <p className="font-mono font-bold text-[#111827] tabular-nums">{spec.dateLabel}</p>
                <div className="mt-1 ml-auto h-px w-32 bg-[#111827]/25" />
                <p className="mt-1 text-[#475467]">Date Awarded</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
