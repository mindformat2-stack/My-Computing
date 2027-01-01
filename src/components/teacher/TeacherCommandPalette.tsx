import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import {
  Bell,
  BookOpen,
  Clock,
  Command,
  Eye,
  LayoutGrid,
  Pin,
  PinOff,
  Search,
  Settings,
  Shield,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Student, TeacherQuickToolId, TermId, YearGroup } from '../../types/afl';
import {
  getAvailableQuickTools,
  MAX_PINNED_QUICK_LINKS,
} from '../../utils/teacherQuickLinks';
import { Dialog } from '../ui/Dialog';
import type { ControlPanelSection } from './TeacherControlsAndLogsTab';
import type { KpiPanelView } from './KpiAndActionPlanTab';

export interface CommandPaletteAction {
  id: string;
  group:
    | 'Quick Tools'
    | 'Jump to Workspace'
    | 'Instant Lab Controls'
    | 'Governance & Compliance'
    | 'Curriculum Units'
    | 'Jump to Pupil Profile';
  label: string;
  hint?: string;
  pinToolId?: TeacherQuickToolId;
  onRun: () => void;
}

interface TeacherCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  tabs: Array<{ id: string; label: string; group: string }>;
  onSelectTab: (tabId: string) => void;
  onOpenPupilProfile: (studentCode: string) => void;
  onStartFiveMinTimer: () => void;
  onToggleProjector: () => void;
  onOpenSettings?: () => void;
  onOpenControlsSection?: (section: ControlPanelSection) => void;
  onOpenKpiView?: (view: KpiPanelView) => void;
  onJumpToUnit?: (params: { yearGroup: YearGroup; term: TermId; lessonId: string }) => void;
  isAdmin?: boolean;
  pinnedQuickLinks?: TeacherQuickToolId[];
  onTogglePinTool?: (toolId: TeacherQuickToolId) => 'pinned' | 'unpinned' | 'max-reached' | 'disallowed';
  onRunQuickTool?: (toolId: TeacherQuickToolId) => void;
}

/**
 * ⌘K / Ctrl+K Spotlight Command Palette for Teachers.
 * Jump to any tab, Control Panel section, KPI view, curriculum unit, pupil profile, or lab control in 2 keystrokes.
 */
