import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import initialManifestJson from '@/constants/telegramCatalogManifest.json';
import { Silsila } from '@/types';
import { SavedTelegramLesson } from '@/types/telegramLesson';
import {
  createEmptyManifest,
  lessonToManifestEntry,
  LocalCatalogManifest,
  validateCatalogManifest,
} from './localManifestCore';
import { LOCAL_ROOT_DIR, localMediaStorage } from './localMediaStorage';
import { telegramLessonService } from './telegramLessonService';

const MANIFEST_FILENAME = 'catalog_manifest.json';
const MANIFEST_BACKUP_KEY = '@durus_catalog_manifest_v1';

function getManifestFile(): File | null {
  if (Platform.OS === 'web') return null;
  const dir = localMediaStorage.getRootDirectory();
  return new File(dir, MANIFEST_FILENAME);
}

async function persistManifestFile(manifest: LocalCatalogManifest): Promise<void> {
  const payload = JSON.stringify(manifest, null, 2);
  await AsyncStorage.setItem(MANIFEST_BACKUP_KEY, payload);
  const file = getManifestFile();
  if (file) {
    try {
      if (!file.exists) {
        file.create({ overwrite: true });
      }
      file.writeSync(payload);
    } catch {
      // AsyncStorage copy preserves manifest if file write fails
    }
  }
}

export const localManifestService = {
  async loadManifest(): Promise<LocalCatalogManifest> {
    // 1. Try local document directory JSON file first
    const file = getManifestFile();
    if (file && file.exists) {
      try {
        const raw = await file.text();
        const checked = validateCatalogManifest(raw);
        if (checked.isValid && checked.manifest) {
          return checked.manifest;
        }
      } catch {
        // Fall through to AsyncStorage / initial bundled manifest
      }
    }

    // 2. Try AsyncStorage backup
    try {
      const backupRaw = await AsyncStorage.getItem(MANIFEST_BACKUP_KEY);
      if (backupRaw) {
        const checked = validateCatalogManifest(backupRaw);
        if (checked.isValid && checked.manifest) {
          return checked.manifest;
        }
      }
    } catch {}

    // 3. Seed from version-controlled JSON manifest
    const initialChecked = validateCatalogManifest(initialManifestJson);
    const seed =
      initialChecked.isValid && initialChecked.manifest
        ? initialChecked.manifest
        : createEmptyManifest();

    await persistManifestFile(seed);
    return seed;
  },

  async syncManifestWithSavedLessons(
    lessons: SavedTelegramLesson[]
  ): Promise<LocalCatalogManifest> {
    const current = await this.loadManifest();
    const updated: LocalCatalogManifest = {
      ...current,
      updatedAt: new Date().toISOString(),
      lessons: lessons.map(lessonToManifestEntry),
    };
    await persistManifestFile(updated);
    return updated;
  },

  async getSilsilas(): Promise<Silsila[]> {
    const manifest = await this.loadManifest();
    return manifest.silsilas;
  },

  async getSilsilaById(id: string): Promise<Silsila | null> {
    const silsilas = await this.getSilsilas();
    return silsilas.find((s) => s.id === id) || null;
  },

  async upsertSilsila(silsila: Silsila): Promise<LocalCatalogManifest> {
    const manifest = await this.loadManifest();
    const nextSilsilas = [
      silsila,
      ...manifest.silsilas.filter((s) => s.id !== silsila.id),
    ];
    const nextManifest: LocalCatalogManifest = {
      ...manifest,
      updatedAt: new Date().toISOString(),
      silsilas: nextSilsilas,
    };
    const checked = validateCatalogManifest(nextManifest);
    if (!checked.isValid || !checked.manifest) {
      throw new Error(checked.errors.join(' '));
    }
    await persistManifestFile(checked.manifest);
    return checked.manifest;
  },

  /**
   * Validates and merges an imported JSON manifest without crashing or wiping existing data
   * if the input is malformed or fails channel/path checks.
   */
  async importManifestJson(
    rawJson: string
  ): Promise<{ success: boolean; importedCount: number; errors: string[] }> {
    const validation = validateCatalogManifest(rawJson);
    if (!validation.isValid || !validation.manifest) {
      return {
        success: false,
        importedCount: 0,
        errors: validation.errors,
      };
    }

    const existing = await this.loadManifest();
    const existingLessons = await telegramLessonService.loadLessons();
    let importedCount = 0;
    const errors: string[] = [];

    for (const s of validation.manifest.silsilas) {
      try {
        await this.upsertSilsila(s);
      } catch (err: any) {
        errors.push(err?.message || `Could not import silsila ${s.id}`);
      }
    }

    for (const entry of validation.manifest.lessons) {
      const alreadyByUrl = existingLessons.some(
        (l) => l.telegramUrl.toLowerCase() === entry.telegramPostUrl.toLowerCase()
      );
      if (alreadyByUrl) continue;

      try {
        const saved = await telegramLessonService.saveLesson({
          telegramUrl: entry.telegramPostUrl,
          title: entry.title,
          teacherName: entry.teacherName,
          category: entry.category,
          language: entry.language,
          description: entry.description,
          resourceType: entry.contentType,
          silsilaId: entry.silsilaId,
          partNumber: entry.partNumber,
          mediaUrl: entry.mediaUrl,
          localAudioRelativePath: entry.localAudioPath,
          localPdfRelativePath: entry.localPdfPath,
          fileSizeBytes: entry.fileSizeBytes,
        });
        if (saved) importedCount++;
      } catch (err: any) {
        errors.push(err?.message || `Skipped "${entry.title}"`);
      }
    }

    const latestLessons = await telegramLessonService.loadLessons();
    await this.syncManifestWithSavedLessons({ ...existing, lessons: latestLessons } as any).catch(
      async () => {
        await this.syncManifestWithSavedLessons(latestLessons);
      }
    );

    return {
      success: errors.length === 0 || importedCount > 0,
      importedCount,
      errors,
    };
  },

  async exportManifestJson(): Promise<string> {
    const latestLessons = await telegramLessonService.loadLessons();
    const synced = await this.syncManifestWithSavedLessons(latestLessons);
    return JSON.stringify(synced, null, 2);
  },

  getManifestPathLabel(): string {
    return Platform.OS === 'web'
      ? 'AsyncStorage (@durus_catalog_manifest_v1)'
      : `${Paths.document.uri}${LOCAL_ROOT_DIR}/${MANIFEST_FILENAME}`;
  },
};
