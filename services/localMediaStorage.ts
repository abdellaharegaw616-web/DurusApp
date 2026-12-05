import { Directory, File, FileMode, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { validateMediaBinarySignature } from './downloadQueueCore';
import { isSafeRelativeLocalPath } from './localManifestCore';

export const LOCAL_ROOT_DIR = 'durus_local';
export const MEDIA_SUBDIR = 'media';

export interface RelativeFileVerification {
  exists: boolean;
  relativePath?: string;
  uri?: string;
  sizeBytes?: number;
}

export interface PickAndCopyResult {
  canceled: boolean;
  success: boolean;
  relativePath?: string;
  localUri?: string;
  sizeBytes?: number;
  originalName?: string;
  error?: string;
}

function getLocalRootDir(): Directory {
  const root = new Directory(Paths.document, LOCAL_ROOT_DIR);
  if (!root.exists) {
    root.create({ intermediates: true, idempotent: true });
  }
  return root;
}

function getMediaSubdir(kind: 'audio' | 'pdf' | 'book' | 'other'): Directory {
  const folderName =
    kind === 'audio' ? 'audio' : kind === 'book' ? 'books' : kind === 'pdf' ? 'pdfs' : 'other';
  const dir = new Directory(getLocalRootDir(), MEDIA_SUBDIR, folderName);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

function sanitizeExtension(name: string, fallbackKind: 'audio' | 'pdf' | 'book' | 'other'): string {
  const match = name.match(/\.([a-zA-Z0-9]{2,6})$/);
  if (match) return `.${match[1].toLowerCase()}`;
  if (fallbackKind === 'audio') return '.mp3';
  if (fallbackKind === 'pdf' || fallbackKind === 'book') return '.pdf';
  return '.bin';
}

function sumDirectoryBytes(dir: Directory): number {
  if (!dir.exists) return 0;
  let total = 0;
  try {
    for (const entry of dir.list()) {
      if (entry instanceof Directory) {
        total += sumDirectoryBytes(entry);
      } else if (entry instanceof File && typeof entry.size === 'number') {
        total += entry.size;
      }
    }
  } catch {
    // Ignore unreadable directory entries
  }
  return total;
}

export const localMediaStorage = {
  getRootDirectory(): Directory {
    return getLocalRootDir();
  },

  getAvailableDiskSpaceBytes(): number | null {
    if (Platform.OS === 'web') return null;
    try {
      return typeof Paths.availableDiskSpace === 'number'
        ? Paths.availableDiskSpace
        : null;
    } catch {
      return null;
    }
  },

  resolveRelativeFile(relativePath: string): File | null {
    if (Platform.OS === 'web' || !isSafeRelativeLocalPath(relativePath)) {
      return null;
    }
    const parts = relativePath.trim().split(/[\\/]/).filter(Boolean);
    return new File(getLocalRootDir(), ...parts);
  },

  async verifyRelativeFile(relativePath?: string | null): Promise<RelativeFileVerification> {
    if (!relativePath || Platform.OS === 'web') {
      return { exists: false };
    }
    const file = this.resolveRelativeFile(relativePath);
    if (!file) return { exists: false };

    try {
      if (file.exists && typeof file.size === 'number' && file.size > 0) {
        return {
          exists: true,
          relativePath: relativePath.trim(),
          uri: file.uri,
          sizeBytes: file.size,
        };
      }
      return { exists: false };
    } catch {
      return { exists: false };
    }
  },

  async pickAndCopyAuthorizedFile(
    kind: 'audio' | 'pdf' | 'book' | 'other',
    lessonId: string
  ): Promise<PickAndCopyResult> {
    if (Platform.OS === 'web') {
      return {
        canceled: false,
        success: false,
        error: 'Local file import is supported on Android and iOS devices.',
      };
    }

    try {
      const mimeTypes =
        kind === 'audio'
          ? ['audio/*']
          : kind === 'pdf' || kind === 'book'
          ? ['application/pdf']
          : ['*/*'];

      const picked = await File.pickFileAsync({
        multipleFiles: false,
        mimeTypes,
      });

      if (picked.canceled || !picked.result) {
        return { canceled: true, success: false };
      }

      const sourceFile = picked.result;
      const expectedMediaType: 'audio' | 'pdf' | null =
        kind === 'audio' ? 'audio' : kind === 'pdf' || kind === 'book' ? 'pdf' : null;

      if (expectedMediaType) {
        const preCheck = validateMediaBinarySignature({
          expectedMediaType,
          filename: sourceFile.name || '',
          mimeType: sourceFile.type,
        });
        if (!preCheck.valid) {
          return {
            canceled: false,
            success: false,
            error: preCheck.reason || 'Unsupported file format.',
          };
        }
      }

      const safeId = lessonId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const ext = sanitizeExtension(sourceFile.name || '', kind);
      const filename = `${safeId}${ext}`;
      const folderName =
        kind === 'audio' ? 'audio' : kind === 'book' ? 'books' : kind === 'pdf' ? 'pdfs' : 'other';
      const relativePath = `${MEDIA_SUBDIR}/${folderName}/${filename}`;

      const targetDir = getMediaSubdir(kind);
      const destinationFile = new File(targetDir, filename);
      if (destinationFile.exists) {
        try {
          destinationFile.delete();
        } catch {}
      }

      await sourceFile.copy(destinationFile, { overwrite: true });

      if (!destinationFile.exists || !destinationFile.size || destinationFile.size <= 0) {
        try {
          if (destinationFile.exists) destinationFile.delete();
        } catch {}
        return {
          canceled: false,
          success: false,
          error: 'Imported file verification failed: copied file is empty or unreadable.',
        };
      }

      if (expectedMediaType) {
        let headerBytes: Uint8Array | null = null;
        try {
          const handle = destinationFile.open(FileMode.ReadOnly);
          try {
            headerBytes = handle.readBytesSync(16);
          } finally {
            handle.close();
          }
        } catch {
          // Skip magic-byte check if platform handle read is unavailable
        }

        const sigCheck = validateMediaBinarySignature({
          expectedMediaType,
          filename,
          sizeBytes: destinationFile.size,
          headerBytes,
        });
        if (!sigCheck.valid) {
          try {
            if (destinationFile.exists) destinationFile.delete();
          } catch {}
          return {
            canceled: false,
            success: false,
            error: sigCheck.reason || 'Imported file failed content verification.',
          };
        }
      }

      return {
        canceled: false,
        success: true,
        relativePath,
        localUri: destinationFile.uri,
        sizeBytes: destinationFile.size,
        originalName: sourceFile.name,
      };
    } catch (err: any) {
      return {
        canceled: false,
        success: false,
        error: err?.message || 'Failed to pick or copy the local file.',
      };
    }
  },

  async deleteRelativeFile(relativePath?: string | null): Promise<boolean> {
    if (!relativePath || Platform.OS === 'web') return false;
    const file = this.resolveRelativeFile(relativePath);
    if (!file) return false;
    try {
      if (file.exists) {
        file.delete();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  },

  async openLocalPdf(
    relativePath: string,
    title: string
  ): Promise<{ success: boolean; error?: string }> {
    const verified = await this.verifyRelativeFile(relativePath);
    if (!verified.exists || !verified.uri) {
      return {
        success: false,
        error: 'Downloaded PDF file is missing from persistent local storage.',
      };
    }

    const file = this.resolveRelativeFile(relativePath);
    if (!file) {
      return { success: false, error: 'Invalid PDF relative path.' };
    }

    try {
      try {
        const canPreview = await file.canPreview({ mimeType: 'application/pdf' });
        if (canPreview) {
          await file.preview({ title, mimeType: 'application/pdf' });
          return { success: true };
        }
      } catch {
        // Fall back to system sharing / viewer sheet
      }

      const sharingAvailable = await Sharing.isAvailableAsync();
      if (sharingAvailable) {
        await Sharing.shareAsync(file.uri, {
          mimeType: 'application/pdf',
          dialogTitle: title,
          UTI: 'com.adobe.pdf',
        });
        return { success: true };
      }

      return {
        success: false,
        error: 'No PDF viewer application is installed on this device.',
      };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Unable to open PDF file.',
      };
    }
  },

  async pickJsonFileText(): Promise<{
    canceled: boolean;
    success: boolean;
    text?: string;
    fileName?: string;
    error?: string;
  }> {
    if (Platform.OS === 'web') {
      return {
        canceled: false,
        success: false,
        error: 'File picker import is supported on Android and iOS devices.',
      };
    }
    try {
      const picked = await File.pickFileAsync({
        multipleFiles: false,
        mimeTypes: ['application/json', 'text/plain', '*/*'],
      });
      if (picked.canceled || !picked.result) {
        return { canceled: true, success: false };
      }
      const text = await picked.result.text();
      return {
        canceled: false,
        success: true,
        text,
        fileName: picked.result.name,
      };
    } catch (err: any) {
      return {
        canceled: false,
        success: false,
        error: err?.message || 'Could not read selected JSON file.',
      };
    }
  },

  getTotalLocalMediaBytes(): number {
    if (Platform.OS === 'web') return 0;
    let total = sumDirectoryBytes(new Directory(getLocalRootDir(), MEDIA_SUBDIR));
    // Preserve & count any legacy folders from earlier app versions without deleting them
    total += sumDirectoryBytes(new Directory(Paths.document, 'telegram_lessons_media'));
    total += sumDirectoryBytes(new Directory(Paths.document, 'durus_media'));
    return total;
  },
};
