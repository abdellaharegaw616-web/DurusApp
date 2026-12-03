import { Linking } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import {
  buildTelegramDeepLink,
  OFFICIAL_TELEGRAM_URL,
  OFFICIAL_TELEGRAM_USERNAME,
  TELEGRAM_CHANNEL_DEEP_LINK,
  validateTelegramUrl,
} from './telegramUrl';

export { OFFICIAL_TELEGRAM_URL, OFFICIAL_TELEGRAM_USERNAME, TELEGRAM_CHANNEL_DEEP_LINK };

/**
 * Validates whether a given string is a genuine Telegram URL or safe tg:// deep link.
 */
export function isValidTelegramUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('tg://resolve?') || trimmed.startsWith('tg://privatepost?')) {
    return !/\s/.test(trimmed);
  }
  return validateTelegramUrl(trimmed).isValid;
}

/**
 * Converts an HTTPS Telegram URL into a native app deep-link (tg://) if applicable.
 */
export function getTelegramDeepLink(url: string): string | null {
  return buildTelegramDeepLink(url);
}

export interface TelegramOpenResult {
  success: boolean;
  openedUrl: string;
  isSpecificPost: boolean;
  isNativeApp: boolean;
  error?: string;
}

/**
 * Opens a specific validated lesson post when provided; otherwise opens the official channel.
 * Uses React Native's Linking API (native Telegram deep-link or HTTPS URL) with WebBrowser fallback.
 * Note: Telegram links are community post references and are NEVER treated as direct media URLs.
 */
export async function openTelegramPost(postUrl?: string | null): Promise<TelegramOpenResult> {
  const validation = postUrl ? validateTelegramUrl(postUrl) : null;
  if (postUrl && (!validation || !validation.isValid)) {
    return {
      success: false,
      openedUrl: postUrl.trim(),
      isSpecificPost: false,
      isNativeApp: false,
      error: validation?.errorMessage || 'Invalid Telegram link.',
    };
  }

  const targetWebUrl =
    validation && validation.isValid && validation.openableUrl
      ? validation.openableUrl
      : OFFICIAL_TELEGRAM_URL;
  const isSpecificPost = targetWebUrl !== OFFICIAL_TELEGRAM_URL;
  const nativeDeepLink = getTelegramDeepLink(targetWebUrl) || TELEGRAM_CHANNEL_DEEP_LINK;

  // 1. Attempt Native Telegram App Link via React Native Linking API
  try {
    const canOpen = await Linking.canOpenURL(nativeDeepLink);
    if (canOpen) {
      await Linking.openURL(nativeDeepLink);
      return {
        success: true,
        openedUrl: nativeDeepLink,
        isSpecificPost,
        isNativeApp: true,
      };
    }
  } catch {
    // Fall back to HTTPS URL when Telegram app is unavailable
  }

  // 2. Fallback to React Native Linking API for HTTPS URL (works across iOS, Android, and Web)
  try {
    const canOpenWeb = await Linking.canOpenURL(targetWebUrl);
    if (canOpenWeb) {
      await Linking.openURL(targetWebUrl);
      return {
        success: true,
        openedUrl: targetWebUrl,
        isSpecificPost,
        isNativeApp: false,
      };
    }
  } catch {
    // Fall back to Expo WebBrowser on native if Linking.canOpenURL rejects
  }

  // 3. Final fallback to Expo WebBrowser
  try {
    await WebBrowser.openBrowserAsync(targetWebUrl);
    return {
      success: true,
      openedUrl: targetWebUrl,
      isSpecificPost,
      isNativeApp: false,
    };
  } catch (finalErr: any) {
    return {
      success: false,
      openedUrl: targetWebUrl,
      isSpecificPost,
      isNativeApp: false,
      error: finalErr?.message || 'Could not open Telegram link',
    };
  }
}

/**
 * Opens the official Noor Al-Huda Telegram channel.
 */
export async function openOfficialTelegram(): Promise<TelegramOpenResult> {
  return openTelegramPost(OFFICIAL_TELEGRAM_URL);
}
