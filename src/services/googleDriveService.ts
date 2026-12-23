import { connectPersonalGoogleDrive } from '../firebase';
import type { DriveSavedFileRecord } from '../types/afl';
import { apiClient } from './apiClient';
import { dataService } from './dataService';

export type DriveFileCategory = DriveSavedFileRecord['category'];

const CATEGORY_SUBFOLDER: Record<DriveFileCategory, string> = {
  exam: 'Exams & Mark Schemes',
  kpi: 'KPI Reports',
  'action-plan': 'Action Plans',
  'lesson-plan': 'Lesson Plans (STP)',
  export: 'School Exports',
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
  const rootId = await ensurePersonalDriveFolder(accessToken, 'MyComputing');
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

/**
 * Dual Google Drive Persistence:
 * - 'school': saves to the Admin-configured Central School Google Drive folder
 * - 'personal': saves to the signed-in teacher's personal MyComputing/ Google Drive
 * - 'both': saves to both School Drive and Personal Drive
 * Automatically records the saved file in the platform's Drive Sync History ledger.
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
    const folderId = dataService.getSnapshot().settings.schedule.schoolDriveFolderId ?? '';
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
      warnings.push(schoolRes.error || 'Central School Drive upload skipped.');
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

  // Always guarantee the teacher receives their file even if offline or Drive not yet configured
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
      ? 'Saved to both Central School Drive and your Personal Google Drive!'
      : schoolDriveLink
        ? 'Saved directly to Central School Google Drive!'
        : personalDriveLink
          ? 'Saved directly to your Personal Google Drive (MyComputing folder)!'
          : 'Saved locally to your computer (link Google Drive in Settings for automatic cloud archiving).';

  return {
    ok,
    schoolDriveLink,
    personalDriveLink,
    downloadedLocally,
    message,
    warnings,
  };
}
