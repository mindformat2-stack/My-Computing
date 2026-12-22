import { CheckCircle2, Send, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { dataService } from '../../services/dataService';
import type { Student } from '../../types/afl';
import { PUPIL_REFLECTION_CHIPS } from '../../utils/phase4ClassroomEngine';

interface QuickSubmitWorkBarProps {
  student: Student;
  unitId: string;
  lessonId: string;
  lessonTitle: string;
  toolName: string;
  snapshotDataUrl?: string;
}

export function QuickSubmitWorkBar({
  student,
  unitId,
  lessonId,
  lessonTitle,
  toolName,
  snapshotDataUrl,
}: QuickSubmitWorkBarProps) {
  const [selectedChip, setSelectedChip] = useState<string>(PUPIL_REFLECTION_CHIPS[0]);
  const [customNote, setCustomNote] = useState('');
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);

  const handleSubmit = () => {
    const reflection = customNote.trim()
      ? `${selectedChip} — ${customNote.trim()}`
      : selectedChip;
    dataService.submitPupilWorkSnapshot({
      student,
      unitId,
      lessonId,
      lessonTitle,
      toolName,
      reflection,
      ...(snapshotDataUrl ? { snapshotDataUrl } : {}),
    });
    setSubmittedAt(
      new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date())
    );
    setCustomNote('');
  };

  return (
    <div className="rounded-2xl border-2 border-[#0F8B6D]/35 bg-[#ECFBF6]/75 p-3.5 sm:p-4 space-y-2.5 no-print">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#0F8B6D] shrink-0" />
          <span className="font-display text-xs sm:text-sm font-extrabold text-[#111827]">
            Finished experimenting in {toolName}? Send to Mr. Mohammed Omar!
          </span>
        </div>
        {submittedAt && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#0F8B6D] px-2.5 py-0.5 text-[11px] font-extrabold text-white">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Submitted at {submittedAt} (+15 Coins!)
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PUPIL_REFLECTION_CHIPS.map((chip) => {
          const active = selectedChip === chip;
          return (
            <button
              key={chip}
              type="button"
              onClick={() => setSelectedChip(chip)}
              className={`rounded-xl border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                active
                  ? 'border-[#0F8B6D] bg-[#0F8B6D] text-white'
                  : 'border-emerald-200 bg-white text-slate-700 hover:border-[#0F8B6D]'
              }`}
            >
              {chip}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          type="text"
          value={customNote}
          onChange={(e) => setCustomNote(e.target.value)}
          maxLength={140}
          placeholder="Optional: Tell Mr. Mohammed Omar one cool thing you made..."
          className="studio-input flex-1 bg-white py-2 px-3 text-xs"
        />
        <button
          type="button"
          onClick={handleSubmit}
          className="tap-bouncy inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F8B6D] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#0B6650] transition-colors whitespace-nowrap shrink-0"
        >
          <Send className="h-3.5 w-3.5" />
          Submit to Mr. Mohammed Omar (+15 Coins)
        </button>
      </div>
    </div>
  );
}
