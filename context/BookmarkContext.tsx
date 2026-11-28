import React, { createContext, useContext, useState, useEffect } from 'react';
import { Lesson } from '@/types';
import { bookmarkService } from '@/services/bookmarkService';
import { lessonService } from '@/services/lessonService';

interface BookmarkContextType {
  bookmarkedIds: string[];
  bookmarkedLessons: Lesson[];
  isLoading: boolean;
  isBookmarked: (lessonId: string) => boolean;
  toggleBookmark: (lessonId: string) => Promise<boolean>;
  clearAllBookmarks: () => Promise<void>;
}

const BookmarkContext = createContext<BookmarkContextType>({
  bookmarkedIds: [],
  bookmarkedLessons: [],
  isLoading: true,
  isBookmarked: () => false,
  toggleBookmark: async () => false,
  clearAllBookmarks: async () => {},
});

export const BookmarkProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const ids = await bookmarkService.getBookmarkedIds();
        if (isMounted) {
          // If empty initially, seed with one sample lesson so user immediately sees how it looks
          if (ids.length === 0) {
            const seedIds = ['lesson-tawheed-intro'];
            await bookmarkService.addBookmark('lesson-tawheed-intro');
            setBookmarkedIds(seedIds);
          } else {
            setBookmarkedIds(ids);
          }
        }
      } catch {
        // Fallback
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  const isBookmarked = (lessonId: string): boolean => {
    return bookmarkedIds.includes(lessonId);
  };

  const toggleBookmark = async (lessonId: string): Promise<boolean> => {
    const { bookmarked, allIds } = await bookmarkService.toggleBookmark(lessonId);
    setBookmarkedIds(allIds);
    return bookmarked;
  };

  const clearAllBookmarks = async (): Promise<void> => {
    await bookmarkService.clearAllBookmarks();
    setBookmarkedIds([]);
  };

  const bookmarkedLessons = bookmarkedIds
    .map((id) => lessonService.getLessonById(id))
    .filter((l): l is Lesson => l !== undefined);

  return (
    <BookmarkContext.Provider
      value={{
        bookmarkedIds,
        bookmarkedLessons,
        isLoading,
        isBookmarked,
        toggleBookmark,
        clearAllBookmarks,
      }}
    >
      {children}
    </BookmarkContext.Provider>
  );
};

export const useBookmarks = () => useContext(BookmarkContext);
