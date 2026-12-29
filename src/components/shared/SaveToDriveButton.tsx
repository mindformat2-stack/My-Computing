import { Check, CloudUpload, Download, ExternalLink, HardDrive, Loader2 } from 'lucide-react';
import { useState } from 'react';
import {
  type DriveFileCategory,
  saveFileToGoogleDrive,
} from '../../services/googleDriveService';

interface SaveToDriveButtonProps {
  fileName: string;
  mimeType?: string;
  getContent: () => string;
  category: DriveFileCategory;
  savedBy?: string;
  compact?: boolean;
  label?: string;
  onSaved?: (link?: string) => void;
}

export function SaveToDriveButton({
  fileName,
  mimeType = 'text/html; charset=utf-8',
  getContent,
  category,
  savedBy = 'Teacher',
  compact = false,
  label = 'Save to Google Drive',
  onSaved,
}: SaveToDriveButtonProps) {
  const [openMenu, setOpenMenu] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [driveUrl, setDriveUrl] = useState<string | null>(null);

  const runSave = async (target: 'school' | 'personal' | 'both' | 'local') => {
    setOpenMenu(false);
    setSaving(true);
    setStatusMsg(null);
    setDriveUrl(null);
    try {
      const content = getContent();
      const res = await saveFileToGoogleDrive({
        fileName,
        content,
        mimeType,
        category,
        target,
        savedBy,
      });
      setStatusMsg(res.warnings.length > 0 && !res.schoolDriveLink && !res.personalDriveLink
        ? `${res.message} (${res.warnings[0]})`
        : res.message);
      const link = res.schoolDriveLink || res.personalDriveLink || null;
      setDriveUrl(link);
      onSaved?.(link ?? undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative inline-flex flex-col items-start gap-1">
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          disabled={saving}
          onClick={() => setOpenMenu((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 font-bold text-emerald-950 hover:bg-emerald-100 transition-colors whitespace-nowrap ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
          }`}
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <CloudUpload className="h-3.5 w-3.5 text-strand-programming" />
          )}
          {saving ? 'Saving to Drive…' : label}
        </button>

        {driveUrl && (
          <a
            href={driveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-bold text-strand-systems-deep hover:bg-blue-100"
          >
            Open Drive
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>

      {openMenu && (
        <div className="absolute right-0 top-full mt-1.5 z-40 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl space-y-1">
          <button
            type="button"
            onClick={() => void runSave('both')}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold text-slate-900 hover:bg-emerald-50"
          >
            <CloudUpload className="h-3.5 w-3.5 text-strand-programming shrink-0" />
            <div>
              <div>School Drive + My Drive</div>
              <div className="text-xs font-medium text-slate-500">Recommended archive copy</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => void runSave('personal')}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold text-slate-900 hover:bg-blue-50"
          >
            <HardDrive className="h-3.5 w-3.5 text-strand-systems shrink-0" />
            <div>
              <div>My Personal Google Drive</div>
              <div className="text-xs font-medium text-slate-500">Saves into MyComputing/ folder</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => void runSave('school')}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold text-slate-900 hover:bg-amber-50"
          >
            <CloudUpload className="h-3.5 w-3.5 text-strand-data-deep shrink-0" />
            <div>
              <div>Central School Drive Folder</div>
              <div className="text-xs font-medium text-slate-500">Department archive folder</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => void runSave('local')}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold text-slate-700 hover:bg-slate-100 border-t border-slate-100 mt-1 pt-2"
          >
            <Download className="h-3.5 w-3.5 text-slate-600 shrink-0" />
            <span>Download Copy to Device</span>
          </button>
        </div>
      )}

      {statusMsg && (
        <p className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 max-w-xs">
          <Check className="h-3 w-3 shrink-0" />
          <span>{statusMsg}</span>
        </p>
      )}
    </div>
  );
}
