import { Category } from '@/types';
import { SAMPLE_CATEGORIES, SAMPLE_LESSONS } from '@/constants/sampleData';

export const categoryService = {
  getAllCategories(): Category[] {
    // Dynamically update lessonCount based on available lessons
    return SAMPLE_CATEGORIES.map((cat) => {
      const count = SAMPLE_LESSONS.filter((l) => l.categoryKey === cat.key).length;
      return {
        ...cat,
        lessonCount: count > 0 ? count : cat.lessonCount,
      };
    });
  },

  getCategoryByKey(key: string): Category | undefined {
    return this.getAllCategories().find((c) => c.key === key || c.id === key);
  },
};
