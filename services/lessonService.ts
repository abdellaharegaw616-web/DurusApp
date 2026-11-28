import { Lesson, SortOption } from '@/types';
import { SAMPLE_LESSONS } from '@/constants/sampleData';

export const lessonService = {
  getAllLessons(): Lesson[] {
    return SAMPLE_LESSONS;
  },

  getLessonById(id: string): Lesson | undefined {
    return SAMPLE_LESSONS.find((l) => l.id === id);
  },

  getFeaturedLessons(): Lesson[] {
    return SAMPLE_LESSONS.filter((l) => l.isFeatured);
  },

  getLessonsByCategory(categoryKey: string, sort: SortOption = 'newest'): Lesson[] {
    const list =
      categoryKey === 'all'
        ? [...SAMPLE_LESSONS]
        : SAMPLE_LESSONS.filter((l) => l.categoryKey === categoryKey);

    return this.sortLessons(list, sort);
  },

  searchLessons(
    query: string,
    categoryKey?: string,
    sort: SortOption = 'newest'
  ): Lesson[] {
    const cleanQuery = query.toLowerCase().trim();
    let results = SAMPLE_LESSONS.filter((l) => {
      const matchesCategory =
        !categoryKey || categoryKey === 'all' || l.categoryKey === categoryKey;

      if (!matchesCategory) return false;
      if (!cleanQuery) return true;

      const inTitle =
        l.titleEn.toLowerCase().includes(cleanQuery) ||
        l.titleAr.includes(cleanQuery) ||
        l.titleAm.includes(cleanQuery);

      const inTeacher =
        l.teacher.nameEn.toLowerCase().includes(cleanQuery) ||
        l.teacher.nameAr.includes(cleanQuery) ||
        l.teacher.nameAm.includes(cleanQuery);

      const inDescription =
        l.descriptionEn.toLowerCase().includes(cleanQuery) ||
        l.descriptionAr.includes(cleanQuery) ||
        l.descriptionAm.includes(cleanQuery);

      return inTitle || inTeacher || inDescription;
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
      case 'newest':
        return sorted.sort(
          (a, b) =>
            new Date(b.publishDate).getTime() - new Date(a.publishDate).getTime()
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
};
