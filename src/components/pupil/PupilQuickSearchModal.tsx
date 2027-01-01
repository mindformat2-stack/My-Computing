import { Award, BookOpen, Gamepad2, Search, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Lesson, Unit } from '../../types/afl';
import { magicSoundFx } from '../../utils/magicSoundFx';
import {
  buildPupilQuickSearchIndex,
  type PupilQuickSearchItem,
  searchPupilPortalItems,
} from '../../utils/pupilQuickSearch';

interface PupilQuickSearchModalProps {
  open: boolean;
  onClose: () => void;
  yearGroup: string;
  units: readonly Unit[];
  lessons: readonly Lesson[];
  earnedBadgeTitles?: readonly string[];
  onSelectItem: (item: PupilQuickSearchItem) => void;
}

const CATEGORY_LABELS: Record<PupilQuickSearchItem['category'], string> = {
  lesson: 'Lesson',
  vocabulary: 'Word Wall',
  game: 'Arcade Game',
  badge: 'Passport Badge',
};

export function PupilQuickSearchModal({
  open,
  onClose,
  yearGroup,
  units,
  lessons,
  earnedBadgeTitles,
  onSelectItem,
}: PupilQuickSearchModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const indexItems = useMemo(
    () =>
      buildPupilQuickSearchIndex({
        yearGroup,
        units,
        lessons,
        earnedBadgeTitles,
      }),
    [yearGroup, units, lessons, earnedBadgeTitles]
  );

  const results = useMemo(
    () => searchPupilPortalItems(indexItems, query, 14),
    [indexItems, query]
  );

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    window.setTimeout(() => inputRef.current?.focus(), 20);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleChoose = (item: PupilQuickSearchItem) => {
    magicSoundFx.playTap();
    onSelectItem(item);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-16 sm:pt-24 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Quick search lessons, vocabulary, mini-games, and badges"
      onClick={onClose}
    >
      <div
        className="liquid-glass-card w-full max-w-2xl overflow-hidden rounded-2xl border-2 border-blue-900/25 dark:border-blue-400/35 bg-white/95 dark:bg-slate-900/95 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-700 px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-blue-900 dark:text-amber-300" />
          <input
            id="pupil-quick-search-input"
            ref={inputRef}
            type="text"
            aria-label={`Search ${yearGroup} lessons, vocabulary, mini-games, and badges`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(results.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && results[activeIndex]) {
                e.preventDefault();
                handleChoose(results[activeIndex]);
              }
            }}
            placeholder={`Search ${yearGroup} lessons, words, games, or badges…`}
            className="w-full bg-transparent text-base font-semibold text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick search"
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scoped Results List */}
        <div className="max-h-[60vh] overflow-y-auto p-2.5 space-y-1.5">
          {results.length === 0 ? (
            <div className="rounded-xl p-6 text-center text-sm font-semibold text-slate-600 dark:text-slate-300">
              No {yearGroup} lessons, words, games, or badges matched &ldquo;{query}&rdquo;.
            </div>
          ) : (
            results.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleChoose(item)}
                  className={`min-h-[48px] w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                    active
                      ? 'border-blue-900 bg-blue-50 dark:border-amber-400 dark:bg-blue-950/70'
                      : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-900 text-amber-300">
                      {item.category === 'lesson' && <BookOpen className="h-4 w-4" />}
                      {item.category === 'vocabulary' && <Sparkles className="h-4 w-4" />}
                      {item.category === 'game' && <Gamepad2 className="h-4 w-4" />}
                      {item.category === 'badge' && <Award className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg border border-blue-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 font-mono text-xs font-extrabold text-blue-900 dark:text-amber-300">
                    {CATEGORY_LABELS[item.category]}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Shortcut Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-900/90 px-4 py-2 text-xs text-slate-600 dark:text-slate-300">
          <span>Scoped strictly to {yearGroup} lessons, words, games &amp; badges</span>
          <span className="font-mono font-bold">↑↓ Navigate · Enter Open · Esc Close</span>
        </div>
      </div>
    </div>
  );
}
