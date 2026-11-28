import AsyncStorage from '@react-native-async-storage/async-storage';

const BOOKMARKS_STORAGE_KEY = '@durus_bookmarks_v1';

export const bookmarkService = {
  async getBookmarkedIds(): Promise<string[]> {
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

  async addBookmark(lessonId: string): Promise<string[]> {
    try {
      const ids = await this.getBookmarkedIds();
      if (!ids.includes(lessonId)) {
        const updated = [lessonId, ...ids];
        await AsyncStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(updated));
        return updated;
      }
      return ids;
    } catch {
      return [];
    }
  },

  async removeBookmark(lessonId: string): Promise<string[]> {
    try {
      const ids = await this.getBookmarkedIds();
      const updated = ids.filter((id) => id !== lessonId);
      await AsyncStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    } catch {
      return [];
    }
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
    } catch {
      // Ignore error
    }
  },
};
