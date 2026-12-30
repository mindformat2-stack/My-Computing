import {
  Bug,
  CheckCircle2,
  Lightbulb,
  MessageSquareHeart,
  Palette,
  Repeat,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { ShowcaseStampId, Student } from '../../types/afl';
import {
  getCritiqueStemLabel,
  PEER_CRITIQUE_STAR_STEMS,
  PEER_CRITIQUE_WISH_STEMS,
} from '../../utils/finalEightFeaturesEngine';
import { PrismSelect } from '../shared/PrismSelect';

interface PupilStarShowcaseWallProps {
  student: Student;
}

const STAMP_BUTTONS: Array<{
  id: ShowcaseStampId;
  label: string;
  icon: typeof Repeat;
  activeClass: string;
}> = [
  {
    id: 'clever-loop',
    label: 'Clever Loop!',
    icon: Repeat,
    activeClass: 'border-blue-400 bg-strand-systems-tint text-strand-systems-deep',
  },
  {
    id: 'clear-design',
    label: 'Clear Design!',
    icon: Palette,
    activeClass: 'border-red-300 bg-strand-media-tint text-strand-media-deep',
  },
  {
    id: 'great-debugging',
    label: 'Great Debugging!',
    icon: Bug,
    activeClass: 'border-emerald-400 bg-emerald-50 text-emerald-900',
  },
  {
    id: 'creative-spark',
    label: 'Creative Spark!',
    icon: Lightbulb,
    activeClass: 'border-amber-400 bg-amber-50 text-amber-900',
  },
];

interface CritiqueDraft {
  star1: string;
  star2: string;
  wish: string;
}

export function PupilStarShowcaseWall({ student }: PupilStarShowcaseWallProps) {
  const db = useAfLDatabase();
  const [openCritiqueId, setOpenCritiqueId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, CritiqueDraft>>({});
  const [feedbackBanner, setFeedbackBanner] = useState<
    Record<string, { type: 'ok' | 'err'; text: string }>
  >({});

  const items = useMemo(
    () =>
      (db.settings.schedule.showcaseItems ?? []).filter(
        (item) => item.className === student.className || item.yearGroup === student.yearGroup
      ),
    [db.settings.schedule.showcaseItems, student.className, student.yearGroup]
  );

  const allCritiques = db.settings.schedule.showcaseCritiques ?? [];

  const getDraft = (itemId: string): CritiqueDraft =>
    drafts[itemId] ?? {
      star1: PEER_CRITIQUE_STAR_STEMS[0].id,
      star2: PEER_CRITIQUE_STAR_STEMS[1].id,
      wish: '',
    };

  const updateDraft = (itemId: string, patch: Partial<CritiqueDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [itemId]: { ...getDraft(itemId), ...patch },
    }));
  };

  const handleSubmitCritique = (itemId: string) => {
    const d = getDraft(itemId);
    const firstName = student.displayName.split(' ')[0] || 'Classmate';
    const res = dataService.addShowcasePeerCritique({
      showcaseItemId: itemId,
      fromStudentCode: student.code,
      fromFirstName: firstName,
      fromClassName: student.className,
      star1StemId: d.star1,
      star2StemId: d.star2,
      wishStemId: d.wish || undefined,
    });
    if (!res.ok) {
      setFeedbackBanner((prev) => ({
        ...prev,
        [itemId]: { type: 'err', text: res.error ?? 'Could not save feedback.' },
      }));
      return;
    }
    setFeedbackBanner((prev) => ({
      ...prev,
      [itemId]: { type: 'ok', text: 'Two Stars & a Wish shared with your classmate!' },
    }));
    setOpenCritiqueId(null);
  };

  return (
    <section className="studio-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-strand-data-deep">
            Teacher-Moderated Gallery · Guided Praise &amp; Two Stars &amp; a Debug Tip
          </p>
          <h3 className="font-display text-lg font-extrabold text-ink-primary flex items-center gap-2">
            <Star className="h-5 w-5 text-strand-data-deep" />
            Class {student.className} Star Showcase Wall
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Celebrate brilliant Computing projects chosen by your teacher! Tap a stamp or share a
            guided Two Stars &amp; a Debug Tip review using safe KS2 technical sentence stems.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900">
          <ShieldCheck className="h-3.5 w-3.5" />
          Guided KS2 Stems Only · Zero Free-Text
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-canvas p-6 text-center text-xs font-semibold text-slate-600">
          No projects are pinned to the Class Star Showcase yet. Submit your work in the Creative
          Studio and your teacher can star-feature it here!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => {
            const safeImg =
              item.snapshotDataUrl &&
              /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(item.snapshotDataUrl)
                ? item.snapshotDataUrl
                : null;
            const itemCritiques = allCritiques.filter((c) => c.showcaseItemId === item.id);
            const hasCritiqued = itemCritiques.some((c) => c.fromStudentCode === student.code);
            const isBuilderOpen = openCritiqueId === item.id;
            const draft = getDraft(item.id);
            const banner = feedbackBanner[item.id];

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs flex flex-col justify-between"
              >
                <div>
                  {safeImg ? (
                    <img
                      src={safeImg}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className="h-44 w-full object-cover bg-slate-100 border-b border-slate-200"
                    />
                  ) : (
                    <div className="h-28 w-full bg-strand-systems-tint border-b border-slate-200 flex items-center justify-center text-sm font-extrabold text-strand-systems-deep">
                      {item.toolName}
                    </div>
                  )}

                  <div className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-extrabold text-amber-900">
                        {item.anonymous ? 'Star Coder (Anonymous)' : item.displayLabel}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {item.toolName}
                      </span>
                    </div>
                    <h4 className="font-display text-sm font-extrabold text-ink-primary">
                      {item.title}
                    </h4>
                    {item.reflection && (
                      <p className="text-xs text-emerald-900 bg-emerald-50/70 border border-emerald-200 rounded-lg px-2.5 py-1.5 font-semibold">
                        “{item.reflection}”
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3">
                  {/* Quick Praise Stamps */}
                  <div className="flex flex-wrap gap-1.5">
                    {STAMP_BUTTONS.map((btn) => {
                      const Icon = btn.icon;
                      const voters = item.stamps?.[btn.id] ?? [];
                      const hasStamped = voters.includes(student.code);
                      return (
                        <button
                          key={btn.id}
                          type="button"
                          onClick={() =>
                            dataService.toggleShowcaseStamp(item.id, btn.id, student.code)
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition-all ${
                            hasStamped
                              ? btn.activeClass
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                          <span>{btn.label}</span>
                          {voters.length > 0 && (
                            <span className="ml-0.5 rounded bg-white/80 px-1 font-mono text-xs">
                              {voters.length}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Two Stars & a Wish Guided Peer Critique Action */}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                    <span className="text-xs font-semibold text-slate-600">
                      {itemCritiques.length === 0
                        ? 'No peer reviews yet'
                        : `${itemCritiques.length} guided peer ${itemCritiques.length === 1 ? 'review' : 'reviews'}`}
                    </span>
                    {hasCritiqued ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Reviewed by you
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setOpenCritiqueId(isBuilderOpen ? null : item.id)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-strand-systems/30 bg-strand-systems-tint px-2.5 py-1 text-xs font-bold text-strand-systems-deep hover:bg-[#E0EAFF]"
                      >
                        <MessageSquareHeart className="h-3.5 w-3.5" />
                        {isBuilderOpen ? 'Close Builder' : 'Two Stars & a Debug Tip'}
                      </button>
                    )}
                  </div>

                  {banner && (
                    <div
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                        banner.type === 'ok'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border-amber-300 bg-amber-50 text-amber-900'
                      }`}
                    >
                      {banner.text}
                    </div>
                  )}

                  {/* Strictly Guided Dropdown Builder (Zero Free Text) */}
                  {isBuilderOpen && !hasCritiqued && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep flex items-center gap-1">
                          <Sparkles className="h-3.5 w-3.5" />
                          Pick Two Stars &amp; an Optional Debug Tip
                        </span>
                      </div>

                      <div className="space-y-2">
                        <label className="block space-y-1">
                          <span className="text-xs font-bold text-amber-900">
                            ★ Star 1 (Something brilliant)
                          </span>
                          <PrismSelect
                            value={draft.star1}
                            onChange={(e) => updateDraft(item.id, { star1: e.target.value })}
                            className="w-full text-xs"
                          >
                            {PEER_CRITIQUE_STAR_STEMS.map((stem) => (
                              <option key={stem.id} value={stem.id}>
                                {stem.label}
                              </option>
                            ))}
                          </PrismSelect>
                        </label>

                        <label className="block space-y-1">
                          <span className="text-xs font-bold text-amber-900">
                            ★ Star 2 (A second strength)
                          </span>
                          <PrismSelect
                            value={draft.star2}
                            onChange={(e) => updateDraft(item.id, { star2: e.target.value })}
                            className="w-full text-xs"
                          >
                            {PEER_CRITIQUE_STAR_STEMS.map((stem) => (
                              <option key={stem.id} value={stem.id}>
                                {stem.label}
                              </option>
                            ))}
                          </PrismSelect>
                        </label>

                        <label className="block space-y-1">
                          <span className="text-xs font-bold text-strand-systems-deep">
                            ✦ Debug Tip (Optional constructive technical next step)
                          </span>
                          <PrismSelect
                            value={draft.wish}
                            onChange={(e) => updateDraft(item.id, { wish: e.target.value })}
                            className="w-full text-xs"
                          >
                            <option value="">No debug tip needed — just two stars!</option>
                            {PEER_CRITIQUE_WISH_STEMS.map((stem) => (
                              <option key={stem.id} value={stem.id}>
                                {stem.label}
                              </option>
                            ))}
                          </PrismSelect>
                        </label>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setOpenCritiqueId(null)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSubmitCritique(item.id)}
                          className="rounded-lg bg-strand-systems px-3 py-1 text-xs font-bold text-white hover:bg-strand-systems-deep"
                        >
                          Share Review
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Existing Structured Peer Critiques */}
                  {itemCritiques.length > 0 && (
                    <div className="space-y-1.5">
                      {itemCritiques.slice(0, 3).map((critique) => (
                        <div
                          key={critique.id}
                          className="rounded-lg border border-slate-200 bg-canvas px-2.5 py-2 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                            <span>
                              {critique.fromFirstName} ({critique.fromClassName})
                            </span>
                            <span>Guided Review</span>
                          </div>
                          <p className="text-slate-800">
                            <span className="font-bold text-amber-700">★ </span>
                            {getCritiqueStemLabel(critique.star1StemId)}
                          </p>
                          <p className="text-slate-800">
                            <span className="font-bold text-amber-700">★ </span>
                            {getCritiqueStemLabel(critique.star2StemId)}
                          </p>
                          {critique.wishStemId && (
                            <p className="text-strand-systems-deep">
                              <span className="font-bold">✦ Wish: </span>
                              {getCritiqueStemLabel(critique.wishStemId)}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
