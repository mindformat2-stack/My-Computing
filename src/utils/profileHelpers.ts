import type {
  ClassroomPointAward,
  SchoolHouseId,
  StudentProfile,
  TeacherProfile,
} from '../types/afl';

export const PROFILE_LIMITS = {
  teacherDisplayName: 120,
  teacherRoleTitle: 100,
  teacherSchoolName: 160,
  teacherEmail: 120,
  teacherRoomNumber: 60,
  teacherOfficeHours: 80,
  teacherBio: 400,
  teacherWelcomeMessage: 240,
  studentPreferredName: 60,
  studentHouseTeam: 40,
  studentFavouriteTopic: 80,
  studentFavouriteTool: 60,
  studentCodingGoal: 180,
  studentAboutMe: 220,
  avatarDataUrl: 45000,
  avatarPresetId: 40,
  updatedAt: 40,
} as const;

export const PUPIL_HOUSE_OPTIONS: readonly SchoolHouseId[] = [
  'Bell',
  'Wright',
  'Edison',
  'Curie',
] as const;

export interface SchoolHouseMeta {
  id: SchoolHouseId;
  name: string;
  colourName: 'Yellow' | 'Green' | 'Blue' | 'Red';
  hex: string;
  accentHex: string;
  bannerBgCls: string;
  bannerTextCls: string;
  badgeCls: string;
  softCardCls: string;
  barCls: string;
  dotCls: string;
}

export const SCHOOL_HOUSES: Record<SchoolHouseId, SchoolHouseMeta> = {
  Bell: {
    id: 'Bell',
    name: 'Bell',
    colourName: 'Yellow',
    hex: '#FFE600',
    accentHex: '#CA8A04',
    bannerBgCls: 'bg-[#FFE600]',
    bannerTextCls: 'text-[#0A1138]',
    badgeCls: 'border-yellow-400 bg-[#FFE600] text-[#0A1138]',
    softCardCls: 'border-yellow-400 bg-yellow-50/80',
    barCls: 'bg-[#FACC15]',
    dotCls: 'bg-[#FACC15]',
  },
  Wright: {
    id: 'Wright',
    name: 'Wright',
    colourName: 'Green',
    hex: '#009E49',
    accentHex: '#047857',
    bannerBgCls: 'bg-[#009E49]',
    bannerTextCls: 'text-white',
    badgeCls: 'border-[#00823B] bg-[#009E49] text-white',
    softCardCls: 'border-[#009E49] bg-emerald-50/75',
    barCls: 'bg-[#009E49]',
    dotCls: 'bg-[#009E49]',
  },
  Edison: {
    id: 'Edison',
    name: 'Edison',
    colourName: 'Blue',
    hex: '#0057E7',
    accentHex: '#1D4ED8',
    bannerBgCls: 'bg-[#0057E7]',
    bannerTextCls: 'text-white',
    badgeCls: 'border-[#0044B8] bg-[#0057E7] text-white',
    softCardCls: 'border-[#0057E7] bg-blue-50/75',
    barCls: 'bg-[#0057E7]',
    dotCls: 'bg-[#0057E7]',
  },
  Curie: {
    id: 'Curie',
    name: 'Curie',
    colourName: 'Red',
    hex: '#D61C24',
    accentHex: '#B91C1C',
    bannerBgCls: 'bg-[#D61C24]',
    bannerTextCls: 'text-white',
    badgeCls: 'border-[#B31219] bg-[#D61C24] text-white',
    softCardCls: 'border-[#D61C24] bg-red-50/75',
    barCls: 'bg-[#D61C24]',
    dotCls: 'bg-[#D61C24]',
  },
};

export const SCHOOL_HOUSE_LIST: SchoolHouseMeta[] = PUPIL_HOUSE_OPTIONS.map(
  (id) => SCHOOL_HOUSES[id]
);

