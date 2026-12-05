import { CategoryKey, Silsila, SupportedLanguage } from '../types';
import {
  SavedTelegramLesson,
  TelegramLessonCategory,
  TelegramLessonResourceType,
} from '../types/telegramLesson';
import {
  isOfficialChannelTelegramUrl,
  OFFICIAL_TELEGRAM_URL,
  validateDownloadMediaUrl,
  validateTelegramUrl,
} from '../utils/telegramUrl';

export const MANIFEST_VERSION = 1;

export interface LocalManifestEntry {
  id: string;
  title: string;
  description?: string;
  teacherName?: string;
  attribution?: string;
  category: TelegramLessonCategory;
  language: SupportedLanguage;
  contentType: TelegramLessonResourceType;
  telegramPostUrl: string;
  localAudioPath?: string;
  localPdfPath?: string;
  mediaUrl?: string;
  silsilaId?: string;
  partNumber?: number;
  importedAt: string;
  status: 'available' | 'metadata_only';
  fileSizeBytes?: number;
}

export interface LocalCatalogManifest {
  manifestVersion: number;
  officialChannelUrl: string;
  updatedAt: string;
  silsilas: Silsila[];
  lessons: LocalManifestEntry[];
}

export interface ManifestValidationResult {
  isValid: boolean;
  manifest?: LocalCatalogManifest;
  errors: string[];
}

const VALID_CATEGORIES = new Set<string>([
  'aqeedah',
  'manhaj',
  'tafsir',
  'hadith',
  'fiqh',
  'seerah',
  'tazkiyah',
  'quran_tajweed',
  'arabic',
  'islamic_history',
  'other',
]);

const VALID_LANGUAGES = new Set<SupportedLanguage>(['en', 'ar', 'am']);
const VALID_CONTENT_TYPES = new Set<TelegramLessonResourceType>([
  'telegram_post',
  'audio',
  'pdf',
  'book',
  'other',
]);

/**
 * Validates that a file path is strictly relative inside the app's local document directory
 * (never an absolute path, file://, content://, UNC path, or .. traversal).
 */
export function isSafeRelativeLocalPath(relPath?: string | null): boolean {
  if (!relPath || typeof relPath !== 'string') return false;
  const trimmed = relPath.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('\\') ||
    trimmed.includes('://') ||
    /^[a-zA-Z]:/.test(trimmed)
  ) {
    return false;
  }
  const segments = trimmed.split(/[\\/]/);
  return segments.every((seg) => seg.length > 0 && seg !== '.' && seg !== '..');
}

export function createEmptyManifest(): LocalCatalogManifest {
  return {
    manifestVersion: MANIFEST_VERSION,
    officialChannelUrl: OFFICIAL_TELEGRAM_URL,
    updatedAt: new Date().toISOString(),
    silsilas: [],
    lessons: [],
  };
}

/**
 * Validates a raw JSON manifest string or object before importing or applying it.
 * Rejects malformed JSON, non-@UstazAbuzarhassenAbutolha Telegram URLs, and unsafe absolute/traversal paths.
 */
