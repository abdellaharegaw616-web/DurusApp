import { Category } from '@/types';
import { SAMPLE_CATEGORIES } from '@/constants/sampleData';
import { telegramLessonService } from './telegramLessonService';

export interface CategoryFetchResult {
  categories: Category[];
  isFromSupabase: boolean;
  isSample: boolean;
  error?: string;
}

export const categoryService = {
  getAllCategories(): Category[] {
    return SAMPLE_CATEGORIES;
  },

  getCategoryByKey(key: string): Category | undefined {
    return SAMPLE_CATEGORIES.find((c) => c.key === key || c.id === key);
  },

  async fetchCategories(): Promise<CategoryFetchResult> {
    const saved = await telegramLessonService.loadLessons().catch(() => []);
    const categories = SAMPLE_CATEGORIES.map((cat) => ({
      ...cat,
      lessonCount: saved.filter((l) => l.category === cat.key).length,
    }));

    return {
      categories,
      isFromSupabase: false,
      isSample: false,
    };
  },

  async getCachedCategories(): Promise<Category[] | null> {
    return SAMPLE_CATEGORIES;
  },
};
