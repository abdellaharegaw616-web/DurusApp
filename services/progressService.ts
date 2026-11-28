import { sqliteService } from './database/sqliteService';
import { supabase, isSupabaseConfigured } from './supabase';

export interface ListeningProgress {
  lessonId: string;
  positionSeconds: number;
  durationSeconds: number;
  isCompleted: boolean;
  lastListenedAt: string;
}

export interface ReadingProgress {
  lessonId: string;
  lastPage: number;
  totalPages: number;
  isCompleted: boolean;
  lastReadAt: string;
}

export const progressService = {
  /**
   * Save audio listening progress to SQLite first, queue for offline sync,
   * and push to Supabase if connected.
   */
  async saveListeningProgress(
    lessonId: string,
    positionSeconds: number,
    durationSeconds: number,
    isCompleted = false
  ): Promise<void> {
    const record: ListeningProgress = {
      lessonId,
      positionSeconds: Math.floor(positionSeconds),
      durationSeconds: Math.floor(durationSeconds),
      isCompleted: isCompleted || (durationSeconds > 0 && positionSeconds >= durationSeconds - 10),
      lastListenedAt: new Date().toISOString(),
    };

    // 1. Always persist to SQLite immediately
    sqliteService.saveListeningProgress(
      lessonId,
      record.positionSeconds,
      record.durationSeconds,
      record.isCompleted,
      'pending_sync'
    );

    // 2. Queue for offline synchronization
    sqliteService.enqueueSync('listening', lessonId, 'upsert', record);

    // 3. If online and authenticated, push to Supabase immediately
    if (isSupabaseConfigured()) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { error } = await supabase.from('listening_progress').upsert(
            {
              user_id: user.id,
              lesson_id: lessonId,
              position_seconds: record.positionSeconds,
              duration_seconds: record.durationSeconds,
              is_completed: record.isCompleted,
              last_listened_at: record.lastListenedAt,
            },
            { onConflict: 'user_id,lesson_id' }
          );
          if (!error) {
            sqliteService.saveListeningProgress(
              lessonId,
              record.positionSeconds,
              record.durationSeconds,
              record.isCompleted,
              'synced'
            );
          }
        }
      } catch {
        // Safe: preserved in SQLite and sync queue
      }
    }
  },

  /**
   * Retrieve audio listening progress from SQLite, updating with cloud if online.
   */
  async getListeningProgress(lessonId: string): Promise<ListeningProgress | null> {
    // 1. Check SQLite first
    const local = sqliteService.getListeningProgress(lessonId);

    // 2. If online and authenticated, check if cloud has newer data
    if (isSupabaseConfigured()) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data, error } = await supabase
            .from('listening_progress')
            .select('*')
            .eq('user_id', user.id)
            .eq('lesson_id', lessonId)
            .maybeSingle();

          if (!error && data) {
            const remoteTime = new Date(data.last_listened_at).getTime();
            const localTime = local ? new Date(local.lastListenedAt).getTime() : 0;

            if (remoteTime > localTime) {
              sqliteService.saveListeningProgress(
                lessonId,
                data.position_seconds,
                data.duration_seconds,
                data.is_completed,
                'synced'
              );
              return {
                lessonId: data.lesson_id,
                positionSeconds: data.position_seconds,
                durationSeconds: data.duration_seconds,
                isCompleted: data.is_completed,
                lastListenedAt: data.last_listened_at,
              };
            }
          }
        }
      } catch {
        // Fall back to local SQLite on network failure
      }
    }

    return local;
  },

  /**
   * Save PDF reading progress to SQLite, queue for offline sync, and sync with Supabase.
   */
  async saveReadingProgress(
    lessonId: string,
    lastPage: number,
    totalPages: number,
    isCompleted = false
  ): Promise<void> {
    const record: ReadingProgress = {
      lessonId,
      lastPage,
      totalPages,
      isCompleted: isCompleted || (totalPages > 0 && lastPage >= totalPages),
      lastReadAt: new Date().toISOString(),
    };

    // 1. Save to local SQLite
    sqliteService.saveReadingProgress(
      lessonId,
      record.lastPage,
      record.totalPages,
      record.isCompleted,
      'pending_sync'
    );

    // 2. Queue for offline sync
    sqliteService.enqueueSync('reading', lessonId, 'upsert', record);

    // 3. Cloud sync if online
    if (isSupabaseConfigured()) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { error } = await supabase.from('reading_progress').upsert(
            {
              user_id: user.id,
              lesson_id: lessonId,
              last_page: record.lastPage,
              total_pages: record.totalPages,
              is_completed: record.isCompleted,
              last_read_at: record.lastReadAt,
            },
            { onConflict: 'user_id,lesson_id' }
          );
          if (!error) {
            sqliteService.saveReadingProgress(
              lessonId,
              record.lastPage,
              record.totalPages,
              record.isCompleted,
              'synced'
            );
          }
        }
      } catch {
        // Preserved in SQLite
      }
    }
  },

  /**
   * Retrieve PDF reading progress from SQLite.
   */
  async getReadingProgress(lessonId: string): Promise<ReadingProgress | null> {
    const local = sqliteService.getReadingProgress(lessonId);

    if (isSupabaseConfigured()) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data, error } = await supabase
            .from('reading_progress')
            .select('*')
            .eq('user_id', user.id)
            .eq('lesson_id', lessonId)
            .maybeSingle();

          if (!error && data) {
            const remoteTime = new Date(data.last_read_at).getTime();
            const localTime = local ? new Date(local.lastReadAt).getTime() : 0;

            if (remoteTime > localTime) {
              sqliteService.saveReadingProgress(
                lessonId,
                data.last_page,
                data.total_pages,
                data.is_completed,
                'synced'
              );
              return {
                lessonId: data.lesson_id,
                lastPage: data.last_page,
                totalPages: data.total_pages,
                isCompleted: data.is_completed,
                lastReadAt: data.last_read_at,
              };
            }
          }
        }
      } catch {}
    }

    return local;
  },
};
