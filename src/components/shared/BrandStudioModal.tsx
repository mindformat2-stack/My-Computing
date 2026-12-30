import { ExternalLink, Layers, Palette, Shapes, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  BRAND_ICON_LINKS,
  BRAND_LOCKUP_LINKS,
  BRAND_SECTION_LINKS,
  BRAND_UI_AND_PRINTABLE_LINKS,
  BRAND_UNIT_BLUEPRINT_LINKS,
  HOUSE_STYLE_TOKENS,
} from '../../data/brandStudioLinks';
import {
  HOUSE_STYLE_CRESTS,
  HOUSE_STYLE_ICONS,
  HOUSE_STYLE_LOGOS,
  HOUSE_STYLE_TEMPLATES,
  HOUSE_STYLE_UNIT_BLUEPRINTS,
  HOUSE_STYLE_VISUALS,
  type HouseStyleIconId,
} from '../../data/houseStyleAssets';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import type { YearGroup } from '../../types/afl';
import {
  EducatorAttribution,
  FourStrandBar,
  LogicPrismLogo,
  SCHOOL_INFO,
} from './SchoolBrandMark';

interface BrandStudioModalProps {
  open: boolean;
  onClose: () => void;
}

type StudioSectionTab = 'overview' | 'lockups' | 'icons' | 'units';

const ICON_CATEGORIES: Array<{ id: 'all' | 'platform' | 'curriculum' | 'mastery'; label: string }> = [
  { id: 'all', label: 'All 28' },
  { id: 'platform', label: 'Platform (8)' },
  { id: 'curriculum', label: 'Curriculum (12)' },
  { id: 'mastery', label: 'Mastery (8)' },
];

const YEAR_TABS: Array<'All' | YearGroup> = ['All', 'Year 3', 'Year 4', 'Year 5', 'Year 6'];

const TEMPLATE_ASSET_BY_ID: Record<string, string> = {
  'kit-afl': HOUSE_STYLE_TEMPLATES.afl,
  'kit-quiz': HOUSE_STYLE_TEMPLATES.quiz,
  'kit-controls': HOUSE_STYLE_TEMPLATES.controls,
  'kit-printables': HOUSE_STYLE_TEMPLATES.printables,
  'touchpoint-certificate': HOUSE_STYLE_TEMPLATES.certificate,
  'touchpoint-poster': HOUSE_STYLE_TEMPLATES.poster,
  'touchpoint-web': HOUSE_STYLE_TEMPLATES.web,
};

const LOCKUP_ASSET_BY_ID: Record<string, string> = {
  'cobrand-nis': HOUSE_STYLE_CRESTS.nisWestBay,
  horizontal: HOUSE_STYLE_LOGOS.emblemSvg,
  stacked: HOUSE_STYLE_LOGOS.stacked,
  emblem: HOUSE_STYLE_LOGOS.emblem,
  'poster-header': HOUSE_STYLE_TEMPLATES.poster,
};

const SECTION_TAB_BY_ID: Record<string, StudioSectionTab> = {
  top: 'overview',
  'the-brief': 'lockups',
  'icon-foundry': 'icons',
  'ui-elements': 'lockups',
  'curriculum-atlas': 'units',
  'visual-language': 'overview',
  'export-kit': 'lockups',
};

const BRAND_MANIFEST_LOCAL_URL = '/assets/house-style/00-START-HERE/brand-manifest.json';

