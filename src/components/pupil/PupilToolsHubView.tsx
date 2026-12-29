import { Brain, Keyboard, Lock, Puzzle, Table2 } from 'lucide-react';
import { lazy } from 'react';
import type { Lesson, Student, Unit, YearGroup } from '../../types/afl';

const ComputingToolsFullAtlas = lazy(() =>
  import('../shared/ComputingToolStudio').then((m) => ({ default: m.ComputingToolsFullAtlas }))
);
const ScratchFullExplorer = lazy(() =>
  import('../shared/ScratchVisualStudio').then((m) => ({ default: m.ScratchFullExplorer }))
);
const Ks2TypingLabTutor = lazy(() =>
  import('./Ks2TypingLabTutor').then((m) => ({ default: m.Ks2TypingLabTutor }))
);
const Ks2AiTrainerLab = lazy(() =>
  import('./Ks2AiTrainerLab').then((m) => ({ default: m.Ks2AiTrainerLab }))
);
const Ks2BebrasAndUnpluggedHub = lazy(() =>
  import('./Ks2BebrasAndUnpluggedHub').then((m) => ({ default: m.Ks2BebrasAndUnpluggedHub }))
);
const Ks2DataAndSpreadsheetLab = lazy(() =>
  import('./Ks2DataAndSpreadsheetLab').then((m) => ({ default: m.Ks2DataAndSpreadsheetLab }))
);

export type PupilToolsSubTab =
  | 'scratch'
  | 'ks2-tools'
  | 'typing'
  | 'ai-trainer'
  | 'bebras'
  | 'data-lab';

interface PupilToolsHubViewProps {
  yearGroup: YearGroup;
  student?: Student | null;
  activeLesson: Lesson | null;
  activeUnit: Unit | null;
  toolsSubTab: PupilToolsSubTab;
  pupilYearToolCount: number;
  maxResources?: number | null;
  allowWordWallAndTools: boolean;
  onChangeSubTab: (sub: PupilToolsSubTab) => void;
  onBackToLesson: () => void;
}

export function PupilToolsHubView({
  yearGroup,
  student = null,
  activeLesson,
  activeUnit,
  toolsSubTab,
  pupilYearToolCount,
  maxResources = null,
  allowWordWallAndTools,
  onChangeSubTab,
  onBackToLesson,
}: PupilToolsHubViewProps) {
  if (!allowWordWallAndTools) {
    return (
      <section className="house-card-blue bg-white p-8 text-center space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-strand-systems">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="font-display text-xl font-extrabold text-ink-primary">
          Tools &amp; Guides are Paused by Your Teacher
        </h1>
        <p className="mx-auto max-w-md text-sm text-ink-secondary">
          Your teacher has paused the software guides for now. Go back to your lesson pack to carry
          on.
        </p>
        <button
          type="button"
          onClick={onBackToLesson}
          className="studio-btn-primary text-xs px-4 py-2"
        >
          Back to My Lesson
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-300 bg-white p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeSubTab('scratch')}
            className={
              toolsSubTab === 'scratch'
                ? 'studio-tab-active text-xs sm:text-sm px-4 py-2'
                : 'studio-tab-inactive text-xs sm:text-sm px-4 py-2'
            }
          >
            Scratch 3.0 Guide ({yearGroup})
          </button>
          <button
            type="button"
            onClick={() => onChangeSubTab('ks2-tools')}
            className={
              toolsSubTab === 'ks2-tools'
                ? 'studio-tab-active text-xs sm:text-sm px-4 py-2'
                : 'studio-tab-inactive text-xs sm:text-sm px-4 py-2'
            }
          >
            My {yearGroup} Software Tools ({pupilYearToolCount})
          </button>
          <button
            type="button"
            onClick={() => onChangeSubTab('typing')}
            className={
              toolsSubTab === 'typing'
                ? 'studio-tab-active text-xs sm:text-sm px-4 py-2'
                : 'studio-tab-inactive text-xs sm:text-sm px-4 py-2'
            }
          >
            <Keyboard className="h-4 w-4" />
            Touch-Typing Lab
          </button>
          <button
            type="button"
            onClick={() => onChangeSubTab('ai-trainer')}
            className={
              toolsSubTab === 'ai-trainer'
                ? 'studio-tab-active text-xs sm:text-sm px-4 py-2'
                : 'studio-tab-inactive text-xs sm:text-sm px-4 py-2'
            }
          >
            <Brain className="h-4 w-4" />
            AI Trainer Lab
          </button>
          <button
            type="button"
            onClick={() => onChangeSubTab('bebras')}
            className={
              toolsSubTab === 'bebras'
                ? 'studio-tab-active text-xs sm:text-sm px-4 py-2'
                : 'studio-tab-inactive text-xs sm:text-sm px-4 py-2'
            }
          >
            <Puzzle className="h-4 w-4" />
            Bebras CT &amp; Unplugged
          </button>
          <button
            type="button"
            onClick={() => onChangeSubTab('data-lab')}
            className={
              toolsSubTab === 'data-lab'
                ? 'studio-tab-active text-xs sm:text-sm px-4 py-2'
                : 'studio-tab-inactive text-xs sm:text-sm px-4 py-2'
            }
          >
            <Table2 className="h-4 w-4" />
            Spreadsheets &amp; Data
          </button>
        </div>
        <span className="px-2 text-xs font-semibold text-strand-systems-deep">
          Showing only tools &amp; guides for {yearGroup}
          {activeLesson ? ` · Lesson ${activeLesson.lessonNumber}` : ''}
        </span>
      </div>

      {toolsSubTab === 'scratch' ? (
        <ScratchFullExplorer
          yearGroup={yearGroup}
          activeLesson={activeLesson}
          activeUnit={activeUnit}
        />
      ) : toolsSubTab === 'typing' ? (
        <Ks2TypingLabTutor student={student} yearGroup={yearGroup} />
      ) : toolsSubTab === 'ai-trainer' ? (
        <Ks2AiTrainerLab student={student ?? undefined} />
      ) : toolsSubTab === 'bebras' ? (
        <Ks2BebrasAndUnpluggedHub student={student ?? undefined} />
      ) : toolsSubTab === 'data-lab' ? (
        <Ks2DataAndSpreadsheetLab student={student ?? undefined} />
      ) : (
        <ComputingToolsFullAtlas
          yearGroup={yearGroup}
          activeLesson={activeLesson}
          activeUnit={activeUnit}
          maxResources={maxResources}
        />
      )}
    </div>
  );
}
