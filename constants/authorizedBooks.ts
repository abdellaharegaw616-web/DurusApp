import { CategoryKey } from '@/types';

export interface AuthorizedBookChapter {
  id: string;
  bookId: string;
  chapterNumber: number;
  titleEn: string;
  titleAr: string;
  titleAm: string;
  mediaType: 'pdf' | 'audio';
  sizeBytes: number;
  sizeLabel: string;
  downloadUrl?: string;
}

export interface AuthorizedBook {
  id: string;
  titleEn: string;
  titleAr: string;
  titleAm: string;
  authorEn: string;
  authorAr: string;
  authorAm: string;
  categoryKey: CategoryKey;
  descriptionEn: string;
  descriptionAr: string;
  descriptionAm: string;
  pageCount: number;
  totalSizeBytes: number;
  totalSizeLabel: string;
  isLargeDownload: boolean;
  isAuthorized: boolean;
  telegramSourceUrl: string;
  completePdfUrl?: string;
  chapters: AuthorizedBookChapter[];
}

/**
 * Placeholder books not verified from https://t.me/UstazAbuzarhassenAbutolha have been removed.
 * Kitab PDFs and audio lessons saved from https://t.me/UstazAbuzarhassenAbutolha are stored
 * locally via telegramLessonService and managed in Telegram Lessons & Downloads.
 */
export const AUTHORIZED_BOOKS: AuthorizedBook[] = [];
