import { connectPersonalGoogleDrive } from '../firebase';
import type { DriveSavedFileRecord } from '../types/afl';
import { getStoredPupilSessionToken } from '../utils/pupilSessionGuard';
import { apiClient } from './apiClient';
import { dataService } from './dataService';

export type DriveFileCategory = DriveSavedFileRecord['category'];

/**
 * Dedicated Google Drive root folder created for Mr. Mohammed Omar's MyComputing Archive.
 * Subfolders inside this archive match the 8 official school categories below.
 */
export const DEDICATED_GOOGLE_DRIVE_ROOT_FOLDER_ID = '1c8nEj25Mvg7fQNYR2Y-GAdgvV-_sdjqv';
export const DEDICATED_GOOGLE_DRIVE_ROOT_URL = `https://drive.google.com/drive/folders/${DEDICATED_GOOGLE_DRIVE_ROOT_FOLDER_ID}`;

export const CATEGORY_SUBFOLDER: Record<DriveFileCategory, string> = {
  ltp: '00 - Long Term Plans (LTP)',
  mtp: '00B - Medium Term Plans (MTP)',
  'lesson-plan': '01 - Lesson Plans (STP)',
  exam: '02 - Exams & Mark Schemes',
  kpi: '03 - KPI Reports (Unit, Term, Year)',
  'action-plan': '04 - Subject Leader Action Plans',
  certificate: '05 - Student Achievement Gallery & Certificates',
  'activity-log': '06 - Activity & E-Safety Logs',
  export: '06 - Activity & E-Safety Logs',
  backup: '07 - Full Website Backups',
  template: '08 - School Exam & Mark Scheme Templates',
};

export function downloadLocalFile(fileName: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function ensurePersonalDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<string> {
  const parentClause = parentId ? ` and '${parentId}' in parents` : ` and 'root' in parents`;
  const q = encodeURIComponent(
    `name='${folderName.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder'${parentClause} and trashed=false`
  );
  const searchResp = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (searchResp.ok) {
    const found = (await searchResp.json()) as { files?: Array<{ id: string }> };
    if (found.files?.[0]?.id) return found.files[0].id;
  }
  const createResp = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });
  if (!createResp.ok) {
    throw new Error(`Could not create Google Drive folder "${folderName}" (${createResp.status}).`);
  }
  const created = (await createResp.json()) as { id: string };
  return created.id;
}

