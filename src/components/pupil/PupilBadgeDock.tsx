import { Award, Check, ChevronDown, ChevronUp, Printer, Trophy, X } from 'lucide-react';
import { useState } from 'react';
import { HOUSE_STYLE_CRESTS } from '../../data/houseStyleAssets';
import { dataService } from '../../services/dataService';
import type { Student } from '../../types/afl';
import type { BadgeIconKey, PupilBadgeStatus } from '../../utils/awardsAndLabHelpers';
import { escapePrintHtml, printHtmlDocument } from '../../utils/printHelper';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { BadgeEmblem } from '../shared/BadgeEmblem';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';

interface PupilBadgeDockProps {
  student: Student;
  badges: PupilBadgeStatus[];
  allowPrinting: boolean;
  onOpenTrophyRoom: () => void;
}

const BADGE_PRINT_GLYPH: Record<BadgeIconKey, string> = {
  sparkles: '✦',
  bug: '◈',
  trending: '↗',
  shield: '⛨',
  code: '</>',
  database: '⛁',
  palette: '✿',
  cpu: '⊞',
  diamond: '◆',
  zap: '⚡',
  book: '◫',
  flag: '⚑',
  flame: '▲',
  target: '◎',
  star: '★',
  crown: '♛',
};

const TIER_PRINT_COLOURS: Record<PupilBadgeStatus['tier'], { bg: string; border: string; ink: string }> = {
  bronze: { bg: '#FEF3C7', border: '#D98A16', ink: '#92400E' },
  silver: { bg: '#F1F5F9', border: '#64748B', ink: '#1E293B' },
  gold: { bg: '#FEF9C3', border: '#D98A16', ink: '#854D0E' },
  royal: { bg: '#2554D4', border: '#1E3A8A', ink: '#FEF08A' },
};

export function printVisualBadgesSheet(student: Student, badges: PupilBadgeStatus[]) {
  const earnedCount = badges.filter((b) => b.unlocked).length;
  const liveTeacher = sanitiseTeacherProfile(dataService.getSnapshot().settings.teacherProfile);
  const dateStr = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const cardsHtml = badges
    .map((b) => {
      const palette = TIER_PRINT_COLOURS[b.tier];
      const glyph = BADGE_PRINT_GLYPH[b.icon] ?? '★';
      return `
        <div class="badge-tile ${b.unlocked ? 'earned' : 'locked'}">
          <div class="medallion" style="${
            b.unlocked
              ? `background:${palette.bg};border-color:${palette.border};color:${palette.ink};`
              : 'background:#f1f5f9;border-color:#cbd5e1;color:#94a3b8;'
          }">
            <span>${escapePrintHtml(glyph)}</span>
          </div>
          <div class="b-title">${escapePrintHtml(b.title)}</div>
          <div class="b-cat">${escapePrintHtml(b.category)}</div>
          <div class="b-status">${b.unlocked ? 'EARNED ✓' : `${b.progressCurrent}/${b.progressTarget}`}</div>
        </div>
      `;
    })
    .join('');

  const html = `
    <div style="font-family: 'Plus Jakarta Sans', system-ui, sans-serif; color:#111827; padding: 12px 18px;">
      <div style="display:flex; align-items:center; justify-content:space-between; border-bottom:3px solid #2554D4; padding-bottom:12px; margin-bottom:16px;">
        <div style="display:flex; align-items:center; gap:12px;">
          <img src="${HOUSE_STYLE_CRESTS.nisWestBay}" alt="${escapePrintHtml(SCHOOL_INFO.schoolName)}" style="height:54px; width:auto; object-fit:contain;" />
          <div>
            <div style="font-size:11px; font-weight:800; letter-spacing:0.12em; text-transform:uppercase; color:#2554D4;">
              ${escapePrintHtml(SCHOOL_INFO.schoolName)} · Visual Computing Badges
            </div>
            <h1 style="margin:2px 0 0; font-size:22px; font-weight:900;">${escapePrintHtml(student.displayName)}</h1>
            <div style="font-size:12px; color:#475467; font-weight:600;">
              ${escapePrintHtml(student.yearGroup)} · Class ${escapePrintHtml(student.className)} · ${dateStr}
            </div>
          </div>
        </div>
        <div style="text-align:right; background:#EFF6FF; border:2px solid #2554D4; border-radius:12px; padding:8px 14px;">
          <div style="font-size:10px; font-weight:800; text-transform:uppercase; color:#1E3A8A;">Earned Badges</div>
          <div style="font-size:22px; font-weight:900; color:#2554D4;">${earnedCount} / ${badges.length}</div>
        </div>
      </div>

      <div class="badge-grid">
        ${cardsHtml}
      </div>

      <div style="margin-top:16px; display:flex; justify-content:space-between; font-size:11px; color:#64748b; border-top:1px solid #e2e8f0; padding-top:10px;">
        <span>MyComputing · Visual Badges Sticker &amp; Progress Sheet</span>
        <span>${escapePrintHtml(liveTeacher.displayName)} · ${escapePrintHtml(liveTeacher.roleTitle || SCHOOL_INFO.teacherRole)}</span>
      </div>
    </div>
  `;

  const styles = `
    .badge-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
    }
    .badge-tile {
      border: 2px solid #e2e8f0;
      border-radius: 14px;
      padding: 12px 10px;
      text-align: center;
      background: #ffffff;
      page-break-inside: avoid;
    }
    .badge-tile.earned {
      border-color: #0F8B6D;
      background: #f0fdf4;
    }
    .badge-tile.locked {
      opacity: 0.48;
      filter: grayscale(100%);
      border-style: dashed;
    }
    .medallion {
      width: 48px;
      height: 48px;
      border-radius: 999px;
      border: 3px solid;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 8px;
      font-size: 20px;
      font-weight: 900;
    }
    .b-title {
      font-size: 12px;
      font-weight: 800;
      color: #111827;
      line-height: 1.25;
    }
    .b-cat {
      font-size: 10px;
      color: #64748b;
      margin-top: 2px;
    }
    .b-status {
      margin-top: 6px;
      display: inline-block;
      font-size: 10px;
      font-weight: 800;
      padding: 2px 8px;
      border-radius: 999px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #065F46;
    }
  `;

  dataService.logPlatformActivity({
    actorRole: 'student',
    actorName: student.displayName,
    actorCode: student.code,
    className: student.className,
    yearGroup: student.yearGroup,
    category: 'certificate',
    action: 'Printed Visual Computing Badges Sheet',
    detail: `${earnedCount} of ${badges.length} badges earned`,
  });

  printHtmlDocument({
    title: `${student.displayName} — Visual Computing Badges`,
    bodyHtml: `<style>${styles}</style>${html}`,
    strictPrintOnly: true,
  });
}

