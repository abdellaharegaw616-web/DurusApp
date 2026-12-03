import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Lesson } from '@/types';
import { bookmarkService } from '@/services/bookmarkService';
import { mapTelegramLessonToLesson } from '@/services/lessonService';
import { telegramLessonService } from '@/services/telegramLessonService';

interface BookmarkContextType {
  bookmarkedIds: string[];
  bookmarkedLessons: Lesson[];
  isLoading: boolean;
  isBookmarked: (lessonId: string) => boolean;
  toggleBookmark: (lessonId: string) => Promise<boolean>;
  clearAllBookmarks: () => Promise<void>;
  refreshBookmarks: () => Promise<void>;
}

const BookmarkContext = createContext<BookmarkContextType>({
  bookmarkedIds: [],
  bookmarkedLessons: [],
  isLoading: true,
  isBookmarked: () => false,
  toggleBookmark: async () => false,
  clearAllBookmarks: async () => {},
  refreshBookmarks: async () => {},
});

export const BookmarkProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [bookmarkedLessons, setBookmarkedLessons] = useState<Lesson[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadState = useCallback(async () => {
    try {
      const [ids, tgLessons] = await Promise.all([
        bookmarkService.getBookmarkedIds(),
        telegramLessonService.loadLessons(),
      ]);
      setBookmarkedIds(ids);
      const map = new Map(tgLessons.map((l) => [l.id, mapTelegramLessonToLesson(l)]));
      setBookmarkedLessons(
        ids.map((id) => map.get(id)).filter((l): l is Lesson => l !== undefined)
      );
    } catch {
      // Safe fallback
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const isBookmarked = (lessonId: string): boolean => {
    return bookmarkedIds.includes(lessonId);
  };

  const toggleBookmark = async (lessonId: string): Promise<boolean> => {
    const { bookmarked } = await bookmarkService.toggleBookmark(lessonId);
    await loadState();
    return bookmarked;
  };

  const clearAllBookmarks = async (): Promise<void> => {
    await bookmarkService.clearAllBookmarks();
    setBookmarkedIds([]);
    setBookmarkedLessons([]);
  };

  return (
    <BookmarkContext.Provider
      value={{
        bookmarkedIds,
        bookmarkedLessons,
        isLoading,
        isBookmarked,
        toggleBookmark,
        clearAllBookmarks,
        refreshBookmarks: loadState,
      }}
    >
      {children}
    </BookmarkContext.Provider>
  );
};

export const useBookmarks = () => useContext(BookmarkContext);
