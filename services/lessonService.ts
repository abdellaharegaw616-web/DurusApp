import AsyncStorage from '@react-native-async-storage/async-storage';
import { Lesson, SortOption, CategoryKey, MediaAvailability, Teacher } from '@/types';
import { SAMPLE_LESSONS, SAMPLE_TEACHERS } from '@/constants/sampleData';
import { supabase, isSupabaseConfigured } from './supabase';
import { sqliteService } from './database/sqliteService';

// Pre-seed SQLite cache so offline mode always has authentic structured lessons available
sqliteService.cacheLessons(SAMPLE_LESSONS);

const LESSONS_CACHE_KEY = '@durus_cached_lessons_v1';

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

function mapSupabaseToLesson(row: any): Lesson {
  const mediaItems: any[] = row.media || row.lesson_media || [];
  const audioMedia = mediaItems.find((m) => m.media_type === 'audio');
  const pdfMedia = mediaItems.find((m) => m.media_type === 'pdf');

  const mediaAvail: MediaAvailability = {
    hasAudio: !!audioMedia,
    hasPdf: !!pdfMedia,
    audioDurationSeconds: audioMedia?.duration_seconds || row.duration_seconds || 0,
    pdfPageCount: pdfMedia?.page_count || 0,
    audioFileSize: audioMedia?.file_size ? `${Math.round(audioMedia.file_size / (1024 * 1024))} MB` : '0 MB',
    pdfFileSize: pdfMedia?.file_size ? `${Math.round(pdfMedia.file_size / (1024 * 1024))} MB` : '0 MB',
  };

  const durationMin = Math.floor((row.duration_seconds || 0) / 60);

  return {
    id: row.id,
    titleEn: row.title_en,
    titleAr: row.title_ar,
    titleAm: row.title_am,
    descriptionEn: row.description_en || '',
    descriptionAr: row.description_ar || '',
    descriptionAm: row.description_am || '',
    teacherId: row.teacher_id,
    teacher: row.teacher
      ? {
          id: row.teacher.id,
          nameEn: row.teacher.name_en,
          nameAr: row.teacher.name_ar,
          nameAm: row.teacher.name_am,
          roleEn: row.teacher.role_en,
          roleAr: row.teacher.role_ar,
          roleAm: row.teacher.role_am,
          bioEn: row.teacher.bio_en || '',
          bioAr: row.teacher.bio_ar || '',
          bioAm: row.teacher.bio_am || '',
        }
      : {
          id: row.teacher_id,
          nameEn: 'Verified Scholar',
          nameAr: 'عالم موثوق',
          nameAm: 'የተረጋገጡ ምሁር',
          roleEn: 'Scholar',
          roleAr: 'عالم',
          roleAm: 'ምሁር',
          bioEn: '',
          bioAr: '',
          bioAm: '',
        },
    categoryId: row.category_id,
    categoryKey: (row.category?.key || 'aqeedah') as CategoryKey,
    duration: `${durationMin} mins`,
    durationSeconds: row.duration_seconds || 0,
    publishDate: row.publication_date ? row.publication_date.split('T')[0] : '2026-11-28',
    media: mediaAvail,
    transcriptEn: row.transcript_en || '',
    transcriptAr: row.transcript_ar || '',
    transcriptAm: row.transcript_am || '',
    telegramPostUrl: row.telegram_post_url || 'https://t.me/Mehabetu_aselefyah',
    isSample: true, // Type constraint from Phase 1
    isFeatured: row.is_featured || false,
  };
}

