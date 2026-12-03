export const BOOKMARKS_STORAGE_KEY = '@durus_local_bookmarks_v2';
export const LISTENING_PROGRESS_KEY = '@durus_listening_progress_v2';
export const READING_PROGRESS_KEY = '@durus_reading_progress_v2';
export const COMPLETED_LESSONS_KEY = '@durus_completed_lessons_v2';
export const RECENTLY_STUDIED_KEY = '@durus_recently_studied_v2';
export const DOWNLOAD_JOBS_KEY = '@durus_download_jobs_v2';

export interface KeyValueStorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
}

export interface LocalBookmarkRecord {
  lessonId: string;
  savedAt: string;
  notes?: string;
}

export interface ListeningProgressRecord {
  lessonId: string;
  positionSeconds: number;
  durationSeconds: number;
  isCompleted: boolean;
  lastListenedAt: string;
}

export interface ReadingProgressRecord {
  lessonId: string;
  lastPage: number;
  totalPages: number;
  isCompleted: boolean;
  lastReadAt: string;
}

export interface RecentlyStudiedEntry {
  lessonId: string;
  kind: 'audio' | 'pdf';
  positionSeconds?: number;
  durationSeconds?: number;
  lastPage?: number;
  totalPages?: number;
  isCompleted: boolean;
  timestamp: string;
}

export function createLocalProgressStore(storage: KeyValueStorageAdapter) {
  async function readJson<T>(key: string, fallback: T): Promise<T> {
    try {
      const raw = await storage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  async function writeJson<T>(key: string, value: T): Promise<void> {
    await storage.setItem(key, JSON.stringify(value));
  }

  return {
    async getBookmarks(): Promise<LocalBookmarkRecord[]> {
      const list = await readJson<LocalBookmarkRecord[]>(BOOKMARKS_STORAGE_KEY, []);
      if (!Array.isArray(list)) return [];
      return list.sort(
        (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
      );
    },

    async addBookmark(lessonId: string, notes?: string): Promise<LocalBookmarkRecord[]> {
      const current = await this.getBookmarks();
      const filtered = current.filter((b) => b.lessonId !== lessonId);
      const next: LocalBookmarkRecord[] = [
        { lessonId, savedAt: new Date().toISOString(), notes },
        ...filtered,
      ];
      await writeJson(BOOKMARKS_STORAGE_KEY, next);
      return next;
    },

    async removeBookmark(lessonId: string): Promise<LocalBookmarkRecord[]> {
      const current = await this.getBookmarks();
      const next = current.filter((b) => b.lessonId !== lessonId);
      await writeJson(BOOKMARKS_STORAGE_KEY, next);
      return next;
    },

    async clearAllBookmarks(): Promise<void> {
      await writeJson(BOOKMARKS_STORAGE_KEY, []);
    },

    async getCompletedLessonIds(): Promise<string[]> {
      const list = await readJson<string[]>(COMPLETED_LESSONS_KEY, []);
      return Array.isArray(list) ? Array.from(new Set(list)) : [];
    },

    async markLessonCompleted(lessonId: string): Promise<string[]> {
      const existing = await this.getCompletedLessonIds();
      if (existing.includes(lessonId)) {
        return existing;
      }
      const next = [...existing, lessonId];
      await writeJson(COMPLETED_LESSONS_KEY, next);
      return next;
    },

    async saveListeningProgress(
      lessonId: string,
      positionSeconds: number,
      durationSeconds: number,
      isCompleted = false
    ): Promise<ListeningProgressRecord> {
      const map = await readJson<Record<string, ListeningProgressRecord>>(
        LISTENING_PROGRESS_KEY,
        {}
      );
      const completed =
        isCompleted || (durationSeconds > 0 && positionSeconds >= durationSeconds - 10);
      const record: ListeningProgressRecord = {
        lessonId,
        positionSeconds: Math.max(0, Math.floor(positionSeconds)),
        durationSeconds: Math.max(0, Math.floor(durationSeconds)),
        isCompleted: completed,
        lastListenedAt: new Date().toISOString(),
      };
      map[lessonId] = record;
      await writeJson(LISTENING_PROGRESS_KEY, map);

      if (completed) {
        await this.markLessonCompleted(lessonId);
      }

      await this._recordRecentStudy({
        lessonId,
        kind: 'audio',
        positionSeconds: record.positionSeconds,
        durationSeconds: record.durationSeconds,
        isCompleted: record.isCompleted,
        timestamp: record.lastListenedAt,
      });

      return record;
    },

    async getListeningProgress(lessonId: string): Promise<ListeningProgressRecord | null> {
      const map = await readJson<Record<string, ListeningProgressRecord>>(
        LISTENING_PROGRESS_KEY,
        {}
      );
      return map[lessonId] || null;
    },

    async saveReadingProgress(
      lessonId: string,
      lastPage: number,
      totalPages: number,
      isCompleted = false
    ): Promise<ReadingProgressRecord> {
      const map = await readJson<Record<string, ReadingProgressRecord>>(
        READING_PROGRESS_KEY,
        {}
      );
      const completed = isCompleted || (totalPages > 0 && lastPage >= totalPages);
      const record: ReadingProgressRecord = {
        lessonId,
        lastPage: Math.max(1, Math.floor(lastPage)),
        totalPages: Math.max(1, Math.floor(totalPages)),
        isCompleted: completed,
        lastReadAt: new Date().toISOString(),
      };
      map[lessonId] = record;
      await writeJson(READING_PROGRESS_KEY, map);

      if (completed) {
        await this.markLessonCompleted(lessonId);
      }

      await this._recordRecentStudy({
        lessonId,
        kind: 'pdf',
        lastPage: record.lastPage,
        totalPages: record.totalPages,
        isCompleted: record.isCompleted,
        timestamp: record.lastReadAt,
      });

      return record;
    },

    async getReadingProgress(lessonId: string): Promise<ReadingProgressRecord | null> {
      const map = await readJson<Record<string, ReadingProgressRecord>>(
        READING_PROGRESS_KEY,
        {}
      );
      return map[lessonId] || null;
    },

    async _recordRecentStudy(entry: RecentlyStudiedEntry): Promise<void> {
      const list = await readJson<RecentlyStudiedEntry[]>(RECENTLY_STUDIED_KEY, []);
      const filtered = Array.isArray(list)
        ? list.filter(
            (item) => !(item.lessonId === entry.lessonId && item.kind === entry.kind)
          )
        : [];
      const next = [entry, ...filtered].slice(0, 30);
      await writeJson(RECENTLY_STUDIED_KEY, next);
    },

    async getRecentlyStudied(limit = 15): Promise<RecentlyStudiedEntry[]> {
      const list = await readJson<RecentlyStudiedEntry[]>(RECENTLY_STUDIED_KEY, []);
      if (!Array.isArray(list)) return [];
      return list
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, limit);
    },

    async getLastStudyDate(): Promise<string | null> {
      const recent = await this.getRecentlyStudied(1);
      return recent.length > 0 ? recent[0].timestamp : null;
    },

    /**
     * Computes completed silsila IDs without double counting when lessons are revisited.
     */
    async getCompletedSilsilaIds(
      silsilaLessonsMap: Record<string, string[]>
    ): Promise<string[]> {
      const completedSet = new Set(await this.getCompletedLessonIds());
      const done: string[] = [];
      for (const [silsilaId, lessonIds] of Object.entries(silsilaLessonsMap)) {
        if (lessonIds.length > 0 && lessonIds.every((id) => completedSet.has(id))) {
          done.push(silsilaId);
        }
      }
      return done;
    },
  };
}
