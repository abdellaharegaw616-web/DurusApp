import { File, Directory, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { localMediaStorage } from './localMediaStorage';
import { telegramLessonService } from './telegramLessonService';

const LEGACY_MEDIA_DIR_NAME = 'durus_media';

function getLegacyMediaDirectory(): Directory {
  const dir = new Directory(Paths.document, LEGACY_MEDIA_DIR_NAME);
  if (!dir.exists && Platform.OS !== 'web') {
    try {
      dir.create({ intermediates: true, idempotent: true });
    } catch {}
  }
  return dir;
}

export interface MediaResolutionResult {
  uri: string;
  isLocal: boolean;
  filename: string;
  error?: string;
}

export const storageService = {
  getLocalFile(filename: string): File {
    return new File(getLegacyMediaDirectory(), filename);
  },

  async isDownloaded(
    filename: string,
    relativePath?: string | null
  ): Promise<{ isDownloaded: boolean; uri?: string; sizeBytes?: number }> {
    if (Platform.OS === 'web') return { isDownloaded: false };

    if (relativePath) {
      const relCheck = await localMediaStorage.verifyRelativeFile(relativePath);
      if (relCheck.exists) {
        return {
          isDownloaded: true,
          uri: relCheck.uri,
          sizeBytes: relCheck.sizeBytes,
        };
      }
    }

    try {
      const file = this.getLocalFile(filename);
      if (file.exists && typeof file.size === 'number' && file.size > 0) {
        return {
          isDownloaded: true,
          uri: file.uri,
          sizeBytes: file.size,
        };
      }
      return { isDownloaded: false };
    } catch {
      return { isDownloaded: false };
    }
  },

  /**
   * Resolves local verified audio URI strictly from local persistent storage
   * (no remote Supabase or dummy placeholder URL fallback).
   */
  async resolveLocalPlaybackUrl(
    lessonId: string,
    relativeAudioPath?: string | null
  ): Promise<MediaResolutionResult> {
    if (relativeAudioPath) {
      const relCheck = await localMediaStorage.verifyRelativeFile(relativeAudioPath);
      if (relCheck.exists && relCheck.uri) {
        return {
          uri: relCheck.uri,
          isLocal: true,
          filename: relativeAudioPath,
        };
      }
    }

    const tg = await telegramLessonService.getLessonById(lessonId);
    if (tg?.localAudioRelativePath) {
      const tgCheck = await localMediaStorage.verifyRelativeFile(tg.localAudioRelativePath);
      if (tgCheck.exists && tgCheck.uri) {
        return {
          uri: tgCheck.uri,
          isLocal: true,
          filename: tg.localAudioRelativePath,
        };
      }
    }

    const legacyFilename = `${lessonId}.mp3`;
    const legacyCheck = await this.isDownloaded(legacyFilename);
    if (legacyCheck.isDownloaded && legacyCheck.uri) {
      return {
        uri: legacyCheck.uri,
        isLocal: true,
        filename: legacyFilename,
      };
    }

    return {
      uri: '',
      isLocal: false,
      filename: legacyFilename,
      error: 'Not downloaded: import or download the audio file locally first.',
    };
  },

  async removeDownloadedMedia(
    filename: string,
    relativePath?: string | null
  ): Promise<boolean> {
    let removed = false;
    if (relativePath) {
      removed = await localMediaStorage.deleteRelativeFile(relativePath);
    }
    try {
      const file = this.getLocalFile(filename);
      if (file.exists) {
        file.delete();
        removed = true;
      }
    } catch {}
    return removed;
  },

  async openLocalPdfFile(
    relativePath?: string | null,
    legacyFilename?: string,
    title = 'Kitab PDF'
  ): Promise<{ success: boolean; error?: string }> {
    if (relativePath) {
      return localMediaStorage.openLocalPdf(relativePath, title);
    }
    if (legacyFilename && Platform.OS !== 'web') {
      const file = this.getLocalFile(legacyFilename);
      if (file.exists && typeof file.size === 'number' && file.size > 0) {
        try {
          if (await file.canPreview({ mimeType: 'application/pdf' })) {
            await file.preview({ title, mimeType: 'application/pdf' });
            return { success: true };
          }
          if (await Sharing.isAvailableAsync()) {
            await Sharing.shareAsync(file.uri, {
              mimeType: 'application/pdf',
              dialogTitle: title,
              UTI: 'com.adobe.pdf',
            });
            return { success: true };
          }
        } catch (err: any) {
          return { success: false, error: err?.message || 'Unable to open PDF.' };
        }
      }
    }
    return {
      success: false,
      error: 'Not downloaded: PDF file is missing or has not been imported locally.',
    };
  },
};
