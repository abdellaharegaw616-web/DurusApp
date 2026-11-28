import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase, isSupabaseConfigured } from './supabase';

const LISTENING_STORAGE_PREFIX = '@durus_listening_progress_';
const READING_STORAGE_PREFIX = '@durus_reading_progress_';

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
   * Save audio listening progress to Supabase (if logged in) and locally.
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

    // 1. Always persist locally
    try {
      await AsyncStorage.setItem(
        `${LISTENING_STORAGE_PREFIX}${lessonId}`,
        JSON.stringify(record)
      );
    } catch {
      // Local storage failure fallback
    }

    // 2. If Supabase is configured and authenticated, sync to cloud
    if (isSupabaseConfigured()) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await supabase.from('listening_progress').upsert(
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
        }
      } catch {
        // Silent cloud sync error; local copy preserved
      }
    }
  },

  /**
   * Retrieve audio listening progress for a lesson.
   */
  async getListeningProgress(lessonId: string): Promise<ListeningProgress | null> {
    // 1. Try cloud if authenticated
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
            return {
              lessonId: data.lesson_id,
              positionSeconds: data.position_seconds,
              durationSeconds: data.duration_seconds,
              isCompleted: data.is_completed,
              lastListenedAt: data.last_listened_at,
            };
          }
        }
      } catch {
        // Fall back to local
      }
    }

    // 2. Local fallback
    try {
      const local = await AsyncStorage.getItem(`${LISTENING_STORAGE_PREFIX}${lessonId}`);
      return local ? JSON.parse(local) : null;
    } catch {
      return null;
    }
  },

  /**
   * Save PDF reading progress.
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

    try {
      await AsyncStorage.setItem(
        `${READING_STORAGE_PREFIX}${lessonId}`,
        JSON.stringify(record)
      );
    } catch {
      // Local storage fallback
    }

    if (isSupabaseConfigured()) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await supabase.from('reading_progress').upsert(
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
        }
      } catch {
        // Cloud sync fallback
      }
    }
  },

  /**
   * Retrieve PDF reading progress.
   */
  async getReadingProgress(lessonId: string): Promise<ReadingProgress | null> {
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
            return {
              lessonId: data.lesson_id,
              lastPage: data.last_page,
              totalPages: data.total_pages,
              isCompleted: data.is_completed,
              lastReadAt: data.last_read_at,
            };
          }
        }
      } catch {
        // Fall back to local
      }
    }

    try {
      const local = await AsyncStorage.getItem(`${READING_STORAGE_PREFIX}${lessonId}`);
      return local ? JSON.parse(local) : null;
    } catch {
      return null;
    }
  },
};
