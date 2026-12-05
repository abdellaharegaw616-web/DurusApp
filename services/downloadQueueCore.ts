export const MAX_CONCURRENT_DOWNLOADS = 2;
export const MIN_FREE_STORAGE_BUFFER_BYTES = 25 * 1024 * 1024; // 25 MB safety reserve

export type QueueJobStatus =
  | 'queued'
  | 'downloading'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'interrupted'
  | 'cancelled';

export type PauseReason = 'user' | 'wifi_required' | 'offline' | 'low_storage';

export interface QueueableDownloadItem {
  id: string;
  itemId: string;
  filename: string;
  status: QueueJobStatus;
  pausedReason?: PauseReason;
  totalBytes: number;
  downloadedBytes: number;
}

const ALLOWED_AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.m4a',
  '.aac',
  '.ogg',
  '.opus',
  '.wav',
  '.flac',
]);

export function canStartDownloadOnNetwork(params: {
  isOnline: boolean;
  isWifi: boolean;
  wifiOnly: boolean;
}): { allowed: boolean; reason?: PauseReason; message?: string } {
  if (!params.isOnline) {
    return {
      allowed: false,
      reason: 'offline',
      message: 'Paused: device is offline.',
    };
  }
  if (params.wifiOnly && !params.isWifi) {
    return {
      allowed: false,
      reason: 'wifi_required',
      message: 'Waiting for Wi-Fi connection (Wi-Fi-only downloads enabled).',
    };
  }
  return { allowed: true };
}

export function sanitizeMediaExtension(
  rawFilenameOrUrl: string | undefined,
  mediaType: 'audio' | 'pdf'
): string {
  if (mediaType === 'pdf') return '.pdf';
  if (rawFilenameOrUrl) {
    const clean = rawFilenameOrUrl.split('?')[0].split('#')[0];
    const match = clean.match(/(\.[a-zA-Z0-9]{2,5})$/);
    if (match) {
      const ext = match[1].toLowerCase();
      if (ALLOWED_AUDIO_EXTENSIONS.has(ext)) {
        return ext;
      }
    }
  }
  return '.mp3';
}

export function buildSafeMediaFilename(
  itemId: string,
  rawFilenameOrUrl: string | undefined,
  mediaType: 'audio' | 'pdf'
): string {
  const safeId =
    itemId.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/^_+|_+$/g, '') ||
    `item_${Date.now()}`;
  const ext = sanitizeMediaExtension(rawFilenameOrUrl, mediaType);
  return `${safeId}${ext}`;
}

export function validateDownloadedFileIntegrity(params: {
  exists: boolean;
  sizeBytes?: number;
  expectedBytes?: number;
  expectedMediaType: 'audio' | 'pdf';
  filename: string;
}): { valid: boolean; reason?: string } {
  if (!params.exists || !params.sizeBytes || params.sizeBytes <= 0) {
    return {
      valid: false,
      reason: 'Verification failed: downloaded file is empty or unreadable.',
    };
  }

  if (
    params.expectedBytes &&
    params.expectedBytes > 0 &&
    params.sizeBytes < params.expectedBytes
  ) {
    return {
      valid: false,
      reason: `Verification failed: incomplete file (${params.sizeBytes} of ${params.expectedBytes} bytes).`,
    };
  }

  const lower = params.filename.toLowerCase();
  if (params.expectedMediaType === 'pdf' && !lower.endsWith('.pdf')) {
    return {
      valid: false,
      reason: 'Verification failed: file extension does not match PDF.',
    };
  }
  if (params.expectedMediaType === 'audio') {
    const validExt = Array.from(ALLOWED_AUDIO_EXTENSIONS).some((ext) =>
      lower.endsWith(ext)
    );
    if (!validExt) {
      return {
        valid: false,
        reason: 'Verification failed: file extension does not match supported audio formats.',
      };
    }
  }

  return { valid: true };
}

