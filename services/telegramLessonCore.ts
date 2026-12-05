import { SupportedLanguage } from '../types';
import {
  CreateTelegramLessonInput,
  SavedTelegramLesson,
  TelegramLessonCategory,
  TelegramLessonResourceType,
  UpdateTelegramLessonInput,
} from '../types/telegramLesson';
import {
  isOfficialChannelTelegramUrl,
  OFFICIAL_TELEGRAM_URL,
  validateDownloadMediaUrl,
  validateTelegramUrl,
} from '../utils/telegramUrl';
import { isSafeRelativeLocalPath } from './localManifestCore';

export const TELEGRAM_LESSONS_STORAGE_KEY = '@durus_telegram_lessons_v1';

export interface StorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
}

export type TelegramLessonErrorCode =
  | 'invalid_title'
  | 'invalid_url'
  | 'invalid_media_url'
  | 'invalid_path'
  | 'duplicate_url'
  | 'not_found'
  | 'storage_error';

export class TelegramLessonError extends Error {
  code: TelegramLessonErrorCode;

  constructor(code: TelegramLessonErrorCode, message: string) {
    super(message);
    this.name = 'TelegramLessonError';
    this.code = code;
  }
}

const VALID_CATEGORIES = new Set<TelegramLessonCategory>([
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

const VALID_RESOURCE_TYPES = new Set<TelegramLessonResourceType>([
  'telegram_post',
  'audio',
  'pdf',
  'book',
  'other',
]);

const VALID_LANGUAGES = new Set<SupportedLanguage>(['en', 'ar', 'am']);

function generateLessonId(
  preferredId?: string,
  postId?: string,
  existingIds?: Set<string>
): string {
  const cleanPreferred = preferredId?.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  if (cleanPreferred && (!existingIds || !existingIds.has(cleanPreferred))) {
    return cleanPreferred;
  }
  if (postId) {
    const deterministic = `tg_post_${postId}`;
    if (!existingIds || !existingIds.has(deterministic)) {
      return deterministic;
    }
  }
  const random = Math.random().toString(36).slice(2, 8);
  return `tg_${Date.now()}_${random}`;
}

function sanitizeStoredLesson(raw: any): SavedTelegramLesson | null {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (typeof raw.title !== 'string' || !raw.title.trim()) return null;

  const urlCheck = validateTelegramUrl(raw.telegramUrl);
  if (!urlCheck.isValid || !urlCheck.normalizedUrl) return null;

  const category: TelegramLessonCategory = VALID_CATEGORIES.has(raw.category)
    ? raw.category
    : 'other';

  const resourceType: TelegramLessonResourceType = VALID_RESOURCE_TYPES.has(raw.resourceType)
    ? raw.resourceType
    : 'telegram_post';

  const language: SupportedLanguage = VALID_LANGUAGES.has(raw.language)
    ? raw.language
    : 'en';

  const rawStatus = raw.downloadStatus;
  const downloadStatus =
    rawStatus === 'downloaded'
      ? 'downloaded'
      : rawStatus === 'failed'
      ? 'failed'
      : 'none';

  const localAudioRelativePath =
    downloadStatus === 'downloaded' && isSafeRelativeLocalPath(raw.localAudioRelativePath)
      ? raw.localAudioRelativePath.trim()
      : undefined;

  const localPdfRelativePath =
    downloadStatus === 'downloaded' && isSafeRelativeLocalPath(raw.localPdfRelativePath)
      ? raw.localPdfRelativePath.trim()
      : undefined;

  return {
    id: raw.id,
    telegramUrl: urlCheck.originalUrl,
    normalizedUrl: urlCheck.normalizedUrl,
    title: raw.title.trim(),
    teacherName: typeof raw.teacherName === 'string' ? raw.teacherName.trim() : '',
    attribution:
      typeof raw.attribution === 'string' && raw.attribution.trim()
        ? raw.attribution.trim()
        : `Source: ${OFFICIAL_TELEGRAM_URL}`,
    category,
    language,
    description: typeof raw.description === 'string' ? raw.description.trim() : '',
    resourceType,
    silsilaId:
      typeof raw.silsilaId === 'string' && raw.silsilaId.trim()
        ? raw.silsilaId.trim()
        : undefined,
    partNumber:
      typeof raw.partNumber === 'number' && raw.partNumber > 0
        ? raw.partNumber
        : undefined,
    publicationStatus: downloadStatus === 'downloaded' ? 'available' : 'metadata_only',
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    mediaUrl:
      typeof raw.mediaUrl === 'string' && raw.mediaUrl.trim()
        ? raw.mediaUrl.trim()
        : undefined,
    downloadStatus,
    downloadProgress: downloadStatus === 'downloaded' ? 1 : 0,
    localAudioRelativePath,
    localPdfRelativePath,
    localFilename:
      downloadStatus === 'downloaded' && typeof raw.localFilename === 'string'
        ? raw.localFilename
        : undefined,
    fileSizeBytes:
      downloadStatus === 'downloaded' && typeof raw.fileSizeBytes === 'number'
        ? raw.fileSizeBytes
        : undefined,
    downloadError:
      downloadStatus === 'failed' && typeof raw.downloadError === 'string'
        ? raw.downloadError
        : undefined,
    downloadedAt:
      downloadStatus === 'downloaded' && typeof raw.downloadedAt === 'string'
        ? raw.downloadedAt
        : undefined,
  };
}

export function filterTelegramLessons(
  lessons: SavedTelegramLesson[],
  options?: {
    query?: string;
    category?: string;
    resourceType?: string;
    language?: string;
    silsilaId?: string;
  }
): SavedTelegramLesson[] {
  const cleanQuery = (options?.query || '').trim().toLowerCase();
  const category = options?.category || 'all';
  const resourceType = options?.resourceType || 'all';
  const language = options?.language || 'all';
  const silsilaId = options?.silsilaId || 'all';

  return lessons.filter((lesson) => {
    if (category !== 'all' && lesson.category !== category) {
      return false;
    }
    if (resourceType !== 'all' && lesson.resourceType !== resourceType) {
      return false;
    }
    if (language !== 'all' && lesson.language !== language) {
      return false;
    }
    if (silsilaId !== 'all' && lesson.silsilaId !== silsilaId) {
      return false;
    }
    if (!cleanQuery) {
      return true;
    }

    return (
      lesson.title.toLowerCase().includes(cleanQuery) ||
      lesson.teacherName.toLowerCase().includes(cleanQuery) ||
      (lesson.attribution ? lesson.attribution.toLowerCase().includes(cleanQuery) : false) ||
      lesson.description.toLowerCase().includes(cleanQuery) ||
      lesson.telegramUrl.toLowerCase().includes(cleanQuery) ||
      (lesson.silsilaId ? lesson.silsilaId.toLowerCase().includes(cleanQuery) : false)
    );
  });
}

export interface TelegramLessonServiceOptions {
  restrictToOfficialChannel?: boolean;
}

export function createTelegramLessonService(
  storage: StorageAdapter,
  storageKey: string = TELEGRAM_LESSONS_STORAGE_KEY,
  options?: TelegramLessonServiceOptions
) {
  const restrictToOfficialChannel = options?.restrictToOfficialChannel === true;

  function validateChannelPolicy(rawUrl: string) {
    const urlCheck = validateTelegramUrl(rawUrl);
    if (!urlCheck.isValid || !urlCheck.normalizedUrl) {
      throw new TelegramLessonError(
        'invalid_url',
        urlCheck.errorMessage || 'Invalid Telegram URL.'
      );
    }
    if (restrictToOfficialChannel && !isOfficialChannelTelegramUrl(rawUrl)) {
      throw new TelegramLessonError(
        'invalid_url',
        'Only links from https://t.me/UstazAbuzarhassenAbutolha are allowed.'
      );
    }
    return urlCheck;
  }

  async function readAll(): Promise<SavedTelegramLesson[]> {
    try {
      const raw = await storage.getItem(storageKey);
      if (!raw) return [];

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        throw new TelegramLessonError(
          'storage_error',
          'Saved lessons data is corrupted.'
        );
      }

      const lessons = parsed
        .map(sanitizeStoredLesson)
        .filter((item): item is SavedTelegramLesson => {
          if (item === null) return false;
          if (restrictToOfficialChannel && !isOfficialChannelTelegramUrl(item.telegramUrl)) {
            return false;
          }
          return true;
        });

      return lessons.sort(
        (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
      );
    } catch (err) {
      if (err instanceof TelegramLessonError) throw err;
      throw new TelegramLessonError(
        'storage_error',
        err instanceof Error ? err.message : 'Unable to read saved Telegram lessons.'
      );
    }
  }

  async function writeAll(lessons: SavedTelegramLesson[]): Promise<void> {
    try {
      await storage.setItem(storageKey, JSON.stringify(lessons));
    } catch (err) {
      throw new TelegramLessonError(
        'storage_error',
        err instanceof Error ? err.message : 'Unable to save Telegram lessons locally.'
      );
    }
  }

  return {
    async loadLessons(): Promise<SavedTelegramLesson[]> {
      return readAll();
    },

    async getLessonById(id: string): Promise<SavedTelegramLesson | null> {
      const lessons = await readAll();
      return lessons.find((l) => l.id === id) || null;
    },

    async saveLesson(input: CreateTelegramLessonInput): Promise<SavedTelegramLesson> {
      const title = (input.title || '').trim();
      if (!title) {
        throw new TelegramLessonError('invalid_title', 'Lesson title is required.');
      }

      const urlCheck = validateChannelPolicy(input.telegramUrl);
      if (!urlCheck.normalizedUrl) {
        throw new TelegramLessonError('invalid_url', 'Invalid Telegram URL.');
      }

      const mediaCheck = validateDownloadMediaUrl(input.mediaUrl);
      if (!mediaCheck.isValid) {
        throw new TelegramLessonError(
          'invalid_media_url',
          mediaCheck.errorMessage || 'Invalid direct download URL.'
        );
      }

      if (input.localAudioRelativePath && !isSafeRelativeLocalPath(input.localAudioRelativePath)) {
        throw new TelegramLessonError(
          'invalid_path',
          'Local audio path must be a relative path inside the app document directory.'
        );
      }
      if (input.localPdfRelativePath && !isSafeRelativeLocalPath(input.localPdfRelativePath)) {
        throw new TelegramLessonError(
          'invalid_path',
          'Local PDF path must be a relative path inside the app document directory.'
        );
      }

      const existing = await readAll();
      const duplicate = existing.find(
        (lesson) => lesson.normalizedUrl === urlCheck.normalizedUrl
      );
      if (duplicate) {
        throw new TelegramLessonError(
          'duplicate_url',
          `This Telegram link is already saved under "${duplicate.title}".`
        );
      }

      const now = new Date().toISOString();
      const category: TelegramLessonCategory = VALID_CATEGORIES.has(input.category)
        ? input.category
        : 'other';
      const resourceType: TelegramLessonResourceType = VALID_RESOURCE_TYPES.has(
        input.resourceType
      )
        ? input.resourceType
        : 'telegram_post';
      const language: SupportedLanguage =
        input.language && VALID_LANGUAGES.has(input.language) ? input.language : 'en';

      const hasImportedFile = Boolean(
        input.localAudioRelativePath || input.localPdfRelativePath
      );

      const existingIds = new Set(existing.map((l) => l.id));
      const newLesson: SavedTelegramLesson = {
        id: generateLessonId(input.id, urlCheck.postId, existingIds),
        telegramUrl: urlCheck.originalUrl,
        normalizedUrl: urlCheck.normalizedUrl,
        title,
        teacherName: (input.teacherName || '').trim(),
        attribution:
          (input.attribution || '').trim() || `Source: ${OFFICIAL_TELEGRAM_URL}`,
        category,
        language,
        description: (input.description || '').trim(),
        resourceType,
        silsilaId: input.silsilaId?.trim() || undefined,
        partNumber:
          typeof input.partNumber === 'number' && input.partNumber > 0
            ? input.partNumber
            : undefined,
        publicationStatus: hasImportedFile ? 'available' : 'metadata_only',
        savedAt: now,
        updatedAt: now,
        mediaUrl: mediaCheck.cleanUrl,
        downloadStatus: hasImportedFile ? 'downloaded' : 'none',
        downloadProgress: hasImportedFile ? 1 : 0,
        localAudioRelativePath: input.localAudioRelativePath?.trim(),
        localPdfRelativePath: input.localPdfRelativePath?.trim(),
        localFilename: input.localFilename?.trim(),
        fileSizeBytes: input.fileSizeBytes,
        downloadedAt: hasImportedFile ? now : undefined,
      };

      const updated = [newLesson, ...existing];
      await writeAll(updated);
      return newLesson;
    },

    async updateLesson(
      id: string,
      input: UpdateTelegramLessonInput
    ): Promise<SavedTelegramLesson> {
      const existing = await readAll();
      const index = existing.findIndex((l) => l.id === id);
      if (index === -1) {
        throw new TelegramLessonError('not_found', 'Saved lesson not found.');
      }

      const current = existing[index];
      const nextTitle =
        input.title !== undefined ? input.title.trim() : current.title;
      if (!nextTitle) {
        throw new TelegramLessonError('invalid_title', 'Lesson title is required.');
      }

      let nextTelegramUrl = current.telegramUrl;
      let nextNormalizedUrl = current.normalizedUrl;

      if (input.telegramUrl !== undefined) {
        const urlCheck = validateChannelPolicy(input.telegramUrl);
        if (!urlCheck.normalizedUrl) {
          throw new TelegramLessonError('invalid_url', 'Invalid Telegram URL.');
        }

        const duplicate = existing.find(
          (l) => l.id !== id && l.normalizedUrl === urlCheck.normalizedUrl
        );
        if (duplicate) {
          throw new TelegramLessonError(
            'duplicate_url',
            `This Telegram link is already saved under "${duplicate.title}".`
          );
        }

        nextTelegramUrl = urlCheck.originalUrl;
        nextNormalizedUrl = urlCheck.normalizedUrl;
      }

      let nextMediaUrl = current.mediaUrl;
      let mediaChanged = false;
      if (input.mediaUrl !== undefined) {
        const mediaCheck = validateDownloadMediaUrl(input.mediaUrl);
        if (!mediaCheck.isValid) {
          throw new TelegramLessonError(
            'invalid_media_url',
            mediaCheck.errorMessage || 'Invalid direct download URL.'
          );
        }
        nextMediaUrl = mediaCheck.cleanUrl;
        mediaChanged = nextMediaUrl !== current.mediaUrl;
      }

      const nextCategory =
        input.category !== undefined && VALID_CATEGORIES.has(input.category)
          ? input.category
          : current.category;

      const nextResourceType =
        input.resourceType !== undefined &&
        VALID_RESOURCE_TYPES.has(input.resourceType)
          ? input.resourceType
          : current.resourceType;

      const nextLanguage =
        input.language !== undefined && VALID_LANGUAGES.has(input.language)
          ? input.language
          : current.language;

      const updatedLesson: SavedTelegramLesson = {
        ...current,
        title: nextTitle,
        telegramUrl: nextTelegramUrl,
        normalizedUrl: nextNormalizedUrl,
        teacherName:
          input.teacherName !== undefined
            ? input.teacherName.trim()
            : current.teacherName,
        attribution:
          input.attribution !== undefined
            ? input.attribution.trim() || `Source: ${OFFICIAL_TELEGRAM_URL}`
            : current.attribution,
        category: nextCategory,
        language: nextLanguage,
        description:
          input.description !== undefined
            ? input.description.trim()
            : current.description,
        resourceType: nextResourceType,
        silsilaId:
          input.silsilaId !== undefined
            ? input.silsilaId.trim() || undefined
            : current.silsilaId,
        partNumber:
          input.partNumber !== undefined
            ? input.partNumber > 0
              ? input.partNumber
              : undefined
            : current.partNumber,
        mediaUrl: nextMediaUrl,
        updatedAt: new Date().toISOString(),
        ...(mediaChanged
          ? {
              downloadStatus: 'none' as const,
              downloadProgress: 0,
              publicationStatus: 'metadata_only' as const,
              localAudioRelativePath: undefined,
              localPdfRelativePath: undefined,
              localFilename: undefined,
              fileSizeBytes: undefined,
              downloadError: undefined,
              downloadedAt: undefined,
            }
          : {}),
      };

      const nextList = [...existing];
      nextList[index] = updatedLesson;
      await writeAll(nextList);
      return updatedLesson;
    },

    async deleteLesson(id: string): Promise<SavedTelegramLesson | null> {
      const existing = await readAll();
      const target = existing.find((l) => l.id === id) || null;
      if (!target) return null;

      const filtered = existing.filter((l) => l.id !== id);
      await writeAll(filtered);
      return target;
    },

    async updateDownloadState(
      id: string,
      patch: Partial<
        Pick<
          SavedTelegramLesson,
          | 'downloadStatus'
          | 'downloadProgress'
          | 'publicationStatus'
          | 'localAudioRelativePath'
          | 'localPdfRelativePath'
          | 'localFilename'
          | 'fileSizeBytes'
          | 'downloadError'
          | 'downloadedAt'
        >
      >
    ): Promise<SavedTelegramLesson | null> {
      const existing = await readAll();
      const index = existing.findIndex((l) => l.id === id);
      if (index === -1) return null;

      const nextStatus = patch.downloadStatus ?? existing[index].downloadStatus;
      const updatedLesson: SavedTelegramLesson = {
        ...existing[index],
        ...patch,
        publicationStatus: nextStatus === 'downloaded' ? 'available' : 'metadata_only',
      };
      const nextList = [...existing];
      nextList[index] = updatedLesson;
      await writeAll(nextList);
      return updatedLesson;
    },

    async reconcileMissingDownloads(
      fileExistsCheck: (lesson: SavedTelegramLesson) => Promise<boolean>
    ): Promise<SavedTelegramLesson[]> {
      const lessons = await readAll();
      let changed = false;
      const reconciled: SavedTelegramLesson[] = [];

      for (const lesson of lessons) {
        if (lesson.downloadStatus === 'downloaded') {
          const exists = await fileExistsCheck(lesson);
          if (!exists) {
            changed = true;
            reconciled.push({
              ...lesson,
              downloadStatus: 'none',
              downloadProgress: 0,
              publicationStatus: 'metadata_only',
              localAudioRelativePath: undefined,
              localPdfRelativePath: undefined,
              localFilename: undefined,
              fileSizeBytes: undefined,
              downloadedAt: undefined,
              downloadError: 'Downloaded file was missing from persistent local storage.',
            });
            continue;
          }
        }
        reconciled.push(lesson);
      }

      if (changed) {
        await writeAll(reconciled);
      }

      return reconciled;
    },
  };
}
