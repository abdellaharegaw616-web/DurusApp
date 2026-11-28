import { sqliteService } from './database/sqliteService';
import { supabase, isSupabaseConfigured } from './supabase';

export interface SyncResult {
  success: boolean;
  syncedCount: number;
  failedCount: number;
  error?: string;
}

export const syncService = {
  /**
   * Flushes queued offline mutations to Supabase with timestamp-based conflict resolution.
   */
  async synchronize(): Promise<SyncResult> {
    if (!isSupabaseConfigured()) {
      return { success: false, syncedCount: 0, failedCount: 0, error: 'Supabase is not configured.' };
    }

    let user: any = null;
    try {
      const { data } = await supabase.auth.getUser();
      user = data?.user;
    } catch {
      return { success: false, syncedCount: 0, failedCount: 0, error: 'User is not authenticated.' };
    }

    if (!user) {
      return { success: false, syncedCount: 0, failedCount: 0, error: 'User is not logged in.' };
    }

    const queue = sqliteService.getPendingSyncItems();
    if (queue.length === 0) {
      return { success: true, syncedCount: 0, failedCount: 0 };
    }

    let syncedCount = 0;
    let failedCount = 0;

    for (const item of queue) {
      try {
        if (item.entityType === 'bookmark') {
          if (item.action === 'upsert') {
            const { error } = await supabase.from('bookmarks').upsert(
              {
                user_id: user.id,
                lesson_id: item.entityId,
                created_at: item.payload.savedAt || new Date().toISOString(),
              },
              { onConflict: 'user_id,lesson_id' }
            );
            if (error) throw error;
          } else if (item.action === 'delete') {
            const { error } = await supabase
              .from('bookmarks')
              .delete()
              .eq('user_id', user.id)
              .eq('lesson_id', item.entityId);
            if (error) throw error;
          }
        } else if (item.entityType === 'listening') {
          // Check remote record for conflict resolution
          const { data: remoteData } = await supabase
            .from('listening_progress')
            .select('last_listened_at, position_seconds, is_completed')
            .eq('user_id', user.id)
            .eq('lesson_id', item.entityId)
            .maybeSingle();

          const localTimestamp = new Date(item.payload.lastListenedAt || 0).getTime();
          const remoteTimestamp = remoteData?.last_listened_at
            ? new Date(remoteData.last_listened_at).getTime()
            : 0;

          if (remoteTimestamp > localTimestamp) {
            // Remote is newer: update local SQLite cache with remote state
            sqliteService.saveListeningProgress(
              item.entityId,
              remoteData.position_seconds,
              item.payload.durationSeconds,
              remoteData.is_completed,
              'synced'
            );
          } else {
            // Local is newer: push to cloud
            const { error } = await supabase.from('listening_progress').upsert(
              {
                user_id: user.id,
                lesson_id: item.entityId,
                position_seconds: item.payload.positionSeconds,
                duration_seconds: item.payload.durationSeconds,
                is_completed: item.payload.isCompleted,
                last_listened_at: item.payload.lastListenedAt || new Date().toISOString(),
              },
              { onConflict: 'user_id,lesson_id' }
            );
            if (error) throw error;
          }
        } else if (item.entityType === 'reading') {
          // Check remote record for conflict resolution
          const { data: remoteData } = await supabase
            .from('reading_progress')
            .select('last_read_at, last_page, is_completed')
            .eq('user_id', user.id)
            .eq('lesson_id', item.entityId)
            .maybeSingle();

          const localTimestamp = new Date(item.payload.lastReadAt || 0).getTime();
          const remoteTimestamp = remoteData?.last_read_at
            ? new Date(remoteData.last_read_at).getTime()
            : 0;

          if (remoteTimestamp > localTimestamp) {
            // Remote is newer: update local SQLite
            sqliteService.saveReadingProgress(
              item.entityId,
              remoteData.last_page,
              item.payload.totalPages,
              remoteData.is_completed,
              'synced'
            );
          } else {
            // Local is newer: push to cloud
            const { error } = await supabase.from('reading_progress').upsert(
              {
                user_id: user.id,
                lesson_id: item.entityId,
                last_page: item.payload.lastPage,
                total_pages: item.payload.totalPages,
                is_completed: item.payload.isCompleted,
                last_read_at: item.payload.lastReadAt || new Date().toISOString(),
              },
              { onConflict: 'user_id,lesson_id' }
            );
            if (error) throw error;
          }
        }

        // Successfully synchronized: remove from queue
        sqliteService.removeSyncItem(item.id);
        syncedCount++;
      } catch (err) {
        // Failed: leave in queue, increment attempts, report failure accurately
        sqliteService.incrementSyncAttempt(item.id);
        failedCount++;
      }
    }

    return {
      success: failedCount === 0,
      syncedCount,
      failedCount,
    };
  },
};
