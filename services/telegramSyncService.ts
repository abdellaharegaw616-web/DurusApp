import AsyncStorage from '@react-native-async-storage/async-storage';
import { OFFICIAL_TELEGRAM_URL, validateDownloadMediaUrl } from '@/utils/telegramUrl';
import { SavedTelegramLesson } from '@/types/telegramLesson';
import { canStartDownloadOnNetwork } from './downloadQueueCore';
import { downloadQueueService } from './downloadQueueService';
import { localManifestService } from './localManifestService';
import { localMediaStorage } from './localMediaStorage';
import { preferencesService } from './preferencesService';
import { telegramLessonService } from './telegramLessonService';
import { telegramMediaService } from './telegramMediaService';
import {
  INITIAL_SYNC_STATE,
  parseTelegramHtmlChannelStatus,
  SYNC_STATE_STORAGE_KEY,
  TelegramSyncState,
} from './telegramSyncCore';

export interface BatchDownloadSummary {
  queuedCount: number;
  skippedNoUrlCount: number;
  alreadyDownloadedCount: number;
  pausedForWifiCount: number;
  errors: string[];
}

async function persistSyncState(state: TelegramSyncState): Promise<TelegramSyncState> {
  await AsyncStorage.setItem(SYNC_STATE_STORAGE_KEY, JSON.stringify(state));
  return state;
}

