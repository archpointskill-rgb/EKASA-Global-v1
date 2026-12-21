import { getCachedWorkspaceAccessToken, signInWithGoogleWorkspace } from './firebase';

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function ensureWorkspaceToken(): Promise<string> {
  let token = getCachedWorkspaceAccessToken();
  if (!token) {
    const res = await signInWithGoogleWorkspace();
    token = res.accessToken;
  }
  if (!token) {
    throw new Error(
      'Google Workspace permission token unavailable. Please reconnect with Google to authorize Calendar, Meet, and Gmail.'
    );
  }
  return token;
}

export class GoogleWorkspaceService {
  public static async scheduleCounsellingMeetSession(params: {
    clientName: string;
    clientCode: string;
    clientEmail?: string;
    title: string;
    startIso: string;
    endIso: string;
    notes?: string;
  }): Promise<{ meetLink: string; calendarEventId: string }> {
    const token = await ensureWorkspaceToken();
    const requestId = `ekasa-meet-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const eventBody = {
      summary: params.title || `EKASA Counselling — ${params.clientName} (${params.clientCode})`,
      description: [
        `Client: ${params.clientName} (${params.clientCode})`,
        params.notes ? `Notes: ${params.notes}` : '',
        'Hosted by Arch Point Wellness Pvt. Ltd. (EKASA Global)',
      ]
        .filter(Boolean)
        .join('\n'),
      start: {
        dateTime: new Date(params.startIso).toISOString(),
      },
      end: {
        dateTime: new Date(params.endIso).toISOString(),
      },
      ...(params.clientEmail?.trim()
        ? { attendees: [{ email: params.clientEmail.trim() }] }
        : {}),
      conferenceData: {
        createRequest: {
          requestId,
          conferenceSolutionKey: { type: 'hangoutsMeet' },
        },
      },
    };

    const calRes = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(eventBody),
      }
    );

    if (calRes.status === 401) {
      throw new Error('Google authorization expired. Click "Reconnect Google Workspace" and try again.');
    }

    if (calRes.ok) {
      const eventJson = (await calRes.json()) as {
        id?: string;
        hangoutLink?: string;
        conferenceData?: { entryPoints?: Array<{ uri?: string; entryPointType?: string }> };
      };
      const videoEntry = eventJson.conferenceData?.entryPoints?.find(
        (e) => e.entryPointType === 'video' && e.uri
      );
      const meetLink = eventJson.hangoutLink || videoEntry?.uri || '';
      if (meetLink) {
        return {
          meetLink,
          calendarEventId: eventJson.id || requestId,
        };
      }
    }

    // Fallback: Direct Google Meet Space creation via Meet REST v2
    const meetRes = await fetch('https://meet.googleapis.com/v2/spaces', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });

    if (!meetRes.ok) {
      const errText = await meetRes.text();
      throw new Error(`Unable to create Google Meet session (${meetRes.status}): ${errText}`);
    }

    const spaceData = (await meetRes.json()) as { meetingUri?: string; name?: string };
    if (!spaceData.meetingUri) {
      throw new Error('Google Meet did not return a valid meeting link.');
    }

    return {
      meetLink: spaceData.meetingUri,
      calendarEventId: spaceData.name || requestId,
    };
  }

  public static async sendGmailReport(params: {
    toEmail: string;
    subject: string;
    warmMessage: string;
    htmlReport?: string;
    fileName?: string;
  }): Promise<{ messageId: string }> {
    const token = await ensureWorkspaceToken();
    const boundary = `ekasa_boundary_${Date.now()}`;

    const mimeLines: string[] = [
      `To: ${params.toEmail}`,
      `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(params.subject)))}?=`,
      'MIME-Version: 1.0',
    ];

    if (params.htmlReport && params.fileName) {
      mimeLines.push(
        `Content-Type: multipart/mixed; boundary="${boundary}"`,
        '',
        `--${boundary}`,
        'Content-Type: text/plain; charset="UTF-8"',
        'Content-Transfer-Encoding: 7bit',
        '',
        params.warmMessage,
        '',
        `--${boundary}`,
        `Content-Type: text/html; charset="UTF-8"; name="${params.fileName}"`,
        `Content-Disposition: attachment; filename="${params.fileName}"`,
        'Content-Transfer-Encoding: base64',
        '',
        btoa(unescape(encodeURIComponent(params.htmlReport))),
        `--${boundary}--`
      );
    } else {
      mimeLines.push(
        'Content-Type: text/plain; charset="UTF-8"',
        '',
        params.warmMessage
      );
    }

    const raw = toBase64Url(mimeLines.join('\r\n'));

    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    });

    if (res.status === 401) {
      throw new Error('Gmail authorization expired. Reconnect with Google and try again.');
    }

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gmail delivery failed (${res.status}): ${errText}`);
    }

    const json = (await res.json()) as { id?: string };
    return { messageId: json.id || `gmail_${Date.now()}` };
  }

  public static extractDriveFolderId(urlOrId: string): string | null {
    const trimmed = urlOrId.trim();
    if (!trimmed) return null;
    const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
    if (folderMatch) return folderMatch[1];
    const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
    if (idParamMatch) return idParamMatch[1];
    if (/^[a-zA-Z0-9_-]{10,}$/.test(trimmed)) return trimmed;
    return null;
  }

  public static async listAndReadSkillFilesFromDriveFolder(
    folderUrlOrId: string,
    onProgress?: (message: string) => void
  ): Promise<
    Array<{
      id: string;
      name: string;
      pathLabel: string;
      mimeType: string;
      modifiedTime?: string;
      textContent?: string;
      zipBuffer?: ArrayBuffer;
    }>
  > {
    const folderId = this.extractDriveFolderId(folderUrlOrId);
    if (!folderId) {
      throw new Error('Enter a valid Google Drive folder URL or folder ID.');
    }

    const token = await ensureWorkspaceToken();
    const headers = { Authorization: `Bearer ${token}` };

    type DriveFile = {
      id: string;
      name: string;
      mimeType: string;
      modifiedTime?: string;
    };

    const listFolder = async (parentId: string): Promise<DriveFile[]> => {
      const q = encodeURIComponent(`'${parentId}' in parents and trashed = false`);
      const fields = encodeURIComponent('files(id,name,mimeType,modifiedTime)');
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&pageSize=100&supportsAllDrives=true&includeItemsFromAllDrives=true`,
        { headers }
      );
      if (res.status === 401) {
        throw new Error('Google Drive authorization expired. Reconnect with Google and try again.');
      }
      if (res.status === 403) {
        throw new Error('Access denied to this Google Drive folder. Ensure this Google account has viewer access.');
      }
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Unable to list Drive folder (${res.status}): ${errText}`);
      }
      const data = (await res.json()) as { files?: DriveFile[] };
      return data.files || [];
    };

    onProgress?.('Listing files in Google Drive skill folder...');
    const topItems = await listFolder(folderId);
    const collected: Array<{ file: DriveFile; pathLabel: string }> = [];

    for (const item of topItems) {
      if (item.mimeType === 'application/vnd.google-apps.folder') {
        onProgress?.(`Scanning subfolder "${item.name}"...`);
        const children = await listFolder(item.id);
        for (const child of children) {
          if (child.mimeType !== 'application/vnd.google-apps.folder') {
            collected.push({ file: child, pathLabel: `${item.name}/${child.name}` });
          }
        }
      } else {
        collected.push({ file: item, pathLabel: item.name });
      }
    }

    const results: Array<{
      id: string;
      name: string;
      pathLabel: string;
      mimeType: string;
      modifiedTime?: string;
      textContent?: string;
      zipBuffer?: ArrayBuffer;
    }> = [];

    for (const { file, pathLabel } of collected) {
      const lower = file.name.toLowerCase();
      const isGoogleDoc = file.mimeType === 'application/vnd.google-apps.document';
      const isTextDoc =
        /\.(md|markdown|txt|json)$/i.test(lower) ||
        file.mimeType.startsWith('text/') ||
        file.mimeType === 'application/json';
      const isZip =
        /\.zip$/i.test(lower) ||
        file.mimeType === 'application/zip' ||
        file.mimeType === 'application/x-zip-compressed';

      if (isGoogleDoc) {
        onProgress?.(`Reading Google Doc "${pathLabel}"...`);
        const res = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text%2Fplain`,
          { headers }
        );
        if (res.ok) {
          const textContent = await res.text();
          results.push({
            id: file.id,
            name: file.name,
            pathLabel,
            mimeType: file.mimeType,
            modifiedTime: file.modifiedTime,
            textContent,
          });
        }
      } else if (isZip) {
        onProgress?.(`Downloading archive "${pathLabel}"...`);
        const res = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`,
          { headers }
        );
        if (res.ok) {
          const zipBuffer = await res.arrayBuffer();
          results.push({
            id: file.id,
            name: file.name,
            pathLabel,
            mimeType: file.mimeType,
            modifiedTime: file.modifiedTime,
            zipBuffer,
          });
        }
      } else if (isTextDoc) {
        onProgress?.(`Reading "${pathLabel}"...`);
        const res = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`,
          { headers }
        );
        if (res.ok) {
          const textContent = await res.text();
          results.push({
            id: file.id,
            name: file.name,
            pathLabel,
            mimeType: file.mimeType,
            modifiedTime: file.modifiedTime,
            textContent,
          });
        }
      }
    }

    return results;
  }
}
