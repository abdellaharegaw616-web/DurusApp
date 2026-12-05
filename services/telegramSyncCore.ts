import {
  isOfficialChannelTelegramUrl,
  OFFICIAL_TELEGRAM_URL,
  validateTelegramUrl,
} from '../utils/telegramUrl';

export const SYNC_STATE_STORAGE_KEY = '@durus_telegram_sync_state_v1';

export type TelegramSyncStatus =
  | 'idle'
  | 'synced'
  | 'wifi_paused'
  | 'preview_unavailable'
  | 'auth_required'
  | 'rate_limited'
  | 'network_error'
  | 'offline';

export interface TelegramSyncState {
  officialChannelUrl: string;
  channelTitle: string;
  lastSyncAt: string | null;
  lastSyncedMessageId: number;
  lastSyncStatus: TelegramSyncStatus;
  lastSyncMessage: string;
  discoveredPostCount: number;
}

export const INITIAL_SYNC_STATE: TelegramSyncState = {
  officialChannelUrl: OFFICIAL_TELEGRAM_URL,
  channelTitle: '@UstazAbuzarhassenAbutolha',
  lastSyncAt: null,
  lastSyncedMessageId: 0,
  lastSyncStatus: 'idle',
  lastSyncMessage:
    'Ready to sync via @UstazAbuzarhassenAbutolha Telegram Desktop export (result.json) or verified manifest.',
  discoveredPostCount: 0,
};

export interface TelegramWebCheckResult {
  channelTitle?: string;
  widgetMessageCount: number;
  status: 'has_messages' | 'preview_unavailable' | 'auth_required' | 'rate_limited';
}

/**
 * Inspects Telegram's public preview HTML without fabricating posts.
 */
export function parseTelegramHtmlChannelStatus(
  html: string,
  httpStatus: number
): TelegramWebCheckResult {
  if (httpStatus === 429) {
    return {
      widgetMessageCount: 0,
      status: 'rate_limited',
    };
  }
  if (httpStatus === 401 || httpStatus === 403) {
    return {
      widgetMessageCount: 0,
      status: 'auth_required',
    };
  }

  const titleMatch = html.match(/<meta\s+property=["']og:title["']\s+content=["']([^"']+)["']/i);
  const channelTitle = titleMatch ? titleMatch[1].trim() : undefined;
  const widgetMatches = html.match(/tgme_widget_message_wrap/g) || [];

  return {
    channelTitle,
    widgetMessageCount: widgetMatches.length,
    status: widgetMatches.length > 0 ? 'has_messages' : 'preview_unavailable',
  };
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasMore: boolean;
}

export function paginateSyncItems<T>(
  allItems: T[],
  page: number,
  pageSize = 20
): PaginatedResult<T> {
  const safeSize = Math.max(1, pageSize);
  const totalItems = allItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.max(1, Math.min(page, totalPages));
  const items = allItems.slice(0, safePage * safeSize);
  return {
    items,
    page: safePage,
    pageSize: safeSize,
    totalItems,
    totalPages,
    hasMore: safePage * safeSize < totalItems,
  };
}

export function filterIncrementalOfficialPosts<
  T extends { telegramUrl: string }
>(
  candidates: T[],
  existingNormalizedUrls: Set<string>,
  minMessageId = 0
): {
  accepted: T[];
  highestMessageId: number;
  rejectedCount: number;
  duplicateCount: number;
} {
  const seen = new Set<string>(existingNormalizedUrls);
  const accepted: T[] = [];
  let highestMessageId = minMessageId;
  let rejectedCount = 0;
  let duplicateCount = 0;

  for (const item of candidates) {
    const check = validateTelegramUrl(item.telegramUrl);
    if (!check.isValid || !check.normalizedUrl || !isOfficialChannelTelegramUrl(item.telegramUrl)) {
      rejectedCount++;
      continue;
    }
    if (seen.has(check.normalizedUrl)) {
      duplicateCount++;
      continue;
    }

    const msgId = check.postId ? parseInt(check.postId, 10) : 0;
    if (!Number.isNaN(msgId) && msgId > highestMessageId) {
      highestMessageId = msgId;
    }

    seen.add(check.normalizedUrl);
    accepted.push(item);
  }

  return {
    accepted,
    highestMessageId,
    rejectedCount,
    duplicateCount,
  };
}
