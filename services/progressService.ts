import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createLocalProgressStore,
  ListeningProgressRecord,
  ReadingProgressRecord,
  RecentlyStudiedEntry,
} from './localProgressCore';

const progressStore = createLocalProgressStore(AsyncStorage);

export type ListeningProgress = ListeningProgressRecord;
export type ReadingProgress = ReadingProgressRecord;
export type RecentlyStudiedRecord = RecentlyStudiedEntry;

export const progressService = {
  async saveListeningProgress(
    lessonId: string,
    positionSeconds: number,
    durationSeconds: number,
    isCompleted = false
  ): Promise<void> {
    await progressStore.saveListeningProgress(
      lessonId,
      positionSeconds,
      durationSeconds,
      isCompleted
    );
  },

  async getListeningProgress(lessonId: string): Promise<ListeningProgress | null> {
    return progressStore.getListeningProgress(lessonId);
  },

  async saveReadingProgress(
    lessonId: string,
    lastPage: number,
    totalPages: number,
    isCompleted = false
  ): Promise<void> {
    await progressStore.saveReadingProgress(
      lessonId,
      lastPage,
      totalPages,
      isCompleted
    );
  },

  async getReadingProgress(lessonId: string): Promise<ReadingProgress | null> {
    return progressStore.getReadingProgress(lessonId);
  },

  async getCompletedLessonIds(): Promise<string[]> {
    return progressStore.getCompletedLessonIds();
  },

  async markLessonCompleted(lessonId: string): Promise<string[]> {
    return progressStore.markLessonCompleted(lessonId);
  },

  async getRecentlyStudied(limit = 15): Promise<RecentlyStudiedRecord[]> {
    return progressStore.getRecentlyStudied(limit);
  },

  async getLastStudyDate(): Promise<string | null> {
    return progressStore.getLastStudyDate();
  },

  async getCompletedSilsilaIds(
    silsilaLessonsMap: Record<string, string[]>
  ): Promise<string[]> {
    return progressStore.getCompletedSilsilaIds(silsilaLessonsMap);
  },
};
