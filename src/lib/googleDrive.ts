export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
}

const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';
const FOTRES_FOLDER_NAME = 'Fotres Mikro Kredi - Sovgad';

export class DriveAuthExpiredError extends Error {
  constructor(message = 'Sesyon Sovgad Ekstèn Biwo a ekspire. Tanpri rekonekte.') {
    super(message);
    this.name = 'DriveAuthExpiredError';
  }
}

async function handleDriveResponse<T>(res: Response): Promise<T> {
  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthExpiredError();
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Erè Sovgad Ekstèn (${res.status}): ${text || res.statusText}`);
  }
  if (res.status === 204) {
    return {} as T;
  }
  return (await res.json()) as T;
}

export async function ensureFotresDriveFolder(accessToken: string): Promise<string> {
  const q = encodeURIComponent(
    `name = '${FOTRES_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const searchRes = await fetch(
    `${DRIVE_FILES_URL}?q=${q}&fields=files(id,name)&spaces=drive`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const searchData = await handleDriveResponse<{ files?: DriveFileItem[] }>(searchRes);
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  const createRes = await fetch(`${DRIVE_FILES_URL}?fields=id,name`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: FOTRES_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  const folder = await handleDriveResponse<{ id: string }>(createRes);
  return folder.id;
}

export async function listFotresDriveFiles(
  accessToken: string,
  folderId: string
): Promise<DriveFileItem[]> {
  const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  const res = await fetch(
    `${DRIVE_FILES_URL}?q=${q}&orderBy=modifiedTime desc&pageSize=30&fields=files(id,name,mimeType,modifiedTime,size,webViewLink)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const data = await handleDriveResponse<{ files?: DriveFileItem[] }>(res);
  return data.files || [];
}

function buildMultipartBody(
  metadata: Record<string, unknown>,
  mimeType: string,
  content: string,
  boundary: string
): string {
  return [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${mimeType}; charset=UTF-8`,
    '',
    content,
    `--${boundary}--`,
  ].join('\r\n');
}

export async function uploadNewDriveBackup(
  accessToken: string,
  folderId: string,
  fileName: string,
  mimeType: string,
  content: string
): Promise<DriveFileItem> {
  const boundary = `fotres_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const body = buildMultipartBody(
    {
      name: fileName,
      parents: [folderId],
      mimeType,
    },
    mimeType,
    content,
    boundary
  );

  const res = await fetch(
    `${DRIVE_UPLOAD_URL}?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  return handleDriveResponse<DriveFileItem>(res);
}

export async function updateExistingDriveBackup(
  accessToken: string,
  fileId: string,
  mimeType: string,
  content: string
): Promise<DriveFileItem> {
  const boundary = `fotres_upd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const body = buildMultipartBody(
    {
      mimeType,
    },
    mimeType,
    content,
    boundary
  );

  const res = await fetch(
    `${DRIVE_UPLOAD_URL}/${encodeURIComponent(fileId)}?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  return handleDriveResponse<DriveFileItem>(res);
}

export async function deleteDriveBackup(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(`${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  await handleDriveResponse<Record<string, never>>(res);
}