/**
 * Maps current and legacy house names/colours into the 4 official NIS houses:
 * Bell (Yellow), Wright (Green), Edison (Blue), Curie (Red).
 */
export function normaliseSchoolHouse(raw?: string | null): SchoolHouseId | null {
  const lower = (raw ?? '').trim().toLowerCase();
  if (!lower) return null;
  if (
    lower.includes('bell') ||
    lower.includes('yellow') ||
    lower.includes('marigold') ||
    lower.includes('gold') ||
    lower.includes('dune')
  ) {
    return 'Bell';
  }
  if (
    lower.includes('wright') ||
    lower.includes('green') ||
    lower.includes('emerald') ||
    lower.includes('pearl')
  ) {
    return 'Wright';
  }
  if (
    lower.includes('edison') ||
    lower.includes('blue') ||
    lower.includes('cobalt') ||
    lower.includes('falcon')
  ) {
    return 'Edison';
  }
  if (
    lower.includes('curie') ||
    lower.includes('red') ||
    lower.includes('vermilion') ||
    lower.includes('oryx')
  ) {
    return 'Curie';
  }
  return null;
}

export function getSchoolHouseMeta(raw?: string | null): SchoolHouseMeta | null {
  const id = normaliseSchoolHouse(raw);
  return id ? SCHOOL_HOUSES[id] : null;
}

export function resolveStudentHouse(raw?: string | null, fallbackCode?: string): SchoolHouseId {
  const mapped = normaliseSchoolHouse(raw);
  if (mapped) return mapped;
  if (fallbackCode) {
    const hash = fallbackCode.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
    return PUPIL_HOUSE_OPTIONS[hash % PUPIL_HOUSE_OPTIONS.length];
  }
  return 'Edison';
}

export const PUPIL_TOPIC_OPTIONS = [
  'Scratch Programming',
  'Animations & Media',
  'Web Design & HTML',
  '3D Modelling',
  'Spreadsheets & Data',
  'Computer Networks',
  'Audio & Podcasts',
  'Logo Turtle Graphics',
] as const;

export const PUPIL_TOOL_OPTIONS = [
  'Scratch 3.0',
  'FMSLogo',
  'Tinkercad 3D',
  'Google Sheets',
  'Audacity',
  'Paint.NET',
  'Google Sites',
  'Google Slides',
] as const;

export interface AvatarPresetMeta {
  id: string;
  label: string;
  subtitle: string;
  kind: 'illustrated' | 'monogram';
  accentClass: string;
}