export function TeacherCommandPalette({
  open,
  onClose,
  tabs,
  onSelectTab,
  onOpenPupilProfile,
  onStartFiveMinTimer,
  onToggleProjector,
  onOpenSettings,
  onOpenControlsSection,
  onOpenKpiView,
  onJumpToUnit,
  isAdmin = false,
  pinnedQuickLinks = [],
  onTogglePinTool,
  onRunQuickTool,
}: TeacherCommandPaletteProps) {
  const db = useAfLDatabase();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [pinNotice, setPinNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setPinNotice(null);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const actions = useMemo<CommandPaletteAction[]>(() => {
    const items: CommandPaletteAction[] = [];

    // 0. Pinnable Teacher Quick Tools (filtered by role)
    if (onRunQuickTool) {
      for (const tool of getAvailableQuickTools(isAdmin)) {
        items.push({
          id: `quick-${tool.id}`,
          group: 'Quick Tools',
          label: tool.label,
          hint: tool.hub,
          pinToolId: tool.id,
          onRun: () => {
            onClose();
            onRunQuickTool(tool.id);
          },
        });
      }
    }

    // 1. Instant Lab Controls
    const silentOn = Boolean(db.settings.schedule.mutePupilAudio);
    items.push({
      id: 'ctrl-silent-lab',
      group: 'Instant Lab Controls',
      label: silentOn ? 'Turn OFF Silent Lab Mode (Unmute PCs)' : 'Turn ON Silent Lab Mode (Mute All 25 PCs)',
      hint: 'Audio Lock',
      onRun: () => {
        dataService.setTeacherSilentLab(!silentOn);
        onClose();
      },
    });
    items.push({
      id: 'ctrl-eyes-front',
      group: 'Instant Lab Controls',
      label: 'Push "Eyes Front — Hands Off Keyboards" Signal',
      hint: 'Focus Banner',
      onRun: () => {
        dataService.pushFocusSignal({ mode: 'eyes-front', allowAtHome: false });
        onClose();
      },
    });
    items.push({
      id: 'ctrl-clear-signal',
      group: 'Instant Lab Controls',
      label: 'Clear Active Classroom Focus Banner',
      hint: 'Resume Work',
      onRun: () => {
        dataService.clearFocusSignal();
        onClose();
      },
    });
    items.push({
      id: 'ctrl-timer-5',
      group: 'Instant Lab Controls',
      label: 'Start 5-Minute Classroom Timer',
      hint: 'Lab Timer',
      onRun: () => {
        onStartFiveMinTimer();
        onClose();
      },
    });
    items.push({
      id: 'ctrl-projector',
      group: 'Instant Lab Controls',
      label: 'Toggle Projector Mode (Board View)',
      hint: 'Projector',
      pinToolId: 'projector-board',
      onRun: () => {
        onToggleProjector();
        onClose();
      },
    });
    if (onOpenSettings) {
      items.push({
        id: 'ctrl-settings',
        group: 'Instant Lab Controls',
        label: 'Open Settings, PINs & Backup',
        hint: 'Admin',
        pinToolId: isAdmin ? 'staff-pins' : undefined,
        onRun: () => {
          onClose();
          onOpenSettings();
        },
      });
    }

    // 2. Governance, Safeguarding & Deep Section Jumps
    if (onOpenControlsSection) {
      items.push(
        {
          id: 'gov-ukcis',
          group: 'Governance & Compliance',
          label: 'UKCIS Connected World 8-Strand & E-Safety Pledges',
          hint: 'Safety & UKCIS',
          onRun: () => {
            onOpenControlsSection('safety');
            onClose();
          },
        },
        {
          id: 'gov-dsl',
          group: 'Governance & Compliance',
          label: 'DSL Safeguarding Queue & Pupil Digital Worries',
          hint: 'Safeguarding',
          onRun: () => {
            onOpenControlsSection('safety');
            onClose();
          },
        },
        {
          id: 'gov-rollover',
          group: 'Governance & Compliance',
          label: 'End-of-Year Academic Cohort Rollover Wizard',
          hint: 'Rollover',
          onRun: () => {
            onOpenControlsSection('rollover');
            onClose();
          },
        },
        {
          id: 'gov-backup',
          group: 'Governance & Compliance',
          label: 'Full-School Backup, Restore & 30-Day Recycle Bin',
          hint: 'Backup',
          onRun: () => {
            onOpenControlsSection('rollover');
            onClose();
          },
        },
        {
          id: 'gov-logs',
          group: 'Governance & Compliance',
          label: 'Staff Permissions & Live Platform Activity Logs',
          hint: 'Audit Logs',
          onRun: () => {
            onOpenControlsSection('staff-logs');
            onClose();
          },
        }
      );
    }

    if (onOpenKpiView) {
      items.push(
        {
          id: 'gov-governors',
          group: 'Governance & Compliance',
          label: 'Governors Executive Briefing PDF & Attendance Correlation',
          hint: 'Governors',
          onRun: () => {
            onOpenKpiView('governors-attendance');
            onClose();
          },
        },
        {
          id: 'gov-dfe-cpd',
          group: 'Governance & Compliance',
          label: 'DfE Coverage Matrix, Cross-Curricular Intent & Staff CPD',
          hint: 'QA & CPD',
          onRun: () => {
            onOpenKpiView('qa-dfe');
            onClose();
          },
        }
      );
    }

    // 3. Tabs
    const tabToQuickTool: Partial<Record<string, TeacherQuickToolId>> = {
      heatmap: 'live-heatmap',
      students: 'pupil-profiles',
      timetable: 'my-timetable',
      lab: 'lab-magic',
      exams: 'exam-bank',
      slt: isAdmin ? 'slt-reports' : undefined,
      controls: isAdmin ? 'safeguarding-controls' : undefined,
    };
    for (const tab of tabs) {
      items.push({
        id: `tab-${tab.id}`,
        group: 'Jump to Workspace',
        label: tab.label,
        hint: tab.group,
        pinToolId: tabToQuickTool[tab.id],
        onRun: () => {
          onSelectTab(tab.id);
          onClose();
        },
      });
    }

    // 4. Curriculum Units
    if (onJumpToUnit) {
      for (const unit of db.units.filter((u) => !u.isArchived)) {
        const unitLessons = db.lessons
          .filter((l) => l.unitId === unit.id)
          .sort((a, b) => a.lessonNumber - b.lessonNumber);
        const firstLesson = unitLessons[0];
        if (!firstLesson) continue;
        const termId: TermId =
          unit.term === 'Term 2' || unit.term === 'Term 3' ? unit.term : 'Term 1';
        items.push({
          id: `unit-${unit.id}`,
          group: 'Curriculum Units',
          label: `${unit.yearGroup} · ${unit.title}`,
          hint: `${termId} · ${unitLessons.length} lessons`,
          onRun: () => {
            onJumpToUnit({
              yearGroup: unit.yearGroup,
              term: termId,
              lessonId: firstLesson.id,
            });
            onClose();
          },
        });
      }
    }

    // 5. Active Pupils
    const activeStudents: Student[] = getVisibleSchoolStudents(db.students);
    for (const st of activeStudents) {
      items.push({
        id: `pupil-${st.code}`,
        group: 'Jump to Pupil Profile',
        label: `${st.displayName} (${st.className} · ${st.code})`,
        hint: st.yearGroup,
        onRun: () => {
          onClose();
          onOpenPupilProfile(st.code);
        },
      });
    }

    return items;
  }, [
    db.lessons,
    db.settings.schedule.mutePupilAudio,
    db.students,
    db.units,
    tabs,
    onClose,
    onJumpToUnit,
    onOpenControlsSection,
    onOpenKpiView,
    onOpenPupilProfile,
    onOpenSettings,
    onSelectTab,
    onStartFiveMinTimer,
    onToggleProjector,
    isAdmin,
    onRunQuickTool,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions.slice(0, 14);
    return actions
      .filter(
        (a) =>
          a.label.toLowerCase().includes(q) ||
          (a.hint ?? '').toLowerCase().includes(q) ||
          a.group.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [actions, query]);

  const safeSelectedIndex = Math.min(selectedIndex, Math.max(0, filtered.length - 1));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Teacher Command Palette"
      subtitle="Search pupils, units, UKCIS, DSL, Rollover, Governors PDF, or lab commands (⌘K)"
      size="md"
      bodyClassName="p-4 space-y-3"
    >
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input aria-label="search input"
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelectedIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && filtered.length > 0) {
              e.preventDefault();
              setSelectedIndex((prev) => (prev + 1) % filtered.length);
            } else if (e.key === 'ArrowUp' && filtered.length > 0) {
              e.preventDefault();
              setSelectedIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
            } else if (e.key === 'Enter' && filtered[safeSelectedIndex]) {
              e.preventDefault();
              filtered[safeSelectedIndex].onRun();
            }
          }}
          placeholder="Search tools, SpeedMark, SIMS 7, pupils, units, or lab commands…"
          className="studio-input w-full pl-10 bg-white dark:bg-slate-900 text-sm"
        />
      </div>

      {pinNotice && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-3 py-2 text-xs font-bold text-amber-950 dark:text-amber-200"
        >
          {pinNotice}
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="py-6 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
          No matching commands, units, or pupils for “{query}”.
        </p>
      ) : (
        <div className="space-y-1.5 max-h-80 overflow-y-auto">
          {filtered.map((item, idx) => {
            const isSelected = idx === safeSelectedIndex;
            const isPinned = Boolean(item.pinToolId && pinnedQuickLinks.includes(item.pinToolId));
            const Icon =
              item.group === 'Jump to Pupil Profile'
                ? User
                : item.group === 'Curriculum Units'
                  ? BookOpen
                  : item.group === 'Governance & Compliance'
                    ? Shield
                    : item.id === 'ctrl-silent-lab'
                      ? db.settings.schedule.mutePupilAudio
                        ? Volume2
                        : VolumeX
                      : item.id === 'ctrl-timer-5'
                        ? Clock
                        : item.id === 'ctrl-projector'
                          ? Eye
                          : item.id === 'ctrl-settings'
                            ? Settings
                            : item.id.startsWith('ctrl-')
                              ? Bell
                              : LayoutGrid;
            return (
              <div
                key={item.id}
                onMouseEnter={() => setSelectedIndex(idx)}
                className={`group flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 py-1.5 transition-colors ${
                  isSelected
                    ? 'border-strand-systems bg-strand-systems-tint dark:bg-blue-950/60'
                    : 'border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-900 hover:border-strand-systems hover:bg-strand-systems-tint dark:hover:bg-blue-950/50'
                }`}
              >
                <button
                  type="button"
                  onClick={item.onRun}
                  className="flex flex-1 min-w-0 items-center justify-between gap-3 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/40 rounded-lg"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 shrink-0 text-strand-systems dark:text-blue-300" />
                    <span className="truncate text-xs font-extrabold text-ink-primary">
                      {item.label}
                    </span>
                  </span>
                  {item.hint && (
                    <span className="shrink-0 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {item.hint}
                    </span>
                  )}
                </button>

                {item.pinToolId && onTogglePinTool && (
                  <button
                    type="button"
                    aria-pressed={isPinned}
                    aria-label={isPinned ? `Unpin ${item.label} from Quick Links` : `Pin ${item.label} to Quick Links`}
                    title={
                      isPinned
                        ? 'Pinned to top bar — click to unpin'
                        : `Pin to Quick Links (${pinnedQuickLinks.length}/${MAX_PINNED_QUICK_LINKS})`
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      const outcome = onTogglePinTool(item.pinToolId!);
                      if (outcome === 'max-reached') {
                        setPinNotice('Max 3 pins — unpin one first');
                      } else if (outcome === 'pinned') {
                        setPinNotice(`Pinned "${item.label}" to your top Quick Links bar.`);
                      } else if (outcome === 'unpinned') {
                        setPinNotice(`Unpinned "${item.label}" from Quick Links.`);
                      }
                    }}
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems/40 ${
                      isPinned
                        ? 'border-amber-500/50 bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 opacity-100'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-300 opacity-60 group-hover:opacity-100 focus-visible:opacity-100 hover:border-strand-systems hover:text-strand-systems dark:hover:text-blue-300'
                    }`}
                  >
                    {isPinned ? (
                      <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Command className="h-3.5 w-3.5" /> Use <kbd className="rounded bg-slate-100 px-1 font-mono">↑↓</kbd> &amp;{' '}
          <kbd className="rounded bg-slate-100 px-1 font-mono">Enter</kbd>
        </span>
        <span>
          <kbd className="rounded bg-slate-100 px-1 font-mono">Esc</kbd> to close
        </span>
      </div>
    </Dialog>
  );
}
