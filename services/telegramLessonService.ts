import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createTelegramLessonService,
  TELEGRAM_LESSONS_STORAGE_KEY,
} from './telegramLessonCore';

export * from './telegramLessonCore';

export const telegramLessonService = createTelegramLessonService(
  AsyncStorage,
  TELEGRAM_LESSONS_STORAGE_KEY,
  { restrictToOfficialChannel: true }
);
