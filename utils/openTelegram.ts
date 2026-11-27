import { Linking, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

export const OFFICIAL_TELEGRAM_URL = 'https://t.me/ABUJUWEYRIYAA';
export const TELEGRAM_USERNAME = 'ABUJUWEYRIYAA';
export const TELEGRAM_DEEP_LINK = `tg://resolve?domain=${TELEGRAM_USERNAME}`;

/**
 * Opens the official Telegram channel.
 * Attempts native Telegram app opening first, with external web browser fallback.
 */
export async function openOfficialTelegram(): Promise<void> {
  try {
    const supported = await Linking.canOpenURL(TELEGRAM_DEEP_LINK);
    if (supported) {
      await Linking.openURL(TELEGRAM_DEEP_LINK);
      return;
    }
  } catch {
    // Graceful fallback to web browser if scheme check fails or app is missing
  }

  // Fallback to web browser
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        window.open(OFFICIAL_TELEGRAM_URL, '_blank');
      }
    } else {
      await WebBrowser.openBrowserAsync(OFFICIAL_TELEGRAM_URL);
    }
  } catch {
    // Ultimate fallback via standard Linking
    await Linking.openURL(OFFICIAL_TELEGRAM_URL);
  }
}
