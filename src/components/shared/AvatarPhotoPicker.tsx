import { Camera, Check, Trash2 } from 'lucide-react';
import { type ChangeEvent, useRef, useState } from 'react';
import {
  AVATAR_PRESETS,
  compressImageFileToDataUrl,
  getInitials,
} from '../../utils/profileHelpers';
import { ILLUSTRATED_AVATAR_MAP, ProfileAvatar } from './ProfileAvatar';

interface AvatarPhotoPickerProps {
  name: string;
  avatarDataUrl?: string;
  avatarPresetId?: string;
  onChange: (next: { avatarDataUrl: string; avatarPresetId: string }) => void;
  helperNote?: string;
  compact?: boolean;
}

export function AvatarPhotoPicker({
  name,
  avatarDataUrl = '',
  avatarPresetId = '',
  onChange,
  helperNote = 'Upload a JPG, PNG, or WebP picture (auto-cropped to square) or pick an illustrated computing avatar.',
  compact = false,
}: AvatarPhotoPickerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatusMsg(null);
    const result = await compressImageFileToDataUrl(file, 192);
    setBusy(false);
    if (inputRef.current) inputRef.current.value = '';

    if (result.ok === false) {
      setStatusMsg({ ok: false, text: result.error });
      return;
    }

    onChange({
      avatarDataUrl: result.dataUrl,
      avatarPresetId,
    });
    setStatusMsg({
      ok: true,
      text: `Photo ready (${result.approxKb} KB). Remember to click Save Profile.`,
    });
  };

  const handleRemovePhoto = () => {
    onChange({
      avatarDataUrl: '',
      avatarPresetId: avatarPresetId || 'mono-indigo',
    });
    setStatusMsg({ ok: true, text: 'Uploaded photo removed.' });
  };

  const handleSelectPreset = (presetId: string) => {
    onChange({
      avatarDataUrl: '',
      avatarPresetId: presetId,
    });
    setStatusMsg(null);
  };

  return (
    <div className="space-y-4">
      {/* Preview + Upload Controls */}
      <div className="flex flex-wrap items-center gap-4">
        <ProfileAvatar
          name={name}
          avatarDataUrl={avatarDataUrl}
          avatarPresetId={avatarPresetId}
          size={compact ? 'lg' : 'xl'}
        />

        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="studio-btn-primary text-xs px-4 py-2 whitespace-nowrap"
            >
              <Camera className="h-3.5 w-3.5" />
              {busy ? 'Optimising photo…' : avatarDataUrl ? 'Change Photo' : 'Upload Photo'}
            </button>

            {avatarDataUrl && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="studio-btn-secondary text-xs px-3.5 py-2 whitespace-nowrap text-strand-media-deep hover:border-red-300 hover:bg-strand-media-tint"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove Photo
              </button>
            )}
          </div>

          <p className="text-xs leading-relaxed text-slate-500">{helperNote}</p>

          {statusMsg && (
            <p
              className={`text-xs font-medium ${
                statusMsg.ok ? 'text-emerald-700' : 'text-strand-media-deep'
              }`}
            >
              {statusMsg.text}
            </p>
          )}
        </div>
      </div>

      {/* Technology Character Avatars */}
      <div className="space-y-2.5 pt-2 border-t border-slate-200/80">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span className="font-bold text-slate-900">Choose a Technology Character</span>
          <span className="text-slate-400">Safe for classroom &amp; lab PCs</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {AVATAR_PRESETS.filter((p) => p.kind === 'illustrated').map((preset) => {
            const isSelected = !avatarDataUrl && avatarPresetId === preset.id;
            const imgSrc = ILLUSTRATED_AVATAR_MAP[preset.id];
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset.id)}
                title={`${preset.label} — ${preset.subtitle}`}
                aria-label={`Choose ${preset.label} avatar`}
                aria-pressed={isSelected}
                className={`group relative flex flex-col items-center gap-1.5 rounded-xl border-2 p-2 transition-all min-w-0 overflow-hidden ${
                  isSelected
                    ? 'border-strand-systems bg-blue-50/70 ring-2 ring-strand-systems/20 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-strand-systems/60 hover:-translate-y-0.5'
                }`}
              >
                {imgSrc && (
                  <img
                    src={imgSrc}
                    alt={preset.label}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 rounded-xl object-cover shadow-xs transition-transform group-hover:scale-105"
                  />
                )}
                <div className="w-full min-w-0 text-center">
                  <div className="truncate text-xs font-extrabold text-slate-900">
                    {preset.label}
                  </div>
                  <div className="truncate text-xs font-medium text-slate-500">
                    {preset.subtitle}
                  </div>
                </div>
                {isSelected && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-strand-systems text-white shadow-xs">
                    <Check className="h-2.5 w-2.5" />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Optional House Colour Initials */}
        <div className="pt-2 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Or use House Initials:</span>
          {AVATAR_PRESETS.filter((p) => p.kind === 'monogram').map((preset) => {
            const isSelected = !avatarDataUrl && avatarPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset.id)}
                title={preset.label}
                aria-pressed={isSelected}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-bold transition-all ${
                  isSelected
                    ? 'border-strand-systems bg-blue-50 text-strand-systems ring-1 ring-strand-systems/30'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded text-xs font-extrabold ${preset.accentClass}`}
                >
                  {getInitials(name)}
                </span>
                <span>{preset.label.replace(' Badge', '')}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
