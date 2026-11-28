import { Linking, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

export const OFFICIAL_TELEGRAM_URL = 'https://t.me/ya_selefiyochi_mesjid';
export const OFFICIAL_TELEGRAM_USERNAME = 'ya_selefiyochi_mesjid';
export const TELEGRAM_CHANNEL_DEEP_LINK = `tg://resolve?domain=${OFFICIAL_TELEGRAM_USERNAME}`;

/**
 * Validates whether a given string is a genuine Telegram URL.
 */
export function isValidTelegramUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  // Must begin with official Telegram domains or protocol
  return (
    trimmed.startsWith('https://t.me/') ||
    trimmed.startsWith('http://t.me/') ||
    trimmed.startsWith('tg://resolve')
  );
}

/**
 * Converts an HTTPS Telegram URL into a native app deep-link (tg://) if applicable.
 * Supports channel links and individual post links:
 * - https://t.me/ya_selefiyochi_mesjid -> tg://resolve?domain=ya_selefiyochi_mesjid
 * - https://t.me/ya_selefiyochi_mesjid/123 -> tg://resolve?domain=ya_selefiyochi_mesjid&post=123
 */
export function getTelegramDeepLink(url: string): string | null {
  try {
    const clean = url.trim();
    if (clean.startsWith('tg://')) return clean;

    const match = clean.match(/https?:\/\/t\.me\/([a-zA-Z0-9_]+)(?:\/([0-9]+))?/);
    if (!match) return null;

    const domain = match[1];
    const postId = match[2];

    if (postId) {
      return `tg://resolve?domain=${domain}&post=${postId}`;
    }
    return `tg://resolve?domain=${domain}`;
  } catch {
    return null;
  }
}

export interface TelegramOpenResult {
  success: boolean;
  openedUrl: string;
  isSpecificPost: boolean;
  isNativeApp: boolean;
  error?: string;
}

/**
 * Opens a specific verified lesson post when provided; otherwise opens the official channel.
 * Uses native app deep-linking with fallback to external web browser.
 * Note: Telegram links are community communication references and are NEVER treated as direct media URLs.
 */
export async function openTelegramPost(postUrl?: string | null): Promise<TelegramOpenResult> {
  const targetWebUrl = (postUrl && isValidTelegramUrl(postUrl)) ? postUrl.trim() : OFFICIAL_TELEGRAM_URL;
  const isSpecificPost = targetWebUrl !== OFFICIAL_TELEGRAM_URL;
  const nativeDeepLink = getTelegramDeepLink(targetWebUrl) || TELEGRAM_CHANNEL_DEEP_LINK;

  // 1. Attempt Native Telegram App Link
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
    // If canOpenURL throws or app is absent, fall back smoothly
  }

  // 2. Fallback to Web Browser
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        window.open(targetWebUrl, '_blank');
      }
    } else {
      await WebBrowser.openBrowserAsync(targetWebUrl);
    }
    return {
      success: true,
      openedUrl: targetWebUrl,
      isSpecificPost,
      isNativeApp: false,
    };
  } catch (err: any) {
    // 3. Fallback to OS system browser
    try {
      await Linking.openURL(targetWebUrl);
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
}

/**
 * Opens the official Noor Al-Huda Telegram channel.
 */
export async function openOfficialTelegram(): Promise<void> {
  await openTelegramPost(OFFICIAL_TELEGRAM_URL);
}
