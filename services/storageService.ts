import { File, Directory, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { supabase, isSupabaseConfigured } from './supabase';

// Local storage directory for authorized Durus audio and PDFs
const MEDIA_DIR_NAME = 'durus_media';

function getMediaDirectory(): Directory {
  const dir = new Directory(Paths.document, MEDIA_DIR_NAME);
  if (!dir.exists) {
    try {
      dir.create();
    } catch {
      // Directory creation fallback
    }
  }
  return dir;
}

export interface MediaResolutionResult {
  uri: string;
  isLocal: boolean;
  isSigned: boolean;
  filename: string;
}

export interface DownloadResult {
  success: boolean;
  localUri?: string;
  sizeBytes?: number;
  error?: string;
}

export const storageService = {
  /**
   * Retrieves a handle to a local file in the app documents directory.
   */
  getLocalFile(filename: string): File {
    const dir = getMediaDirectory();
    return new File(dir, filename);
  },

  /**
   * Checks whether a verified copy of the media file exists locally.
   */
  async isDownloaded(filename: string): Promise<{ isDownloaded: boolean; uri?: string; sizeBytes?: number }> {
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
   * Returns a public or signed URL from Supabase Storage.
   */
  async getRemoteUrl(
    storagePath: string,
    bucket = 'lesson-audio',
    useSigned = false
  ): Promise<{ url: string; isSigned: boolean }> {
    if (!isSupabaseConfigured()) {
      // Fallback sample audio for offline/unconfigured preview
      return {
        url: 'https://cdn.islamic-content.org/sample-recitation.mp3',
        isSigned: false,
      };
    }

    try {
      if (useSigned) {
        const { data, error } = await supabase.storage
          .from(bucket)
          .createSignedUrl(storagePath, 3600); // 1 hour validity

        if (!error && data?.signedUrl) {
          return { url: data.signedUrl, isSigned: true };
        }
      }

      // Default to public URL
      const { data } = supabase.storage.from(bucket).getPublicUrl(storagePath);
      return { url: data.publicUrl, isSigned: false };
    } catch {
      return {
        url: 'https://cdn.islamic-content.org/sample-recitation.mp3',
        isSigned: false,
      };
    }
  },

  /**
   * Resolves the playback/reading URL:
   * Prioritizes verified local file if downloaded; otherwise queries Supabase Storage.
   */
  async resolvePlaybackUrl(
    storagePath: string,
    filename: string,
    bucket = 'lesson-audio'
  ): Promise<MediaResolutionResult> {
    // 1. Check local offline file first
    const localCheck = await this.isDownloaded(filename);
    if (localCheck.isDownloaded && localCheck.uri) {
      return {
        uri: localCheck.uri,
        isLocal: true,
        isSigned: false,
        filename,
      };
    }

    // 2. Fetch remote Supabase URL
    const remote = await this.getRemoteUrl(storagePath, bucket);
    return {
      uri: remote.url,
      isLocal: false,
      isSigned: remote.isSigned,
      filename,
    };
  },

  /**
   * Downloads a media file, verifies its integrity (existence + non-zero size),
   * and saves it to the private document directory.
   */
  async downloadAndVerify(
    storagePath: string,
    filename: string,
    bucket: string,
    _onProgress?: (progressRatio: number) => void
  ): Promise<DownloadResult> {
    try {
      // Prevent duplicate downloads
      const existing = await this.isDownloaded(filename);
      if (existing.isDownloaded && existing.uri) {
        return {
          success: true,
          localUri: existing.uri,
          sizeBytes: existing.sizeBytes,
        };
      }

      const remote = await this.getRemoteUrl(storagePath, bucket);
      const targetFile = this.getLocalFile(filename);

      // Download file to destination
      const downloaded = await File.downloadFileAsync(remote.url, targetFile, {
        idempotent: true,
      });

      // Verification: Check existence and non-zero size
      if (!downloaded.exists || !downloaded.size || downloaded.size <= 0) {
        try {
          if (downloaded.exists) downloaded.delete();
        } catch {}
        return {
          success: false,
          error: 'Verification failed: Downloaded file is empty or corrupted.',
        };
      }

      return {
        success: true,
        localUri: downloaded.uri,
        sizeBytes: downloaded.size,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Network failure during media download.',
      };
    }
  },

  /**
   * Removes a downloaded file safely from device storage.
   */
  async removeDownloadedMedia(filename: string): Promise<boolean> {
    try {
      const file = this.getLocalFile(filename);
      if (file.exists) {
        file.delete();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  },

  /**
   * Opens an available PDF file either locally or via native share/preview sheet.
   */
  async openPdf(
    storagePath: string,
    filename: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // 1. Check local file or download to cache
      const localCheck = await this.isDownloaded(filename);
      let targetFile: File;

      if (localCheck.isDownloaded && localCheck.uri) {
        targetFile = this.getLocalFile(filename);
      } else {
        const downloadRes = await this.downloadAndVerify(storagePath, filename, 'lesson-pdfs');
        if (!downloadRes.success || !downloadRes.localUri) {
          return { success: false, error: downloadRes.error || 'Failed to download PDF document' };
        }
        targetFile = this.getLocalFile(filename);
      }

      // 2. Try native file preview if supported
      try {
        const canPreview = await File.canPreview(targetFile);
        if (canPreview) {
          await File.preview(targetFile, { title: filename });
          return { success: true };
        }
      } catch {
        // Fall back to sharing sheet
      }

      // 3. Fallback to OS Sharing / Document Viewer
      const sharingAvailable = await Sharing.isAvailableAsync();
      if (sharingAvailable) {
        await Sharing.shareAsync(targetFile.uri, {
          mimeType: 'application/pdf',
          dialogTitle: filename,
          UTI: 'com.adobe.pdf',
        });
        return { success: true };
      }

      return {
        success: false,
        error: 'No compatible PDF viewer or sharing handler found on this device.',
      };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Error opening PDF document',
      };
    }
  },
};
