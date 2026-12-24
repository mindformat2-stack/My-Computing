import { BookOpen, Layers, Lock, RotateCw, Search, Wand2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { lazy, useMemo, useState } from 'react';
import { lookupArabicComputingTerm } from '../../data/arabicComputingGlossary';
import type { Lesson, Student, TermId, Unit } from '../../types/afl';
import { HouseStyleIcon } from '../shared/SchoolBrandMark';
import { SpeechButton } from '../shared/SpeechButton';
import { getUnitFlipCardTheme, UnitFlipCardBackdrop } from '../shared/UnitFlipCardBackdrop';

const MagicalWordRealm = lazy(() =>
  import('./MagicalWordRealm').then((m) => ({ default: m.MagicalWordRealm }))
);

interface PupilWordWallViewProps {
  student: Student;
  displayedUnit: Unit;
  yearGroupUnits: Unit[];
  termScopedUnits: Unit[];
  unitLessons: Lesson[];
  selectedTerm: TermId;
  currentTerm: TermId;
  pastTerms: TermId[];
  allowPastLearning: boolean;
  allowWordWallAndTools: boolean;
  showArabicGlossary: boolean;
  restrictToCurrentLesson?: boolean;
  onSelectTerm: (term: TermId, firstUnitId?: string) => void;
  onSelectUnit: (unitId: string) => void;
  onBackToLesson: () => void;
}

export function PupilWordWallView({
  student,
  displayedUnit,
  yearGroupUnits,
  termScopedUnits,
  unitLessons,
  selectedTerm,
  currentTerm,
  pastTerms,
  allowPastLearning,
  allowWordWallAndTools,
  showArabicGlossary,
  restrictToCurrentLesson = false,
  onSelectTerm,
  onSelectUnit,
  onBackToLesson,
}: PupilWordWallViewProps) {
  const [wordTabMode, setWordTabMode] = useState<'magic' | 'dictionary'>('magic');
  const [flashcardMode, setFlashcardMode] = useState(false);
  const [flippedTerms, setFlippedTerms] = useState<Record<string, boolean>>({});
  const [wordSearch, setWordSearch] = useState('');

  const filteredWordWall = useMemo(() => {
    const q = wordSearch.trim().toLowerCase();
    if (!q) return displayedUnit.wordWall;
    return displayedUnit.wordWall.filter(
      (item) => item.term.toLowerCase().includes(q) || item.definition.toLowerCase().includes(q)
    );
  }, [displayedUnit, wordSearch]);

  if (!allowWordWallAndTools) {
    return (
      <section className="house-card-blue bg-white p-8 text-center space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2554D4]">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="font-display text-xl font-extrabold text-[#111827]">
          Word Wall is Paused by Your Teacher
        </h1>
        <p className="mx-auto max-w-md text-sm text-[#475467]">
          Your teacher has paused the Word Wall during this lesson so you can focus on your lesson
          pack.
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <HouseStyleIcon id="word-wall" className="h-10 w-10" />
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
              Magic Word Game &amp; Word Wall
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              Practise key words for {displayedUnit.title} with fun word games, flip cards and
              read-aloud meanings.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWordTabMode('magic')}
            className={
              wordTabMode === 'magic'
                ? 'studio-tab-active text-xs sm:text-sm px-4 py-2'
                : 'studio-tab-inactive text-xs sm:text-sm px-4 py-2'
            }
          >
            <Wand2 className="h-4 w-4" />
            Magical Word Game
          </button>
          <button
            type="button"
            onClick={() => setWordTabMode('dictionary')}
            className={
              wordTabMode === 'dictionary'
                ? 'studio-tab-active text-xs sm:text-sm px-4 py-2'
                : 'studio-tab-inactive text-xs sm:text-sm px-4 py-2'
            }
          >
            <BookOpen className="h-4 w-4" />
            Word Wall &amp; Flashcards
          </button>
        </div>
      </div>

      {yearGroupUnits.length > 1 && !restrictToCurrentLesson && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-200 bg-white p-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-700 mr-1">
              {selectedTerm === currentTerm ? 'Current Term:' : 'Past Learning:'}
            </span>
            <button
              type="button"
              onClick={() => {
                const firstInTerm = yearGroupUnits.find((u) => u.term === currentTerm);
                onSelectTerm(currentTerm, firstInTerm?.id);
              }}
              className={
                selectedTerm === currentTerm
                  ? 'studio-tab-active text-xs px-3 py-1.5'
                  : 'studio-tab-inactive text-xs px-3 py-1.5'
              }
            >
              {currentTerm}
            </button>
            {allowPastLearning &&
              pastTerms.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    const firstInTerm = yearGroupUnits.find((u) => u.term === t);
                    onSelectTerm(t, firstInTerm?.id);
                  }}
                  className={
                    selectedTerm === t
                      ? 'studio-tab-active text-xs px-3 py-1.5'
                      : 'studio-tab-inactive text-xs px-3 py-1.5'
                  }
                >
                  Past: {t}
                </button>
              ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 w-full">
            {(termScopedUnits.length > 0 ? termScopedUnits : yearGroupUnits).map((u) => {
              const active = u.id === displayedUnit.id;
              const label = u.title.startsWith('Unit ')
                ? u.title
                : `Unit ${u.unitNumber ?? ''}: ${u.title}`;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onSelectUnit(u.id)}
                  title={label}
                  className={`${
                    active ? 'studio-tab-active' : 'studio-tab-inactive'
                  } h-9 w-full justify-start sm:justify-center text-xs px-3`}
                >
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {wordTabMode === 'magic' ? (
        <MagicalWordRealm student={student} unit={displayedUnit} unitLessons={unitLessons} />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setFlashcardMode((m) => !m);
                setFlippedTerms({});
              }}
              className={
                flashcardMode
                  ? 'studio-btn-primary text-xs px-3.5 py-2'
                  : 'studio-btn-secondary text-xs px-3.5 py-2'
              }
            >
              <Layers className="h-3.5 w-3.5" />
              {flashcardMode ? 'Exit Flashcard Practice' : 'Flashcard Practice'}
            </button>
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                placeholder="Search computing words…"
                value={wordSearch}
                onChange={(e) => setWordSearch(e.target.value)}
                className="studio-input w-full pl-10 bg-white"
              />
            </div>
          </div>

          {filteredWordWall.length === 0 ? (
            <div className="studio-card p-10 text-center">
              <BookOpen className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-700">
                No vocabulary cards match “{wordSearch}”.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredWordWall.map((entry, idx) => {
                const flipped = Boolean(flippedTerms[entry.term]);
                const wordCardTheme = getUnitFlipCardTheme(displayedUnit);
                const arabicEntry = showArabicGlossary
                  ? lookupArabicComputingTerm(entry.term)
                  : null;

                if (flashcardMode) {
                  return (
                    <motion.div
                      key={entry.term}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(idx * 0.03, 0.2), duration: 0.2 }}
                      className="perspective-1200"
                    >
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() =>
                          setFlippedTerms((prev) => ({ ...prev, [entry.term]: !flipped }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setFlippedTerms((prev) => ({ ...prev, [entry.term]: !flipped }));
                          }
                        }}
                        className="w-full cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-700"
                      >
                        <AnimatePresence mode="wait" initial={false}>
                          {!flipped ? (
                            <motion.div
                              key={`wc-front-${entry.term}`}
                              initial={{ rotateY: -80, opacity: 0 }}
                              animate={{ rotateY: 0, opacity: 1 }}
                              exit={{ rotateY: 80, opacity: 0 }}
                              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                              className={`relative min-h-[180px] rounded-2xl overflow-hidden flex flex-col justify-between gap-2 p-5 text-left border-2 shadow-sm transition-colors ${wordCardTheme.frontBorderClass} ${wordCardTheme.frontHoverBorderClass} ${wordCardTheme.frontSurfaceClass}`}
                            >
                              <UnitFlipCardBackdrop
                                unit={displayedUnit}
                                side="front"
                                variant="grid"
                              />
                              <div className="relative z-10 flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wide text-[#475467]">
                                <span>Key Term · {displayedUnit.yearGroup}</span>
                                <RotateCw
                                  className={`h-3.5 w-3.5 ${wordCardTheme.frontAccentTextClass}`}
                                />
                              </div>
                              <h2 className="relative z-10 my-2 font-display text-xl font-extrabold text-[#111827]">
                                {entry.term}
                              </h2>
                              <div
                                className={`relative z-10 text-xs font-semibold ${wordCardTheme.frontAccentTextClass}`}
                              >
                                Tap to flip &amp; reveal meaning
                              </div>
                            </motion.div>
                          ) : (
                            <motion.div
                              key={`wc-back-${entry.term}`}
                              initial={{ rotateY: 80, opacity: 0 }}
                              animate={{ rotateY: 0, opacity: 1 }}
                              exit={{ rotateY: -80, opacity: 0 }}
                              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                              className={`relative min-h-[180px] rounded-2xl overflow-hidden flex flex-col justify-between gap-2 p-5 text-left border-2 shadow-sm ${wordCardTheme.backBorderClass} ${wordCardTheme.backSurfaceClass}`}
                            >
                              <UnitFlipCardBackdrop
                                unit={displayedUnit}
                                side="back"
                                variant="grid"
                              />
                              <div
                                className={`relative z-10 flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wide ${wordCardTheme.backAccentTextClass}`}
                              >
                                <span>{entry.term}</span>
                                <RotateCw className="h-3.5 w-3.5" />
                              </div>
                              <p className="relative z-10 my-2 text-sm leading-relaxed text-[#111827] font-medium">
                                {entry.definition}
                              </p>
                              {arabicEntry && (
                                <div
                                  dir="rtl"
                                  lang="ar"
                                  className="relative z-10 rounded-xl border border-amber-300 bg-amber-50/95 px-3 py-1.5 text-right"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-black text-amber-950">
                                      {arabicEntry.arabic}
                                    </span>
                                    <span
                                      dir="ltr"
                                      className="font-mono text-[10px] font-bold text-amber-800"
                                    >
                                      {arabicEntry.phonetic}
                                    </span>
                                  </div>
                                  <p className="text-[11px] font-medium text-amber-950/90">
                                    {arabicEntry.simpleArabicDef}
                                  </p>
                                </div>
                              )}
                              <div
                                className={`relative z-10 text-xs font-semibold ${wordCardTheme.backAccentTextClass}`}
                              >
                                Tap to flip back
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </motion.div>
                  );
                }

                return (
                  <motion.div
                    key={entry.term}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(idx * 0.03, 0.2), duration: 0.2 }}
                    whileHover={{ y: -3 }}
                    className="studio-card-interactive flex flex-col justify-between p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="font-display text-lg font-bold text-slate-900">
                          {entry.term}
                        </h2>
                        <SpeechButton
                          text={`${entry.term}. ${entry.definition}`}
                          label={`Read ${entry.term} aloud`}
                        />
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                        {entry.definition}
                      </p>
                      {arabicEntry && (
                        <div
                          dir="rtl"
                          lang="ar"
                          className="mt-3 rounded-xl border border-amber-300 bg-amber-50/90 px-3 py-2 text-right"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-black text-amber-950">
                              {arabicEntry.arabic}
                            </span>
                            <span
                              dir="ltr"
                              className="font-mono text-[10px] font-bold text-amber-800"
                            >
                              {arabicEntry.phonetic}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs font-medium text-amber-950/90">
                            {arabicEntry.simpleArabicDef}
                          </p>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
