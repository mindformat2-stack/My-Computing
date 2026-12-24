import { Lock } from 'lucide-react';
import { lazy } from 'react';
import type { Lesson, Unit, YearGroup } from '../../types/afl';

const ComputingToolsFullAtlas = lazy(() =>
  import('../shared/ComputingToolStudio').then((m) => ({ default: m.ComputingToolsFullAtlas }))
);
const ScratchFullExplorer = lazy(() =>
  import('../shared/ScratchVisualStudio').then((m) => ({ default: m.ScratchFullExplorer }))
);

interface PupilToolsHubViewProps {
  yearGroup: YearGroup;
  activeLesson: Lesson | null;
  activeUnit: Unit | null;
  toolsSubTab: 'scratch' | 'ks2-tools';
  pupilYearToolCount: number;
  maxResources?: number | null;
  allowWordWallAndTools: boolean;
  onChangeSubTab: (sub: 'scratch' | 'ks2-tools') => void;
  onBackToLesson: () => void;
}

export function PupilToolsHubView({
  yearGroup,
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
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2554D4]">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="font-display text-xl font-extrabold text-[#111827]">
          Tools &amp; Guides are Paused by Your Teacher
        </h1>
        <p className="mx-auto max-w-md text-sm text-[#475467]">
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
        </div>
        <span className="px-2 text-xs font-semibold text-indigo-900">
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
