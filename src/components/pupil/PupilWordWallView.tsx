import { BookOpen, CheckCircle2, Headphones, Layers, Lock, RotateCw, Search } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { lookupArabicComputingTerm } from '../../data/arabicComputingGlossary';
import { getNcceUnitReference, getOfficialNcceVocabForUnit } from '../../data/ncceKs2CurriculumMap';
import type { Lesson, Student, TermId, Unit } from '../../types/afl';
import { announceToScreenReader } from '../shared/ScreenReaderAnnouncer';
import { HouseStyleIcon } from '../shared/SchoolBrandMark';
import { SpeechButton } from '../shared/SpeechButton';
import { getUnitFlipCardTheme, UnitFlipCardBackdrop } from '../shared/UnitFlipCardBackdrop';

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
  student: _student,
  displayedUnit,
  yearGroupUnits,
  termScopedUnits,
  unitLessons: _unitLessons,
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
  const [flashcardMode, setFlashcardMode] = useState(false);
  const [audioDrillMode, setAudioDrillMode] = useState(false);
  const [drillIndex, setDrillIndex] = useState(0);
  const [drillScore, setDrillScore] = useState(0);
  const [drillPicked, setDrillPicked] = useState<string | null>(null);
  const [flippedTerms, setFlippedTerms] = useState<Record<string, boolean>>({});
  const [wordSearch, setWordSearch] = useState('');

  useEffect(() => {
    setDrillIndex(0);
    setDrillScore(0);
    setDrillPicked(null);
  }, [displayedUnit.id]);

  const drillRounds = useMemo(() => {
    const words = displayedUnit.wordWall ?? [];
    if (words.length < 2) return [];
    return words.map((entry, idx) => {
      const distractors = words
        .filter((w) => w.term !== entry.term)
        .sort((a, b) => ((a.term.length + idx) % 5) - ((b.term.length + idx) % 5))
        .slice(0, 3)
        .map((w) => w.term);
      const slot = (idx * 3 + entry.term.length) % (distractors.length + 1);
      const options = [...distractors];
      options.splice(slot, 0, entry.term);
      return {
        term: entry.term,
        definition: entry.definition,
        arabic: lookupArabicComputingTerm(entry.term)?.arabic,
        options,
      };
    });
  }, [displayedUnit]);

  const filteredWordWall = useMemo(() => {
    const q = wordSearch.trim().toLowerCase();
    if (!q) return displayedUnit.wordWall;
    return displayedUnit.wordWall.filter(
      (item) => item.term.toLowerCase().includes(q) || item.definition.toLowerCase().includes(q)
    );
  }, [displayedUnit, wordSearch]);

  const ncceUnitRef = useMemo(() => getNcceUnitReference(displayedUnit), [displayedUnit]);
  const officialNcceTerms = useMemo(() => getOfficialNcceVocabForUnit(displayedUnit), [displayedUnit]);

  if (!allowWordWallAndTools) {
    return (
      <section className="house-card-blue bg-white dark:bg-slate-900 p-8 text-center space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-strand-systems dark:text-blue-300">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="font-display text-xl font-extrabold text-ink-primary">
          Word Wall is Paused by Your Teacher
        </h1>
        <p className="mx-auto max-w-md text-sm text-ink-secondary">
          Your teacher has paused the Word Wall during this lesson so you can focus on your lesson
          activity.
        </p>
        <button
          type="button"
          onClick={onBackToLesson}
          className="studio-btn-primary text-xs px-4 py-2 min-h-[44px]"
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
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                Word Wall &amp; Flashcards
              </h1>
              {ncceUnitRef && (
                <span className="inline-flex items-center rounded-lg border border-blue-200 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/60 px-2.5 py-0.5 font-mono text-xs font-extrabold text-blue-900 dark:text-blue-200">
                  Unit {ncceUnitRef.quickCode} · {ncceUnitRef.recommendedSoftwareOrHardware}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Practise official KS2 Computing vocabulary for {displayedUnit.title} with flip cards and read-aloud meanings.
            </p>
          </div>
        </div>
      </div>

      {yearGroupUnits.length > 1 && !restrictToCurrentLesson && (
        <div className="liquid-glass-card rounded-2xl p-3">
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 mr-1">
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
                  ? 'studio-tab-active min-h-[48px] text-xs px-3.5 py-2'
                  : 'studio-tab-inactive min-h-[48px] text-xs px-3.5 py-2'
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
                      ? 'studio-tab-active min-h-[48px] text-xs px-3.5 py-2'
                      : 'studio-tab-inactive min-h-[48px] text-xs px-3.5 py-2'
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
                  } min-h-[48px] w-full justify-start sm:justify-center text-xs px-3`}
                >
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
          </div>
        </div>
      )}

      {true && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAudioDrillMode(false);
                  setFlashcardMode((m) => !m);
                  setFlippedTerms({});
                }}
                className={
                  flashcardMode && !audioDrillMode
                    ? 'studio-btn-primary min-h-[48px] text-xs px-4 py-2 border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150'
                    : 'studio-btn-secondary min-h-[48px] text-xs px-4 py-2 border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150'
                }
              >
                <Layers className="h-3.5 w-3.5" />
                {flashcardMode && !audioDrillMode ? 'Exit Flashcard Practice' : 'Flashcard Practice'}
              </button>
              {drillRounds.length >= 2 && (
                <button
                  type="button"
                  onClick={() => {
                    setFlashcardMode(false);
                    setAudioDrillMode((m) => !m);
                    setDrillIndex(0);
                    setDrillScore(0);
                    setDrillPicked(null);
                  }}
                  className={
                    audioDrillMode
                      ? 'studio-btn-primary min-h-[48px] text-xs px-4 py-2 border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150'
                      : 'studio-btn-secondary min-h-[48px] text-xs px-4 py-2 border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150'
                  }
                >
                  <Headphones className="h-3.5 w-3.5" />
                  {audioDrillMode ? 'Exit Audio-Match Drill' : 'Audio-Match Drill'}
                </button>
              )}
            </div>
            {!audioDrillMode && (
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  aria-label="Search computing words…"
                  type="search"
                  placeholder="Search computing words…"
                  value={wordSearch}
                  onChange={(e) => setWordSearch(e.target.value)}
                  className="studio-input min-h-[48px] w-full pl-10 bg-white dark:bg-slate-900"
                />
              </div>
            )}
          </div>

          {!audioDrillMode && officialNcceTerms.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/75 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                  Official KS2 Curriculum Vocabulary ({officialNcceTerms.length} words)
                </span>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Tap a word to check its Arabic meaning or filter flashcards
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {officialNcceTerms.map((term) => {
                  const ar = showArabicGlossary ? lookupArabicComputingTerm(term) : null;
                  return (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setWordSearch((prev) => (prev.toLowerCase() === term.toLowerCase() ? '' : term))}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                        wordSearch.toLowerCase() === term.toLowerCase()
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:border-blue-500'
                      }`}
                    >
                      <bdi dir="ltr">{term}</bdi>
                      {ar && (
                        <span dir="rtl" lang="ar" className="font-arabic text-xs opacity-90">
                          · {ar.arabic}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {audioDrillMode && drillRounds.length >= 2 ? (
            (() => {
              const finished = drillIndex >= drillRounds.length;
              if (finished) {
                return (
                  <section
                    aria-label="Audio-Match Vocabulary Drill Complete"
                    className="studio-card p-6 sm:p-8 text-center space-y-3 border-2 border-strand-programming/30 bg-emerald-50/40 dark:bg-emerald-950/45 dark:border-emerald-700/70"
                  >
                    <CheckCircle2 className="mx-auto h-10 w-10 text-strand-programming" />
                    <h2 className="font-display text-xl font-black text-ink-primary">
                      Audio-Match Complete: {drillScore} / {drillRounds.length}
                    </h2>
                    <p className="text-sm text-ink-secondary max-w-md mx-auto">
                      Brilliant Computing vocabulary practice for {displayedUnit.title}!
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDrillIndex(0);
                          setDrillScore(0);
                          setDrillPicked(null);
                        }}
                        className="studio-btn-primary min-h-[48px] px-5 text-xs border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                        Play Again
                      </button>
                      <button
                        type="button"
                        onClick={() => setAudioDrillMode(false)}
                        className="studio-btn-secondary min-h-[48px] px-4 text-xs"
                      >
                        Back to Word Wall
                      </button>
                    </div>
                  </section>
                );
              }
              const round = drillRounds[drillIndex];
              const isRight = drillPicked === round.term;
              return (
                <section
                  aria-label="Audio-Match Vocabulary Drill"
                  className="studio-card p-5 sm:p-6 space-y-4 border-2 border-strand-systems/25"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-lg bg-strand-systems-tint border border-strand-systems/25 px-2.5 py-1 font-mono text-xs font-extrabold text-strand-systems-deep tabular-nums">
                      Word {drillIndex + 1} of {drillRounds.length} · Score {drillScore}
                    </span>
                    <SpeechButton
                      text={round.definition}
                      label="Hear definition read aloud"
                      size="md"
                    />
                  </div>
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-canvas p-4 space-y-1.5">
                    <p className="font-mono text-xs font-extrabold text-ink-secondary">
                      Which Computing word matches this meaning?
                    </p>
                    <p className="font-sans text-base sm:text-lg font-bold text-ink-primary leading-relaxed">
                      “{round.definition}”
                    </p>
                    {showArabicGlossary && round.arabic && (
                      <p
                        dir="rtl"
                        lang="ar"
                        className="font-arabic inline-block rounded-lg bg-strand-programming-tint px-2.5 py-1 text-xs font-bold text-strand-programming-deep"
                      >
                        تلميح بالعربية: {round.arabic}
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {round.options.map((opt) => {
                      const picked = drillPicked === opt;
                      const style = drillPicked
                        ? opt === round.term
                          ? 'border-strand-programming bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100 font-extrabold'
                          : picked
                            ? 'border-strand-media bg-strand-media-tint text-strand-media-deep'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-400'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-ink-primary hover:border-strand-systems hover:bg-strand-systems-tint/40';
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={Boolean(drillPicked)}
                          onClick={() => {
                            setDrillPicked(opt);
                            const correct = opt === round.term;
                            if (correct) setDrillScore((s) => s + 1);
                            announceToScreenReader(
                              correct
                                ? `Correct! ${round.term} matches that definition.`
                                : `Not quite. The matching Computing word is ${round.term}.`
                            );
                          }}
                          className={`min-h-[48px] rounded-xl border-2 px-4 py-2.5 text-left font-display text-sm font-bold transition-colors ${style}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {drillPicked && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <p
                        className={`text-xs sm:text-sm font-bold ${
                          isRight ? 'text-emerald-800 dark:text-emerald-300' : 'text-strand-data-deep'
                        }`}
                      >
                        {isRight
                          ? `Spot on! “${round.term}” is the exact Computing word.`
                          : `Good try — the exact Computing word is “${round.term}”.`}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setDrillIndex((i) => i + 1);
                          setDrillPicked(null);
                        }}
                        className="studio-btn-primary min-h-[48px] px-4 text-xs border-b-4 active:border-b-0 active:translate-y-[3px] transition-all duration-150"
                      >
                        {drillIndex + 1 === drillRounds.length ? 'See My Score' : 'Next Word →'}
                      </button>
                    </div>
                  )}
                </section>
              );
            })()
          ) : filteredWordWall.length === 0 ? (
            <div className="studio-card p-10 text-center">
              <BookOpen className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                No flashcard definitions match “{wordSearch}”.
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
                        className="w-full cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-strand-systems-deep"
                      >
                        <AnimatePresence mode="wait" initial={false}>
                          {!flipped ? (
                            <motion.div
                              key={`wc-front-${entry.term}`}
                              initial={{ rotateY: -80, opacity: 0 }}
                              animate={{ rotateY: 0, opacity: 1 }}
                              exit={{ rotateY: 80, opacity: 0 }}
                              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                              className={`relative min-h-[188px] rounded-2xl overflow-hidden flex flex-col justify-between gap-2.5 p-5 sm:p-6 text-left border shadow-[0_12px_28px_-14px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] transition-all ${wordCardTheme.frontBorderClass} ${wordCardTheme.frontHoverBorderClass} ${wordCardTheme.frontSurfaceClass}`}
                            >
                              <UnitFlipCardBackdrop
                                unit={displayedUnit}
                                side="front"
                                variant="grid"
                              />
                              <div className="relative z-10 flex items-center justify-between gap-2 text-xs font-semibold tracking-wide text-ink-secondary">
                                <span>Key Term · {displayedUnit.yearGroup}</span>
                                <RotateCw
                                  className={`h-3.5 w-3.5 ${wordCardTheme.frontAccentTextClass}`}
                                />
                              </div>
                              <h2 className="relative z-10 my-2 font-display text-xl font-extrabold text-ink-primary">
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
                              className={`relative min-h-[188px] rounded-2xl overflow-hidden flex flex-col justify-between gap-2.5 p-5 sm:p-6 text-left border shadow-[0_12px_28px_-14px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] ${wordCardTheme.backBorderClass} ${wordCardTheme.backSurfaceClass}`}
                            >
                              <UnitFlipCardBackdrop
                                unit={displayedUnit}
                                side="back"
                                variant="grid"
                              />
                              <div
                                className={`relative z-10 flex items-center justify-between gap-2 text-xs font-semibold tracking-wide ${wordCardTheme.backAccentTextClass}`}
                              >
                                <span>{entry.term}</span>
                                <RotateCw className="h-3.5 w-3.5" />
                              </div>
                              <p className="relative z-10 my-2 text-sm leading-relaxed text-ink-primary font-medium">
                                {entry.definition}
                              </p>
                              {arabicEntry && (
                                <div
                                  dir="rtl"
                                  lang="ar"
                                  className="font-arabic relative z-10 rounded-xl border border-amber-300 dark:border-amber-600/70 bg-amber-50/95 dark:bg-amber-950/65 px-3 py-1.5 text-right"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-black text-amber-950 dark:text-amber-100">
                                      {arabicEntry.arabic}
                                    </span>
                                    <bdi
                                      dir="ltr"
                                      className="font-mono text-xs font-bold text-amber-800 dark:text-amber-300"
                                    >
                                      {arabicEntry.phonetic}
                                    </bdi>
                                  </div>
                                  <p className="text-xs font-medium text-amber-950/90 dark:text-amber-200">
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
                        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                          {entry.term}
                        </h2>
                        <SpeechButton
                          text={`${entry.term}. ${entry.definition}`}
                          label={`Read ${entry.term} aloud`}
                        />
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {entry.definition}
                      </p>
                      {arabicEntry && (
                        <div
                          dir="rtl"
                          lang="ar"
                          className="font-arabic mt-3 rounded-xl border border-amber-300 dark:border-amber-600/70 bg-amber-50/90 dark:bg-amber-950/65 px-3 py-2 text-right"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-black text-amber-950 dark:text-amber-100">
                              {arabicEntry.arabic}
                            </span>
                            <bdi
                              dir="ltr"
                              className="font-mono text-xs font-bold text-amber-800 dark:text-amber-300"
                            >
                              {arabicEntry.phonetic}
                            </bdi>
                          </div>
                          <p className="mt-0.5 text-xs font-medium text-amber-950/90 dark:text-amber-200">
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
