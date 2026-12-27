import { Check, Printer } from 'lucide-react';
import { dataService } from '../../services/dataService';
import type { AssignedAid, Student, TeachingAidCard } from '../../types/afl';
import { printStructuredDocument, type PrintBlock } from '../../utils/printDocument';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';
import { SpeechButton } from '../shared/SpeechButton';
import { Dialog } from '../ui/Dialog';

interface PupilAssignedHelpModalProps {
  modal: { assigned: AssignedAid; card: TeachingAidCard | null } | null;
  teacherName: string;
  student: Student;
  onClose: () => void;
}

/**
 * High-level Assigned Help Pack modal built over <Dialog> and printStructuredDocument.
 */
export function PupilAssignedHelpModal({
  modal,
  teacherName,
  student,
  onClose,
}: PupilAssignedHelpModalProps) {
  if (!modal) return null;

  const title = modal.card?.title ?? modal.assigned.aidTitle;

  const handlePrint = () => {
    const blocks: PrintBlock[] = [];
    if (modal.assigned.teacherNote) {
      blocks.push({
        kind: 'note',
        label: `Note from ${teacherName}`,
        text: modal.assigned.teacherNote,
      });
    }
    if (modal.card) {
      blocks.push({ kind: 'card', text: modal.card.summary });
      blocks.push({ kind: 'steps', items: modal.card.steps });
      blocks.push({
        kind: 'tip',
        label: 'Helpful Reminder',
        text: modal.card.printableTip,
      });
    } else {
      blocks.push({
        kind: 'card',
        text: "Look at this week's Step-by-Step Guide and Example inside your Weekly Learning Pack.",
      });
    }

    printStructuredDocument({
      title,
      subtitle: `${SCHOOL_INFO.schoolName} · Assigned by ${teacherName} · ${student.yearGroup} (${student.className})`,
      blocks,
      strictPrintOnly: true,
    });
  };

  return (
    <Dialog
      open={Boolean(modal)}
      onClose={onClose}
      title={title}
      subtitle={`From ${teacherName}`}
      size="xl"
      headerClassName="bg-amber-50/75"
      bodyClassName="px-4 sm:px-5 py-4 space-y-4"
      footer={
        <>
          <button
            type="button"
            onClick={handlePrint}
            className="studio-btn-secondary text-xs px-3 py-2"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={() => {
              dataService.markAssignedAidOpened(modal.assigned.id, student.code);
              onClose();
            }}
            className="studio-btn-primary text-xs px-4 py-2"
          >
            <Check className="h-4 w-4" />
            Got It
          </button>
        </>
      }
    >
      {modal.assigned.teacherNote && (
        <div className="rounded-xl border border-blue-200 bg-strand-systems-tint/70 px-3.5 py-2.5 text-sm text-strand-systems-deep">
          <strong className="font-semibold">Teacher Note: </strong>
          {modal.assigned.teacherNote}
        </div>
      )}

      {modal.card ? (
        <>
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm sm:text-base leading-relaxed text-slate-700">
              {modal.card.summary}
            </p>
            <SpeechButton
              text={`${modal.card.title}. ${modal.card.summary}. ${modal.card.steps.join('. ')}`}
              label="Read help sheet aloud"
            />
          </div>

          <ol className="space-y-2.5">
            {modal.card.steps.map((step, i) => (
              <li
                key={i}
                className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm text-slate-800"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-strand-systems font-mono text-xs font-bold text-white">
                  {i + 1}
                </span>
                <span className="leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-950">
            <strong className="font-semibold">Tip: </strong>
            {modal.card.printableTip}
          </div>
        </>
      ) : (
        <p className="text-sm text-slate-600">
          Look at this week’s Step-by-Step Guide and Example inside your Weekly Learning Pack.
        </p>
      )}
    </Dialog>
  );
}
