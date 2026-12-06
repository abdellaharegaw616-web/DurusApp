import { MediaUrlValidationResult, TelegramUrlValidationResult } from '../types/telegramLesson';

export const OFFICIAL_TELEGRAM_URL = 'https://t.me/Abuzarehassenlmam';
export const OFFICIAL_TELEGRAM_USERNAME = 'Abuzarehassenlmam';
export const LIVE_TELEGRAM_URL = 'https://t.me/UstazAbuzarhassenAbutolha';
export const TELEGRAM_CHANNEL_DEEP_LINK = `tg://resolve?domain=${OFFICIAL_TELEGRAM_USERNAME}`;

const ALLOWED_TELEGRAM_HOSTS = new Set([
  't.me',
  'www.t.me',
  'telegram.me',
  'www.telegram.me',
  'telegram.dog',
]);

const TELEGRAM_USERNAME_REGEX = /^[a-zA-Z0-9_]{3,32}$/;
const POSITIVE_INT_REGEX = /^[1-9]\d*$/;

/**
 * Validates an external Telegram URL (channel or specific post link)
 * and produces a canonical normalized key for duplicate detection while
 * keeping the original valid URL intact.
 */
export function validateTelegramUrl(rawUrl?: string | null): TelegramUrlValidationResult {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return {
      isValid: false,
      originalUrl: '',
      isPostUrl: false,
      errorCode: 'empty',
      errorMessage: 'Please enter a Telegram link.',
    };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      isValid: false,
      originalUrl: '',
      isPostUrl: false,
      errorCode: 'empty',
      errorMessage: 'Please enter a Telegram link.',
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      isValid: false,
      originalUrl: trimmed,
      isPostUrl: false,
      errorCode: 'malformed',
      errorMessage: 'Telegram link cannot contain spaces.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      isValid: false,
      originalUrl: trimmed,
      isPostUrl: false,
      errorCode: 'malformed',
      errorMessage: 'Enter a valid Telegram URL starting with https://t.me/...',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      isValid: false,
      originalUrl: trimmed,
      isPostUrl: false,
      errorCode: 'unsupported_protocol',
      errorMessage: 'Telegram URL must start with https:// or http://.',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      isValid: false,
      originalUrl: trimmed,
      isPostUrl: false,
      errorCode: 'malformed',
      errorMessage: 'Malformed Telegram URL.',
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_TELEGRAM_HOSTS.has(hostname)) {
    return {
      isValid: false,
      originalUrl: trimmed,
      isPostUrl: false,
      errorCode: 'not_telegram_domain',
      errorMessage: 'Link must be on t.me or telegram.me.',
    };
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length === 0) {
    return {
      isValid: false,
      originalUrl: trimmed,
      isPostUrl: false,
      errorCode: 'invalid_path',
      errorMessage: 'Include a Telegram channel or post path (for example https://t.me/UstazAbuzarhassenAbutolha/123).',
    };
  }

  // Handle https://t.me/c/<channelId>/<postId>
  if (segments[0] === 'c') {
    if (
      segments.length !== 3 ||
      !POSITIVE_INT_REGEX.test(segments[1]) ||
      !POSITIVE_INT_REGEX.test(segments[2])
    ) {
      return {
        isValid: false,
        originalUrl: trimmed,
        isPostUrl: false,
        errorCode: 'invalid_path',
        errorMessage: 'Private/supergroup Telegram post links must look like https://t.me/c/123456/78.',
      };
    }

    const channelId = segments[1];
    const postId = segments[2];
    return {
      isValid: true,
      originalUrl: trimmed,
      normalizedUrl: `https://t.me/c/${channelId}/${postId}`,
      openableUrl: trimmed,
      deepLink: `tg://privatepost?channel=${channelId}&post=${postId}`,
      channel: `c/${channelId}`,
      postId,
      isPostUrl: true,
    };
  }

  // Handle https://t.me/s/<username>[/<postId>]
  const offset = segments[0] === 's' ? 1 : 0;
  const remaining = segments.slice(offset);

  if (remaining.length === 0 || remaining.length > 2) {
    return {
      isValid: false,
      originalUrl: trimmed,
      isPostUrl: false,
      errorCode: 'invalid_path',
      errorMessage: 'Telegram link path is invalid.',
    };
  }

  const channel = remaining[0];
  if (!TELEGRAM_USERNAME_REGEX.test(channel) || channel.toLowerCase() === 'joinchat') {
    return {
      isValid: false,
      originalUrl: trimmed,
      isPostUrl: false,
      errorCode: 'invalid_path',
      errorMessage: 'Invalid Telegram channel or post path.',
    };
  }

  const postId = remaining[1];
  if (postId !== undefined && !POSITIVE_INT_REGEX.test(postId)) {
    return {
      isValid: false,
      originalUrl: trimmed,
      isPostUrl: false,
      errorCode: 'invalid_path',
      errorMessage: 'Telegram post ID must be a positive number (for example .../123).',
    };
  }

  const normalizedChannel = channel.toLowerCase();
  const normalizedUrl = postId
    ? `https://t.me/${normalizedChannel}/${postId}`
    : `https://t.me/${normalizedChannel}`;

  const deepLink = postId
    ? `tg://resolve?domain=${channel}&post=${postId}`
    : `tg://resolve?domain=${channel}`;

  return {
    isValid: true,
    originalUrl: trimmed,
    normalizedUrl,
    openableUrl: trimmed,
    deepLink,
    channel,
    postId,
    isPostUrl: Boolean(postId),
  };
}

/**
 * Returns true only when the URL is a valid Telegram link belonging to
 * the official channel (https://t.me/UstazAbuzarhassenAbutolha).
 */
export function isOfficialChannelTelegramUrl(rawUrl?: string | null): boolean {
  const result = validateTelegramUrl(rawUrl);
  if (!result.isValid || !result.channel) return false;
  return result.channel.toLowerCase() === OFFICIAL_TELEGRAM_USERNAME.toLowerCase();
}

/**
 * Returns the canonical normalized Telegram URL for duplicate detection, or null if invalid.
 */
export function normalizeTelegramUrl(rawUrl?: string | null): string | null {
  const result = validateTelegramUrl(rawUrl);
  return result.isValid && result.normalizedUrl ? result.normalizedUrl : null;
}

/**
 * Builds a tg:// native app deep-link from a validated Telegram URL.
 */
export function buildTelegramDeepLink(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('tg://resolve') || trimmed.startsWith('tg://privatepost')) {
    return trimmed;
  }
  const validated = validateTelegramUrl(trimmed);
  return validated.isValid && validated.deepLink ? validated.deepLink : null;
}

/**
 * Validates an optional direct HTTPS media download URL (distinct from Telegram post links).
 */
export function validateDownloadMediaUrl(rawUrl?: string | null): MediaUrlValidationResult {
  if (!rawUrl || !rawUrl.trim()) {
    return { isValid: true, cleanUrl: undefined };
  }

  const trimmed = rawUrl.trim();
  if (/\s/.test(trimmed)) {
    return {
      isValid: false,
      errorMessage: 'Download URL cannot contain spaces.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      isValid: false,
      errorMessage: 'Enter a valid direct HTTPS file URL.',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      isValid: false,
      errorMessage: 'Direct media download URLs must use https://.',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      isValid: false,
      errorMessage: 'Download URL must not embed credentials.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (ALLOWED_TELEGRAM_HOSTS.has(host)) {
    return {
      isValid: false,
      errorMessage:
        'Telegram post links open in Telegram and are not direct audio/PDF download files.',
    };
  }

  return {
    isValid: true,
    cleanUrl: trimmed,
  };
}
