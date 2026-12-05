import { CategoryKey, Lesson, SortOption, Teacher } from '@/types';
import { SavedTelegramLesson } from '@/types/telegramLesson';
import { telegramLessonService } from './telegramLessonService';

export interface LessonFetchResult {
  lessons: Lesson[];
  isFromSupabase: boolean;
  isSample: boolean;
  error?: string;
}

export interface LessonDetailResult {
  lesson: Lesson | null;
  isFromSupabase: boolean;
  isSample: boolean;
  error?: string;
}

const VALID_CATEGORY_KEYS = new Set<CategoryKey>([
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
]);

export function mapTelegramLessonToLesson(tg: SavedTelegramLesson): Lesson {
  const categoryKey: CategoryKey = VALID_CATEGORY_KEYS.has(tg.category as CategoryKey)
    ? (tg.category as CategoryKey)
    : 'aqeedah';
  const teacherName = tg.teacherName || '@UstazAbuzarhassenAbutolha';
  const teacherId = `tg_teacher_${teacherName.toLowerCase()}`;
  const sizeMb =
    tg.fileSizeBytes && tg.fileSizeBytes > 0
      ? `${(tg.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : 'Not downloaded';

  const hasAudio = tg.resourceType === 'audio' || Boolean(tg.localAudioRelativePath);
  const hasPdf =
    tg.resourceType === 'pdf' ||
    tg.resourceType === 'book' ||
    Boolean(tg.localPdfRelativePath);

  return {
    id: tg.id,
    orderIndex: tg.partNumber,
    silsilaId: tg.silsilaId,
    seriesName: tg.silsilaId,
    titleEn: tg.title,
    titleAr: tg.title,
    titleAm: tg.title,
    teacherId,
    teacher: {
      id: teacherId,
      nameEn: teacherName,
      nameAr: teacherName,
      nameAm: teacherName,
      roleEn: 'Verified Telegram Channel (@UstazAbuzarhassenAbutolha)',
      roleAr: 'قناة التيليجرام المعتمدة (@UstazAbuzarhassenAbutolha)',
      roleAm: 'ኦፊሴላዊ የቴሌግራም ቻናል (@UstazAbuzarhassenAbutolha)',
      bioEn: '',
      bioAr: '',
      bioAm: '',
    },
    categoryId: categoryKey,
    categoryKey,
    duration: tg.downloadStatus === 'downloaded' ? 'Offline' : 'Telegram Link',
    durationSeconds: 0,
    publishDate: tg.savedAt,
    descriptionEn: tg.description,
    descriptionAr: tg.description,
    descriptionAm: tg.description,
    media: {
      hasAudio,
      hasPdf,
      audioDurationSeconds: 0,
      pdfPageCount: 0,
      audioFileSize: hasAudio ? sizeMb : '0 MB',
      pdfFileSize: hasPdf ? sizeMb : '0 MB',
    },
    transcriptEn: tg.description,
    transcriptAr: tg.description,
    transcriptAm: tg.description,
    telegramPostUrl: tg.telegramUrl,
    localAudioPath: tg.localAudioRelativePath,
    localPdfPath: tg.localPdfRelativePath,
    isSample: false,
  };
}

export const lessonService = {
  getAllLessons(): Lesson[] {
    return [];
  },

  getAllTeachers(): Teacher[] {
    return [];
  },

  getTeacherById(_id: string): Teacher | undefined {
    return undefined;
  },

  getLessonById(_id: string): Lesson | undefined {
    return undefined;
  },

  async getLessonByIdAsync(id: string): Promise<Lesson | null> {
    const found = await telegramLessonService.getLessonById(id);
    return found ? mapTelegramLessonToLesson(found) : null;
  },

  async getAllLessonsAsync(): Promise<Lesson[]> {
    const saved = await telegramLessonService.loadLessons();
    return saved.map(mapTelegramLessonToLesson);
  },

  getFeaturedLessons(): Lesson[] {
    return [];
  },

  getLessonsByTeacher(_teacherId: string, _sort: SortOption = 'order_asc'): Lesson[] {
    return [];
  },

  getLessonsByCategory(
    _categoryKey: string,
    _sort: SortOption = 'order_asc',
    _teacherId?: string
  ): Lesson[] {
    return [];
  },

  searchLessons(
    _query: string,
    _categoryKey?: string,
    _sort: SortOption = 'newest',
    _teacherId?: string
  ): Lesson[] {
    return [];
  },

  getRelatedLessons(_currentLessonId: string, _limit = 3): Lesson[] {
    return [];
  },

  sortLessons(list: Lesson[], sort: SortOption): Lesson[] {
    const sorted = [...list];
    switch (sort) {
      case 'order_asc':
        return sorted.sort((a, b) => {
          const orderA = a.orderIndex ?? 9999;
          const orderB = b.orderIndex ?? 9999;
          if (orderA !== orderB) return orderA - orderB;
          return new Date(a.publishDate).getTime() - new Date(b.publishDate).getTime();
        });
      case 'newest':
        return sorted.sort(
          (a, b) => new Date(b.publishDate).getTime() - new Date(a.publishDate).getTime()
        );
      case 'duration':
        return sorted.sort((a, b) => b.durationSeconds - a.durationSeconds);
      case 'title_asc':
        return sorted.sort((a, b) => a.titleEn.localeCompare(b.titleEn));
      case 'title_desc':
        return sorted.sort((a, b) => b.titleEn.localeCompare(a.titleEn));
      default:
        return sorted;
    }
  },

  async fetchPublishedLessons(options?: {
    categoryKey?: string;
    teacherId?: string;
    sort?: SortOption;
    search?: string;
  }): Promise<LessonFetchResult> {
    const all = await this.getAllLessonsAsync();
    let filtered = [...all];

    if (options?.categoryKey && options.categoryKey !== 'all') {
      filtered = filtered.filter((l) => l.categoryKey === options.categoryKey);
    }
    if (options?.teacherId && options.teacherId !== 'all') {
      filtered = filtered.filter((l) => l.teacherId === options.teacherId);
    }
    if (options?.search) {
      const q = options.search.toLowerCase().trim();
      filtered = filtered.filter(
        (l) =>
          l.titleEn.toLowerCase().includes(q) ||
          l.teacher.nameEn.toLowerCase().includes(q) ||
          l.descriptionEn.toLowerCase().includes(q)
      );
    }

    return {
      lessons: this.sortLessons(filtered, options?.sort || 'newest'),
      isFromSupabase: false,
      isSample: false,
    };
  },

  async fetchLessonById(id: string): Promise<LessonDetailResult> {
    const found = await this.getLessonByIdAsync(id);
    return {
      lesson: found,
      isFromSupabase: false,
      isSample: false,
    };
  },
};
