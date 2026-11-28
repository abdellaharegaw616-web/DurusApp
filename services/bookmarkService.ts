import { sqliteService } from './database/sqliteService';
import { supabase, isSupabaseConfigured } from './supabase';

export const bookmarkService = {
  /**
   * Retrieves all bookmarked lesson IDs from local SQLite.
   * If authenticated, synchronizes with Supabase.
   */
  async getBookmarkedIds(): Promise<string[]> {
    // 1. Read SQLite records first
    const localRecords = sqliteService.getBookmarks();
    let localIds = localRecords.map((b) => b.lessonId);

    // 2. If authenticated and online, check Supabase
    if (isSupabaseConfigured()) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data, error } = await supabase
            .from('bookmarks')
            .select('lesson_id, created_at')
            .eq('user_id', user.id);

          if (!error && data) {
            for (const item of data) {
              sqliteService.addBookmark(item.lesson_id, 'synced');
            }
            const updated = sqliteService.getBookmarks();
            return updated.map((b) => b.lessonId);
          }
        }
      } catch {
        // Fallback to local SQLite on network failure
      }
    }

    return localIds;
  },

  async isBookmarked(lessonId: string): Promise<boolean> {
    const ids = await this.getBookmarkedIds();
    return ids.includes(lessonId);
  },

  async addBookmark(lessonId: string, notes?: string): Promise<string[]> {
    // 1. Save to SQLite with pending_sync status initially
    sqliteService.addBookmark(lessonId, 'pending_sync');

    // 2. Enqueue for offline sync
    sqliteService.enqueueSync('bookmark', lessonId, 'upsert', {
      notes: notes || null,
      savedAt: new Date().toISOString(),
    });

    // 3. If online and authenticated, attempt immediate sync
    if (isSupabaseConfigured()) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { error } = await supabase.from('bookmarks').upsert(
            {
              user_id: user.id,
              lesson_id: lessonId,
              notes: notes || null,
            },
            { onConflict: 'user_id,lesson_id' }
          );
          if (!error) {
            sqliteService.addBookmark(lessonId, 'synced');
          }
        }
      } catch {
        // Retained in SQLite and sync queue
      }
    }

    const records = sqliteService.getBookmarks();
    return records.map((b) => b.lessonId);
  },

  async removeBookmark(lessonId: string): Promise<string[]> {
    // 1. Remove from SQLite
    sqliteService.removeBookmark(lessonId);

    // 2. Enqueue deletion for sync
    sqliteService.enqueueSync('bookmark', lessonId, 'delete', {});

    // 3. If online and authenticated, attempt immediate deletion in cloud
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
        // Enqueued deletion will be processed when online
      }
    }

    const records = sqliteService.getBookmarks();
    return records.map((b) => b.lessonId);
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
    sqliteService.clearAllBookmarks();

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
