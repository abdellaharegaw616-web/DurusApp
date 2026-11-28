import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase, isSupabaseConfigured } from './supabase';

const BOOKMARKS_STORAGE_KEY = '@durus_bookmarks_v1';

export const bookmarkService = {
  /**
   * Retrieves all bookmarked lesson IDs.
   * If logged in to Supabase, synchronizes with the cloud; otherwise uses local storage.
   */
  async getBookmarkedIds(): Promise<string[]> {
    // 1. Check if authenticated in Supabase
    if (isSupabaseConfigured()) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data, error } = await supabase
            .from('bookmarks')
            .select('lesson_id')
            .eq('user_id', user.id);

          if (!error && data) {
            const cloudIds = data.map((b: any) => b.lesson_id);
            // Also update local cache for offline availability
            await AsyncStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(cloudIds));
            return cloudIds;
          }
        }
      } catch {
        // Fall through to local cache on network/auth failure
      }
    }

    // 2. Fallback to local AsyncStorage
    try {
      const jsonValue = await AsyncStorage.getItem(BOOKMARKS_STORAGE_KEY);
      return jsonValue != null ? JSON.parse(jsonValue) : [];
    } catch {
      return [];
    }
  },

  async isBookmarked(lessonId: string): Promise<boolean> {
    const ids = await this.getBookmarkedIds();
    return ids.includes(lessonId);
  },

  async addBookmark(lessonId: string, notes?: string): Promise<string[]> {
    // 1. Update local storage first
    let updated: string[] = [];
    try {
      const ids = await this.getBookmarkedIds();
      if (!ids.includes(lessonId)) {
        updated = [lessonId, ...ids];
        await AsyncStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(updated));
      } else {
        updated = ids;
      }
    } catch {
      updated = [lessonId];
    }

    // 2. If authenticated, persist to Supabase
    if (isSupabaseConfigured()) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await supabase.from('bookmarks').upsert(
            {
              user_id: user.id,
              lesson_id: lessonId,
              notes: notes || null,
            },
            { onConflict: 'user_id,lesson_id' }
          );
        }
      } catch {
        // Cloud sync failure; local bookmark remains preserved
      }
    }

    return updated;
  },

  async removeBookmark(lessonId: string): Promise<string[]> {
    let updated: string[] = [];
    try {
      const ids = await this.getBookmarkedIds();
      updated = ids.filter((id) => id !== lessonId);
      await AsyncStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      updated = [];
    }

    if (isSupabaseConfigured()) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await supabase
            .from('bookmarks')
            .delete()
            .eq('user_id', user.id)
            .eq('lesson_id', lessonId);
        }
      } catch {
        // Fallback handled locally
      }
    }

    return updated;
  },

  async toggleBookmark(lessonId: string): Promise<{ bookmarked: boolean; allIds: string[] }> {
    const ids = await this.getBookmarkedIds();
    const exists = ids.includes(lessonId);
    if (exists) {
      const updated = await this.removeBookmark(lessonId);
      return { bookmarked: false, allIds: updated };
    } else {
      const updated = await this.addBookmark(lessonId);
      return { bookmarked: true, allIds: updated };
    }
  },

  async clearAllBookmarks(): Promise<void> {
    try {
      await AsyncStorage.removeItem(BOOKMARKS_STORAGE_KEY);
    } catch {}

    if (isSupabaseConfigured()) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await supabase.from('bookmarks').delete().eq('user_id', user.id);
        }
      } catch {}
    }
  },
};