export function validateMediaBinarySignature(params: {
  expectedMediaType: 'audio' | 'pdf';
  filename?: string;
  mimeType?: string | null;
  sizeBytes?: number;
  headerBytes?: Uint8Array | null;
}): { valid: boolean; reason?: string } {
  const name = (params.filename || '').trim().toLowerCase();
  const mime = (params.mimeType || '').trim().toLowerCase();
  const hasExt = /\.[a-z0-9]{1,8}$/.test(name);

  if (params.expectedMediaType === 'pdf') {
    if (hasExt && !name.endsWith('.pdf')) {
      return {
        valid: false,
        reason: 'Invalid file format: expected a .pdf Kitab or document file.',
      };
    }
    if (mime && mime !== 'application/pdf' && mime !== 'application/octet-stream') {
      return {
        valid: false,
        reason: `Unsupported PDF MIME type (${mime}). Select a valid PDF document.`,
      };
    }
  } else {
    if (hasExt) {
      const validExt = Array.from(ALLOWED_AUDIO_EXTENSIONS).some((ext) =>
        name.endsWith(ext)
      );
      if (!validExt) {
        return {
          valid: false,
          reason:
            'Invalid audio format: supported extensions are .mp3, .m4a, .aac, .ogg, .opus, .wav, and .flac.',
        };
      }
    }
    if (
      mime &&
      !mime.startsWith('audio/') &&
      mime !== 'application/ogg' &&
      mime !== 'application/octet-stream' &&
      mime !== 'video/mp4'
    ) {
      return {
        valid: false,
        reason: `Unsupported audio MIME type (${mime}). Select a valid audio recording.`,
      };
    }
  }

  if (params.sizeBytes !== undefined && params.sizeBytes <= 0) {
    return {
      valid: false,
      reason: 'File verification failed: selected file is empty (0 bytes).',
    };
  }

  if (params.headerBytes && params.headerBytes.length > 0) {
    const asciiHead = String.fromCharCode(...Array.from(params.headerBytes.slice(0, 16)))
      .trimStart()
      .toLowerCase();

    if (params.expectedMediaType === 'pdf') {
      if (!asciiHead.includes('%pdf-')) {
        return {
          valid: false,
          reason: 'Invalid PDF file: missing %PDF- header signature.',
        };
      }
    } else if (
      asciiHead.startsWith('%pdf-') ||
      asciiHead.startsWith('<!doc') ||
      asciiHead.startsWith('<html') ||
      asciiHead.startsWith('<?xml')
    ) {
      return {
        valid: false,
        reason: 'Invalid audio file: received a document or HTML error page instead of audio.',
      };
    }
  }

  return { valid: true };
}

export function isLargeDownloadSize(
  totalBytes: number,
  thresholdMb = 25
): boolean {
  if (!totalBytes || totalBytes <= 0) return false;
  return totalBytes >= thresholdMb * 1024 * 1024;
}

export function checkStorageCapacity(
  availableBytes: number | null,
  requiredBytes: number,
  bufferBytes: number = MIN_FREE_STORAGE_BUFFER_BYTES
): { ok: boolean; reason?: string } {
  if (availableBytes === null || availableBytes < 0) {
    return { ok: true };
  }
  const needed = Math.max(0, requiredBytes) + bufferBytes;
  if (availableBytes < needed) {
    const availMb = (availableBytes / (1024 * 1024)).toFixed(1);
    const neededMb = (needed / (1024 * 1024)).toFixed(1);
    return {
      ok: false,
      reason: `Insufficient storage: ${availMb} MB available, ${neededMb} MB required (including safety buffer).`,
    };
  }
  return { ok: true };
}

export function findDuplicateDownload<T extends QueueableDownloadItem>(
  jobs: T[],
  itemId: string,
  filename: string
): T | undefined {
  return jobs.find(
    (j) =>
      (j.itemId === itemId || j.filename === filename) &&
      (j.status === 'queued' ||
        j.status === 'downloading' ||
        j.status === 'paused' ||
        j.status === 'completed')
  );
}

export function selectNextQueuedJobs<T extends QueueableDownloadItem>(
  jobs: T[],
  maxConcurrent: number = MAX_CONCURRENT_DOWNLOADS
): T[] {
  const activeCount = jobs.filter((j) => j.status === 'downloading').length;
  const availableSlots = Math.max(0, maxConcurrent - activeCount);
  if (availableSlots === 0) return [];
  return jobs.filter((j) => j.status === 'queued').slice(0, availableSlots);
}