export const AVATAR_PRESETS: AvatarPresetMeta[] = [
  {
    id: 'tech-bitbot',
    label: 'BitBot',
    subtitle: 'Cobalt logic robot',
    kind: 'illustrated',
    accentClass: 'bg-blue-100 text-blue-900',
  },
  {
    id: 'tech-pixelina',
    label: 'Pixelina',
    subtitle: 'Digital pixel artist',
    kind: 'illustrated',
    accentClass: 'bg-amber-100 text-amber-900',
  },
  {
    id: 'tech-bytefox',
    label: 'ByteFox',
    subtitle: 'Binary code scout',
    kind: 'illustrated',
    accentClass: 'bg-strand-media-tint text-strand-media-deep',
  },
  {
    id: 'tech-novacoder',
    label: 'NovaCoder',
    subtitle: 'Star-grid explorer',
    kind: 'illustrated',
    accentClass: 'bg-strand-systems-tint text-strand-systems-deep',
  },
  {
    id: 'tech-sparkychip',
    label: 'SparkyChip',
    subtitle: 'Golden circuit spark',
    kind: 'illustrated',
    accentClass: 'bg-strand-data-tint text-strand-data-deep',
  },
  {
    id: 'tech-datapanda',
    label: 'DataPanda',
    subtitle: 'Hologram data pro',
    kind: 'illustrated',
    accentClass: 'bg-strand-programming-tint text-strand-programming-deep',
  },
  {
    id: 'young-coder',
    label: 'Study Buddy',
    subtitle: 'Curious programmer',
    kind: 'illustrated',
    accentClass: 'bg-strand-programming-tint text-strand-programming-deep',
  },
  {
    id: 'robot-inventor',
    label: 'GearBot',
    subtitle: 'Hardware inventor',
    kind: 'illustrated',
    accentClass: 'bg-strand-systems-tint text-strand-systems-deep',
  },
  {
    id: 'digital-artist',
    label: 'SketchFox',
    subtitle: 'Media & art creator',
    kind: 'illustrated',
    accentClass: 'bg-strand-media-tint text-strand-media-deep',
  },
  {
    id: 'space-explorer',
    label: 'Sky Ranger',
    subtitle: 'Sky network ranger',
    kind: 'illustrated',
    accentClass: 'bg-strand-data-tint text-strand-data-deep',
  },
  {
    id: 'mono-indigo',
    label: 'Cobalt Badge',
    subtitle: 'House initials',
    kind: 'monogram',
    accentClass: 'bg-strand-systems text-white',
  },
  {
    id: 'mono-emerald',
    label: 'Emerald Badge',
    subtitle: 'House initials',
    kind: 'monogram',
    accentClass: 'bg-strand-programming text-white',
  },
  {
    id: 'mono-amber',
    label: 'Gold Badge',
    subtitle: 'House initials',
    kind: 'monogram',
    accentClass: 'bg-strand-data text-house-navy',
  },
  {
    id: 'mono-slate',
    label: 'Vermilion Badge',
    subtitle: 'House initials',
    kind: 'monogram',
    accentClass: 'bg-strand-media text-white',
  },
];

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function cleanAvatarDataUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return '';
  }
  if (trimmed.length > PROFILE_LIMITS.avatarDataUrl) {
    return '';
  }
  return trimmed;
}

export function createDefaultTeacherProfile(): TeacherProfile {
  return {
    displayName: 'Mr. Mohammed Omar',
    roleTitle: 'Computing Teacher',
    schoolName: 'Newton International School West Bay',
    email: '',
    roomNumber: 'Computing Lab (25 PCs)',
    officeHours: 'Sun–Thu · 07:30–14:30',
    bio: 'Teaching Computing across Years 3 to 6 at Newton International School West Bay, helping every pupil build confident digital literacy, logical thinking, and creative coding skills.',
    welcomeMessage:
      'Welcome to MyComputing! Think, code, and create with curiosity—every bug you fix makes you a stronger thinker.',
    avatarDataUrl: '',
    avatarPresetId: 'mono-indigo',
    updatedAt: '',
  };
}

export function sanitiseTeacherProfile(raw?: Partial<TeacherProfile> | null): TeacherProfile {
  const defaults = createDefaultTeacherProfile();
  const displayName = cleanText(raw?.displayName, PROFILE_LIMITS.teacherDisplayName) || defaults.displayName;
  const schoolName = cleanText(raw?.schoolName, PROFILE_LIMITS.teacherSchoolName) || defaults.schoolName;

  return {
    displayName,
    roleTitle:
      raw?.roleTitle !== undefined
        ? cleanText(raw.roleTitle, PROFILE_LIMITS.teacherRoleTitle)
        : defaults.roleTitle,
    schoolName,
    email: cleanText(raw?.email, PROFILE_LIMITS.teacherEmail),
    roomNumber:
      raw?.roomNumber !== undefined
        ? cleanText(raw.roomNumber, PROFILE_LIMITS.teacherRoomNumber)
        : defaults.roomNumber,
    officeHours:
      raw?.officeHours !== undefined
        ? cleanText(raw.officeHours, PROFILE_LIMITS.teacherOfficeHours)
        : defaults.officeHours,
    bio: raw?.bio !== undefined ? cleanText(raw.bio, PROFILE_LIMITS.teacherBio) : defaults.bio,
    welcomeMessage:
      raw?.welcomeMessage !== undefined
        ? cleanText(raw.welcomeMessage, PROFILE_LIMITS.teacherWelcomeMessage)
        : defaults.welcomeMessage,
    avatarDataUrl: cleanAvatarDataUrl(raw?.avatarDataUrl),
    avatarPresetId:
      cleanText(raw?.avatarPresetId, PROFILE_LIMITS.avatarPresetId) || defaults.avatarPresetId,
    updatedAt: cleanText(raw?.updatedAt, PROFILE_LIMITS.updatedAt),
  };
}

