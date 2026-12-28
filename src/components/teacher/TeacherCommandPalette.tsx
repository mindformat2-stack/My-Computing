import { getVisibleSchoolStudents } from '../../utils/aflHelpers';
import {
  Bell,
  BookOpen,
  Clock,
  Command,
  Eye,
  LayoutGrid,
  Search,
  Settings,
  Shield,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Student, TermId, YearGroup } from '../../types/afl';
import { Dialog } from '../ui/Dialog';
import type { ControlPanelSection } from './TeacherControlsAndLogsTab';
import type { KpiPanelView } from './KpiAndActionPlanTab';

export interface CommandPaletteAction {
  id: string;
  group:
    | 'Jump to Workspace'
    | 'Instant Lab Controls'
    | 'Governance & Compliance'
    | 'Curriculum Units'
    | 'Jump to Pupil Profile';
  label: string;
  hint?: string;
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
}: TeacherCommandPaletteProps) {
  const db = useAfLDatabase();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const actions = useMemo<CommandPaletteAction[]>(() => {
    const items: CommandPaletteAction[] = [];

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
    for (const tab of tabs) {
      items.push({
        id: `tab-${tab.id}`,
        group: 'Jump to Workspace',
        label: tab.label,
        hint: tab.group,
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
          placeholder="Search pupils, units, UKCIS, Rollover, Governors, Silent Lab…"
          className="studio-input w-full pl-10 bg-white text-sm"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="py-6 text-center text-xs font-semibold text-slate-500">
          No matching commands, units, or pupils for “{query}”.
        </p>
      ) : (
        <div className="space-y-1.5 max-h-80 overflow-y-auto">
          {filtered.map((item, idx) => {
            const isSelected = idx === safeSelectedIndex;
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
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={item.onRun}
                className={`flex w-full min-h-[44px] items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition-colors ${
                  isSelected
                    ? 'border-strand-systems bg-strand-systems-tint'
                    : 'border-slate-200 bg-canvas hover:border-strand-systems hover:bg-strand-systems-tint'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0 text-strand-systems" />
                  <span className="truncate text-xs font-extrabold text-ink-primary">
                    {item.label}
                  </span>
                </span>
                {item.hint && (
                  <span className="shrink-0 rounded-md bg-white border border-slate-200 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600">
                    {item.hint}
                  </span>
                )}
              </button>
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
