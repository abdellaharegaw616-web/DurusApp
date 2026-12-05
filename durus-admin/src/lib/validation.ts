import type { MediaType } from '@/types/database';

export const MEDIA_CONSTRAINTS: Record<
  MediaType,
  {
    bucket: string;
    maxBytes: number;
    maxLabel: string;
    allowedMimeTypes: string[];
    allowedExtensions: string[];
  }
> = {
  audio: {
    bucket: 'lesson-audio',
    maxBytes: 104_857_600, // 100 MB (matches migration 003)
    maxLabel: '100 MB',
    allowedMimeTypes: [
      'audio/mpeg',
      'audio/mp3',
      'audio/m4a',
      'audio/mp4',
      'audio/x-m4a',
      'audio/aac',
      'audio/ogg',
      'audio/wav',
    ],
    allowedExtensions: ['.mp3', '.m4a', '.aac', '.ogg', '.wav'],
  },
  pdf: {
    bucket: 'lesson-pdfs',
    maxBytes: 52_428_800, // 50 MB (matches migration 003)
    maxLabel: '50 MB',
    allowedMimeTypes: ['application/pdf'],
    allowedExtensions: ['.pdf'],
  },
  image: {
    bucket: 'lesson-images',
    maxBytes: 10_485_760, // 10 MB (matches migration 003)
    maxLabel: '10 MB',
    allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'],
    allowedExtensions: ['.png', '.jpg', '.jpeg', '.webp', '.svg'],
  },
};

export const OFFICIAL_TELEGRAM_CHANNEL = 'https://t.me/UstazAbuzarhassenAbutolha';

export function validateTelegramUrl(url: string | null | undefined): {
  valid: boolean;
  normalized: string | null;
  error?: string;
} {
  if (!url || url.trim() === '') {
    return { valid: true, normalized: null };
  }

  const trimmed = url.trim();
  const telegramPattern = /^https:\/\/t\.me\/[a-zA-Z0-9_]{3,}(?:\/\d+)?\/?$/;

  if (!telegramPattern.test(trimmed)) {
    return {
      valid: false,
      normalized: null,
      error:
        'Telegram URL must start with https://t.me/ followed by a valid channel or post path (e.g. https://t.me/UstazAbuzarhassenAbutolha/123).',
    };
  }

  return { valid: true, normalized: trimmed.replace(/\/$/, '') };
}

export function validateCategoryKey(key: string): { valid: boolean; error?: string } {
  const trimmed = key.trim().toLowerCase();
  if (!/^[a-z0-9_-]{2,40}$/.test(trimmed)) {
    return {
      valid: false,
      error: 'Key must be 2–40 lowercase letters, numbers, hyphens, or underscores.',
    };
  }
  return { valid: true };
}

export function validateUploadFile(
  file: { name: string; type: string; size: number },
  kind: MediaType
): { valid: boolean; error?: string } {
  const rules = MEDIA_CONSTRAINTS[kind];

  if (!file || file.size <= 0) {
    return { valid: false, error: 'Selected file is empty (0 bytes).' };
  }

  if (file.size > rules.maxBytes) {
    return {
      valid: false,
      error: `File exceeds the maximum ${rules.maxLabel} limit for ${kind}.`,
    };
  }

  const lowerName = file.name.toLowerCase();
  const hasAllowedExt = rules.allowedExtensions.some((ext) => lowerName.endsWith(ext));
  if (!hasAllowedExt) {
    return {
      valid: false,
      error: `Invalid file extension. Allowed: ${rules.allowedExtensions.join(', ')}`,
    };
  }

  // Some OS/browsers report empty MIME type for .m4a or .ogg; require valid MIME when present
  if (file.type && !rules.allowedMimeTypes.includes(file.type.toLowerCase())) {
    return {
      valid: false,
      error: `Unsupported MIME type (${file.type}). Allowed: ${rules.allowedMimeTypes.join(', ')}`,
    };
  }

  return { valid: true };
}

export function buildSafeStoragePath(
  lessonId: string,
  originalFilename: string,
  kind: MediaType
): { storagePath: string; safeFilename: string } {
  const cleanBase = originalFilename
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '.')
    .slice(-80);
  const safeFilename = `${lessonId}_${Date.now()}_${cleanBase}`;
  const folder = kind === 'audio' ? 'audio' : kind === 'pdf' ? 'pdfs' : 'images';
  return {
    storagePath: `${folder}/${safeFilename}`,
    safeFilename,
  };
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}
