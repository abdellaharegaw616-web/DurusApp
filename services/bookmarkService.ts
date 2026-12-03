import AsyncStorage from '@react-native-async-storage/async-storage';
import { createLocalProgressStore } from './localProgressCore';

const progressStore = createLocalProgressStore(AsyncStorage);

export const bookmarkService = {
  async getBookmarkedIds(): Promise<string[]> {
    const records = await progressStore.getBookmarks();
    return records.map((b) => b.lessonId);
  },

  async isBookmarked(lessonId: string): Promise<boolean> {
    const ids = await this.getBookmarkedIds();
    return ids.includes(lessonId);
  },

  async addBookmark(lessonId: string, notes?: string): Promise<string[]> {
    const updated = await progressStore.addBookmark(lessonId, notes);
    return updated.map((b) => b.lessonId);
  },

  async removeBookmark(lessonId: string): Promise<string[]> {
    const updated = await progressStore.removeBookmark(lessonId);
    return updated.map((b) => b.lessonId);
  },

  async toggleBookmark(lessonId: string): Promise<{ bookmarked: boolean; allIds: string[] }> {
    const ids = await this.getBookmarkedIds();
    if (ids.includes(lessonId)) {
      const allIds = await this.removeBookmark(lessonId);
      return { bookmarked: false, allIds };
    }
    const allIds = await this.addBookmark(lessonId);
    return { bookmarked: true, allIds };
  },

  async clearAllBookmarks(): Promise<void> {
    await progressStore.clearAllBookmarks();
  },
};
