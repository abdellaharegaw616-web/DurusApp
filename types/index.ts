export type SupportedLanguage = 'en' | 'ar' | 'am';

export type CategoryKey =
  | 'aqeedah'
  | 'manhaj'
  | 'tafsir'
  | 'hadith'
  | 'fiqh'
  | 'seerah'
  | 'tazkiyah'
  | 'quran_tajweed'
  | 'arabic'
  | 'islamic_history';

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
  silsilaId?: string;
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
  localAudioPath?: string;
  localPdfPath?: string;
  isSample?: boolean;
  isFeatured?: boolean;
}

export type SampleLesson = Lesson;

export type SortOption = 'newest' | 'order_asc' | 'duration' | 'title_asc' | 'title_desc';

export interface Silsila {
  id: string;
  titleEn: string;
  titleAr: string;
  titleAm: string;
  teacherName: string;
  categoryKey: CategoryKey;
  descriptionEn: string;
  descriptionAr: string;
  descriptionAm: string;
  telegramPostUrl: string;
  kitabPdfRelativePath?: string;
  kitabPdfUrl?: string;
  totalLessons: number;
  createdAt: string;
}

export interface DownloadItem {
  id: string;
  lessonId: string;
  title: string;
  teacher: string;
  type: 'audio' | 'pdf';
  fileSize: string;
  progress: number;
  status: 'completed' | 'downloading' | 'paused' | 'error';
  localUri?: string;
}

export interface Bookmark {
  lessonId: string;
  savedAt: string;
  notes?: string;
}