export function sanitiseStudentProfile(raw?: Partial<StudentProfile> | null): StudentProfile {
  const rawPoints = typeof raw?.classroomPoints === 'number' && Number.isFinite(raw.classroomPoints)
    ? Math.max(0, Math.min(99999, Math.round(raw.classroomPoints)))
    : 0;
  const rawHistory: ClassroomPointAward[] = Array.isArray(raw?.classroomPointHistory)
    ? raw.classroomPointHistory
        .filter((item): item is ClassroomPointAward => Boolean(item && typeof item === 'object'))
        .slice(0, 50)
        .map((item) => ({
          id: cleanText(item.id, 60) || `pts_${Math.random().toString(36).slice(2, 8)}`,
          points:
            typeof item.points === 'number' && Number.isFinite(item.points)
              ? Math.max(1, Math.min(50, Math.round(item.points)))
              : 1,
          reason: cleanText(item.reason, 140) || 'Class Q&A Spotlight',
          ...(item.lessonId ? { lessonId: cleanText(item.lessonId, 80) } : {}),
          ...(item.lessonTitle ? { lessonTitle: cleanText(item.lessonTitle, 120) } : {}),
          awardedAt: cleanText(item.awardedAt, 40) || new Date().toISOString(),
        }))
    : [];

  const seenUnlockIds = Array.isArray(raw?.seenUnlockIds)
    ? raw.seenUnlockIds
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .slice(0, 60)
        .map((item) => cleanText(item, 50))
    : [];

  const rawAccessibility =
    raw?.accessibility && typeof raw.accessibility === 'object'
      ? {
          readingFriendly: Boolean(raw.accessibility.readingFriendly),
          highContrast: Boolean(raw.accessibility.highContrast),
          reducedMotion: Boolean(raw.accessibility.reducedMotion),
          arabicGlossary: Boolean(raw.accessibility.arabicGlossary),
          calmFocusMode: Boolean(raw.accessibility.calmFocusMode),
          readingOverlay:
            raw.accessibility.readingOverlay === 'cream' ||
            raw.accessibility.readingOverlay === 'soft-blue' ||
            raw.accessibility.readingOverlay === 'soft-mint'
              ? raw.accessibility.readingOverlay
              : ('none' as const),
          readingRuler: Boolean(raw.accessibility.readingRuler),
          extraTimeNoPressure: Boolean(raw.accessibility.extraTimeNoPressure),
        }
      : undefined;

  const rawSaduBanner =
    typeof raw?.saduBannerSvg === 'string' &&
    raw.saduBannerSvg.trim().startsWith('data:image/svg+xml') &&
    raw.saduBannerSvg.length <= 28000
      ? raw.saduBannerSvg.trim()
      : '';

  const rawCodeDoctorStamps =
    typeof raw?.codeDoctorStamps === 'number' && Number.isFinite(raw.codeDoctorStamps)
      ? Math.max(0, Math.min(999, Math.round(raw.codeDoctorStamps)))
      : 0;

  const rawMinerals = Array.isArray(raw?.unearthedMinerals)
    ? Array.from(
        new Set(
          raw.unearthedMinerals
            .filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
            .map((m) => cleanText(m, 40))
        )
      ).slice(0, 20)
    : [];

  const rawKudosReceived = Array.isArray(raw?.kudosReceived)
    ? raw.kudosReceived
        .filter((k) => Boolean(k && typeof k === 'object'))
        .slice(0, 40)
        .map((k) => ({
          id: cleanText(k.id, 60) || `kudos_${Math.random().toString(36).slice(2, 8)}`,
          stampId: cleanText(k.stampId, 40) || 'helpful-coder',
          fromFirstName: cleanText(k.fromFirstName, 40) || 'Classmate',
          fromClassName: cleanText(k.fromClassName, 20),
          sentAt: cleanText(k.sentAt, 40) || new Date().toISOString(),
        }))
    : [];

  const rawKudosSentDates = Array.isArray(raw?.kudosSentDates)
    ? raw.kudosSentDates
        .filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.trim()))
        .slice(-30)
    : [];

  const rawEvidencePortfolio = Array.isArray(raw?.evidencePortfolio)
    ? raw.evidencePortfolio
        .filter((item) => Boolean(item && typeof item === 'object'))
        .slice(0, 20)
        .map((item) => ({
          id: cleanText(item.id, 60) || `ev_${Math.random().toString(36).slice(2, 8)}`,
          title: cleanText(item.title, 100) || 'Computing Artifact',
          ...(item.unitId ? { unitId: cleanText(item.unitId, 60) } : {}),
          ...(item.lessonId ? { lessonId: cleanText(item.lessonId, 60) } : {}),
          kind: (['sadu', 'simulator', 'badge', 'note'].includes(String(item.kind))
            ? item.kind
            : 'note') as 'sadu' | 'simulator' | 'badge' | 'note',
          ...(typeof item.dataUrl === 'string' &&
          item.dataUrl.startsWith('data:image/svg+xml') &&
          item.dataUrl.length <= 28000
            ? { dataUrl: item.dataUrl }
            : {}),
          summary: cleanText(item.summary, 220),
          savedAt: cleanText(item.savedAt, 40) || new Date().toISOString(),
        }))
    : [];

  const cleanedHouse = cleanText(raw?.houseTeam, PROFILE_LIMITS.studentHouseTeam);
  const normalisedHouse = normaliseSchoolHouse(cleanedHouse) ?? cleanedHouse;

  return {
    preferredName: cleanText(raw?.preferredName, PROFILE_LIMITS.studentPreferredName),
    houseTeam: normalisedHouse,
    favouriteTopic: cleanText(raw?.favouriteTopic, PROFILE_LIMITS.studentFavouriteTopic),
    favouriteTool: cleanText(raw?.favouriteTool, PROFILE_LIMITS.studentFavouriteTool),
    codingGoal: cleanText(raw?.codingGoal, PROFILE_LIMITS.studentCodingGoal),
    aboutMe: cleanText(raw?.aboutMe, PROFILE_LIMITS.studentAboutMe),
    avatarDataUrl: cleanAvatarDataUrl(raw?.avatarDataUrl),
    avatarPresetId: cleanText(raw?.avatarPresetId, PROFILE_LIMITS.avatarPresetId),
    profileThemeId: cleanText(raw?.profileThemeId, 40),
    textEffectId: cleanText(raw?.textEffectId, 40),
    buttonEffectId: cleanText(raw?.buttonEffectId, 40),
    frameEffectId: cleanText(raw?.frameEffectId, 40),
    seenUnlockIds,
    classroomPoints: rawPoints,
    classroomPointHistory: rawHistory,
    ...(rawAccessibility ? { accessibility: rawAccessibility } : {}),
    ...(rawSaduBanner ? { saduBannerSvg: rawSaduBanner } : {}),
    ...(rawCodeDoctorStamps > 0 ? { codeDoctorStamps: rawCodeDoctorStamps } : {}),
    ...(raw?.aiFactCheckerEarned ? { aiFactCheckerEarned: true } : {}),
    ...(raw?.cyberSafetyAmbassadorEarned ? { cyberSafetyAmbassadorEarned: true } : {}),
    ...(raw?.binaryLabMastered ? { binaryLabMastered: true } : {}),
    ...(raw?.onboardingTourSeen ? { onboardingTourSeen: true } : {}),
    ...(rawMinerals.length > 0 ? { unearthedMinerals: rawMinerals } : {}),
    ...(rawKudosReceived.length > 0 ? { kudosReceived: rawKudosReceived } : {}),
    ...(rawKudosSentDates.length > 0 ? { kudosSentDates: rawKudosSentDates } : {}),
    ...(rawEvidencePortfolio.length > 0 ? { evidencePortfolio: rawEvidencePortfolio } : {}),
    updatedAt: cleanText(raw?.updatedAt, PROFILE_LIMITS.updatedAt),
  };
}