export function BrandStudioModal({ open, onClose }: BrandStudioModalProps) {
  const [tab, setTab] = useState<StudioSectionTab>('overview');
  const [iconFilter, setIconFilter] = useState<'all' | 'platform' | 'curriculum' | 'mastery'>('all');
  const [yearFilter, setYearFilter] = useState<'All' | YearGroup>('All');
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);

  useLockBodyScroll(open);
  useEscapeKey(open, onClose);

  useEffect(() => {
    if (bodyScrollRef.current) {
      bodyScrollRef.current.scrollTop = 0;
    }
  }, [tab, open]);

  if (!open) return null;

  const filteredIcons =
    iconFilter === 'all'
      ? BRAND_ICON_LINKS
      : BRAND_ICON_LINKS.filter((i) => i.category === iconFilter);

  const filteredUnits =
    yearFilter === 'All'
      ? BRAND_UNIT_BLUEPRINT_LINKS
      : BRAND_UNIT_BLUEPRINT_LINKS.filter((u) => u.yearGroup === yearFilter);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/55 p-3 sm:p-5 backdrop-blur-xs no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="MyComputing Master Brand Studio Reference"
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-ink-primary/15 bg-canvas text-ink-primary shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 border-b border-ink-primary/12 bg-white px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <LogicPrismLogo variant="emblem" size="md" />
              <div className="min-w-0">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <h2 className="font-display text-lg font-extrabold tracking-tight text-ink-primary">
                    {SCHOOL_INFO.platformName} Master Brand Studio
                  </h2>
                  <span className="font-mono text-xs font-medium text-ink-secondary">
                    {SCHOOL_INFO.tagline}
                  </span>
                </div>
                <p className="text-xs font-medium text-ink-secondary whitespace-nowrap">
                  {SCHOOL_INFO.schoolName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={BRAND_MANIFEST_LOCAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="studio-btn-primary text-xs px-3.5 py-2 whitespace-nowrap"
              >
                <span>Brand Manifest JSON</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Brand Studio reference"
                className="studio-btn-secondary p-2"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Symmetrical 4-tab bar */}
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-1.5 border-t border-ink-primary/10 pt-3">
            {(
              [
                { id: 'overview', label: 'House Style & Visuals', icon: Palette },
                { id: 'lockups', label: 'Logos, Crests & Kits', icon: Layers },
                { id: 'icons', label: '28 Icon Foundry', icon: Shapes },
                { id: 'units', label: '24 Unit Blueprints', icon: Sparkles },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`h-9 w-full justify-center px-2.5 text-xs ${
                    active ? 'studio-tab-active' : 'studio-tab-inactive'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div
          ref={bodyScrollRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 space-y-5"
        >
          {tab === 'overview' && (
            <>
              {/* Exact Core Tokens */}
              <section className="studio-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs font-semibold uppercase tracking-wider text-strand-systems">
                      Core House Style Tokens
                    </p>
                    <h3 className="mt-0.5 font-display text-base font-extrabold text-ink-primary">
                      Daylight Atelier Palette &amp; Four-Strand Signals
                    </h3>
                  </div>
                  <EducatorAttribution compact />
                </div>

                <FourStrandBar className="w-full" heightClass="h-1.5" />

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { name: 'Canvas Paper', hex: HOUSE_STYLE_TOKENS.canvasPaper },
                    { name: 'Elevated Surface', hex: HOUSE_STYLE_TOKENS.elevatedSurface },
                    { name: 'Primary Ink', hex: HOUSE_STYLE_TOKENS.primaryInk },
                    { name: 'Secondary Ink', hex: HOUSE_STYLE_TOKENS.secondaryInk },
                  ].map((swatch) => (
                    <div
                      key={swatch.name}
                      className="rounded-xl border border-ink-primary/12 bg-white p-2.5 flex items-center gap-2.5"
                    >
                      <span
                        className="h-7 w-7 rounded-lg border border-ink-primary/15 shrink-0"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink-primary truncate">{swatch.name}</p>
                        <p className="font-mono text-xs text-ink-secondary">{swatch.hex}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {Object.values(HOUSE_STYLE_TOKENS.strands).map((strand) => (
                    <div
                      key={strand.key}
                      className="rounded-xl border border-ink-primary/12 bg-canvas px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-3.5 w-3.5 rounded-[4px] shrink-0"
                          style={{ backgroundColor: strand.hex }}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-ink-primary truncate">{strand.label}</p>
                          <p className="text-xs text-ink-secondary">{strand.signalName}</p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-ink-primary shrink-0">
                        {strand.hex}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-ink-primary/10 pt-3 text-xs text-ink-secondary flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-display font-bold text-ink-primary">Bricolage Grotesque</span>
                  <span>·</span>
                  <span className="font-sans font-medium text-ink-primary">Plus Jakarta Sans</span>
                  <span>·</span>
                  <span className="font-mono text-ink-primary">IBM Plex Mono</span>
                  <span>·</span>
                  <span className="font-editorial italic text-sm font-semibold text-ink-primary">
                    Cormorant Garamond Italic
                  </span>
                  <span>·</span>
                  <span lang="ar" dir="rtl" className="font-bold text-ink-primary">
                    Noto Sans Arabic (خوارزمية)
                  </span>
                </div>
              </section>

              {/* Official Studio Visuals Gallery */}
              <section className="studio-card p-5 space-y-3">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-strand-systems">
                  Official Daylight Atelier Studio Visuals
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    { src: HOUSE_STYLE_VISUALS.heroAtelier, title: 'Hero Computing Atelier' },
                    { src: HOUSE_STYLE_VISUALS.classroomScene, title: 'Classroom Studio Scene' },
                    { src: HOUSE_STYLE_VISUALS.printStationery, title: 'Print & Evidence Stationery Suite' },
                    { src: HOUSE_STYLE_VISUALS.emblemSculpture, title: 'Logic Prism Architectural Sculpture' },
                  ].map((v) => (
                    <div
                      key={v.title}
                      className="overflow-hidden rounded-xl border border-ink-primary/12 bg-white"
                    >
                      <div className="aspect-[16/10] w-full overflow-hidden bg-canvas">
                        <img
                          src={v.src}
                          alt={v.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="px-3 py-2 text-xs font-semibold text-ink-primary truncate">
                        {v.title}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Direct Section Navigation */}
              <section className="studio-card p-5 space-y-3">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  Jump to Brand Studio Sections
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {BRAND_SECTION_LINKS.map((link) => (
                    <button
                      key={link.id}
                      type="button"
                      onClick={() => setTab(SECTION_TAB_BY_ID[link.id] ?? 'overview')}
                      className="flex h-10 items-center justify-between gap-3 rounded-xl border border-ink-primary/12 bg-white px-3.5 text-left text-xs font-semibold text-ink-primary hover:border-strand-systems hover:text-strand-systems transition-colors"
                    >
                      <span className="truncate">{link.label}</span>
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-strand-systems" />
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}

          {tab === 'lockups' && (
            <div className="space-y-5">
              {/* Official Untouched Logo & Crest Visual Cards */}
              <section className="studio-card p-5 space-y-3">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-strand-systems">
                  Official Logos &amp; School Crests (Untouched Original Proportions)
                </p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { src: HOUSE_STYLE_LOGOS.emblem, label: 'Logic Prism Emblem' },
                    { src: HOUSE_STYLE_LOGOS.stacked, label: 'Stacked Identity Lockup' },
                    { src: HOUSE_STYLE_CRESTS.nisWestBay, label: 'N.I.S. West Bay Crest' },
                    { src: HOUSE_STYLE_CRESTS.newtonGroup, label: 'Newton Group Crest' },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex flex-col items-center justify-between rounded-xl border border-ink-primary/12 bg-white p-3 text-center"
                    >
                      <div className="flex h-28 w-full items-center justify-center p-2">
                        <img
                          src={item.src}
                          alt={item.label}
                          loading="lazy"
                          decoding="async"
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <p className="mt-2 w-full truncate text-xs font-bold text-ink-primary">
                        {item.label}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-2">
                  {BRAND_LOCKUP_LINKS.map((link) => {
                    const localAsset = LOCKUP_ASSET_BY_ID[link.id] ?? HOUSE_STYLE_LOGOS.emblem;
                    return (
                      <a
                        key={link.id}
                        href={localAsset}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-10 items-center justify-between gap-3 rounded-xl border border-ink-primary/12 bg-white px-3.5 text-xs font-semibold text-ink-primary hover:border-strand-systems hover:text-strand-systems transition-colors"
                      >
                        <span className="truncate">{link.label}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
                      </a>
                    );
                  })}
                </div>
              </section>

              <section className="studio-card p-5 space-y-3">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-strand-programming">
                  Website UI Element Kits &amp; Printable SVG Templates
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {BRAND_UI_AND_PRINTABLE_LINKS.map((link) => {
                    const tplSrc = TEMPLATE_ASSET_BY_ID[link.id];
                    return (
                      <a
                        key={link.id}
                        href={tplSrc ?? BRAND_MANIFEST_LOCAL_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group overflow-hidden rounded-xl border border-ink-primary/12 bg-white hover:border-strand-systems transition-colors"
                      >
                        {tplSrc && (
                          <div className="aspect-[16/10] w-full overflow-hidden border-b border-ink-primary/10 bg-canvas p-2">
                            <img
                              src={tplSrc}
                              alt={link.label}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-contain"
                            />
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-semibold text-ink-primary group-hover:text-strand-systems">
                          <span className="truncate">{link.label}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
                        </div>
                      </a>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {tab === 'icons' && (
            <section className="studio-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-semibold uppercase tracking-wider text-strand-systems">
                    28-Symbol Website Icon Foundry (Local Crisp SVGs)
                  </p>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    All 28 custom MyComputing icons loaded directly into the platform.
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {ICON_CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setIconFilter(c.id)}
                      className={`h-8 px-2.5 text-xs ${
                        iconFilter === c.id ? 'studio-tab-active' : 'studio-tab-inactive'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredIcons.map((icon) => {
                  const localSvg = HOUSE_STYLE_ICONS[icon.id as HouseStyleIconId];
                  return (
                    <a
                      key={icon.id}
                      href={localSvg ?? BRAND_MANIFEST_LOCAL_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-16 items-center justify-between gap-2.5 rounded-xl border border-ink-primary/12 bg-white px-3 text-xs hover:border-strand-systems hover:text-strand-systems transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {localSvg && (
                          <img
                            src={localSvg}
                            alt={icon.label}
                            loading="lazy"
                            decoding="async"
                            className="h-9 w-9 shrink-0 object-contain"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-ink-primary truncate">{icon.label}</p>
                          <p className="font-mono text-xs text-ink-secondary truncate">
                            {icon.category} · {icon.id}
                          </p>
                        </div>
                      </div>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
                    </a>
                  );
                })}
              </div>
            </section>
          )}

          {tab === 'units' && (
            <section className="studio-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-semibold uppercase tracking-wider text-strand-systems">
                    24-Unit Visual Curriculum Atlas (Years 3–6)
                  </p>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Every Year 3–6 Computing unit blueprint SVG loaded across lessons and planning.
                  </p>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {YEAR_TABS.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setYearFilter(yr)}
                      className={`h-8 px-2 text-xs ${
                        yearFilter === yr ? 'studio-tab-active' : 'studio-tab-inactive'
                      }`}
                    >
                      {yr === 'All' ? 'All' : yr.replace('Year ', 'Y')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {filteredUnits.map((unit) => {
                  const strand = HOUSE_STYLE_TOKENS.strands[unit.strandKey];
                  const localSvg = HOUSE_STYLE_UNIT_BLUEPRINTS[unit.code];
                  return (
                    <a
                      key={unit.code}
                      href={localSvg ?? BRAND_MANIFEST_LOCAL_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group overflow-hidden rounded-xl border border-ink-primary/12 bg-white hover:border-strand-systems transition-colors"
                    >
                      {localSvg && (
                        <div className="aspect-video w-full overflow-hidden border-b border-ink-primary/10 bg-canvas">
                          <img
                            src={localSvg}
                            alt={`${unit.yearGroup} ${unit.title} curriculum blueprint`}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-contain"
                          />
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-3 w-3 rounded-[3px] shrink-0"
                            style={{ backgroundColor: strand.hex }}
                            title={strand.label}
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-ink-primary truncate group-hover:text-strand-systems">
                              {unit.title}
                            </p>
                            <p className="font-mono text-xs text-ink-secondary truncate">
                              {unit.yearGroup} · {unit.term} · {unit.code.toUpperCase()}
                            </p>
                          </div>
                        </div>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
                      </div>
                    </a>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