const BADGE_DOCK_STORAGE_KEY = 'mycomputing_badge_dock_collapsed_v1';

function loadBadgeDockCollapsed(): boolean {
  try {
    const saved = window.sessionStorage.getItem(BADGE_DOCK_STORAGE_KEY);
    if (saved === 'false') return false;
    return true; // Default collapsed so it never overlaps bottom-right CTAs
  } catch {
    return true;
  }
}

export function PupilBadgeDock({
  student,
  badges,
  allowPrinting,
  onOpenTrophyRoom,
}: PupilBadgeDockProps) {
  const [collapsed, setCollapsed] = useState<boolean>(loadBadgeDockCollapsed);
  const [selectedBadge, setSelectedBadge] = useState<PupilBadgeStatus | null>(null);

  const updateCollapsed = (next: boolean) => {
    setCollapsed(next);
    try {
      window.sessionStorage.setItem(BADGE_DOCK_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  };

  const earnedCount = badges.filter((b) => b.unlocked).length;

  return (
    <div className="w-full no-print px-4 sm:px-6 pb-5 pt-2">
      <div className="mx-auto max-w-5xl relative">
        {/* Badge Detail Popover */}
        {selectedBadge && !collapsed && (
          <div className="mb-2.5 ml-0 mr-auto max-w-sm rounded-2xl border-2 border-[#2554D4] bg-white p-3.5 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <BadgeEmblem
                  icon={selectedBadge.icon}
                  tier={selectedBadge.tier}
                  unlocked={selectedBadge.unlocked}
                  size="md"
                  showDimmedIconWhenLocked
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h4 className="font-display text-sm font-extrabold text-[#111827] truncate">
                      {selectedBadge.title}
                    </h4>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                        selectedBadge.unlocked
                          ? 'bg-[#0F8B6D] text-white'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {selectedBadge.unlocked ? 'Earned ✓' : 'Dimmed · To Earn'}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-[#475467]">
                    {selectedBadge.category} · {selectedBadge.progressCurrent}/{selectedBadge.progressTarget}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBadge(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0"
                aria-label="Close badge details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#334155]">
              {selectedBadge.unlocked ? selectedBadge.description : selectedBadge.unlockHint}
            </p>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full transition-all ${
                  selectedBadge.unlocked ? 'bg-[#0F8B6D]' : 'bg-[#2554D4]'
                }`}
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((selectedBadge.progressCurrent / selectedBadge.progressTarget) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Collapsed Compact Pill — Clean In-Flow Footer Strip (Zero Overlap) */}
        {collapsed ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white/90 px-4 py-2 shadow-2xs">
            <button
              type="button"
              onClick={() => updateCollapsed(false)}
              className="inline-flex items-center gap-2 rounded-full border border-[#2554D4]/30 bg-[#EEF3FF] px-3.5 py-1 text-xs font-extrabold text-[#111827] hover:bg-blue-100 transition-all"
            >
              <Award className="h-4 w-4 text-[#D98A16]" />
              <span>
                My Visual Badges ({earnedCount}/{badges.length})
              </span>
              <ChevronUp className="h-3.5 w-3.5 text-[#2554D4]" />
            </button>
            <button
              type="button"
              onClick={onOpenTrophyRoom}
              className="text-xs font-bold text-[#2554D4] hover:underline"
            >
              Open Trophies &amp; Certificates →
            </button>
          </div>
        ) : (
          /* Expanded Visual Badges Dock */
          <div className="rounded-2xl border-2 border-[#2554D4]/30 bg-white/95 px-3 py-2 shadow-md">
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Left Badge Counter */}
              <button
                type="button"
                onClick={onOpenTrophyRoom}
                className="hidden sm:flex shrink-0 items-center gap-1.5 rounded-xl bg-[#2554D4]/10 border border-[#2554D4]/20 px-2.5 py-1.5 text-left hover:bg-[#2554D4]/15 transition-colors"
                title="Open Trophies & Certificates"
              >
                <Trophy className="h-4 w-4 text-[#D98A16] shrink-0" />
                <div className="leading-tight">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#2554D4]">
                    Badges
                  </div>
                  <div className="font-mono text-xs font-black text-[#111827]">
                    {earnedCount}/{badges.length}
                  </div>
                </div>
              </button>

              {/* Scrollable Visual Badge Icon Strip: Active vs Dimmed */}
              <div
                className="flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                role="list"
                aria-label="Visual Computing Badges"
              >
                {badges.map((badge) => {
                  const isSelected = selectedBadge?.id === badge.id;
                  return (
                    <button
                      key={badge.id}
                      type="button"
                      role="listitem"
                      onClick={() =>
                        setSelectedBadge((prev) => (prev?.id === badge.id ? null : badge))
                      }
                      title={`${badge.title} — ${
                        badge.unlocked ? 'Earned!' : `Locked (${badge.unlockHint})`
                      }`}
                      className={`relative shrink-0 rounded-full p-0.5 transition-transform hover:scale-110 focus:outline-none ${
                        isSelected
                          ? 'ring-2 ring-[#2554D4] ring-offset-1 scale-110'
                          : badge.unlocked
                            ? 'ring-2 ring-[#0F8B6D]/40'
                            : ''
                      }`}
                    >
                      <BadgeEmblem
                        icon={badge.icon}
                        tier={badge.tier}
                        unlocked={badge.unlocked}
                        size="xs"
                        showDimmedIconWhenLocked
                      />
                      {badge.unlocked && (
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#0F8B6D] text-white ring-1 ring-white"
                        >
                          <Check className="h-2 w-2 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Right Controls: Print Badges Only + Collapse */}
              <div className="flex items-center gap-1.5 shrink-0">
                {allowPrinting && (
                  <button
                    type="button"
                    onClick={() => printVisualBadgesSheet(student, badges)}
                    className="inline-flex items-center gap-1 rounded-xl border-2 border-[#0F8B6D]/40 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-extrabold text-[#065F46] hover:bg-emerald-100 transition-colors whitespace-nowrap"
                    title="Print your visual Computing Badges sheet"
                  >
                    <Printer className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden md:inline">Print Badges</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBadge(null);
                    updateCollapsed(true);
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  title="Minimise Badges Bar"
                  aria-label="Minimise Badges Bar"
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
