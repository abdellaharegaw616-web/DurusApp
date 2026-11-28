import { Platform } from 'react-native';
import * as SQLite from 'expo-sqlite';
import { Lesson, Teacher } from '@/types';

const DB_NAME = 'durus_offline.db';

let dbInstance: SQLite.SQLiteDatabase | null = null;

/**
 * Initializes and retrieves the local SQLite database instance.
 */
export function getDatabase(): SQLite.SQLiteDatabase | null {
  if (Platform.OS === 'web') {
    // Web environment does not use native SQLite directly without WASM setup
    return null;
  }
  if (!dbInstance) {
    try {
      dbInstance = SQLite.openDatabaseSync(DB_NAME);
      initSchema(dbInstance);
    } catch (e) {
      console.warn('Failed to open SQLite database:', e);
      return null;
    }
  }
  return dbInstance;
}

/**
 * Initialize all offline tables.
 */
function initSchema(db: SQLite.SQLiteDatabase): void {
  db.execSync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS cached_lessons (
      id TEXT PRIMARY KEY,
      order_index INTEGER,
      series_name TEXT,
      title_en TEXT,
      title_ar TEXT,
      title_am TEXT,
      teacher_id TEXT,
      teacher_name_en TEXT,
      teacher_name_ar TEXT,
      teacher_name_am TEXT,
      category_id TEXT,
      category_key TEXT,
      duration TEXT,
      duration_seconds INTEGER,
      publish_date TEXT,
      description_en TEXT,
      description_ar TEXT,
      description_am TEXT,
      media_json TEXT,
      transcript_en TEXT,
      transcript_ar TEXT,
      transcript_am TEXT,
      telegram_post_url TEXT,
      is_featured INTEGER,
      cached_at TEXT
    );

    CREATE TABLE IF NOT EXISTS local_bookmarks (
      lesson_id TEXT PRIMARY KEY,
      saved_at TEXT,
      notes TEXT,
      sync_status TEXT DEFAULT 'synced',
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS listening_progress (
      lesson_id TEXT PRIMARY KEY,
      position_seconds INTEGER,
      duration_seconds INTEGER,
      is_completed INTEGER,
      last_listened_at TEXT,
      sync_status TEXT DEFAULT 'synced',
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS reading_progress (
      lesson_id TEXT PRIMARY KEY,
      last_page INTEGER,
      total_pages INTEGER,
      is_completed INTEGER,
      last_read_at TEXT,
      sync_status TEXT DEFAULT 'synced',
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS download_records (
      id TEXT PRIMARY KEY,
      lesson_id TEXT,
      media_type TEXT,
      filename TEXT,
      local_uri TEXT,
      size_bytes INTEGER,
      status TEXT,
      downloaded_at TEXT
    );

    CREATE TABLE IF NOT EXISTS sync_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_type TEXT,
      entity_id TEXT,
      action TEXT,
      payload TEXT,
      created_at TEXT,
      attempts INTEGER DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_cached_lessons_category ON cached_lessons(category_key);
    CREATE INDEX IF NOT EXISTS idx_cached_lessons_teacher ON cached_lessons(teacher_id);
    CREATE INDEX IF NOT EXISTS idx_sync_queue_created ON sync_queue(created_at);
  `);
}

export const sqliteService = {
  /**
   * Caches a batch of retrieved lessons into SQLite.
   */
  cacheLessons(lessons: Lesson[]): void {
    const db = getDatabase();
    if (!db) return;

    const now = new Date().toISOString();
    try {
      db.withTransactionSync(() => {
        const stmt = db.prepareSync(`
          INSERT OR REPLACE INTO cached_lessons (
            id, order_index, series_name, title_en, title_ar, title_am,
            teacher_id, teacher_name_en, teacher_name_ar, teacher_name_am,
            category_id, category_key, duration, duration_seconds,
            publish_date, description_en, description_ar, description_am,
            media_json, transcript_en, transcript_ar, transcript_am,
            telegram_post_url, is_featured, cached_at
          ) VALUES (
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?
          );
        `);

        for (const l of lessons) {
          stmt.executeSync([
            l.id,
            l.orderIndex ?? null,
            l.seriesName ?? null,
            l.titleEn,
            l.titleAr,
            l.titleAm,
            l.teacherId,
            l.teacher.nameEn,
            l.teacher.nameAr,
            l.teacher.nameAm,
            l.categoryId,
            l.categoryKey,
            l.duration,
            l.durationSeconds,
            l.publishDate,
            l.descriptionEn,
            l.descriptionAr,
            l.descriptionAm,
            JSON.stringify(l.media),
            l.transcriptEn,
            l.transcriptAr,
            l.transcriptAm,
            l.telegramPostUrl,
            l.isFeatured ? 1 : 0,
            now,
          ]);
        }
        stmt.finalizeSync();
      });
    } catch (err) {
      console.warn('Error caching lessons to SQLite:', err);
    }
  },

  /**
   * Retrieves all cached lessons from SQLite.
   */
  getCachedLessons(categoryKey?: string, teacherId?: string): Lesson[] {
    const db = getDatabase();
    if (!db) return [];

    try {
      let query = 'SELECT * FROM cached_lessons WHERE 1=1';
      const params: any[] = [];

      if (categoryKey && categoryKey !== 'all') {
        query += ' AND category_key = ?';
        params.push(categoryKey);
      }
      if (teacherId && teacherId !== 'all') {
        query += ' AND teacher_id = ?';
        params.push(teacherId);
      }
      query += ' ORDER BY order_index ASC, publish_date DESC';

      const rows: any[] = db.getAllSync(query, params);
      return rows.map((r) => this.mapRowToLesson(r));
    } catch (err) {
      console.warn('Error reading cached lessons from SQLite:', err);
      return [];
    }
  },

  /**
   * Retrieves a single cached lesson by ID.
   */
  getCachedLessonById(id: string): Lesson | null {
    const db = getDatabase();
    if (!db) return null;

    try {
      const row: any = db.getFirstSync(
        'SELECT * FROM cached_lessons WHERE id = ?',
        [id]
      );
      return row ? this.mapRowToLesson(row) : null;
    } catch {
      return null;
    }
  },

  /**
   * Helper: converts an SQLite row to a typed Lesson object.
   */
  mapRowToLesson(r: any): Lesson {
    const teacher: Teacher = {
      id: r.teacher_id,
      nameEn: r.teacher_name_en,
      nameAr: r.teacher_name_ar,
      nameAm: r.teacher_name_am,
      roleEn: 'Teacher of Tawheed & Sunnah',
      roleAr: 'مدرس على منهج أهل السنة',
      roleAm: 'የሱና አስተማሪ',
      bioEn: '',
      bioAr: '',
      bioAm: '',
    };

    let media = {
      hasAudio: true,
      hasPdf: true,
      audioDurationSeconds: r.duration_seconds || 0,
      pdfPageCount: 10,
      audioFileSize: '30 MB',
      pdfFileSize: '2 MB',
    };
    try {
      if (r.media_json) {
        media = JSON.parse(r.media_json);
      }
    } catch {}

    return {
      id: r.id,
      orderIndex: r.order_index ?? undefined,
      seriesName: r.series_name ?? undefined,
      titleEn: r.title_en,
      titleAr: r.title_ar,
      titleAm: r.title_am,
      teacherId: r.teacher_id,
      teacher,
      categoryId: r.category_id,
      categoryKey: r.category_key,
      duration: r.duration,
      durationSeconds: r.duration_seconds,
      publishDate: r.publish_date,
      descriptionEn: r.description_en,
      descriptionAr: r.description_ar,
      descriptionAm: r.description_am,
      media,
      transcriptEn: r.transcript_en,
      transcriptAr: r.transcript_ar,
      transcriptAm: r.transcript_am,
      telegramPostUrl: r.telegram_post_url,
      isSample: true,
      isFeatured: r.is_featured === 1,
    };
  },

  // ==========================================
  // BOOKMARKS (SQLITE PERSISTENCE)
  // ==========================================
  getBookmarks(): { lessonId: string; savedAt: string; syncStatus: string }[] {
    const db = getDatabase();
    if (!db) return [];

    try {
      const rows: any[] = db.getAllSync(
        'SELECT lesson_id, saved_at, sync_status FROM local_bookmarks ORDER BY saved_at DESC'
      );
      return rows.map((r) => ({
        lessonId: r.lesson_id,
        savedAt: r.saved_at,
        syncStatus: r.sync_status,
      }));
    } catch {
      return [];
    }
  },

  addBookmark(lessonId: string, syncStatus: 'synced' | 'pending_sync' = 'pending_sync'): void {
    const db = getDatabase();
    if (!db) return;

    const now = new Date().toISOString();
    try {
      db.runSync(
        `INSERT OR REPLACE INTO local_bookmarks (lesson_id, saved_at, sync_status, updated_at)
         VALUES (?, ?, ?, ?)`,
        [lessonId, now, syncStatus, now]
      );
    } catch (e) {
      console.warn('Error adding bookmark in SQLite:', e);
    }
  },

  removeBookmark(lessonId: string): void {
    const db = getDatabase();
    if (!db) return;

    try {
      db.runSync('DELETE FROM local_bookmarks WHERE lesson_id = ?', [lessonId]);
    } catch (e) {
      console.warn('Error deleting bookmark in SQLite:', e);
    }
  },

  clearAllBookmarks(): void {
    const db = getDatabase();
    if (!db) return;

    try {
      db.runSync('DELETE FROM local_bookmarks');
    } catch (e) {
      console.warn('Error clearing bookmarks in SQLite:', e);
    }
  },

  // ==========================================
  // LISTENING PROGRESS (SQLITE PERSISTENCE)
  // ==========================================
  saveListeningProgress(
    lessonId: string,
    positionSeconds: number,
    durationSeconds: number,
    isCompleted: boolean,
    syncStatus: 'synced' | 'pending_sync' = 'pending_sync'
  ): void {
    const db = getDatabase();
    if (!db) return;

    const now = new Date().toISOString();
    try {
      db.runSync(
        `INSERT OR REPLACE INTO listening_progress 
         (lesson_id, position_seconds, duration_seconds, is_completed, last_listened_at, sync_status, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          lessonId,
          Math.floor(positionSeconds),
          Math.floor(durationSeconds),
          isCompleted ? 1 : 0,
          now,
          syncStatus,
          now,
        ]
      );
    } catch (e) {
      console.warn('Error saving listening progress in SQLite:', e);
    }
  },

  getListeningProgress(lessonId: string): {
    lessonId: string;
    positionSeconds: number;
    durationSeconds: number;
    isCompleted: boolean;
    lastListenedAt: string;
  } | null {
    const db = getDatabase();
    if (!db) return null;

    try {
      const row: any = db.getFirstSync(
        'SELECT * FROM listening_progress WHERE lesson_id = ?',
        [lessonId]
      );
      if (!row) return null;

      return {
        lessonId: row.lesson_id,
        positionSeconds: row.position_seconds,
        durationSeconds: row.duration_seconds,
        isCompleted: row.is_completed === 1,
        lastListenedAt: row.last_listened_at,
      };
    } catch {
      return null;
    }
  },

  // ==========================================
  // READING PROGRESS (SQLITE PERSISTENCE)
  // ==========================================
  saveReadingProgress(
    lessonId: string,
    lastPage: number,
    totalPages: number,
    isCompleted: boolean,
    syncStatus: 'synced' | 'pending_sync' = 'pending_sync'
  ): void {
    const db = getDatabase();
    if (!db) return;

    const now = new Date().toISOString();
    try {
      db.runSync(
        `INSERT OR REPLACE INTO reading_progress 
         (lesson_id, last_page, total_pages, is_completed, last_read_at, sync_status, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [lessonId, lastPage, totalPages, isCompleted ? 1 : 0, now, syncStatus, now]
      );
    } catch (e) {
      console.warn('Error saving reading progress in SQLite:', e);
    }
  },

  getReadingProgress(lessonId: string): {
    lessonId: string;
    lastPage: number;
    totalPages: number;
    isCompleted: boolean;
    lastReadAt: string;
  } | null {
    const db = getDatabase();
    if (!db) return null;

    try {
      const row: any = db.getFirstSync(
        'SELECT * FROM reading_progress WHERE lesson_id = ?',
        [lessonId]
      );
      if (!row) return null;

      return {
        lessonId: row.lesson_id,
        lastPage: row.last_page,
        totalPages: row.total_pages,
        isCompleted: row.is_completed === 1,
        lastReadAt: row.last_read_at,
      };
    } catch {
      return null;
    }
  },

  // ==========================================
  // DOWNLOAD RECORDS (SQLITE PERSISTENCE)
  // ==========================================
  recordDownload(record: {
    id: string;
    lessonId: string;
    mediaType: 'audio' | 'pdf';
    filename: string;
    localUri: string;
    sizeBytes: number;
    status: 'completed' | 'failed' | 'interrupted';
  }): void {
    const db = getDatabase();
    if (!db) return;

    const now = new Date().toISOString();
    try {
      db.runSync(
        `INSERT OR REPLACE INTO download_records 
         (id, lesson_id, media_type, filename, local_uri, size_bytes, status, downloaded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          record.id,
          record.lessonId,
          record.mediaType,
          record.filename,
          record.localUri,
          record.sizeBytes,
          record.status,
          now,
        ]
      );
    } catch (e) {
      console.warn('Error recording download in SQLite:', e);
    }
  },

  removeDownloadRecord(filename: string): void {
    const db = getDatabase();
    if (!db) return;

    try {
      db.runSync('DELETE FROM download_records WHERE filename = ?', [filename]);
    } catch (e) {
      console.warn('Error deleting download record in SQLite:', e);
    }
  },

  getDownloadRecords(): any[] {
    const db = getDatabase();
    if (!db) return [];

    try {
      return db.getAllSync('SELECT * FROM download_records ORDER BY downloaded_at DESC');
    } catch {
      return [];
    }
  },

  // ==========================================
  // SYNC QUEUE (OFFLINE MUTATIONS)
  // ==========================================
  enqueueSync(entityType: 'bookmark' | 'listening' | 'reading', entityId: string, action: 'upsert' | 'delete', payload: any): void {
    const db = getDatabase();
    if (!db) return;

    const now = new Date().toISOString();
    try {
      db.runSync(
        `INSERT INTO sync_queue (entity_type, entity_id, action, payload, created_at, attempts)
         VALUES (?, ?, ?, ?, ?, 0)`,
        [entityType, entityId, action, JSON.stringify(payload), now]
      );
    } catch (e) {
      console.warn('Error enqueuing sync item in SQLite:', e);
    }
  },

  getPendingSyncItems(): {
    id: number;
    entityType: 'bookmark' | 'listening' | 'reading';
    entityId: string;
    action: 'upsert' | 'delete';
    payload: any;
    createdAt: string;
    attempts: number;
  }[] {
    const db = getDatabase();
    if (!db) return [];

    try {
      const rows: any[] = db.getAllSync(
        'SELECT * FROM sync_queue ORDER BY id ASC LIMIT 50'
      );
      return rows.map((r) => ({
        id: r.id,
        entityType: r.entity_type,
        entityId: r.entity_id,
        action: r.action,
        payload: JSON.parse(r.payload || '{}'),
        createdAt: r.created_at,
        attempts: r.attempts,
      }));
    } catch {
      return [];
    }
  },

  removeSyncItem(id: number): void {
    const db = getDatabase();
    if (!db) return;

    try {
      db.runSync('DELETE FROM sync_queue WHERE id = ?', [id]);
    } catch {}
  },

  incrementSyncAttempt(id: number): void {
    const db = getDatabase();
    if (!db) return;

    try {
      db.runSync('UPDATE sync_queue SET attempts = attempts + 1 WHERE id = ?', [id]);
    } catch {}
  },

  /**
   * Clears ordinary cache (cached lessons metadata) while PRESERVING
   * downloads, bookmarks, and user progress.
   */
  clearOrdinaryCache(): void {
    const db = getDatabase();
    if (!db) return;

    try {
      db.runSync('DELETE FROM cached_lessons');
    } catch (e) {
      console.warn('Error clearing ordinary cache in SQLite:', e);
    }
  },
};
