import { Keyboard } from 'lucide-react';
import { ModalDialog } from '../shared/ModalDialog';

export interface TeacherShortcutItem {
  keys: string[];
  action: string;
  scope: string;
}

export const TEACHER_KEYBOARD_SHORTCUTS: readonly TeacherShortcutItem[] = [
  {
    keys: ['?'],
    action: 'Open or close this Keyboard Shortcuts guide',
    scope: 'Teacher Command Centre',
  },
  {
    keys: ['Ctrl / ⌘', 'K'],
    action: 'Open Quick Command Palette to jump to any class, pupil, or tab',
    scope: 'Teacher Command Centre',
  },
  {
    keys: ['←', '→'],
    action: 'Switch between main Teacher tabs when focus is on the navigation bar',
    scope: 'Navigation',
  },
  {
    keys: ['Home', 'End'],
    action: 'Jump directly to the first or last Teacher tab',
    scope: 'Navigation',
  },
  {
    keys: ['G', 'A', 'R'],
    action: 'Mark pupil Green, Amber, or Red rapidly in Speed-Marking Workbench',
    scope: 'Heatmap / Marking',
  },
  {
    keys: ['N', 'P'],
    action: 'Move to the Next or Previous pupil while Speed-Marking',
    scope: 'Heatmap / Marking',
  },
  {
    keys: ['Esc'],
    action: 'Close the active modal, inbox drawer, or presentation overlay',
    scope: 'Global',
  },
];

interface TeacherShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

export function TeacherShortcutsModal({ open, onClose }: TeacherShortcutsModalProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Teacher Keyboard Shortcuts"
      subtitle="Navigate tabs, speed-mark pupils, and manage classroom modals hands-free."
      maxWidthClass="max-w-lg"
      headerAccent={
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-strand-systems-tint text-strand-systems-deep">
          <Keyboard className="h-5 w-5" />
        </span>
      }
      bodyClassName="p-5 space-y-3"
    >
      <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {TEACHER_KEYBOARD_SHORTCUTS.map((item) => (
          <div
            key={item.action}
            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
          >
            <div className="min-w-0">
              <p className="font-bold text-ink-primary">{item.action}</p>
              <p className="text-xs text-ink-secondary">{item.scope}</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {item.keys.map((k) => (
                <kbd
                  key={k}
                  className="inline-flex min-w-[26px] items-center justify-center rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono text-xs font-extrabold text-slate-800 shadow-2xs"
                >
                  {k}
                </kbd>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="studio-btn-primary min-h-[42px] px-4 text-xs"
        >
          Got It
        </button>
      </div>
    </ModalDialog>
  );
}
