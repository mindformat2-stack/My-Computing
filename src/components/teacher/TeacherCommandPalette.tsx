import {
  Bell,
  Clock,
  Command,
  Eye,
  LayoutGrid,
  Search,
  Settings,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Student } from '../../types/afl';
import { Dialog } from '../ui/Dialog';

export interface CommandPaletteAction {
  id: string;
  group: 'Jump to Workspace' | 'Instant Lab Controls' | 'Jump to Pupil Profile';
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
}

/**
 * ⌘K / Ctrl+K Spotlight Command Palette for Teachers.
 * Jump to any tab, active pupil profile, timer, Silent Lab Mode, or Eyes Front banner in 2 keystrokes.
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
}: TeacherCommandPaletteProps) {
  const db = useAfLDatabase();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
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
        dataService.updateScheduleSettings({
          pushedFocusSignal: { mode: 'eyes-front', pushedAt: new Date().toISOString() },
        });
        onClose();
      },
    });
    items.push({
      id: 'ctrl-clear-signal',
      group: 'Instant Lab Controls',
      label: 'Clear Active Classroom Focus Banner',
      hint: 'Resume Work',
      onRun: () => {
        dataService.updateScheduleSettings({
          pushedFocusSignal: null,
          classroomFocusLight: 'green',
        });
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
        label: 'Open Settings, Cloud Sync, PINs & Backup',
        hint: 'Admin',
        onRun: () => {
          onClose();
          onOpenSettings();
        },
      });
    }

    // 2. Tabs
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

    // 3. Active Pupils
    const activeStudents: Student[] = db.students.filter((s) => s.active);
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
    db.settings.schedule.mutePupilAudio,
    db.students,
    tabs,
    onClose,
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

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Teacher Command Palette"
      subtitle="Type a pupil name, class, tab, or lab command (⌘K / Ctrl+K)"
      size="md"
      bodyClassName="p-4 space-y-3"
    >
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && filtered[0]) {
              e.preventDefault();
              filtered[0].onRun();
            }
          }}
          placeholder="Search pupils (e.g. S301, Nadia), Heatmap, Silent Lab, Timer…"
          className="studio-input w-full pl-10 bg-white text-sm"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="py-6 text-center text-xs font-semibold text-slate-500">
          No matching commands or pupils for “{query}”.
        </p>
      ) : (
        <div className="space-y-1.5 max-h-80 overflow-y-auto">
          {filtered.map((item) => {
            const Icon =
              item.group === 'Jump to Pupil Profile'
                ? User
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
                onClick={item.onRun}
                className="flex w-full min-h-[44px] items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F7F6F2] px-3 py-2 text-left hover:border-[#2554D4] hover:bg-[#EEF3FF] transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0 text-[#2554D4]" />
                  <span className="truncate text-xs font-extrabold text-[#111827]">
                    {item.label}
                  </span>
                </span>
                {item.hint && (
                  <span className="shrink-0 rounded-md bg-white border border-slate-200 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-500">
                    {item.hint}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Command className="h-3 w-3" /> Press <kbd className="rounded bg-slate-100 px-1 font-mono">Enter</kbd> to run top result
        </span>
        <span>
          <kbd className="rounded bg-slate-100 px-1 font-mono">Esc</kbd> to close
        </span>
      </div>
    </Dialog>
  );
}