async function uploadToPersonalDrive(params: {
  fileName: string;
  content: string;
  mimeType: string;
  category: DriveFileCategory;
}): Promise<{ driveFileId: string; webViewLink: string }> {
  const { accessToken } = await connectPersonalGoogleDrive();
  const rootId = await ensurePersonalDriveFolder(accessToken, 'MyComputing — Official Archive');
  const subId = await ensurePersonalDriveFolder(
    accessToken,
    CATEGORY_SUBFOLDER[params.category],
    rootId
  );

  const boundary = `mycomputing_personal_${Date.now()}`;
  const metadata = JSON.stringify({
    name: params.fileName.slice(0, 140),
    parents: [subId],
  });
  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    metadata,
    `--${boundary}`,
    `Content-Type: ${params.mimeType}`,
    '',
    params.content,
    `--${boundary}--`,
  ].join('\r\n');

  const resp = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  if (!resp.ok) {
    throw new Error(`Personal Google Drive upload failed (${resp.status}).`);
  }
  const data = (await resp.json()) as { id: string; webViewLink?: string };
  return {
    driveFileId: data.id,
    webViewLink: data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`,
  };
}

export interface DualDriveSaveResult {
  ok: boolean;
  schoolDriveLink?: string;
  personalDriveLink?: string;
  downloadedLocally: boolean;
  message: string;
  warnings: string[];
}

export function getEffectiveSchoolDriveFolderId(): string {
  const configured = (dataService.getSnapshot().settings.schedule.schoolDriveFolderId ?? '').trim();
  return configured || DEDICATED_GOOGLE_DRIVE_ROOT_FOLDER_ID;
}

/**
 * Dual Google Drive Persistence:
 * - 'school': saves to the dedicated MyComputing Official Archive folder on Google Drive
 * - 'personal': saves to the signed-in teacher's personal Google Drive
 * - 'both': saves to both dedicated archive and personal Drive
 * Automatically records every saved file in the Drive Sync History ledger.
 */
export async function saveFileToGoogleDrive(params: {
  fileName: string;
  content: string;
  mimeType: string;
  category: DriveFileCategory;
  target: 'school' | 'personal' | 'both' | 'local';
  savedBy: string;
  alsoDownloadLocally?: boolean;
}): Promise<DualDriveSaveResult> {
  const warnings: string[] = [];
  let schoolDriveLink: string | undefined;
  let personalDriveLink: string | undefined;
  let downloadedLocally = false;

  if (params.target === 'local' || params.alsoDownloadLocally) {
    downloadLocalFile(params.fileName, params.content, params.mimeType);
    downloadedLocally = true;
  }

  if (params.target === 'school' || params.target === 'both') {
    const folderId = getEffectiveSchoolDriveFolderId();
    const schoolRes = await apiClient.uploadToSchoolDrive({
      folderId,
      subfolder: CATEGORY_SUBFOLDER[params.category],
      fileName: params.fileName,
      mimeType: params.mimeType,
      content: params.content,
    });
    if (schoolRes.ok && schoolRes.data?.ok) {
      schoolDriveLink = schoolRes.data.webViewLink;
    } else {
      warnings.push(schoolRes.error || 'Dedicated Google Drive upload skipped.');
    }
  }

  if (params.target === 'personal' || params.target === 'both') {
    try {
      const personalRes = await uploadToPersonalDrive({
        fileName: params.fileName,
        content: params.content,
        mimeType: params.mimeType,
        category: params.category,
      });
      personalDriveLink = personalRes.webViewLink;
    } catch (err) {
      warnings.push(
        err instanceof Error ? err.message : 'Personal Google Drive sign-in was cancelled.'
      );
    }
  }

  // Always guarantee the teacher receives their file even if offline
  if (!schoolDriveLink && !personalDriveLink && !downloadedLocally) {
    downloadLocalFile(params.fileName, params.content, params.mimeType);
    downloadedLocally = true;
  }

  const effectiveTarget: DriveSavedFileRecord['driveTarget'] =
    schoolDriveLink && personalDriveLink
      ? 'both'
      : schoolDriveLink
        ? 'school'
        : personalDriveLink
          ? 'personal'
          : 'local';

  dataService.recordDriveSavedFile({
    id: `drv_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    fileName: params.fileName,
    category: params.category,
    driveTarget: effectiveTarget,
    schoolDriveLink,
    personalDriveLink,
    savedAt: new Date().toISOString(),
    savedBy: params.savedBy,
  });

  const ok = Boolean(schoolDriveLink || personalDriveLink || downloadedLocally);
  const message =
    schoolDriveLink && personalDriveLink
      ? `Saved to both Dedicated Google Drive (${CATEGORY_SUBFOLDER[params.category]}) and Personal Drive.`
      : schoolDriveLink
        ? `Saved directly to Dedicated Google Drive (${CATEGORY_SUBFOLDER[params.category]}).`
        : personalDriveLink
          ? `Saved directly to Personal Google Drive (${CATEGORY_SUBFOLDER[params.category]}).`
          : 'Saved a backup copy to your device (cloud Drive sync unavailable offline).';

  return {
    ok,
    schoolDriveLink,
    personalDriveLink,
    downloadedLocally,
    message,
    warnings,
  };
}

/**
 * Backs up the entire MyComputing platform state (curriculum, students, assessments,
 * timetables, exams, KPI action plans, templates, and activity logs) to Google Drive.
 */