export function validateCatalogManifest(
  rawInput: string | unknown
): ManifestValidationResult {
  const errors: string[] = [];
  let parsed: any = rawInput;

  if (typeof rawInput === 'string') {
    try {
      parsed = JSON.parse(rawInput);
    } catch {
      return {
        isValid: false,
        errors: ['Malformed JSON: unable to parse catalog manifest.'],
      };
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      isValid: false,
      errors: ['Invalid manifest root object.'],
    };
  }

  if (typeof parsed.manifestVersion !== 'number' || parsed.manifestVersion < 1) {
    errors.push('Manifest must include a valid numeric manifestVersion >= 1.');
  }

  if (
    typeof parsed.officialChannelUrl !== 'string' ||
    !isOfficialChannelTelegramUrl(parsed.officialChannelUrl)
  ) {
    errors.push(`officialChannelUrl must point to ${OFFICIAL_TELEGRAM_URL}.`);
  }

  if (!Array.isArray(parsed.lessons)) {
    errors.push('Manifest must contain a lessons array.');
  }

  if (parsed.silsilas !== undefined && !Array.isArray(parsed.silsilas)) {
    errors.push('Manifest silsilas field must be an array when provided.');
  }

  if (errors.length > 0) {
    return { isValid: false, errors };
  }

  const validSilsilas: Silsila[] = [];
  for (let i = 0; i < (parsed.silsilas || []).length; i++) {
    const s = parsed.silsilas[i];
    if (!s || typeof s !== 'object') {
      errors.push(`Silsila at index ${i} is not an object.`);
      continue;
    }
    if (typeof s.id !== 'string' || !s.id.trim()) {
      errors.push(`Silsila at index ${i} is missing id.`);
      continue;
    }
    if (typeof s.titleEn !== 'string' && typeof s.titleAm !== 'string' && typeof s.titleAr !== 'string') {
      errors.push(`Silsila "${s.id}" is missing a title.`);
      continue;
    }
    const postUrl = s.telegramPostUrl || OFFICIAL_TELEGRAM_URL;
    if (!isOfficialChannelTelegramUrl(postUrl)) {
      errors.push(`Silsila "${s.id}" telegramPostUrl must belong to ${OFFICIAL_TELEGRAM_URL}.`);
      continue;
    }
    if (s.kitabPdfRelativePath && !isSafeRelativeLocalPath(s.kitabPdfRelativePath)) {
      errors.push(`Silsila "${s.id}" has an unsafe kitabPdfRelativePath.`);
      continue;
    }
    const categoryKey: CategoryKey = VALID_CATEGORIES.has(s.categoryKey) && s.categoryKey !== 'other'
      ? (s.categoryKey as CategoryKey)
      : 'aqeedah';
    const titleFallback = s.titleEn || s.titleAm || s.titleAr || s.id;
    validSilsilas.push({
      id: s.id.trim(),
      titleEn: (s.titleEn || titleFallback).trim(),
      titleAr: (s.titleAr || titleFallback).trim(),
      titleAm: (s.titleAm || titleFallback).trim(),
      teacherName: typeof s.teacherName === 'string' ? s.teacherName.trim() : '',
      categoryKey,
      descriptionEn: typeof s.descriptionEn === 'string' ? s.descriptionEn.trim() : '',
      descriptionAr: typeof s.descriptionAr === 'string' ? s.descriptionAr.trim() : '',
      descriptionAm: typeof s.descriptionAm === 'string' ? s.descriptionAm.trim() : '',
      telegramPostUrl: postUrl.trim(),
      kitabPdfRelativePath: s.kitabPdfRelativePath?.trim(),
      kitabPdfUrl: s.kitabPdfUrl?.trim(),
      totalLessons: typeof s.totalLessons === 'number' ? s.totalLessons : 0,
      createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
    });
  }

  const validLessons: LocalManifestEntry[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < parsed.lessons.length; i++) {
    const item = parsed.lessons[i];
    if (!item || typeof item !== 'object') {
      errors.push(`Lesson at index ${i} is not an object.`);
      continue;
    }
    if (typeof item.id !== 'string' || !item.id.trim()) {
      errors.push(`Lesson at index ${i} is missing a stable id.`);
      continue;
    }
    if (seenIds.has(item.id.trim())) {
      errors.push(`Duplicate lesson id "${item.id}" in manifest.`);
      continue;
    }
    if (typeof item.title !== 'string' || !item.title.trim()) {
      errors.push(`Lesson "${item.id}" is missing a title.`);
      continue;
    }
    const urlCheck = validateTelegramUrl(item.telegramPostUrl);
    if (!urlCheck.isValid || !isOfficialChannelTelegramUrl(item.telegramPostUrl)) {
      errors.push(
        `Lesson "${item.id}" telegramPostUrl must be a valid link from ${OFFICIAL_TELEGRAM_URL}.`
      );
      continue;
    }
    if (item.localAudioPath && !isSafeRelativeLocalPath(item.localAudioPath)) {
      errors.push(`Lesson "${item.id}" localAudioPath must be a relative path.`);
      continue;
    }
    if (item.localPdfPath && !isSafeRelativeLocalPath(item.localPdfPath)) {
      errors.push(`Lesson "${item.id}" localPdfPath must be a relative path.`);
      continue;
    }
    if (item.mediaUrl) {
      const mediaCheck = validateDownloadMediaUrl(item.mediaUrl);
      if (!mediaCheck.isValid) {
        errors.push(`Lesson "${item.id}" mediaUrl is invalid: ${mediaCheck.errorMessage}`);
        continue;
      }
    }

    seenIds.add(item.id.trim());
    const category: TelegramLessonCategory = VALID_CATEGORIES.has(item.category)
      ? (item.category as TelegramLessonCategory)
      : 'other';
    const language: SupportedLanguage = VALID_LANGUAGES.has(item.language)
      ? item.language
      : 'en';
    const contentType: TelegramLessonResourceType = VALID_CONTENT_TYPES.has(item.contentType)
      ? item.contentType
      : 'telegram_post';

    validLessons.push({
      id: item.id.trim(),
      title: item.title.trim(),
      description: typeof item.description === 'string' ? item.description.trim() : undefined,
      teacherName: typeof item.teacherName === 'string' ? item.teacherName.trim() : undefined,
      attribution:
        typeof item.attribution === 'string' && item.attribution.trim()
          ? item.attribution.trim()
          : `Source: ${OFFICIAL_TELEGRAM_URL}`,
      category,
      language,
      contentType,
      telegramPostUrl: urlCheck.originalUrl,
      localAudioPath: item.localAudioPath?.trim(),
      localPdfPath: item.localPdfPath?.trim(),
      mediaUrl: item.mediaUrl?.trim(),
      silsilaId: typeof item.silsilaId === 'string' && item.silsilaId.trim() ? item.silsilaId.trim() : undefined,
      partNumber: typeof item.partNumber === 'number' && item.partNumber > 0 ? item.partNumber : undefined,
      importedAt: typeof item.importedAt === 'string' ? item.importedAt : new Date().toISOString(),
      status: item.status === 'available' ? 'available' : 'metadata_only',
      fileSizeBytes: typeof item.fileSizeBytes === 'number' && item.fileSizeBytes > 0 ? item.fileSizeBytes : undefined,
    });
  }

  if (errors.length > 0) {
    return { isValid: false, errors };
  }

  return {
    isValid: true,
    errors: [],
    manifest: {
      manifestVersion: parsed.manifestVersion,
      officialChannelUrl: OFFICIAL_TELEGRAM_URL,
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      silsilas: validSilsilas,
      lessons: validLessons,
    },
  };
}

export function lessonToManifestEntry(lesson: SavedTelegramLesson): LocalManifestEntry {
  return {
    id: lesson.id,
    title: lesson.title,
    description: lesson.description || undefined,
    teacherName: lesson.teacherName || undefined,
    attribution: lesson.attribution || `Source: ${OFFICIAL_TELEGRAM_URL}`,
    category: lesson.category,
    language: lesson.language,
    contentType: lesson.resourceType,
    telegramPostUrl: lesson.telegramUrl,
    localAudioPath: lesson.localAudioRelativePath,
    localPdfPath: lesson.localPdfRelativePath,
    mediaUrl: lesson.mediaUrl,
    silsilaId: lesson.silsilaId,
    partNumber: lesson.partNumber,
    importedAt: lesson.savedAt,
    status: lesson.downloadStatus === 'downloaded' ? 'available' : 'metadata_only',
    fileSizeBytes: lesson.fileSizeBytes,
  };
}
