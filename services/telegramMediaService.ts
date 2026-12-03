import { Directory, DownloadTask, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { SavedTelegramLesson, TelegramLessonResourceType } from '@/types/telegramLesson';
import { validateDownloadMediaUrl } from '@/utils/telegramUrl';
import { localMediaStorage } from './localMediaStorage';

const LEGACY_TELEGRAM_MEDIA_DIR = 'telegram_lessons_media';
const MIN_FREE_SPACE_BYTES = 20 * 1024 * 1024;

const activeTasks = new Map<string, DownloadTask>();

function getLegacyMediaDirectory(): Directory {
  const dir = new Directory(Paths.document, LEGACY_TELEGRAM_MEDIA_DIR);
  if (!dir.exists && Platform.OS !== 'web') {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

export function buildRelativeMediaPath(
  lessonId: string,
  resourceType: TelegramLessonResourceType,
  mediaUrl?: string
): { relativePath: string; filename: string } {
  const safeId = lessonId.replace(/[^a-zA-Z0-9_-]/g, '_');
  if (resourceType === 'pdf') {
    const filename = `${safeId}.pdf`;
    return { relativePath: `media/pdfs/${filename}`, filename };
  }
  if (resourceType === 'book') {
    const filename = `${safeId}.pdf`;
    return { relativePath: `media/books/${filename}`, filename };
  }
  if (resourceType === 'audio') {
    const filename = `${safeId}.mp3`;
    return { relativePath: `media/audio/${filename}`, filename };
  }

  let ext = 'bin';
  if (mediaUrl) {
    try {
      const pathname = new URL(mediaUrl).pathname;
      const extMatch = pathname.match(/\.([a-zA-Z0-9]{2,5})$/);
      if (extMatch) ext = extMatch[1].toLowerCase();
    } catch {}
  }
  const filename = `${safeId}.${ext}`;
  return { relativePath: `media/other/${filename}`, filename };
}

export interface LocalFileCheckResult {
  exists: boolean;
  uri?: string;
  relativePath?: string;
  sizeBytes?: number;
}

export interface TelegramDownloadResult {
  success: boolean;
  localUri?: string;
  relativePath?: string;
  filename?: string;
  sizeBytes?: number;
  error?: string;
}

export const telegramMediaService = {
  getAvailableDiskSpaceBytes(): number | null {
    return localMediaStorage.getAvailableDiskSpaceBytes();
  },

  async verifyLessonMedia(lesson: SavedTelegramLesson): Promise<LocalFileCheckResult> {
    if (Platform.OS === 'web') return { exists: false };

    const relPath = lesson.localAudioRelativePath || lesson.localPdfRelativePath;
    if (relPath) {
      const relCheck = await localMediaStorage.verifyRelativeFile(relPath);
      if (relCheck.exists) {
        return {
          exists: true,
          uri: relCheck.uri,
          relativePath: relCheck.relativePath,
          sizeBytes: relCheck.sizeBytes,
        };
      }
    }

    if (lesson.localFilename) {
      return this.verifyLegacyFile(lesson.localFilename);
    }

    return { exists: false };
  },

  async verifyLegacyFile(filename?: string): Promise<LocalFileCheckResult> {
    if (!filename || Platform.OS === 'web') return { exists: false };
    try {
      const file = new File(getLegacyMediaDirectory(), filename);
      if (file.exists && typeof file.size === 'number' && file.size > 0) {
        return { exists: true, uri: file.uri, sizeBytes: file.size };
      }
      return { exists: false };
    } catch {
      return { exists: false };
    }
  },

  async hasVerifiedLessonFile(lesson: SavedTelegramLesson): Promise<boolean> {
    if (lesson.downloadStatus !== 'downloaded') return false;
    const res = await this.verifyLessonMedia(lesson);
    return res.exists;
  },

  async downloadLessonFile(
    lesson: SavedTelegramLesson,
    onProgress?: (ratio: number, bytesWritten: number, totalBytes: number) => void
  ): Promise<TelegramDownloadResult> {
    if (Platform.OS === 'web') {
      return {
        success: false,
        error: 'Offline file downloads are supported on Android and iOS devices.',
      };
    }

    const urlValidation = validateDownloadMediaUrl(lesson.mediaUrl);
    if (!urlValidation.isValid || !urlValidation.cleanUrl) {
      return {
        success: false,
        error:
          urlValidation.errorMessage ||
          'Provide a direct HTTPS audio or PDF URL, or import a local file from your device.',
      };
    }

    const availableBytes = this.getAvailableDiskSpaceBytes();
    if (availableBytes !== null && availableBytes < MIN_FREE_SPACE_BYTES) {
      return {
        success: false,
        error: 'Insufficient device storage space available for download.',
      };
    }

    const { relativePath, filename } = buildRelativeMediaPath(
      lesson.id,
      lesson.resourceType,
      urlValidation.cleanUrl
    );
    const existing = await localMediaStorage.verifyRelativeFile(relativePath);
    if (existing.exists && existing.uri) {
      return {
        success: true,
        localUri: existing.uri,
        relativePath,
        filename,
        sizeBytes: existing.sizeBytes,
      };
    }

    const destinationFile = localMediaStorage.resolveRelativeFile(relativePath);
    if (!destinationFile) {
      return { success: false, error: 'Invalid local destination path.' };
    }

    try {
      const parent = destinationFile.parentDirectory;
      if (!parent.exists) {
        parent.create({ intermediates: true, idempotent: true });
      }
      if (destinationFile.exists) {
        try {
          destinationFile.delete();
        } catch {}
      }

      const task = new DownloadTask(urlValidation.cleanUrl, destinationFile, {
        onProgress: ({ bytesWritten, totalBytes }) => {
          if (
            totalBytes > 0 &&
            availableBytes !== null &&
            totalBytes + MIN_FREE_SPACE_BYTES > availableBytes
          ) {
            task.cancel();
            return;
          }
          const ratio =
            totalBytes > 0 ? Math.min(1, Math.max(0, bytesWritten / totalBytes)) : 0;
          onProgress?.(ratio, bytesWritten, totalBytes);
        },
      });

      activeTasks.set(lesson.id, task);
      const downloaded = await task.downloadAsync();
      activeTasks.delete(lesson.id);

      if (!downloaded || !downloaded.exists || !downloaded.size || downloaded.size <= 0) {
        if (destinationFile.exists) {
          try {
            destinationFile.delete();
          } catch {}
        }
        return {
          success: false,
          error: 'Downloaded file was empty or incomplete.',
        };
      }

      return {
        success: true,
        localUri: downloaded.uri,
        relativePath,
        filename,
        sizeBytes: downloaded.size,
      };
    } catch (err: any) {
      activeTasks.delete(lesson.id);
      if (destinationFile.exists) {
        try {
          destinationFile.delete();
        } catch {}
      }
      return {
        success: false,
        error: err?.message || 'Download failed. Check your connection and try again.',
      };
    }
  },

  cancelDownload(lessonId: string): void {
    const task = activeTasks.get(lessonId);
    if (task) {
      try {
        task.cancel();
      } catch {}
      activeTasks.delete(lessonId);
    }
  },

  async deleteLessonFile(lesson: SavedTelegramLesson): Promise<boolean> {
    let removed = false;
    if (lesson.localAudioRelativePath) {
      removed = (await localMediaStorage.deleteRelativeFile(lesson.localAudioRelativePath)) || removed;
    }
    if (lesson.localPdfRelativePath) {
      removed = (await localMediaStorage.deleteRelativeFile(lesson.localPdfRelativePath)) || removed;
    }
    if (lesson.localFilename && Platform.OS !== 'web') {
      try {
        const legacy = new File(getLegacyMediaDirectory(), lesson.localFilename);
        if (legacy.exists) {
          legacy.delete();
          removed = true;
        }
      } catch {}
    }
    return removed;
  },

  async openLocalPdf(
    lesson: SavedTelegramLesson
  ): Promise<{ success: boolean; error?: string }> {
    if (lesson.localPdfRelativePath) {
      return localMediaStorage.openLocalPdf(lesson.localPdfRelativePath, lesson.title);
    }

    if (lesson.localFilename && Platform.OS !== 'web') {
      const legacy = new File(getLegacyMediaDirectory(), lesson.localFilename);
      if (legacy.exists && typeof legacy.size === 'number' && legacy.size > 0) {
        try {
          if (await legacy.canPreview({ mimeType: 'application/pdf' })) {
            await legacy.preview({ title: lesson.title, mimeType: 'application/pdf' });
            return { success: true };
          }
        } catch {}
      }
    }

    return {
      success: false,
      error: 'Not downloaded: Kitab PDF file is missing or not imported locally.',
    };
  },
};
