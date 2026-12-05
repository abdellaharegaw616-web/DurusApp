import { CategoryKey, SupportedLanguage } from './index';

export type TelegramLessonResourceType = 'telegram_post' | 'audio' | 'pdf' | 'book' | 'other';

export type TelegramDownloadStatus = 'none' | 'downloading' | 'downloaded' | 'failed';

export type TelegramLessonCategory = CategoryKey | 'other';

export interface SavedTelegramLesson {
  id: string;
  /** Original verified Telegram URL from https://t.me/UstazAbuzarhassenAbutolha */
  telegramUrl: string;
  /** Canonicalized URL used for duplicate detection */
  normalizedUrl: string;
  title: string;
  teacherName: string;
  /** Scholar / channel source attribution stored alongside each catalog entry */
  attribution?: string;
  category: TelegramLessonCategory;
  language: SupportedLanguage;
  description: string;
  resourceType: TelegramLessonResourceType;
  silsilaId?: string;
  partNumber?: number;
  publicationStatus: 'available' | 'metadata_only';
  savedAt: string;
  updatedAt: string;
  /** Optional direct HTTPS file URL (distinct from Telegram post URL) for online download */
  mediaUrl?: string;
  downloadStatus: TelegramDownloadStatus;
  downloadProgress: number;
  /** Relative path inside Paths.document/durus_local/ (never an arbitrary absolute device path) */
  localAudioRelativePath?: string;
  localPdfRelativePath?: string;
  localFilename?: string;
  fileSizeBytes?: number;
  downloadError?: string;
  downloadedAt?: string;
}

export interface CreateTelegramLessonInput {
  /** Optional stable lesson ID (e.g. from local JSON catalog import or deterministic post ID) */
  id?: string;
  telegramUrl: string;
  title: string;
  teacherName?: string;
  attribution?: string;
  category: TelegramLessonCategory;
  language?: SupportedLanguage;
  description?: string;
  resourceType: TelegramLessonResourceType;
  silsilaId?: string;
  partNumber?: number;
  mediaUrl?: string;
  localAudioRelativePath?: string;
  localPdfRelativePath?: string;
  localFilename?: string;
  fileSizeBytes?: number;
}

export interface UpdateTelegramLessonInput {
  telegramUrl?: string;
  title?: string;
  teacherName?: string;
  attribution?: string;
  category?: TelegramLessonCategory;
  language?: SupportedLanguage;
  description?: string;
  resourceType?: TelegramLessonResourceType;
  silsilaId?: string;
  partNumber?: number;
  mediaUrl?: string;
}

export interface TelegramUrlValidationResult {
  isValid: boolean;
  originalUrl: string;
  normalizedUrl?: string;
  openableUrl?: string;
  deepLink?: string;
  channel?: string;
  postId?: string;
  isPostUrl: boolean;
  errorCode?:
    | 'empty'
    | 'malformed'
    | 'unsupported_protocol'
    | 'not_telegram_domain'
    | 'invalid_path';
  errorMessage?: string;
}

export interface MediaUrlValidationResult {
  isValid: boolean;
  cleanUrl?: string;
  errorMessage?: string;
}
