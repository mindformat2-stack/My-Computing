import { Camera, CheckCircle2, Save, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { dataService } from '../../services/dataService';
import type { Lesson, Student, Unit } from '../../types/afl';
import { magicSoundFx } from '../../utils/magicSoundFx';

interface SimulatorEvidenceBarProps {
  student: Student;
  unit: Unit;
  lesson: Lesson;
  toolName: string;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildVisualEvidenceSvgDataUrl(params: {
  studentName: string;
  className: string;
  unitTitle: string;
  lessonTitle: string;
  toolName: string;
  completedCheckpoints: string[];
  reflection: string;
}): string {
  const {
    studentName,
    className,
    unitTitle,
    lessonTitle,
    toolName,
    completedCheckpoints,
    reflection,
  } = params;
  const dateLabel = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const cpLines = completedCheckpoints
    .slice(0, 3)
    .map(
      (cp, idx) =>
        `<text x="36" y="${158 + idx * 24}" font-family="sans-serif" font-size="13" font-weight="700" fill="#065F46">✓ ${escapeXml(cp.slice(0, 62))}</text>`
    )
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 300" width="640" height="300">
    <rect width="640" height="300" rx="18" fill="#F7F6F2" stroke="#2554D4" stroke-width="4"/>
    <rect x="0" y="0" width="640" height="68" rx="14" fill="#2554D4"/>
    <text x="24" y="30" font-family="sans-serif" font-size="12" font-weight="700" fill="#DBEAFE">MYCOMPUTING DIGITAL PORTFOLIO ARTEFACT · NIS WEST BAY</text>
    <text x="24" y="54" font-family="sans-serif" font-size="18" font-weight="800" fill="#FFFFFF">${escapeXml(toolName.slice(0, 48))} — ${escapeXml(lessonTitle.slice(0, 32))}</text>
    <text x="24" y="96" font-family="sans-serif" font-size="14" font-weight="800" fill="#111827">${escapeXml(studentName)} (${escapeXml(className)}) · ${escapeXml(dateLabel)}</text>
    <text x="24" y="116" font-family="sans-serif" font-size="12" font-weight="600" fill="#475467">${escapeXml(unitTitle.slice(0, 72))}</text>
    <rect x="24" y="132" width="592" height="92" rx="12" fill="#ECFBF6" stroke="#0F8B6D" stroke-width="1.5"/>
    ${cpLines || '<text x="36" y="176" font-family="sans-serif" font-size="13" font-weight="700" fill="#065F46">✓ Built, tested, and verified inside MyComputing Interactive Simulator</text>'}
    <rect x="24" y="236" width="592" height="46" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/>
    <text x="36" y="264" font-family="sans-serif" font-size="12" font-weight="600" fill="#1E293B">Reflection: “${escapeXml(reflection.slice(0, 74))}”</text>
  </svg>`;

  const utf8Bytes = new TextEncoder().encode(svg);
  let binary = '';
  for (let i = 0; i < utf8Bytes.length; i += 1) {
    binary += String.fromCharCode(utf8Bytes[i]);
  }
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

/**
 * Universal Simulator 2.0 Persistence, 3 Verifiable Mission Checkpoints,
 * and 1-Click Visual Snapshot Portfolio Bar.
 */
export function SimulatorEvidenceBar({
  student,
  unit,
  lesson,
  toolName,
}: SimulatorEvidenceBarProps) {
  const storageKey = `mycomputing_sim_draft_v1::${student.code}::${lesson.id}`;
  const checkpoints = [
    `Explore & build inside ${toolName}`,
    lesson.objectives[0]?.text
      ? `Apply: ${lesson.objectives[0].text.slice(0, 64)}`
      : 'Test your steps carefully and spot any bugs',
    'Explain what you built and capture your visual snapshot',
  ];

  const [checked, setChecked] = useState<boolean[]>([false, false, false]);
  const [reflection, setReflection] = useState('');
  const [savedDraftAt, setSavedDraftAt] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { checked?: boolean[]; reflection?: string; savedAt?: string };
        if (Array.isArray(parsed.checked) && parsed.checked.length === 3) {
          setChecked(parsed.checked.map(Boolean));
        } else {
          setChecked([false, false, false]);
        }
        setReflection(typeof parsed.reflection === 'string' ? parsed.reflection : '');
        setSavedDraftAt(parsed.savedAt ?? null);
      } else {
        setChecked([false, false, false]);
        setReflection('');
        setSavedDraftAt(null);
      }
    } catch {
      setChecked([false, false, false]);
      setReflection('');
    }
    setSubmittedNotice(null);
  }, [storageKey]);

  const persistDraft = (nextChecked: boolean[], nextReflection: string) => {
    const savedAt = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    setSavedDraftAt(savedAt);
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ checked: nextChecked, reflection: nextReflection, savedAt })
      );
    } catch {
      // Ignore storage quota issues
    }
  };

  const toggleCheckpoint = (idx: number) => {
    magicSoundFx.playTap();
    const next = checked.map((v, i) => (i === idx ? !v : v));
    setChecked(next);
    persistDraft(next, reflection);
  };

  const handleCaptureSnapshot = () => {
    const doneList = checkpoints.filter((_, idx) => checked[idx]);
    const finalReflection =
      reflection.trim() ||
      `I completed ${doneList.length}/3 mission checkpoints in ${toolName} for ${lesson.title}!`;
    const snapshotDataUrl = buildVisualEvidenceSvgDataUrl({
      studentName: student.displayName,
      className: student.className,
      unitTitle: unit.title,
      lessonTitle: lesson.title,
      toolName,
      completedCheckpoints: doneList.length > 0 ? doneList : [checkpoints[0]],
      reflection: finalReflection,
    });

    dataService.submitPupilWorkSnapshot({
      student,
      unitId: unit.id,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      toolName,
      reflection: finalReflection,
      snapshotDataUrl,
    });
    magicSoundFx.playSuccess();
    setSubmittedNotice('Visual Snapshot saved to your Portfolio & Teacher Marking Gallery (+15 Computing Points)!');
    persistDraft([true, true, true], finalReflection);
    setChecked([true, true, true]);
  };

  const doneCount = checked.filter(Boolean).length;

  return (
    <div className="rounded-2xl border-2 border-strand-programming/35 bg-strand-programming-tint/60 p-4 space-y-3 no-print">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-strand-programming" />
          <h4 className="font-display text-xs sm:text-sm font-extrabold text-strand-programming-deep">
            Simulator Mission Checkpoints &amp; Visual Portfolio ({doneCount}/3)
          </h4>
        </div>
        {savedDraftAt && (
          <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-strand-programming">
            <Save className="h-3 w-3" />
            Draft auto-saved {savedDraftAt}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
        {checkpoints.map((cp, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => toggleCheckpoint(idx)}
            className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors ${
              checked[idx]
                ? 'border-strand-programming bg-white text-strand-programming-deep'
                : 'border-emerald-200 bg-white/70 text-slate-700 hover:border-strand-programming'
            }`}
          >
            <CheckCircle2
              className={`h-4 w-4 shrink-0 mt-0.5 ${
                checked[idx] ? 'text-strand-programming' : 'text-slate-300'
              }`}
            />
            <span className="leading-snug">{cp}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input aria-label="What did you build or test in this simulator? (Auto-saves draft)"
          type="text"
          value={reflection}
          onChange={(e) => {
            setReflection(e.target.value);
            persistDraft(checked, e.target.value);
          }}
          maxLength={220}
          placeholder="What did you build or test in this simulator? (Auto-saves draft)…"
          className="studio-input flex-1 min-w-[200px] bg-white py-2 text-xs"
        />
        <button
          type="button"
          onClick={handleCaptureSnapshot}
          className="studio-btn-primary text-xs px-3.5 py-2 whitespace-nowrap"
        >
          <Camera className="h-3.5 w-3.5" />
          Capture Visual Snapshot
        </button>
      </div>

      {submittedNotice && (
        <p className="text-xs font-extrabold text-strand-programming-deep">{submittedNotice}</p>
      )}
    </div>
  );
}