export async function backupWholeWebsiteToGoogleDrive(
  savedBy: string,
  _target: 'school' | 'personal' | 'both' = 'school'
): Promise<DualDriveSaveResult> {
  const snapshot = dataService.getSnapshot();
  const safeDatabase = {
    ...snapshot,
    settings: {
      ...snapshot.settings,
      teacherPin: 'redacted',
      schedule: {
        ...snapshot.settings.schedule,
        coverPin: undefined,
        sltPin: undefined,
        staffAccounts: (snapshot.settings.schedule.staffAccounts ?? []).map((s) => {
          const { quickPin: _qp, ...rest } = s;
          return rest;
        }),
      },
    },
  };
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const payload = JSON.stringify(
    {
      platform: 'MyComputing KS2 Learning Platform',
      copyright: '© 2026–2027 Mohammed Omar. All Rights Reserved. Exclusive Intellectual Property of Mohammed Omar.',
      exportedAt: new Date().toISOString(),
      exportedBy: savedBy,
      version: '2026.12-enterprise',
      database: safeDatabase,
    },
    null,
    2
  );

  return saveFileToGoogleDrive({
    fileName: `MyComputing_Full_Website_Backup_${timestamp}.json`,
    content: payload,
    mimeType: 'application/json; charset=utf-8',
    category: 'backup',
    target: 'school',
    savedBy,
    alsoDownloadLocally: false,
  });
}

export const SAFE_STUDENT_UPLOAD_EXTENSIONS = [
  '.sb3',
  '.hex',
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.docx',
  '.pptx',
  '.txt',
  '.csv',
  '.webm',
  '.m4a',
  '.mp4',
  '.ogg',
  '.wav',
  '.mp3',
] as const;

export const SAFE_TEACHER_UPLOAD_EXTENSIONS = [
  '.pdf',
  '.pptx',
  '.ppt',
  '.odp',
  '.docx',
  '.doc',
  '.odt',
  '.rtf',
  '.xlsx',
  '.xls',
  '.ods',
  '.csv',
  '.txt',
  '.md',
  '.json',
  '.xml',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.mp3',
  '.wav',
  '.m4a',
  '.ogg',
  '.mp4',
  '.webm',
  '.mov',
  '.sb3',
  '.hex',
  '.py',
  '.css',
  '.zip',
] as const;

export const BLOCKED_UPLOAD_EXTENSIONS = [
  '.exe',
  '.bat',
  '.cmd',
  '.sh',
  '.msi',
  '.dll',
  '.com',
  '.vbs',
  '.ps1',
  '.app',
  '.jar',
  '.scr',
  '.pif',
  '.reg',
  '.php',
  '.phtml',
  '.html',
  '.htm',
  '.js',
  '.mjs',
  '.cjs',
  '.svg',
] as const;

export const MAX_STUDENT_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_TEACHER_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

export interface UploadValidationResult {
  valid: boolean;
  extension: string;
  error?: string;
}

export function inferResourceCategoryFromFileName(
  fileName: string,
  planLevel?: 'ltp' | 'mtp' | 'stp' | 'resource'
):
  | 'slides'
  | 'worksheet'
  | 'video'
  | 'audio'
  | 'image'
  | 'code'
  | 'document'
  | 'interactive'
  | 'extension'
  | 'plan'
  | 'other' {
  if (planLevel === 'ltp' || planLevel === 'mtp' || planLevel === 'stp') return 'plan';
  const dotIdx = fileName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? fileName.slice(dotIdx).toLowerCase() : '';
  if (['.pptx', '.ppt', '.odp'].includes(ext)) return 'slides';
  if (['.mp4', '.webm', '.mov'].includes(ext)) return 'video';
  if (['.mp3', '.wav', '.m4a', '.ogg'].includes(ext)) return 'audio';
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext)) return 'image';
  if (['.sb3', '.hex', '.py', '.json', '.xml', '.css', '.html', '.htm', '.zip'].includes(ext)) return 'code';
  if (['.xlsx', '.xls', '.ods', '.csv'].includes(ext)) return 'worksheet';
  if (['.pdf', '.docx', '.doc', '.odt', '.rtf', '.txt', '.md'].includes(ext)) return 'document';
  return 'other';
}