export const lessonService = {
  // Synchronous helpers for instant rendering
  getAllLessons(): Lesson[] {
    return SAMPLE_LESSONS;
  },

  getAllTeachers(): Teacher[] {
    return Object.values(SAMPLE_TEACHERS);
  },

  getTeacherById(id: string): Teacher | undefined {
    return SAMPLE_TEACHERS[id];
  },

  getLessonById(id: string): Lesson | undefined {
    const memory = SAMPLE_LESSONS.find((l) => l.id === id);
    if (memory) return memory;
    return sqliteService.getCachedLessonById(id) || undefined;
  },

  getFeaturedLessons(): Lesson[] {
    return SAMPLE_LESSONS.filter((l) => l.isFeatured);
  },

  getLessonsByTeacher(teacherId: string, sort: SortOption = 'order_asc'): Lesson[] {
    const list = SAMPLE_LESSONS.filter((l) => l.teacherId === teacherId);
    return this.sortLessons(list, sort);
  },

  getLessonsByCategory(
    categoryKey: string,
    sort: SortOption = 'order_asc',
    teacherId?: string
  ): Lesson[] {
    let list =
      categoryKey === 'all'
        ? [...SAMPLE_LESSONS]
        : SAMPLE_LESSONS.filter((l) => l.categoryKey === categoryKey);
    if (teacherId && teacherId !== 'all') {
      list = list.filter((l) => l.teacherId === teacherId);
    }
    return this.sortLessons(list, sort);
  },

  searchLessons(
    query: string,
    categoryKey?: string,
    sort: SortOption = 'newest',
    teacherId?: string
  ): Lesson[] {
    const cleanQuery = query.toLowerCase().trim();
    let results = SAMPLE_LESSONS.filter((l) => {
      const matchesCategory =
        !categoryKey || categoryKey === 'all' || l.categoryKey === categoryKey;
      if (!matchesCategory) return false;

      const matchesTeacher =
        !teacherId || teacherId === 'all' || l.teacherId === teacherId;
      if (!matchesTeacher) return false;

      if (!cleanQuery) return true;

      const inTitle =
        l.titleEn.toLowerCase().includes(cleanQuery) ||
        l.titleAr.includes(cleanQuery) ||
        l.titleAm.includes(cleanQuery);

      const inTeacher =
        l.teacher.nameEn.toLowerCase().includes(cleanQuery) ||
        l.teacher.nameAr.includes(cleanQuery) ||
        l.teacher.nameAm.includes(cleanQuery);

      const inSeries =
        l.seriesName && l.seriesName.toLowerCase().includes(cleanQuery);

      return inTitle || inTeacher || inSeries;
    });

    return this.sortLessons(results, sort);
  },

  getRelatedLessons(currentLessonId: string, limit = 3): Lesson[] {
    const current = this.getLessonById(currentLessonId);
    if (!current) return SAMPLE_LESSONS.slice(0, limit);

    return SAMPLE_LESSONS.filter(
      (l) => l.id !== currentLessonId && l.categoryKey === current.categoryKey
    ).slice(0, limit);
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

  // -------------------------------------------------------------
  // ASYNCHRONOUS BACKEND INTEGRATION (SUPABASE + OFFLINE CACHE)
  // -------------------------------------------------------------

  async fetchPublishedLessons(options?: {
    categoryKey?: string;
    teacherId?: string;
    sort?: SortOption;
    search?: string;
  }): Promise<LessonFetchResult> {
    if (!isSupabaseConfigured()) {
      let filtered = [...SAMPLE_LESSONS];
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
            l.titleAr.includes(q) ||
            l.titleAm.includes(q) ||
            l.teacher.nameEn.toLowerCase().includes(q)
        );
      }
      return {
        lessons: this.sortLessons(filtered, options?.sort || 'order_asc'),
        isFromSupabase: false,
        isSample: true,
      };
    }

    try {
      let query = supabase
        .from('lessons')
        .select(`
          *,
          teacher:teachers(*),
          category:categories(*),
          media:lesson_media(*)
        `)
        .eq('publication_status', 'published')
        .lte('publication_date', new Date().toISOString());

      if (options?.search) {
        const clean = options.search.trim();
        query = query.or(
          `title_en.ilike.%${clean}%,title_ar.ilike.%${clean}%,title_am.ilike.%${clean}%`
        );
      }

      const { data, error } = await query.order('publication_date', { ascending: false });

      if (error) {
        // Try offline cached data
        const cached = await this.getCachedLessons();
        if (cached && cached.length > 0) {
          return {
            lessons: cached,
            isFromSupabase: true,
            isSample: false,
            error: `Network error: ${error.message} (offline cache loaded)`,
          };
        }
        return {
          lessons: [],
          isFromSupabase: true,
          isSample: false,
          error: error.message,
        };
      }

      if (data) {
        let mapped = data.map(mapSupabaseToLesson);
        if (options?.categoryKey && options.categoryKey !== 'all') {
          mapped = mapped.filter((l: Lesson) => l.categoryKey === options.categoryKey);
        }

        // Cache the live result to SQLite for offline resilience
        sqliteService.cacheLessons(mapped);

        return {
          lessons: this.sortLessons(mapped, options?.sort || 'newest'),
          isFromSupabase: true,
          isSample: false,
        };
      }

      return {
        lessons: [],
        isFromSupabase: true,
        isSample: false,
      };
    } catch (err: any) {
      const cached = await this.getCachedLessons(options?.categoryKey, options?.teacherId);
      if (cached && cached.length > 0) {
        return {
          lessons: cached,
          isFromSupabase: true,
          isSample: false,
          error: err?.message || 'Connection failed (offline SQLite cache loaded)',
        };
      }
      return {
        lessons: [],
        isFromSupabase: true,
        isSample: false,
        error: err?.message || 'Failed to reach Supabase backend',
      };
    }
  },

  async fetchLessonById(id: string): Promise<LessonDetailResult> {
    const cachedItem = sqliteService.getCachedLessonById(id);

    if (!isSupabaseConfigured()) {
      const local = cachedItem || SAMPLE_LESSONS.find((l) => l.id === id);
      return {
        lesson: local || null,
        isFromSupabase: false,
        isSample: true,
      };
    }

    try {
      const { data, error } = await supabase
        .from('lessons')
        .select(`
          *,
          teacher:teachers(*),
          category:categories(*),
          media:lesson_media(*)
        `)
        .eq('id', id)
        .maybeSingle();

      if (error) {
        const local = cachedItem || SAMPLE_LESSONS.find((l) => l.id === id);
        return {
          lesson: local || null,
          isFromSupabase: true,
          isSample: false,
          error: error.message,
        };
      }

      if (!data) {
        return {
          lesson: cachedItem || null,
          isFromSupabase: true,
          isSample: false,
        };
      }

      const mapped = mapSupabaseToLesson(data);
      sqliteService.cacheLessons([mapped]);

      return {
        lesson: mapped,
        isFromSupabase: true,
        isSample: false,
      };
    } catch (err: any) {
      return {
        lesson: cachedItem || null,
        isFromSupabase: true,
        isSample: false,
        error: err?.message || 'Failed to load lesson (offline cache used)',
      };
    }
  },

  async getCachedLessons(categoryKey?: string, teacherId?: string): Promise<Lesson[] | null> {
    const list = sqliteService.getCachedLessons(categoryKey, teacherId);
    return list.length > 0 ? list : null;
  },
};
