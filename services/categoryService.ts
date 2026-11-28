import AsyncStorage from '@react-native-async-storage/async-storage';
import { Category, CategoryKey } from '@/types';
import { SAMPLE_CATEGORIES, SAMPLE_LESSONS } from '@/constants/sampleData';
import { supabase, isSupabaseConfigured } from './supabase';

const CATEGORIES_CACHE_KEY = '@durus_cached_categories_v1';

export interface CategoryFetchResult {
  categories: Category[];
  isFromSupabase: boolean;
  isSample: boolean;
  error?: string;
}

export const categoryService = {
  /**
   * Synchronous fallback for immediate UI rendering before network resolution.
   */
  getAllCategories(): Category[] {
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

  /**
   * Asynchronous fetch from Supabase with offline caching.
   * If backend is configured, it attempts live query and updates cache.
   * If unconfigured, clearly flags as isSample: true.
   */
  async fetchCategories(): Promise<CategoryFetchResult> {
    if (!isSupabaseConfigured()) {
      return {
        categories: this.getAllCategories(),
        isFromSupabase: false,
        isSample: true,
      };
    }

    try {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true });

      if (error) {
        // Try reading cached data
        const cached = await this.getCachedCategories();
        if (cached && cached.length > 0) {
          return {
            categories: cached,
            isFromSupabase: true,
            isSample: false,
            error: `Network error: ${error.message} (showing cached data)`,
          };
        }
        return {
          categories: [],
          isFromSupabase: true,
          isSample: false,
          error: error.message,
        };
      }

      if (data) {
        const mappedCategories: Category[] = data.map((item: any) => ({
          id: item.id,
          key: item.key as CategoryKey,
          icon: item.icon,
          titleEn: item.title_en,
          titleAr: item.title_ar,
          titleAm: item.title_am,
          descriptionEn: item.description_en || '',
          descriptionAr: item.description_ar || '',
          descriptionAm: item.description_am || '',
          lessonCount: 0,
        }));

        // Cache the freshly fetched categories
        await AsyncStorage.setItem(CATEGORIES_CACHE_KEY, JSON.stringify(mappedCategories));

        return {
          categories: mappedCategories,
          isFromSupabase: true,
          isSample: false,
        };
      }

      return {
        categories: [],
        isFromSupabase: true,
        isSample: false,
      };
    } catch (err: any) {
      const cached = await this.getCachedCategories();
      if (cached && cached.length > 0) {
        return {
          categories: cached,
          isFromSupabase: true,
          isSample: false,
          error: err?.message || 'Connection failed (showing cached data)',
        };
      }

      return {
        categories: [],
        isFromSupabase: true,
        isSample: false,
        error: err?.message || 'Failed to connect to Supabase',
      };
    }
  },

  async getCachedCategories(): Promise<Category[] | null> {
    try {
      const json = await AsyncStorage.getItem(CATEGORIES_CACHE_KEY);
      return json ? JSON.parse(json) : null;
    } catch {
      return null;
    }
  },
};
