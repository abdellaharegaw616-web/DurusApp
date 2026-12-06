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
import { parseTelegramChannelExport } from './telegramExportParser';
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
    const initialChecked = validateCatalogManifest(initialManifestJson);
    const bundled =
      initialChecked.isValid && initialChecked.manifest
        ? initialChecked.manifest
        : createEmptyManifest();

    const mergeBundledContent = async (existing: LocalCatalogManifest): Promise<LocalCatalogManifest> => {
      const existingSilsilaIds = new Set(existing.silsilas.map((s) => s.id));
      const missingSilsilas = bundled.silsilas.filter((s) => !existingSilsilaIds.has(s.id));

      const existingLessonIds = new Set(existing.lessons.map((l) => l.id));
      const missingLessons = bundled.lessons.filter((l) => !existingLessonIds.has(l.id));

      if (missingSilsilas.length === 0 && missingLessons.length === 0) {
        return existing;
      }

      const merged: LocalCatalogManifest = {
        ...existing,
        officialChannelUrl: bundled.officialChannelUrl,
        silsilas: [...existing.silsilas, ...missingSilsilas],
        lessons: [...existing.lessons, ...missingLessons],
      };

      // Also ensure bundled lessons are present in telegramLessonService storage
      if (missingLessons.length > 0) {
        const currentSaved = await telegramLessonService.loadLessons();
        const savedUrls = new Set(currentSaved.map((l) => l.normalizedUrl));
        for (const entry of missingLessons) {
          if (!savedUrls.has(entry.telegramPostUrl.toLowerCase())) {
            try {
              await telegramLessonService.saveLesson({
                title: entry.title,
                description: entry.description,
                teacherName: entry.teacherName,
                category: entry.category,
                language: entry.language,
                resourceType: entry.contentType,
                telegramUrl: entry.telegramPostUrl,
                silsilaId: entry.silsilaId,
                partNumber: entry.partNumber,
              });
            } catch {
              // Skip if already present or duplicate
            }
          }
        }
      }

      await persistManifestFile(merged);
      return merged;
    };

    // 1. Try local document directory JSON file first
    const file = getManifestFile();
    if (file && file.exists) {
      try {
        const raw = await file.text();
        const checked = validateCatalogManifest(raw);
        if (checked.isValid && checked.manifest) {
          return await mergeBundledContent(checked.manifest);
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
          return await mergeBundledContent(checked.manifest);
        }
      }
    } catch {}

    // 3. Seed from version-controlled JSON manifest
    const initialSaved = await telegramLessonService.loadLessons();
    if (initialSaved.length === 0 && bundled.lessons.length > 0) {
      for (const entry of bundled.lessons) {
        try {
          await telegramLessonService.saveLesson({
            title: entry.title,
            description: entry.description,
            teacherName: entry.teacherName,
            category: entry.category,
            language: entry.language,
            resourceType: entry.contentType,
            telegramUrl: entry.telegramPostUrl,
            silsilaId: entry.silsilaId,
            partNumber: entry.partNumber,
          });
        } catch {
          // Ignore individual duplicates
        }
      }
    }
    await persistManifestFile(bundled);
    return bundled;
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
          id: entry.id,
          telegramUrl: entry.telegramPostUrl,
          title: entry.title,
          teacherName: entry.teacherName,
          attribution: entry.attribution,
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

  /**
   * Imports a Telegram Desktop chat export (`result.json`) into the local
   * `@Abuzarehassenlmam` catalog without overwriting or duplicating existing items.
   */
  async importTelegramChannelExport(rawJson: string): Promise<{
    success: boolean;
    channelName: string;
    importedLessons: number;
    importedSilsilas: number;
    skippedDuplicates: number;
    errors: string[];
  }> {
    const parsed = parseTelegramChannelExport(rawJson);
    const existingLessons = await telegramLessonService.loadLessons();
    const existingUrls = new Set(existingLessons.map((l) => l.normalizedUrl));

    let importedSilsilas = 0;
    let importedLessons = 0;
    let skippedDuplicates = 0;
    const errors: string[] = [];

    for (const s of parsed.silsilas) {
      try {
        await this.upsertSilsila(s);
        importedSilsilas++;
      } catch (err: any) {
        errors.push(err?.message || `Skipped series "${s.titleEn}"`);
      }
    }

    for (const entry of parsed.lessons) {
      const idMatch = entry.telegramUrl.match(/\/(\d+)$/);
      const canonical = idMatch
        ? `https://t.me/abuzarehassenlmam/${idMatch[1]}`
        : entry.telegramUrl.toLowerCase();
      if (existingUrls.has(canonical)) {
        skippedDuplicates++;
        continue;
      }

      try {
        const saved = await telegramLessonService.saveLesson(entry);
        existingUrls.add(saved.normalizedUrl);
        importedLessons++;
      } catch (err: any) {
        errors.push(err?.message || `Skipped "${entry.title}"`);
      }
    }

    const latestLessons = await telegramLessonService.loadLessons();
    await this.syncManifestWithSavedLessons(latestLessons);

    return {
      success: importedLessons > 0 || importedSilsilas > 0 || skippedDuplicates > 0,
      channelName: parsed.channelName,
      importedLessons,
      importedSilsilas,
      skippedDuplicates,
      errors,
    };
  },

  getManifestPathLabel(): string {
    return Platform.OS === 'web'
      ? 'AsyncStorage (@durus_catalog_manifest_v1)'
      : `${Paths.document.uri}${LOCAL_ROOT_DIR}/${MANIFEST_FILENAME}`;
  },
};