export const telegramSyncService = {
  async loadSyncState(): Promise<TelegramSyncState> {
    try {
      const raw = await AsyncStorage.getItem(SYNC_STATE_STORAGE_KEY);
      if (!raw) return { ...INITIAL_SYNC_STATE };
      const parsed = JSON.parse(raw);
      return {
        ...INITIAL_SYNC_STATE,
        ...parsed,
        officialChannelUrl: OFFICIAL_TELEGRAM_URL,
      };
    } catch {
      return { ...INITIAL_SYNC_STATE };
    }
  },

  async syncOfficialChannel(network: {
    isOnline: boolean;
    isWifi: boolean;
  }): Promise<TelegramSyncState> {
    const prev = await this.loadSyncState();
    const lessons = await telegramLessonService.reconcileMissingDownloads((l) =>
      telegramMediaService.hasVerifiedLessonFile(l)
    );
    await localManifestService.syncManifestWithSavedLessons(lessons);

    const prefs = await preferencesService.getPreferences();
    if (!network.isOnline) {
      return persistSyncState({
        ...prev,
        lastSyncStatus: 'offline',
        lastSyncMessage:
          'Device is offline. Downloaded audio and PDFs remain available locally.',
        discoveredPostCount: lessons.length,
      });
    }

    const netGate = canStartDownloadOnNetwork({
      isOnline: network.isOnline,
      isWifi: network.isWifi,
      wifiOnly: prefs.wifiOnly,
    });

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const response = await fetch('https://t.me/s/UstazAbuzarhassenAbutolha', {
        method: 'GET',
        headers: { Accept: 'text/html' },
        signal: controller.signal,
      });
      clearTimeout(timer);

      const html = await response.text();
      const check = parseTelegramHtmlChannelStatus(html, response.status);
      const channelTitle = check.channelTitle || prev.channelTitle;

      if (check.status === 'rate_limited') {
        return persistSyncState({
          ...prev,
          channelTitle,
          lastSyncAt: new Date().toISOString(),
          lastSyncStatus: 'rate_limited',
          lastSyncMessage:
            'Telegram rate-limited web checks (HTTP 429). Try again later or import a local result.json export.',
          discoveredPostCount: lessons.length,
        });
      }

      if (check.status === 'auth_required') {
        return persistSyncState({
          ...prev,
          channelTitle,
          lastSyncAt: new Date().toISOString(),
          lastSyncStatus: 'auth_required',
          lastSyncMessage:
            'Telegram channel authorization is required. Import your Telegram Desktop result.json export instead.',
          discoveredPostCount: lessons.length,
        });
      }

      return persistSyncState({
        ...prev,
        channelTitle,
        lastSyncAt: new Date().toISOString(),
        lastSyncStatus: !netGate.allowed ? 'wifi_paused' : check.status === 'has_messages' ? 'synced' : 'preview_unavailable',
        lastSyncMessage: !netGate.allowed
          ? 'Channel verified online; media downloads are paused until Wi-Fi connects (Wi-Fi-only enabled).'
          : check.status === 'has_messages'
          ? 'Official channel reached.'
          : 'Channel verified (@UstazAbuzarhassenAbutolha). Public Telegram web preview does not list message archives, and direct MTProto sync requires native crypto shims not bundled in Expo Go. Use "Import Telegram Export (result.json)" or Path A file import.',
        discoveredPostCount: lessons.length,
      });
    } catch (err: any) {
      return persistSyncState({
        ...prev,
        lastSyncAt: new Date().toISOString(),
        lastSyncStatus: 'network_error',
        lastSyncMessage:
          err?.message || 'Network check failed while reaching @UstazAbuzarhassenAbutolha.',
        discoveredPostCount: lessons.length,
      });
    }
  },

  async importTelegramExportFile(): Promise<{
    canceled: boolean;
    importedLessons: number;
    importedSilsilas: number;
    skippedDuplicates: number;
    channelName?: string;
    error?: string;
  }> {
    const picked = await localMediaStorage.pickJsonFileText();
    if (picked.canceled) {
      return {
        canceled: true,
        importedLessons: 0,
        importedSilsilas: 0,
        skippedDuplicates: 0,
      };
    }
    if (!picked.success || !picked.text) {
      return {
        canceled: false,
        importedLessons: 0,
        importedSilsilas: 0,
        skippedDuplicates: 0,
        error: picked.error || 'Could not read selected file.',
      };
    }

    try {
      const res = await localManifestService.importTelegramChannelExport(picked.text);
      const lessons = await telegramLessonService.loadLessons();
      let maxPostId = 0;
      for (const l of lessons) {
        const m = l.normalizedUrl.match(/\/(\d+)$/);
        if (m) {
          const n = parseInt(m[1], 10);
          if (!Number.isNaN(n) && n > maxPostId) maxPostId = n;
        }
      }

      const prev = await this.loadSyncState();
      await persistSyncState({
        ...prev,
        channelTitle: res.channelName || prev.channelTitle,
        lastSyncAt: new Date().toISOString(),
        lastSyncedMessageId: Math.max(prev.lastSyncedMessageId, maxPostId),
        lastSyncStatus: 'synced',
        lastSyncMessage: `Imported ${res.importedSilsilas} series and ${res.importedLessons} posts from @UstazAbuzarhassenAbutolha (${res.skippedDuplicates} duplicates skipped).`,
        discoveredPostCount: lessons.length,
      });

      return {
        canceled: false,
        importedLessons: res.importedLessons,
        importedSilsilas: res.importedSilsilas,
        skippedDuplicates: res.skippedDuplicates,
        channelName: res.channelName,
      };
    } catch (err: any) {
      return {
        canceled: false,
        importedLessons: 0,
        importedSilsilas: 0,
        skippedDuplicates: 0,
        error: err?.message || 'Failed to parse Telegram export JSON.',
      };
    }
  },

  async importAuthorizedManifestUrl(rawUrl: string): Promise<{
    success: boolean;
    importedCount: number;
    errors: string[];
  }> {
    const urlCheck = validateDownloadMediaUrl(rawUrl);
    if (!urlCheck.isValid || !urlCheck.cleanUrl) {
      return {
        success: false,
        importedCount: 0,
        errors: [urlCheck.errorMessage || 'A valid HTTPS manifest URL is required.'],
      };
    }

    try {
      const res = await fetch(urlCheck.cleanUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        return {
          success: false,
          importedCount: 0,
          errors: [`Remote manifest returned HTTP ${res.status}.`],
        };
      }
      const text = await res.text();
      const imported = await localManifestService.importManifestJson(text);
      if (imported.success) {
        const lessons = await telegramLessonService.loadLessons();
        const prev = await this.loadSyncState();
        await persistSyncState({
          ...prev,
          lastSyncAt: new Date().toISOString(),
          lastSyncStatus: 'synced',
          lastSyncMessage: `Manifest sync added ${imported.importedCount} item(s).`,
          discoveredPostCount: lessons.length,
        });
      }
      return imported;
    } catch (err: any) {
      return {
        success: false,
        importedCount: 0,
        errors: [err?.message || 'Could not fetch remote manifest.'],
      };
    }
  },

  async downloadBatch(items: SavedTelegramLesson[]): Promise<BatchDownloadSummary> {
    let queuedCount = 0;
    let skippedNoUrlCount = 0;
    let alreadyDownloadedCount = 0;
    let pausedForWifiCount = 0;
    const errors: string[] = [];

    for (const item of items) {
      if (item.downloadStatus === 'downloaded') {
        alreadyDownloadedCount++;
        continue;
      }
      if (!item.mediaUrl) {
        skippedNoUrlCount++;
        continue;
      }

      const isPdf = item.resourceType === 'pdf' || item.resourceType === 'book';
      const ext = isPdf ? '.pdf' : '.mp3';
      const res = await downloadQueueService.enqueueDownload({
        itemType: item.resourceType === 'book' ? 'book' : isPdf ? 'pdf' : 'audio',
        itemId: item.id,
        bookId: item.silsilaId,
        title: item.title,
        author: item.teacherName,
        mediaType: isPdf ? 'pdf' : 'audio',
        sourceUrl: item.mediaUrl,
        filename: `${item.id}${ext}`,
        expectedBytes: item.fileSizeBytes,
      });

      if (res.queued) {
        queuedCount++;
        if (res.job?.status === 'paused') {
          pausedForWifiCount++;
        }
      } else if (res.error) {
        errors.push(`${item.title}: ${res.error}`);
      }
    }

    return {
      queuedCount,
      skippedNoUrlCount,
      alreadyDownloadedCount,
      pausedForWifiCount,
      errors,
    };
  },
};
