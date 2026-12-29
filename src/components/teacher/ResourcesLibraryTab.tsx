import {
  Blocks,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileText,
  FolderOpen,
  Gamepad2,
  GraduationCap,
  Layers,
  Link2,
  Plus,
  Presentation,
  Printer,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { type FormEvent, lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  getEffectiveTermContext,
  getTeachingWeeksForTerm,
  resolveTermSchedule,
} from '../../data/academicCalendar';
import { isScratchUnit } from '../../data/scratchVisualLibrary';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type {
  AidCategory,
  Lesson,
  LessonResourceLink,
  TermId,
  Unit,
  YearGroup,
} from '../../types/afl';
import { normaliseStrand } from '../../utils/awardsAndLabHelpers';
import { escapePrintHtml, printHtmlDocument } from '../../utils/printHelper';
import { toSafeResourceHref } from '../../utils/urlSafety';
import { HomeLearningPackView } from '../pupil/HomeLearningPackView';
import {
  ComputingToolsFullAtlas,
  TeacherToolBoardCard,
} from '../shared/ComputingToolStudio';
import { HouseStyleLoader } from '../shared/HouseStyleLoader';
import {
  ScratchFullExplorer,
  TeacherScratchBoardStrip,
} from '../shared/ScratchVisualStudio';
import { Year3OnlineSafetyCharter } from '../shared/Year3OnlineSafetyCharter';
import { ExtraResourceLinksPanel } from './ExtraResourceLinksPanel';
import { LessonPlanAndExitTicketView } from './LessonPlanAndExitTicketView';
import { TeacherAnswerKeysPanel } from './TeacherAnswerKeysPanel';
import type { PlanningSubView } from './TeacherPlanningTab';
import { PrismSelect } from '../shared/PrismSelect';

const LessonPresentationDeck = lazy(() =>
  import('../shared/LessonPresentationDeck').then((m) => ({ default: m.LessonPresentationDeck }))
);
const LessonVisualConceptBoard = lazy(() =>
  import('../shared/LessonVisualConceptBoard').then((m) => ({
    default: m.LessonVisualConceptBoard,
  }))
);

export interface ResourcesLibraryFilterPreset {
  yearGroup?: YearGroup;
  term?: TermId;
  query?: string;
  nonce: number;
}

interface ResourcesLibraryTabProps {
  initialFilter?: ResourcesLibraryFilterPreset | null;
  onJumpToPlanning?: (params: {
    yearGroup: YearGroup;
    term: TermId;
    lessonId: string;
    subView?: PlanningSubView;
  }) => void;
}

type LibraryCollection = 'lessons' | 'atlases' | 'aids' | 'custom' | 'answer-keys' | 'extra-links';
type PreviewKind = 'slides' | 'visual-board' | 'study-card' | 'exit-tickets' | 'help-packs';

interface PreviewModalState {
  kind: PreviewKind;
  lesson: Lesson;
  unit: Unit;
  weekLabel: string;
  dateRangeLabel: string;
}

const YEAR_GROUPS: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
const TERMS: TermId[] = ['Term 1', 'Term 2', 'Term 3'];

const OFFICIAL_SCHOOL_DOCS = [
  {
    id: 'doc-stp-template',
    title: 'NIS West Bay Short Term Planning Template',
    subtitle: 'Official blank A4 landscape school planning template (PDF)',
    url: '/assets/aistudio/Planning_Template_copy_684f92a8.pdf',
    tag: 'Official Template',
  },
  {
    id: 'doc-newton-calendar',
    title: 'Newton Group Academic Calendar 2026–2027',
    subtitle: 'Full academic year calendar with term starts, holidays & assessment windows (PDF)',
    url: '/assets/aistudio/Newton_Group_Calendar_2026-2027__1__30535534.pdf',
    tag: '2026–2027 Calendar',
  },
  {
    id: 'doc-term-dates',
    title: 'NIS West Bay Official Term Dates 2026–2027',
    subtitle: 'Quick reference term dates sheet for staff & parents (PDF)',
    url: '/assets/aistudio/Term_Dates_2026_-_2027__1__553f8ab6.pdf',
    tag: 'Term Dates',
  },
];

const AID_CATEGORY_LABELS: Record<AidCategory, { label: string; style: string }> = {
  'starter-scaffold': {
    label: 'Guided Support',
    style: 'border-amber-300 bg-amber-50 text-amber-900',
  },
  'visual-walkthrough': {
    label: 'Visual Walkthrough',
    style: 'border-blue-300 bg-strand-systems-tint text-strand-systems-deep',
  },
  'stretch-challenge': {
    label: 'Greater Depth',
    style: 'border-blue-300 bg-strand-systems-tint text-strand-systems-deep',
  },
  'parent-home-guide': {
    label: 'Home & Family Guide',
    style: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  },
};

export function ResourcesLibraryTab({
  initialFilter,
  onJumpToPlanning,
}: ResourcesLibraryTabProps) {
  const db = useAfLDatabase();
  const [collection, setCollection] = useState<LibraryCollection>('lessons');
  const [yearFilter, setYearFilter] = useState<YearGroup | 'All'>('All');
  const [termFilter, setTermFilter] = useState<TermId | 'All'>(
    () => getEffectiveTermContext(db.settings.schedule).currentTerm
  );
  const [aidCategoryFilter, setAidCategoryFilter] = useState<AidCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Reference Atlas Sub-View
  const [atlasView, setAtlasView] = useState<'scratch' | 'tools' | 'safety'>('scratch');

  // Preview Modal
  const [previewModal, setPreviewModal] = useState<PreviewModalState | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Custom resource attachment form
  const [customYear, setCustomYear] = useState<YearGroup>('Year 3');
  const [customTerm, setCustomTerm] = useState<TermId>(
    () => getEffectiveTermContext(db.settings.schedule).currentTerm
  );
  const [customLessonId, setCustomLessonId] = useState<string>('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkKind, setLinkKind] = useState<LessonResourceLink['kind']>('slides');
  const [linkNote, setLinkNote] = useState('');
  const [bulkCsv, setBulkCsv] = useState('');
  const [showBulkImport, setShowBulkImport] = useState(false);

  // Quick class selector for pushing Help Packs directly from Resources Library
  const [pushClassByYear, setPushClassByYear] = useState<Record<YearGroup, string>>({
    'Year 3': '',
    'Year 4': '',
    'Year 5': '',
    'Year 6': '',
  });

  useLockBodyScroll(Boolean(previewModal));

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    if (!initialFilter) return;
    if (initialFilter.yearGroup) setYearFilter(initialFilter.yearGroup);
    if (initialFilter.term) setTermFilter(initialFilter.term);
    if (initialFilter.query !== undefined) setSearchQuery(initialFilter.query);
    setCollection('lessons');
  }, [initialFilter]);

  // Precompute default class per Year Group
  const classesByYear = useMemo(() => {
    const map: Record<YearGroup, string[]> = {
      'Year 3': [],
      'Year 4': [],
      'Year 5': [],
      'Year 6': [],
    };
    db.classStates.forEach((cs) => {
      if (map[cs.yearGroup] && !map[cs.yearGroup].includes(cs.className)) {
        map[cs.yearGroup].push(cs.className);
      }
    });
    (Object.keys(map) as YearGroup[]).forEach((yg) => map[yg].sort());
    return map;
  }, [db.classStates]);

  // Build unified index of ALL 144 lessons across ALL 4 Year Groups & ALL 3 Terms with their scheduled week
  const allIndexedLessons = useMemo(() => {
    const rows: Array<{
      lesson: Lesson;
      unit: Unit;
      yearGroup: YearGroup;
      term: TermId;
      weekNumber: number;
      weekLabel: string;
      dateRangeLabel: string;
      strand: string;
    }> = [];

    for (const yg of YEAR_GROUPS) {
      for (const term of TERMS) {
        const unitsForTerm = db.units
          .filter((u) => !u.isArchived && u.yearGroup === yg && u.term === term)
          .sort((a, b) => (a.unitNumber ?? 0) - (b.unitNumber ?? 0));
        const slots = resolveTermSchedule({
          yearGroup: yg,
          term,
          lessons: db.lessons,
          unitIdsForTerm: unitsForTerm.map((u) => u.id),
          schedule: db.settings.schedule,
        });
        const teachingWeeks = getTeachingWeeksForTerm(term);
        let fallbackIdx = 0;

        slots.forEach((slot) => {
          if (slot.week.isHoliday || !slot.lesson) return;
          const unit = unitsForTerm.find((u) => u.id === slot.lesson!.unitId);
          if (!unit) return;
          const weekNum = slot.week.teachingWeekNumber ?? fallbackIdx + 1;
          const fallbackWeek = teachingWeeks[fallbackIdx];
          fallbackIdx += 1;
          rows.push({
            lesson: slot.lesson,
            unit,
            yearGroup: yg,
            term,
            weekNumber: weekNum,
            weekLabel: slot.week.label || fallbackWeek?.label || `Week ${weekNum}`,
            dateRangeLabel: slot.week.dateRangeLabel || fallbackWeek?.dateRangeLabel || term,
            strand: normaliseStrand(unit.strand),
          });
        });
      }
    }
    return rows;
  }, [db.units, db.lessons, db.settings.schedule]);

  // Filtered Lesson Packs
  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allIndexedLessons.filter((item) => {
      if (yearFilter !== 'All' && item.yearGroup !== yearFilter) return false;
      if (termFilter !== 'All' && item.term !== termFilter) return false;
      if (!q) return true;
      const vocabHit = item.unit.wordWall.some((w) => w.term.toLowerCase().includes(q));
      const linkHit = (item.lesson.homePack?.externalResources ?? []).some((r) =>
        r.title.toLowerCase().includes(q)
      );
      return (
        item.lesson.title.toLowerCase().includes(q) ||
        item.lesson.learningObjective.toLowerCase().includes(q) ||
        item.unit.title.toLowerCase().includes(q) ||
        (item.unit.softwareTool ?? '').toLowerCase().includes(q) ||
        item.strand.toLowerCase().includes(q) ||
        vocabHit ||
        linkHit
      );
    });
  }, [allIndexedLessons, yearFilter, termFilter, searchQuery]);

  // All Differentiated Help Packs across filtered lessons
  const filteredAidCards = useMemo(() => {
    const out: Array<{
      lesson: Lesson;
      unit: Unit;
      yearGroup: YearGroup;
      term: TermId;
      weekLabel: string;
      card: NonNullable<Lesson['teachingAids']>['assignableCards'][number];
    }> = [];

    filteredLessons.forEach((entry) => {
      const cards = entry.lesson.teachingAids?.assignableCards ?? [];
      cards.forEach((card) => {
        if (aidCategoryFilter !== 'All' && card.category !== aidCategoryFilter) return;
        out.push({
          lesson: entry.lesson,
          unit: entry.unit,
          yearGroup: entry.yearGroup,
          term: entry.term,
          weekLabel: entry.weekLabel,
          card,
        });
      });
    });
    return out;
  }, [filteredLessons, aidCategoryFilter]);

  // All Custom Teacher Resource Links across the entire school
  const allCustomLinks = useMemo(() => {
    const out: Array<{
      lesson: Lesson;
      unit: Unit;
      yearGroup: YearGroup;
      term: TermId;
      weekLabel: string;
      link: LessonResourceLink;
    }> = [];
    allIndexedLessons.forEach((entry) => {
      const links = entry.lesson.homePack?.externalResources ?? [];
      links.forEach((link) => {
        out.push({
          lesson: entry.lesson,
          unit: entry.unit,
          yearGroup: entry.yearGroup,
          term: entry.term,
          weekLabel: entry.weekLabel,
          link,
        });
      });
    });
    return out;
  }, [allIndexedLessons]);

  // Lessons eligible in custom resource form dropdown
  const customFormLessons = useMemo(
    () =>
      allIndexedLessons.filter(
        (item) => item.yearGroup === customYear && item.term === customTerm
      ),
    [allIndexedLessons, customYear, customTerm]
  );

  useEffect(() => {
    if (customFormLessons.length === 0) {
      setCustomLessonId('');
      return;
    }
    if (!customFormLessons.some((i) => i.lesson.id === customLessonId)) {
      setCustomLessonId(customFormLessons[0].lesson.id);
    }
  }, [customFormLessons, customLessonId]);

  const handlePrintAidCard = (
    lesson: Lesson,
    unit: Unit,
    card: NonNullable<Lesson['teachingAids']>['assignableCards'][number]
  ) => {
    const stepsHtml = card.steps
      .map(
        (step, idx) =>
          `<li><span class="print-step-num">${idx + 1}</span><span>${escapePrintHtml(step)}</span></li>`
      )
      .join('');
    printHtmlDocument({
      title: `${card.title} — ${unit.yearGroup} (${lesson.title})`,
      subtitle: `Newton International School West Bay · ${unit.term} · ${unit.title} · ${AID_CATEGORY_LABELS[card.category].label}`,
      bodyHtml: `
        <div class="print-note"><strong>Target Group:</strong> ${escapePrintHtml(card.targetAudience)}</div>
        <div class="print-card">
          <p style="margin:0;font-size:14px;">${escapePrintHtml(card.summary)}</p>
        </div>
        <ul class="print-steps">${stepsHtml}</ul>
        <div class="print-tip"><strong>Key Tip:</strong> ${escapePrintHtml(card.printableTip)}</div>
      `,
    });
  };

  const handlePushAidToClass = (
    lesson: Lesson,
    yearGroup: YearGroup,
    card: NonNullable<Lesson['teachingAids']>['assignableCards'][number]
  ) => {
    const chosenClass = pushClassByYear[yearGroup] || classesByYear[yearGroup][0];
    if (!chosenClass) {
      showToast(`No active classes found for ${yearGroup}.`);
      return;
    }
    dataService.assignTeachingAid({
      lessonId: lesson.id,
      aidId: card.id,
      aidTitle: card.title,
      category: card.category,
      targetType: 'class',
      targetId: chosenClass,
      className: chosenClass,
      teacherNote: card.printableTip || `Shared from the Computing Resources Library.`,
    });
    showToast(`Pushed "${card.title}" to Class ${chosenClass}.`);
  };

  const sanitiseHttpUrl = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed || /^(javascript|data|vbscript):/i.test(trimmed)) return null;
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
      return parsed.toString();
    } catch {
      return null;
    }
  };

  const handleAddCustomLink = (e: FormEvent) => {
    e.preventDefault();
    if (!customLessonId || !linkTitle.trim() || !linkUrl.trim()) return;
    const safeUrl = sanitiseHttpUrl(linkUrl);
    if (!safeUrl) {
      showToast('Please enter a valid web address starting with https://');
      return;
    }
    dataService.addLessonResourceLink(customLessonId, {
      title: linkTitle.trim(),
      url: safeUrl,
      kind: linkKind,
      note: linkNote.trim() || undefined,
    });
    setLinkTitle('');
    setLinkUrl('');
    setLinkNote('');
    showToast('Custom teacher resource added to library & lesson plan.');
  };

  const handleBulkImportCsv = () => {
    if (!customLessonId || !bulkCsv.trim()) return;
    const lines = bulkCsv
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const items: Array<Omit<LessonResourceLink, 'id'>> = [];
    for (const line of lines) {
      const parts = line.split(',').map((p) => p.trim());
      if (parts.length < 2) continue;
      const [title, rawUrl, rawKind, note] = parts;
      if (!title || !rawUrl) continue;
      const url = sanitiseHttpUrl(rawUrl);
      if (!url) continue;
      const allowedKinds: LessonResourceLink['kind'][] = [
        'slides',
        'worksheet',
        'video',
        'interactive',
        'other',
      ];
      const kind = allowedKinds.includes(rawKind as LessonResourceLink['kind'])
        ? (rawKind as LessonResourceLink['kind'])
        : 'other';
      items.push({ title, url, kind, note: note || undefined });
    }
    if (items.length === 0) {
      showToast('Paste rows formatted as: Title, URL, slides|worksheet|video|interactive|other, Note');
      return;
    }
    dataService.bulkAddLessonResourceLinks(
      items.map((item) => ({ ...item, lessonId: customLessonId }))
    );
    setBulkCsv('');
    setShowBulkImport(false);
    showToast(`Imported ${items.length} custom resources into the selected lesson.`);
  };

  const totalGeneratedCount = useMemo(() => {
    const lessonCount = allIndexedLessons.length;
    const aidCount = allIndexedLessons.reduce(
      (sum, item) => sum + (item.lesson.teachingAids?.assignableCards.length ?? 0),
      0
    );
    // Slides + Visual Board + Study Card + Exit Tickets + Interactive Activity per lesson + Help Packs + Custom Links + 3 Official Docs
    return lessonCount * 5 + aidCount + allCustomLinks.length + OFFICIAL_SCHOOL_DOCS.length;
  }, [allIndexedLessons, allCustomLinks.length]);

  return (
    <div className="space-y-5">
      {/* Top Library Header & Collection Switcher */}
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-strand-systems">
              MyComputing Resources Library · All Years &amp; All Terms
            </p>
            <h1 className="mt-0.5 font-display text-xl sm:text-2xl font-extrabold text-slate-900">
              Teacher Resources Library ({totalGeneratedCount.toLocaleString()} Resources)
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Every generated presentation deck, visual concept board, Scratch &amp; tool atlas, differentiated help pack, printable study card, exit ticket pack, official school PDF, and custom teacher link in one library.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="tabular-nums font-bold text-slate-900">
              {allIndexedLessons.length} Lessons
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums font-bold text-strand-systems-deep">
              {allIndexedLessons.length * 4} Help Packs
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums font-bold text-emerald-800">
              {allCustomLinks.length + (db.settings.schedule.schoolExtraResourceLinks ?? []).length} Custom Links
            </span>
          </div>
        </div>

        {/* 4 Library Collections (Symmetrical Grid) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 border-t border-slate-200 pt-3">
          {(
            [
              {
                id: 'lessons',
                label: `Lesson Packs (${filteredLessons.length})`,
                icon: FolderOpen,
              },
              {
                id: 'atlases',
                label: 'Atlases & PDFs',
                icon: Blocks,
              },
              {
                id: 'aids',
                label: `Help Packs (${filteredAidCards.length})`,
                icon: Sparkles,
              },
              {
                id: 'custom',
                label: `Lesson Links (${allCustomLinks.length})`,
                icon: Link2,
              },
              {
                id: 'extra-links',
                label: `Extra Links (${db.settings.schedule.schoolExtraResourceLinks?.length ?? 0})`,
                icon: Plus,
              },
              {
                id: 'answer-keys',
                label: 'Answer Keys (Staff)',
                icon: ShieldCheck,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCollection(tab.id)}
                className={`${collection === tab.id ? 'studio-tab-active' : 'studio-tab-inactive'} h-10 w-full justify-center px-2.5 text-xs`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Shared Search + Year + Term Filter Bar (for Lessons & Help Packs collections) */}
        {(collection === 'lessons' || collection === 'aids') && (
          <div className="space-y-2.5 pt-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input aria-label="search input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search lessons, units, tools (Scratch, Logo, Sheets…), strands, or vocabulary…"
                className="studio-input w-full pl-9 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
              <div className="grid grid-cols-5 gap-1">
                {(['All', ...YEAR_GROUPS] as const).map((yg) => (
                  <button
                    key={yg}
                    type="button"
                    onClick={() => setYearFilter(yg)}
                    className={`h-8 w-full rounded-lg border px-1.5 text-xs font-bold transition-colors whitespace-nowrap truncate ${
                      yearFilter === yg
                        ? 'border-strand-systems-deep bg-strand-systems text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-strand-systems-tint'
                    }`}
                  >
                    {yg === 'All' ? 'All Yrs' : yg}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-1">
                {(['All', ...TERMS] as const).map((tm) => (
                  <button
                    key={tm}
                    type="button"
                    onClick={() => setTermFilter(tm)}
                    className={`h-8 w-full rounded-lg border px-1.5 text-xs font-bold transition-colors whitespace-nowrap truncate ${
                      termFilter === tm
                        ? 'border-strand-systems-deep bg-strand-systems text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-strand-systems-tint'
                    }`}
                  >
                    {tm === 'All' ? 'All Terms' : tm}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* COLLECTION 1: LESSON RESOURCE PACKS (ALL GENERATED RESOURCES PER WEEK) */}
      {collection === 'lessons' && (
        <div className="space-y-4">
          {/* Quick Strip: Official NIS Templates & Calendars */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {OFFICIAL_SCHOOL_DOCS.map((docItem) => (
              <a
                key={docItem.id}
                href={docItem.url}
                target="_blank"
                rel="noopener noreferrer"
                className="studio-card p-3.5 flex items-center justify-between gap-3 hover:border-blue-400 transition-colors"
              >
                <div className="min-w-0">
                  <span className="text-xs font-bold uppercase tracking-wider text-strand-systems-deep">
                    {docItem.tag}
                  </span>
                  <p className="mt-0.5 text-xs font-extrabold text-slate-900 truncate">
                    {docItem.title}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{docItem.subtitle}</p>
                </div>
                <ExternalLink className="h-4 w-4 text-strand-systems-deep shrink-0" />
              </a>
            ))}
          </div>

          {filteredLessons.length === 0 ? (
            <div className="studio-card p-10 text-center text-sm text-slate-500">
              No lessons match your current filters. Clear the search or choose All Years / All Terms.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredLessons.map((item) => {
                const { lesson, unit, yearGroup, term, weekLabel, dateRangeLabel, strand } = item;
                const customLinksCount = lesson.homePack?.externalResources?.length ?? 0;
                const aidsCount = lesson.teachingAids?.assignableCards.length ?? 4;

                return (
                  <article
                    key={lesson.id}
                    className="studio-card p-4 flex flex-col justify-between gap-3.5"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-bold text-strand-systems-deep">
                          {yearGroup} · {term} · {weekLabel}
                        </span>
                        <span>{dateRangeLabel}</span>
                      </div>
                      <h3 className="font-display text-base font-extrabold text-slate-900 leading-snug">
                        {lesson.title}
                      </h3>
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {lesson.learningObjective}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs text-slate-500">
                        <span className="font-semibold text-slate-700">
                          {unit.title.startsWith('Unit ')
                            ? unit.title
                            : `Unit ${unit.unitNumber}: ${unit.title}`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{unit.softwareTool || strand}</span>
                        {customLinksCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-emerald-700">
                              +{customLinksCount} custom link{customLinksCount > 1 ? 's' : ''}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Direct Launch Buttons for ALL Generated Resources (Symmetrical Equal-Size Grid) */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 border-t border-slate-200 pt-3">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewModal({
                            kind: 'slides',
                            lesson,
                            unit,
                            weekLabel,
                            dateRangeLabel,
                          })
                        }
                        className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-800 hover:border-blue-500 hover:bg-strand-systems-tint hover:text-strand-systems-deep inline-flex items-center justify-center gap-1 whitespace-nowrap truncate"
                      >
                        <Presentation className="h-3.5 w-3.5 text-strand-systems-deep shrink-0" />
                        <span className="truncate">Slides</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setPreviewModal({
                            kind: 'visual-board',
                            lesson,
                            unit,
                            weekLabel,
                            dateRangeLabel,
                          })
                        }
                        className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-800 hover:border-blue-500 hover:bg-strand-systems-tint hover:text-strand-systems-deep inline-flex items-center justify-center gap-1 whitespace-nowrap truncate"
                      >
                        <BookOpen className="h-3.5 w-3.5 text-strand-systems-deep shrink-0" />
                        <span className="truncate">Visual Board</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setPreviewModal({
                            kind: 'study-card',
                            lesson,
                            unit,
                            weekLabel,
                            dateRangeLabel,
                          })
                        }
                        className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-800 hover:border-blue-500 hover:bg-strand-systems-tint hover:text-strand-systems-deep inline-flex items-center justify-center gap-1 whitespace-nowrap truncate"
                      >
                        <GraduationCap className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                        <span className="truncate">Study Card</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setPreviewModal({
                            kind: 'exit-tickets',
                            lesson,
                            unit,
                            weekLabel,
                            dateRangeLabel,
                          })
                        }
                        className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-800 hover:border-blue-500 hover:bg-strand-systems-tint hover:text-strand-systems-deep inline-flex items-center justify-center gap-1 whitespace-nowrap truncate"
                      >
                        <Layers className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                        <span className="truncate">Exit Tickets</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setPreviewModal({
                            kind: 'help-packs',
                            lesson,
                            unit,
                            weekLabel,
                            dateRangeLabel,
                          })
                        }
                        className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-800 hover:border-blue-500 hover:bg-strand-systems-tint hover:text-strand-systems-deep inline-flex items-center justify-center gap-1 whitespace-nowrap truncate"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-strand-systems-deep shrink-0" />
                        <span className="truncate">{aidsCount} Aids</span>
                      </button>

                      {onJumpToPlanning && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              onJumpToPlanning({
                                yearGroup,
                                term,
                                lessonId: lesson.id,
                                subView: 'activities',
                              })
                            }
                            className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-800 hover:border-blue-500 hover:bg-strand-systems-tint hover:text-strand-systems-deep inline-flex items-center justify-center gap-1 whitespace-nowrap truncate"
                          >
                            <Gamepad2 className="h-3.5 w-3.5 text-strand-media-deep shrink-0" />
                            <span className="truncate">Activity</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onJumpToPlanning({
                                yearGroup,
                                term,
                                lessonId: lesson.id,
                                subView: 'stp',
                              })
                            }
                            className="col-span-2 sm:col-span-3 h-8 w-full rounded-lg bg-strand-systems px-2.5 text-xs font-bold text-white hover:bg-strand-systems-deep inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                          >
                            <ClipboardList className="h-3.5 w-3.5 shrink-0" />
                            <span>Open Short Term Plan</span>
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* COLLECTION 2: VISUAL ATLASES & OFFICIAL SCHOOL PDFs */}
      {collection === 'atlases' && (
        <div className="space-y-5">
          {/* Official School Templates & Calendars */}
          <section className="studio-card p-5 space-y-3">
            <h2 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
              <FileText className="h-4 w-4 text-strand-systems-deep" />
              <span>Official NIS West Bay School Templates &amp; 2026–2027 Calendars</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {OFFICIAL_SCHOOL_DOCS.map((docItem) => (
                <a
                  key={docItem.id}
                  href={docItem.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl border-2 border-slate-200 bg-slate-50 p-4 flex flex-col justify-between gap-3 hover:border-blue-500 hover:bg-strand-systems-tint/40 transition-colors"
                >
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-md bg-strand-systems-tint px-2 py-0.5 text-xs font-bold text-strand-systems-deep">
                      <Calendar className="h-3 w-3" />
                      {docItem.tag}
                    </span>
                    <h3 className="mt-2 font-display text-sm font-extrabold text-slate-900">
                      {docItem.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">{docItem.subtitle}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-strand-systems-deep">
                    Open / Download PDF
                    <ExternalLink className="h-3.5 w-3.5" />
                  </span>
                </a>
              ))}
            </div>
          </section>

          {/* Interactive KS2 Reference Atlases Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAtlasView('scratch')}
              className={atlasView === 'scratch' ? 'studio-tab-active' : 'studio-tab-inactive'}
            >
              <Blocks className="h-3.5 w-3.5" />
              Scratch Visual Coding Atlas (Years 3–6)
            </button>
            <button
              type="button"
              onClick={() => setAtlasView('tools')}
              className={atlasView === 'tools' ? 'studio-tab-active' : 'studio-tab-inactive'}
            >
              <Wrench className="h-3.5 w-3.5" />
              Computing Tools Visual Atlas (All Software)
            </button>
            <button
              type="button"
              onClick={() => setAtlasView('safety')}
              className={atlasView === 'safety' ? 'studio-tab-active' : 'studio-tab-inactive'}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Online Safety Visual Charter
            </button>
          </div>

          <div className="studio-card p-5">
            {atlasView === 'scratch' && (
              <ScratchFullExplorer
                teacherMode
                yearGroup={yearFilter === 'All' ? undefined : yearFilter}
              />
            )}
            {atlasView === 'tools' && (
              <ComputingToolsFullAtlas
                teacherMode
                initialYearGroup={yearFilter === 'All' ? 'all' : yearFilter}
              />
            )}
            {atlasView === 'safety' && <Year3OnlineSafetyCharter />}
          </div>
        </div>
      )}

      {/* COLLECTION 3: ALL DIFFERENTIATED HELP PACKS */}
      {collection === 'aids' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600">Pack Type:</span>
            {(['All', 'starter-scaffold', 'visual-walkthrough', 'stretch-challenge', 'parent-home-guide'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAidCategoryFilter(cat)}
                  className={`rounded-lg border px-3 py-1 text-xs font-bold transition-colors ${
                    aidCategoryFilter === cat
                      ? 'border-strand-systems-deep bg-strand-systems text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-strand-systems-tint'
                  }`}
                >
                  {cat === 'All' ? 'All 4 Types' : AID_CATEGORY_LABELS[cat].label}
                </button>
              )
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAidCards.slice(0, 60).map(({ lesson, unit, yearGroup, term, weekLabel, card }) => {
              const catMeta = AID_CATEGORY_LABELS[card.category];
              const yearClassOptions = classesByYear[yearGroup];
              const selectedCls = pushClassByYear[yearGroup] || yearClassOptions[0] || '';

              return (
                <div
                  key={`${lesson.id}_${card.id}`}
                  className="studio-card p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-xs font-bold ${catMeta.style}`}
                      >
                        {catMeta.label}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {yearGroup} · {term} · {weekLabel}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-extrabold text-slate-900">
                      {card.title}
                    </h3>
                    <p className="text-xs font-semibold text-strand-systems-deep">{lesson.title}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{card.summary}</p>
                    <ul className="list-disc list-inside text-xs text-slate-700 space-y-0.5">
                      {card.steps.slice(0, 2).map((st, idx) => (
                        <li key={idx} className="truncate">
                          {st}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200 pt-2.5">
                    <button
                      type="button"
                      onClick={() => handlePrintAidCard(lesson, unit, card)}
                      className="studio-btn-secondary text-xs px-2.5 py-1"
                    >
                      <Printer className="h-3 w-3" />
                      Print Sheet
                    </button>
                    {yearClassOptions.length > 0 && (
                      <div className="ml-auto flex items-center gap-1">
                        <PrismSelect
                          aria-label={`Select ${yearGroup} class`}
                          value={selectedCls}
                          onChange={(e) =>
                            setPushClassByYear((prev) => ({
                              ...prev,
                              [yearGroup]: e.target.value,
                            }))
                          }
                          className="rounded-md border border-slate-300 bg-white px-1.5 py-1 text-xs font-bold text-slate-800"
                        >
                          {yearClassOptions.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </PrismSelect>
                        <button
                          type="button"
                          onClick={() => handlePushAidToClass(lesson, yearGroup, card)}
                          className="studio-btn-primary text-xs px-2.5 py-1"
                        >
                          <Send className="h-3 w-3" />
                          Push
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {filteredAidCards.length > 60 && (
            <p className="text-center text-xs text-slate-500">
              Showing first 60 of {filteredAidCards.length} help packs. Use the Year, Term, or Search filters above to narrow down.
            </p>
          )}
        </div>
      )}

      {/* COLLECTION 4: TEACHER CUSTOM LINKS & BULK CSV UPLOAD */}
      {collection === 'answer-keys' && <TeacherAnswerKeysPanel />}

      {collection === 'extra-links' && <ExtraResourceLinksPanel />}

      {collection === 'custom' && (
        <div className="grid grid-cols-1 lg:grid-cols-[420px_1fr] gap-5 items-start">
          {/* Add Single Link or Bulk CSV */}
          <section className="studio-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Plus className="h-4 w-4 text-strand-systems-deep" />
                <span>Attach Resource to Any Week</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowBulkImport((prev) => !prev)}
                className="studio-btn-secondary text-xs px-2.5 py-1"
              >
                <Upload className="h-3 w-3" />
                {showBulkImport ? 'Single Link' : 'Bulk CSV'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Year Group</span>
                <PrismSelect
                  value={customYear}
                  onChange={(e) => setCustomYear(e.target.value as YearGroup)}
                  className="studio-input w-full text-xs"
                >
                  {YEAR_GROUPS.map((yg) => (
                    <option key={yg} value={yg}>
                      {yg}
                    </option>
                  ))}
                </PrismSelect>
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Term</span>
                <PrismSelect
                  value={customTerm}
                  onChange={(e) => setCustomTerm(e.target.value as TermId)}
                  className="studio-input w-full text-xs"
                >
                  {TERMS.map((tm) => (
                    <option key={tm} value={tm}>
                      {tm}
                    </option>
                  ))}
                </PrismSelect>
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-bold text-slate-700">Target Week &amp; Lesson</span>
              <PrismSelect
                value={customLessonId}
                onChange={(e) => setCustomLessonId(e.target.value)}
                className="studio-input w-full text-xs"
              >
                {customFormLessons.map((item) => (
                  <option key={item.lesson.id} value={item.lesson.id}>
                    {item.weekLabel} — {item.lesson.title}
                  </option>
                ))}
              </PrismSelect>
            </label>

            {!showBulkImport ? (
              <form onSubmit={handleAddCustomLink} className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-bold text-slate-700">Resource Title</span>
                  <input aria-label="e.g. Week 2 Scratch Starter Project"
                    type="text"
                    required
                    placeholder="e.g. Week 2 Scratch Starter Project"
                    value={linkTitle}
                    onChange={(e) => setLinkTitle(e.target.value)}
                    className="studio-input w-full text-xs"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-bold text-slate-700">Resource URL</span>
                  <input aria-label="https://docs.google.com/presentation/..."
                    type="text"
                    required
                    placeholder="https://docs.google.com/presentation/..."
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    className="studio-input w-full text-xs"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="font-bold text-slate-700">Type</span>
                    <PrismSelect
                      value={linkKind}
                      onChange={(e) => setLinkKind(e.target.value as LessonResourceLink['kind'])}
                      className="studio-input w-full text-xs"
                    >
                      <option value="slides">Slides Deck</option>
                      <option value="worksheet">Worksheet / PDF</option>
                      <option value="video">Video Demo</option>
                      <option value="interactive">Interactive / Scratch</option>
                      <option value="other">Other Link</option>
                    </PrismSelect>
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-slate-700">Note (Optional)</span>
                    <input aria-label="Short hint…"
                      type="text"
                      placeholder="Short hint…"
                      value={linkNote}
                      onChange={(e) => setLinkNote(e.target.value)}
                      className="studio-input w-full text-xs"
                    />
                  </label>
                </div>

                <button type="submit" className="studio-btn-primary w-full justify-center text-xs py-2">
                  <Plus className="h-3.5 w-3.5" />
                  Save to Resources Library &amp; Short Term Plan
                </button>
              </form>
            ) : (
              <div className="space-y-3 text-xs">
                <p className="text-slate-600">
                  Paste one resource per line: <code>Title, URL, slides|worksheet|video|interactive|other, Optional Note</code>
                </p>
                <textarea
                  rows={5}
                  value={bulkCsv}
                  onChange={(e) => setBulkCsv(e.target.value)}
                  placeholder="Unit 3 Slides, https://docs.google.com/..., slides, Main whiteboard deck"
                  className="studio-input w-full font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={handleBulkImportCsv}
                  className="studio-btn-primary w-full justify-center text-xs py-2"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import Bulk Resources
                </button>
              </div>
            )}
          </section>

          {/* School-Wide Custom Resources Index */}
          <section className="studio-card p-5 space-y-3">
            <h2 className="font-display text-base font-extrabold text-slate-900">
              All Attached Teacher Resources ({allCustomLinks.length})
            </h2>
            {allCustomLinks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-xs text-slate-500">
                No custom links attached yet. Add Google Slides, PDFs, Scratch studios, or worksheets on the left — they will appear automatically in that week’s official Short Term Plan and in pupils’ Home Learning Packs.
              </p>
            ) : (
              <div className="space-y-2">
                {allCustomLinks.map(({ lesson, yearGroup, term, weekLabel, link }) => (
                  <div
                    key={`${lesson.id}_${link.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{link.title}</p>
                      <p className="text-xs text-slate-600 truncate">
                        {yearGroup} · {term} · {weekLabel} ({lesson.title}) · {link.kind}
                        {link.note ? ` · ${link.note}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {toSafeResourceHref(link.url) && (
                        <a
                          href={toSafeResourceHref(link.url)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="studio-btn-secondary px-2.5 py-1 text-xs"
                        >
                          Open
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          dataService.removeLessonResourceLink(lesson.id, link.id);
                          showToast('Removed custom resource link.');
                        }}
                        className="rounded-lg p-1.5 text-strand-media hover:bg-strand-media-tint"
                        title="Remove link"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* RESOURCE PREVIEW MODAL (BODY SCROLL LOCKED) */}
      {previewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-5 backdrop-blur-xs no-print"
          onClick={() => setPreviewModal(null)}
        >
          <div
            className="studio-card flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 sm:px-5 py-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-strand-systems-deep truncate">
                  {previewModal.unit.yearGroup} · {previewModal.unit.term} · {previewModal.weekLabel}
                </p>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 truncate">
                  {previewModal.lesson.title}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {onJumpToPlanning && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewModal;
                      setPreviewModal(null);
                      onJumpToPlanning({
                        yearGroup: target.unit.yearGroup,
                        term: target.unit.term as TermId,
                        lessonId: target.lesson.id,
                        subView: 'stp',
                      });
                    }}
                    className="studio-btn-primary text-xs px-2.5 sm:px-3 py-1.5"
                  >
                    <ClipboardList className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Short Term Plan</span>
                    <span className="sm:hidden">Plan</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewModal(null)}
                  aria-label="Close resource preview"
                  className="studio-btn-secondary p-1.5"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-5 space-y-5">
              {previewModal.kind === 'slides' && (
                <Suspense fallback={<HouseStyleLoader variant="compact" title="Loading lesson slides…" />}>
                  <LessonPresentationDeck
                    lesson={previewModal.lesson}
                    unit={previewModal.unit}
                    weekLabel={`${previewModal.weekLabel} · ${previewModal.dateRangeLabel}`}
                  />
                </Suspense>
              )}

              {previewModal.kind === 'visual-board' && (
                <div className="space-y-5">
                  <Suspense fallback={<HouseStyleLoader variant="compact" title="Loading visual lab…" />}>
                    <LessonVisualConceptBoard
                      lesson={previewModal.lesson}
                      unit={previewModal.unit}
                    />
                  </Suspense>
                  {isScratchUnit(previewModal.unit) ? (
                    <TeacherScratchBoardStrip
                      lesson={previewModal.lesson}
                      unit={previewModal.unit}
                    />
                  ) : (
                    <TeacherToolBoardCard
                      lesson={previewModal.lesson}
                      unit={previewModal.unit}
                    />
                  )}
                </div>
              )}

              {previewModal.kind === 'study-card' && (
                <HomeLearningPackView
                  lesson={previewModal.lesson}
                  unit={previewModal.unit}
                  weekLabel={previewModal.weekLabel}
                  dateRangeLabel={previewModal.dateRangeLabel}
                  onStartCheckIn={() => setPreviewModal(null)}
                />
              )}

              {previewModal.kind === 'exit-tickets' && (
                <LessonPlanAndExitTicketView
                  lesson={previewModal.lesson}
                  unit={previewModal.unit}
                />
              )}

              {previewModal.kind === 'help-packs' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(previewModal.lesson.teachingAids?.assignableCards ?? []).map((card) => {
                    const meta = AID_CATEGORY_LABELS[card.category];
                    return (
                      <div
                        key={card.id}
                        className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-xs font-bold ${meta.style}`}
                          >
                            {meta.label}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handlePrintAidCard(previewModal.lesson, previewModal.unit, card)
                              }
                              className="studio-btn-secondary text-xs px-2.5 py-1"
                            >
                              <Printer className="h-3 w-3" />
                              Print
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handlePushAidToClass(
                                  previewModal.lesson,
                                  previewModal.unit.yearGroup,
                                  card
                                )
                              }
                              className="studio-btn-primary text-xs px-2.5 py-1"
                            >
                              <Send className="h-3 w-3" />
                              Push to Class
                            </button>
                          </div>
                        </div>
                        <h3 className="font-display text-sm font-extrabold text-slate-900">
                          {card.title}
                        </h3>
                        <p className="text-xs text-slate-600">{card.summary}</p>
                        <ol className="list-decimal list-inside space-y-1 text-xs text-slate-800">
                          {card.steps.map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ol>
                        <p className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-900">
                          Tip: {card.printableTip}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