export function validateUploadFile(
  file: { name: string; size: number },
  role: 'student' | 'teacher'
): UploadValidationResult {
  const safeName = (file.name || '').trim();
  const dotIdx = safeName.lastIndexOf('.');
  const extension = dotIdx >= 0 ? safeName.slice(dotIdx).toLowerCase() : '';
  const maxBytes = role === 'student' ? MAX_STUDENT_UPLOAD_BYTES : MAX_TEACHER_UPLOAD_BYTES;
  const maxMb = role === 'student' ? 5 : 15;

  if (role === 'student') {
    const allowlist: readonly string[] = SAFE_STUDENT_UPLOAD_EXTENSIONS;
    if (!extension || !allowlist.includes(extension)) {
      return {
        valid: false,
        extension,
        error: `File type "${extension || 'unknown'}" is not allowed. Allowed types: ${allowlist.join(', ')}.`,
      };
    }
  } else {
    if (!extension || !/^\.[a-z0-9]{1,8}$/.test(extension)) {
      return {
        valid: false,
        extension,
        error: 'Please choose a file with a valid file extension.',
      };
    }
    if ((BLOCKED_UPLOAD_EXTENSIONS as readonly string[]).includes(extension)) {
      return {
        valid: false,
        extension,
        error: `Executable file type "${extension}" is blocked for school safety.`,
      };
    }
  }

  if (file.size <= 0) {
    return {
      valid: false,
      extension,
      error: 'This file is empty. Please choose a file with content.',
    };
  }
  if (file.size > maxBytes) {
    return {
      valid: false,
      extension,
      error: `This file is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maximum allowed is ${maxMb} MB.`,
    };
  }
  return { valid: true, extension };
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadTeacherResourceFileToDrive(params: {
  file: File;
  savedBy: string;
  subfolder?: string;
  planLevel?: 'ltp' | 'mtp' | 'stp' | 'resource';
  visibleToPupils?: boolean;
}): Promise<{
  ok: boolean;
  storageBackend?: 'drive' | 'server';
  driveFileId?: string;
  serverFileId?: string;
  webViewLink?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  extractedSummary?: string;
  rawTextContent?: string;
  error?: string;
}> {
  const check = validateUploadFile(params.file, 'teacher');
  if (!check.valid) {
    return {
      ok: false,
      fileName: params.file.name,
      mimeType: params.file.type || 'application/octet-stream',
      sizeBytes: params.file.size,
      error: check.error,
    };
  }

  // Extract readable text snippet for text-based formats (.txt, .md, .csv, .json) for plan parsing & search
  let rawTextContent: string | undefined;
  let extractedSummary: string | undefined;
  if (['.txt', '.md', '.csv', '.json'].includes(check.extension) && params.file.size <= 512 * 1024) {
    try {
      rawTextContent = await params.file.text();
      extractedSummary = rawTextContent.replace(/\s+/g, ' ').trim().slice(0, 360) || undefined;
    } catch {
      // Non-fatal
    }
  }

  const base64 = await fileToBase64(params.file);
  const mimeType = params.file.type || 'application/octet-stream';
  const folderId = getEffectiveSchoolDriveFolderId();
  const isPupilShared = params.visibleToPupils === true;
  const subfolder =
    params.subfolder ||
    (params.planLevel === 'ltp'
      ? CATEGORY_SUBFOLDER.ltp
      : params.planLevel === 'mtp'
        ? CATEGORY_SUBFOLDER.mtp
        : params.planLevel === 'stp'
          ? CATEGORY_SUBFOLDER['lesson-plan']
          : isPupilShared
            ? '09 - Pupil Shared Resources'
            : '09 - Staff Resources');

  const driveCategory: DriveFileCategory =
    params.planLevel === 'ltp'
      ? 'ltp'
      : params.planLevel === 'mtp'
        ? 'mtp'
        : 'lesson-plan';

  // 1. Try Central School Google Drive first
  const driveResp = await apiClient.uploadToSchoolDrive({
    folderId,
    subfolder,
    fileName: params.file.name,
    mimeType,
    content: base64,
    encoding: 'base64',
    visibleToPupils: isPupilShared,
  });
  if (driveResp.ok && driveResp.data?.ok && (driveResp.data.proxyUrl || driveResp.data.webViewLink)) {
    const resolvedLink = driveResp.data.proxyUrl || driveResp.data.webViewLink!;
    dataService.recordDriveSavedFile({
      id: `drv_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      fileName: params.file.name,
      category: driveCategory,
      driveTarget: 'school',
      schoolDriveLink: driveResp.data.webViewLink || resolvedLink,
      savedAt: new Date().toISOString(),
      savedBy: params.savedBy,
    });
    return {
      ok: true,
      storageBackend: 'drive',
      driveFileId: driveResp.data.driveFileId,
      webViewLink: resolvedLink,
      fileName: params.file.name,
      mimeType,
      sizeBytes: params.file.size,
      extractedSummary,
      rawTextContent,
    };
  }

  // 2. Seamless fallback to MyComputing integrated durable server file storage
  const serverResp = await apiClient.uploadServerResourceFile({
    fileName: params.file.name,
    mimeType,
    contentBase64: base64,
    visibleToPupils: isPupilShared,
  });
  if (serverResp.ok && serverResp.data?.ok && serverResp.data.url) {
    return {
      ok: true,
      storageBackend: 'server',
      serverFileId: serverResp.data.serverFileId,
      webViewLink: serverResp.data.url,
      fileName: serverResp.data.fileName || params.file.name,
      mimeType: serverResp.data.mimeType || mimeType,
      sizeBytes: serverResp.data.sizeBytes ?? params.file.size,
      extractedSummary,
      rawTextContent,
    };
  }

  return {
    ok: false,
    fileName: params.file.name,
    mimeType,
    sizeBytes: params.file.size,
    error:
      serverResp.error ||
      driveResp.error ||
      'Could not upload file right now. Please sign in as a teacher and try again.',
  };
}

export async function uploadPupilWorkFileToDrive(params: {
  file: File;
  studentCode: string;
  className: string;
  lessonId: string;
}): Promise<{
  ok: boolean;
  storageBackend?: 'drive' | 'server';
  localFallback?: boolean;
  driveFileId?: string;
  webViewLink?: string;
  studentFolderName?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  error?: string;
}> {
  const check = validateUploadFile(params.file, 'student');
  if (!check.valid) {
    return {
      ok: false,
      fileName: params.file.name,
      mimeType: params.file.type || 'application/octet-stream',
      sizeBytes: params.file.size,
      error: check.error,
    };
  }
  const base64 = await fileToBase64(params.file);
  const mimeType = params.file.type || 'application/octet-stream';
  const resp = await apiClient.uploadPupilWorkFile({
    studentCode: params.studentCode,
    className: params.className,
    lessonId: params.lessonId,
    fileName: params.file.name,
    mimeType,
    contentBase64: base64,
    sessionToken: getStoredPupilSessionToken() || undefined,
  });
  if (!resp.ok || !resp.data?.ok) {
    return {
      ok: false,
      localFallback: Boolean(resp.data?.localFallback || resp.status === 503),
      fileName: params.file.name,
      mimeType,
      sizeBytes: params.file.size,
      error: resp.error || resp.data?.error || 'Could not upload file right now.',
    };
  }
  return {
    ok: true,
    storageBackend: resp.data.storageBackend,
    driveFileId: resp.data.driveFileId,
    webViewLink: resp.data.webViewLink,
    studentFolderName: resp.data.studentFolderName,
    fileName: resp.data.fileName || params.file.name,
    mimeType,
    sizeBytes: resp.data.sizeBytes ?? params.file.size,
  };
}
