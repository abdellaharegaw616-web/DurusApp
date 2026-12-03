import { SupportedLanguage } from '../types';

export const PREFERENCES_KEY = '@durus_user_preferences_v1';

export type AudioQualityPreference = 'high' | 'standard' | 'saver';
export type ThemePreference = 'light' | 'dark' | 'system';

export interface UserPreferences {
  language: SupportedLanguage;
  theme: ThemePreference;
  audioQuality: AudioQualityPreference;
  wifiOnly: boolean;
  warnLargeDownloads: boolean;
  largeDownloadThresholdMb: number;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  language: 'en',
  theme: 'light',
  audioQuality: 'high',
  wifiOnly: true,
  warnLargeDownloads: true,
  largeDownloadThresholdMb: 25,
};

export interface PreferencesStorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}

export function createPreferencesService(storage: PreferencesStorageAdapter) {
  return {
    async getPreferences(): Promise<UserPreferences> {
      try {
        const raw = await storage.getItem(PREFERENCES_KEY);
        if (!raw) return { ...DEFAULT_PREFERENCES };
        const parsed = JSON.parse(raw);
        return {
          language:
            parsed.language === 'ar' || parsed.language === 'am' || parsed.language === 'en'
              ? parsed.language
              : DEFAULT_PREFERENCES.language,
          theme:
            parsed.theme === 'dark' || parsed.theme === 'system' || parsed.theme === 'light'
              ? parsed.theme
              : DEFAULT_PREFERENCES.theme,
          audioQuality:
            parsed.audioQuality === 'standard' ||
            parsed.audioQuality === 'saver' ||
            parsed.audioQuality === 'high'
              ? parsed.audioQuality
              : DEFAULT_PREFERENCES.audioQuality,
          wifiOnly:
            typeof parsed.wifiOnly === 'boolean'
              ? parsed.wifiOnly
              : DEFAULT_PREFERENCES.wifiOnly,
          warnLargeDownloads:
            typeof parsed.warnLargeDownloads === 'boolean'
              ? parsed.warnLargeDownloads
              : DEFAULT_PREFERENCES.warnLargeDownloads,
          largeDownloadThresholdMb:
            typeof parsed.largeDownloadThresholdMb === 'number' &&
            parsed.largeDownloadThresholdMb > 0
              ? parsed.largeDownloadThresholdMb
              : DEFAULT_PREFERENCES.largeDownloadThresholdMb,
        };
      } catch {
        return { ...DEFAULT_PREFERENCES };
      }
    },

    async updatePreferences(
      patch: Partial<UserPreferences>
    ): Promise<UserPreferences> {
      const current = await this.getPreferences();
      const next: UserPreferences = {
        ...current,
        ...patch,
      };
      await storage.setItem(PREFERENCES_KEY, JSON.stringify(next));
      return next;
    },
  };
}