export function getInitials(name: string): string {
  const cleaned = name
    .replace(/^(Mr\.?|Mrs\.?|Ms\.?|Miss|Dr\.?)\s+/i, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Validates, centre-crops to 1:1 square, and compresses an uploaded image file
 * into a compact Data URL (<= 40 KB) suitable for both localStorage and Firestore.
 */
export async function compressImageFileToDataUrl(
  file: File,
  sizePx = 192
): Promise<{ ok: true; dataUrl: string; approxKb: number } | { ok: false; error: string }> {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type.toLowerCase())) {
    return {
      ok: false,
      error: 'Please choose a JPG, PNG, or WebP picture.',
    };
  }
  if (file.size > 8 * 1024 * 1024) {
    return {
      ok: false,
      error: 'That image is larger than 8 MB. Please select a smaller photo.',
    };
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => {
      resolve({ ok: false, error: 'Could not read that image file. Please try another photo.' });
    };
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => {
        resolve({ ok: false, error: 'That file does not appear to be a valid image.' });
      };
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = sizePx;
          canvas.height = sizePx;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ ok: false, error: 'Your browser could not process this picture.' });
            return;
          }

          // Centre square crop so portraits never look stretched
          const minSide = Math.min(img.width, img.height);
          const sx = Math.max(0, (img.width - minSide) / 2);
          const sy = Math.max(0, (img.height - minSide) / 2);

          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, sizePx, sizePx);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, sizePx, sizePx);

          // Try high-quality JPEG, stepping down gently if needed to stay under Firestore payload limit
          const qualities = [0.82, 0.72, 0.62, 0.5];
          let best = '';
          for (const q of qualities) {
            const candidate = canvas.toDataURL('image/jpeg', q);
            best = candidate;
            if (candidate.length <= PROFILE_LIMITS.avatarDataUrl - 2000) {
              break;
            }
          }

          if (best.length > PROFILE_LIMITS.avatarDataUrl) {
            // Shrink canvas slightly as a guaranteed fallback
            const smallCanvas = document.createElement('canvas');
            smallCanvas.width = 144;
            smallCanvas.height = 144;
            const sctx = smallCanvas.getContext('2d');
            if (sctx) {
              sctx.fillStyle = '#ffffff';
              sctx.fillRect(0, 0, 144, 144);
              sctx.drawImage(canvas, 0, 0, 144, 144);
              best = smallCanvas.toDataURL('image/jpeg', 0.65);
            }
          }

          if (!best || best.length > PROFILE_LIMITS.avatarDataUrl) {
            resolve({
              ok: false,
              error: 'Photo could not be compressed small enough. Please choose a simpler image.',
            });
            return;
          }

          const approxKb = Math.max(1, Math.round((best.length * 3) / 4 / 1024));
          resolve({ ok: true, dataUrl: best, approxKb });
        } catch {
          resolve({ ok: false, error: 'Could not resize that picture. Please try another file.' });
        }
      };
      img.src = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.readAsDataURL(file);
  });
}
