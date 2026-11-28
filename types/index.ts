export type SupportedLanguage = 'en' | 'ar' | 'am';

export type CategoryKey =
  | 'aqeedah'
  | 'tawheed'
  | 'fiqh'
  | 'hadith'
  | 'tafsir'
  | 'seerah'
  | 'manners';

export interface Category {
  id: string;
  key: CategoryKey;
  icon: string;
  titleEn: string;
  titleAr: string;
  titleAm: string;
  descriptionEn: string;
  descriptionAr: string;
  descriptionAm: string;
  lessonCount: number;
}

export interface Teacher {
  id: string;
  nameEn: string;
  nameAr: string;
  nameAm: string;
  roleEn: string;
  roleAr: string;
  roleAm: string;
  bioEn: string;
  bioAr: string;
  bioAm: string;
}

export interface MediaAvailability {
  hasAudio: boolean;
  hasPdf: boolean;
  audioDurationSeconds: number;
  pdfPageCount: number;
  audioFileSize: string;
  pdfFileSize: string;
}

export interface Lesson {
  id: string;
  orderIndex?: number;
  seriesName?: string;
  titleEn: string;
  titleAr: string;
  titleAm: string;
  teacherId: string;
  teacher: Teacher;
  categoryId: string;
  categoryKey: CategoryKey;
  duration: string;
  durationSeconds: number;
  publishDate: string;
  descriptionEn: string;
  descriptionAr: string;
  descriptionAm: string;
  media: MediaAvailability;
  transcriptEn: string;
  transcriptAr: string;
  transcriptAm: string;
  telegramPostUrl: string;
  isSample: true;
  isFeatured?: boolean;
}

// Backward compatibility alias for Phase 1
export type SampleLesson = Lesson;

export type SortOption = 'newest' | 'order_asc' | 'duration' | 'title_asc' | 'title_desc';

export interface DownloadItem {
  id: string;
  lessonId: string;
  title: string;
  teacher: string;
  type: 'audio' | 'pdf';
  fileSize: string;
  progress: number; // 0 to 1
  status: 'completed' | 'downloading' | 'paused' | 'error';
  localUri?: string;
}

export interface Bookmark {
  lessonId: string;
  savedAt: string;
  notes?: string;
}
