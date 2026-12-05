import AsyncStorage from '@react-native-async-storage/async-storage';
import { DownloadTask, File, FileMode } from 'expo-file-system';
import { Platform } from 'react-native';
import {
  buildSafeMediaFilename,
  canStartDownloadOnNetwork,
  checkStorageCapacity,
  findDuplicateDownload,
  MAX_CONCURRENT_DOWNLOADS,
  PauseReason,
  QueueJobStatus,
  selectNextQueuedJobs,
  validateDownloadedFileIntegrity,
  validateMediaBinarySignature,
} from './downloadQueueCore';
import { localMediaStorage } from './localMediaStorage';
import { DOWNLOAD_JOBS_KEY } from './localProgressCore';
import { preferencesService } from './preferencesService';
import { telegramLessonService } from './telegramLessonService';
import { validateDownloadMediaUrl } from '@/utils/telegramUrl';

export interface DownloadJobRecord {
  id: string;
  itemType: 'audio' | 'pdf' | 'book' | 'book_chapter';
  itemId: string;
  bookId?: string;
  title: string;
  author?: string;
  mediaType: 'audio' | 'pdf';
  sourceUrl: string;
  relativePath: string;
  filename: string;
  totalBytes: number;
  downloadedBytes: number;
  status: QueueJobStatus;
  pausedReason?: PauseReason;
  pauseStateJson?: string;
  errorMessage?: string;
  updatedAt: string;
}

const activeTasks = new Map<string, DownloadTask>();
const listeners = new Set<(jobs: DownloadJobRecord[]) => void>();
let jobsCache: DownloadJobRecord[] = [];
let initialized = false;
let currentNetworkState: { isOnline: boolean; isWifi: boolean } = {
  isOnline: true,
  isWifi: false,
};
let wifiOnlyPreference = true;

async function persistJobs(jobs: DownloadJobRecord[]): Promise<void> {
  jobsCache = jobs;
  await AsyncStorage.setItem(DOWNLOAD_JOBS_KEY, JSON.stringify(jobs));
  for (const listener of listeners) {
    try {
      listener([...jobs]);
    } catch {}
  }
}

async function ensureInitialized(): Promise<DownloadJobRecord[]> {
  if (initialized) return jobsCache;
  initialized = true;
  try {
    const prefs = await preferencesService.getPreferences();
    wifiOnlyPreference = prefs.wifiOnly;
  } catch {}

  try {
    const raw = await AsyncStorage.getItem(DOWNLOAD_JOBS_KEY);
    if (!raw) {
      jobsCache = [];
      return jobsCache;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      jobsCache = [];
      return jobsCache;
    }
    let changed = false;
    jobsCache = parsed.map((job: DownloadJobRecord) => {
      if (job.status === 'downloading' || job.status === 'queued') {
        changed = true;
        return {
          ...job,
          status: 'interrupted' as const,
          errorMessage: 'Download interrupted when app closed. Tap Resume or reconnect to Wi-Fi.',
          updatedAt: new Date().toISOString(),
        };
      }
      return job;
    });
    if (changed) {
      await AsyncStorage.setItem(DOWNLOAD_JOBS_KEY, JSON.stringify(jobsCache));
    }
  } catch {
    jobsCache = [];
  }
  return jobsCache;
}

async function upsertJob(job: DownloadJobRecord): Promise<void> {
  await ensureInitialized();
  const next = [job, ...jobsCache.filter((j) => j.id !== job.id)];
  await persistJobs(next);
}

async function removeJob(jobId: string): Promise<void> {
  await ensureInitialized();
  const next = jobsCache.filter((j) => j.id !== jobId);
  await persistJobs(next);
}

export interface EnqueueDownloadInput {
  itemType: 'audio' | 'pdf' | 'book' | 'book_chapter';
  itemId: string;
  bookId?: string;
  title: string;
  author?: string;
  mediaType: 'audio' | 'pdf';
  sourceUrl: string;
  filename: string;
  expectedBytes?: number;
}

export const downloadQueueService = {
  async loadJobs(): Promise<DownloadJobRecord[]> {
    return [...(await ensureInitialized())];
  },

  subscribe(listener: (jobs: DownloadJobRecord[]) => void): () => void {
    listeners.add(listener);
    ensureInitialized().then((jobs) => listener([...jobs]));
    return () => {
      listeners.delete(listener);
    };
  },

  getJobs(): DownloadJobRecord[] {
    return [...jobsCache];
  },

  getNetworkPolicyStatus() {
    return {
      ...currentNetworkState,
      wifiOnly: wifiOnlyPreference,
      gate: canStartDownloadOnNetwork({
        ...currentNetworkState,
        wifiOnly: wifiOnlyPreference,
      }),
    };
  },

  async setWifiOnly(enabled: boolean): Promise<void> {
    wifiOnlyPreference = enabled;
    await preferencesService.updatePreferences({ wifiOnly: enabled });
    await this.handleNetworkStateChange(currentNetworkState);
  },

  async handleNetworkStateChange(state: {
    isOnline: boolean;
    isWifi: boolean;
  }): Promise<void> {
    currentNetworkState = state;
    await ensureInitialized();

    const gate = canStartDownloadOnNetwork({
      ...currentNetworkState,
      wifiOnly: wifiOnlyPreference,
    });

    if (!gate.allowed) {
      const downloading = jobsCache.filter((j) => j.status === 'downloading');
      for (const job of downloading) {
        await this.pauseJob(job.id, gate.reason || 'wifi_required', gate.message);
      }
      return;
    }

    // Resume jobs that were paused due to offline / Wi-Fi-only constraints (not user-paused)
    let resumedAny = false;
    const nextJobs = jobsCache.map((job) => {
      if (
        (job.status === 'paused' &&
          (job.pausedReason === 'wifi_required' || job.pausedReason === 'offline')) ||
        (job.status === 'interrupted' && job.pauseStateJson)
      ) {
        resumedAny = true;
        return {
          ...job,
          status: 'queued' as const,
          pausedReason: undefined,
          errorMessage: undefined,
          updatedAt: new Date().toISOString(),
        };
      }
      return job;
    });

    if (resumedAny) {
      await persistJobs(nextJobs);
    }
    this.pumpQueue();
  },

  getAvailableDiskSpaceBytes(): number | null {
    return localMediaStorage.getAvailableDiskSpaceBytes();
  },

  async verifyRelativeFile(relativePath: string) {
    return localMediaStorage.verifyRelativeFile(relativePath);
  },

  async enqueueDownload(
    input: EnqueueDownloadInput
  ): Promise<{ queued: boolean; job?: DownloadJobRecord; error?: string }> {
    if (Platform.OS === 'web') {
      return {
        queued: false,
        error: 'Offline downloads are supported on Android and iOS devices.',
      };
    }

    const urlValidation = validateDownloadMediaUrl(input.sourceUrl);
    if (!urlValidation.isValid || !urlValidation.cleanUrl) {
      return {
        queued: false,
        error:
          urlValidation.errorMessage ||
          'An authorized HTTPS download URL is required.',
      };
    }

    const safeFilename = buildSafeMediaFilename(
      input.itemId,
      input.filename,
      input.mediaType
    );
    const folder =
      input.mediaType === 'audio'
        ? 'audio'
        : input.itemType === 'book'
        ? 'books'
        : 'pdfs';
    const relativePath = `media/${folder}/${safeFilename}`;

    const jobs = await ensureInitialized();
    const duplicate = findDuplicateDownload(jobs, input.itemId, safeFilename);
    if (duplicate) {
      if (duplicate.status === 'completed') {
        const verified = await localMediaStorage.verifyRelativeFile(duplicate.relativePath);
        if (verified.exists) {
          return {
            queued: false,
            job: duplicate,
            error: 'Already downloaded and verified on device.',
          };
        }
        await removeJob(duplicate.id);
      } else {
        return {
          queued: false,
          job: duplicate,
          error: 'Download is already in the queue.',
        };
      }
    }

    const existingOnDisk = await localMediaStorage.verifyRelativeFile(relativePath);
    if (existingOnDisk.exists) {
      const completedJob: DownloadJobRecord = {
        id: `job_${input.itemId}`,
        itemType: input.itemType,
        itemId: input.itemId,
        bookId: input.bookId,
        title: input.title,
        author: input.author,
        mediaType: input.mediaType,
        sourceUrl: urlValidation.cleanUrl,
        relativePath,
        filename: safeFilename,
        totalBytes: existingOnDisk.sizeBytes || input.expectedBytes || 0,
        downloadedBytes: existingOnDisk.sizeBytes || input.expectedBytes || 0,
        status: 'completed',
        updatedAt: new Date().toISOString(),
      };
      await upsertJob(completedJob);
      return { queued: true, job: completedJob };
    }

    const capacity = checkStorageCapacity(
      this.getAvailableDiskSpaceBytes(),
      input.expectedBytes || 0
    );
    if (!capacity.ok) {
      return { queued: false, error: capacity.reason };
    }

    const gate = canStartDownloadOnNetwork({
      ...currentNetworkState,
      wifiOnly: wifiOnlyPreference,
    });

    const job: DownloadJobRecord = {
      id: `job_${input.itemId}`,
      itemType: input.itemType,
      itemId: input.itemId,
      bookId: input.bookId,
      title: input.title,
      author: input.author,
      mediaType: input.mediaType,
      sourceUrl: urlValidation.cleanUrl,
      relativePath,
      filename: safeFilename,
      totalBytes: input.expectedBytes || 0,
      downloadedBytes: 0,
      status: gate.allowed ? 'queued' : 'paused',
      pausedReason: gate.allowed ? undefined : gate.reason,
      errorMessage: gate.allowed ? undefined : gate.message,
      updatedAt: new Date().toISOString(),
    };

    await upsertJob(job);
    if (gate.allowed) {
      this.pumpQueue();
    }
    return { queued: true, job };
  },

  pumpQueue(): void {
    const gate = canStartDownloadOnNetwork({
      ...currentNetworkState,
      wifiOnly: wifiOnlyPreference,
    });
    if (!gate.allowed) {
      return;
    }

    const toStart = selectNextQueuedJobs(jobsCache, MAX_CONCURRENT_DOWNLOADS);
    for (const job of toStart) {
      this._runJob(job, Boolean(job.pauseStateJson)).catch(() => {});
    }
  },

  async _runJob(job: DownloadJobRecord, resumeFromPause = false): Promise<void> {
    if (activeTasks.has(job.id)) return;

    const gate = canStartDownloadOnNetwork({
      ...currentNetworkState,
      wifiOnly: wifiOnlyPreference,
    });
    if (!gate.allowed) {
      await upsertJob({
        ...job,
        status: 'paused',
        pausedReason: gate.reason || 'wifi_required',
        errorMessage: gate.message,
        updatedAt: new Date().toISOString(),
      });
      return;
    }

    const destinationFile = localMediaStorage.resolveRelativeFile(job.relativePath);
    if (!destinationFile) {
      await upsertJob({
        ...job,
        status: 'failed',
        errorMessage: 'Invalid relative destination path.',
        updatedAt: new Date().toISOString(),
      });
      return;
    }

    const parent = destinationFile.parentDirectory;
    if (!parent.exists) {
      parent.create({ intermediates: true, idempotent: true });
    }

    const runningJob: DownloadJobRecord = {
      ...job,
      status: 'downloading',
      pausedReason: undefined,
      errorMessage: undefined,
      updatedAt: new Date().toISOString(),
    };
    await upsertJob(runningJob);

    let lastSavedProgressAt = 0;
    const onProgress = ({
      bytesWritten,
      totalBytes,
    }: {
      bytesWritten: number;
      totalBytes: number;
    }) => {
      const effectiveTotal = totalBytes > 0 ? totalBytes : job.totalBytes;
      const capacity = checkStorageCapacity(
        this.getAvailableDiskSpaceBytes(),
        Math.max(0, effectiveTotal - bytesWritten)
      );
      if (!capacity.ok) {
        activeTasks.get(job.id)?.cancel();
        return;
      }

      const now = Date.now();
      if (
        now - lastSavedProgressAt > 350 ||
        (effectiveTotal > 0 && bytesWritten >= effectiveTotal)
      ) {
        lastSavedProgressAt = now;
        upsertJob({
          ...runningJob,
          totalBytes: effectiveTotal,
          downloadedBytes: bytesWritten,
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
      }
    };

    try {
      let task: DownloadTask;
      if (resumeFromPause && job.pauseStateJson) {
        const pauseState = JSON.parse(job.pauseStateJson);
        task = DownloadTask.fromSavable(pauseState, { onProgress });
        activeTasks.set(job.id, task);
        const result = await task.resumeAsync();
        await this._finalizeTaskResult(runningJob, destinationFile, result);
      } else {
        if (destinationFile.exists) {
          try {
            destinationFile.delete();
          } catch {}
        }
        task = new DownloadTask(job.sourceUrl, destinationFile, { onProgress });
        activeTasks.set(job.id, task);
        const result = await task.downloadAsync();
        await this._finalizeTaskResult(runningJob, destinationFile, result);
      }
    } catch (err: any) {
      activeTasks.delete(job.id);
      const current = jobsCache.find((j) => j.id === job.id);
      if (current?.status === 'cancelled' || current?.status === 'paused') {
        this.pumpQueue();
        return;
      }

      if (destinationFile.exists) {
        try {
          destinationFile.delete();
        } catch {}
      }

      await upsertJob({
        ...runningJob,
        status: 'failed',
        errorMessage: err?.message || 'Download failed or link expired. Tap Retry to try again.',
        updatedAt: new Date().toISOString(),
      });
      this.pumpQueue();
    }
  },

  async _finalizeTaskResult(
    job: DownloadJobRecord,
    destinationFile: File,
    result: File | null
  ): Promise<void> {
    activeTasks.delete(job.id);

    if (!result) {
      this.pumpQueue();
      return;
    }

    const integrity = validateDownloadedFileIntegrity({
      exists: result.exists,
      sizeBytes: result.size ?? undefined,
      expectedBytes: job.totalBytes > 0 ? job.totalBytes : undefined,
      expectedMediaType: job.mediaType,
      filename: job.filename,
    });

    let sigCheck: { valid: boolean; reason?: string } = { valid: true };
    if (integrity.valid) {
      let headerBytes: Uint8Array | null = null;
      try {
        const handle = result.open(FileMode.ReadOnly);
        try {
          headerBytes = handle.readBytesSync(16);
        } finally {
          handle.close();
        }
      } catch {
        // Ignore if file handle inspection is unsupported in current mock/runtime
      }
      sigCheck = validateMediaBinarySignature({
        expectedMediaType: job.mediaType,
        filename: job.filename,
        sizeBytes: result.size ?? undefined,
        headerBytes,
      });
    }

    if (!integrity.valid || !sigCheck.valid) {
      if (destinationFile.exists) {
        try {
          destinationFile.delete();
        } catch {}
      }
      await upsertJob({
        ...job,
        status: 'failed',
        errorMessage:
          sigCheck.reason ||
          integrity.reason ||
          'File integrity verification failed.',
        updatedAt: new Date().toISOString(),
      });
      this.pumpQueue();
      return;
    }

    const verifiedSize = result.size ?? job.totalBytes;

    await upsertJob({
      ...job,
      totalBytes: verifiedSize,
      downloadedBytes: verifiedSize,
      status: 'completed',
      pausedReason: undefined,
      pauseStateJson: undefined,
      errorMessage: undefined,
      updatedAt: new Date().toISOString(),
    });

    await telegramLessonService.updateDownloadState(job.itemId, {
      downloadStatus: 'downloaded',
      downloadProgress: 1,
      localAudioRelativePath: job.mediaType === 'audio' ? job.relativePath : undefined,
      localPdfRelativePath: job.mediaType === 'pdf' ? job.relativePath : undefined,
      localFilename: job.filename,
      fileSizeBytes: verifiedSize,
      downloadError: undefined,
      downloadedAt: new Date().toISOString(),
    });

    this.pumpQueue();
  },

  async pauseJob(
    jobId: string,
    reason: PauseReason = 'user',
    customMessage?: string
  ): Promise<void> {
    const task = activeTasks.get(jobId);
    const job = jobsCache.find((j) => j.id === jobId);
    if (!job) return;

    if (task) {
      try {
        await task.pauseAsync();
        const savable = task.savable();
        await upsertJob({
          ...job,
          status: 'paused',
          pausedReason: reason,
          errorMessage: customMessage,
          pauseStateJson: JSON.stringify(savable),
          updatedAt: new Date().toISOString(),
        });
      } catch {
        await upsertJob({
          ...job,
          status: 'paused',
          pausedReason: reason,
          errorMessage: customMessage,
          updatedAt: new Date().toISOString(),
        });
      }
      activeTasks.delete(jobId);
    } else if (job.status === 'queued') {
      await upsertJob({
        ...job,
        status: 'paused',
        pausedReason: reason,
        errorMessage: customMessage,
        updatedAt: new Date().toISOString(),
      });
    }

    this.pumpQueue();
  },

  async resumeOrRetryJob(jobId: string): Promise<void> {
    const job = jobsCache.find((j) => j.id === jobId);
    if (!job) return;

    const gate = canStartDownloadOnNetwork({
      ...currentNetworkState,
      wifiOnly: wifiOnlyPreference,
    });
    if (!gate.allowed) {
      await upsertJob({
        ...job,
        status: 'paused',
        pausedReason: gate.reason || 'wifi_required',
        errorMessage: gate.message,
        updatedAt: new Date().toISOString(),
      });
      return;
    }

    if (job.status === 'paused' && job.pauseStateJson) {
      await this._runJob(job, true);
      return;
    }

    await upsertJob({
      ...job,
      status: 'queued',
      pausedReason: undefined,
      errorMessage: undefined,
      updatedAt: new Date().toISOString(),
    });
    this.pumpQueue();
  },

  async retryAllFailed(): Promise<number> {
    await ensureInitialized();
    const failed = jobsCache.filter(
      (j) => j.status === 'failed' || j.status === 'interrupted'
    );
    for (const job of failed) {
      await this.resumeOrRetryJob(job.id);
    }
    return failed.length;
  },

  async cancelJob(jobId: string): Promise<void> {
    const job = jobsCache.find((j) => j.id === jobId);
    if (!job) return;

    await upsertJob({
      ...job,
      status: 'cancelled',
      updatedAt: new Date().toISOString(),
    });

    const task = activeTasks.get(jobId);
    if (task) {
      try {
        task.cancel();
      } catch {}
      activeTasks.delete(jobId);
    }

    await localMediaStorage.deleteRelativeFile(job.relativePath);
    await removeJob(jobId);
    this.pumpQueue();
  },

  async removeCompletedDownload(
    relativePath: string,
    activeInUseLessonId?: string | null,
    itemId?: string
  ): Promise<{ removed: boolean; error?: string }> {
    if (activeInUseLessonId && itemId && activeInUseLessonId === itemId) {
      return {
        removed: false,
        error:
          'This audio file is currently playing. Pause or close the player before removing it.',
      };
    }

    await localMediaStorage.deleteRelativeFile(relativePath);
    const matching = jobsCache.filter(
      (j) => j.relativePath === relativePath || (itemId && j.itemId === itemId)
    );
    for (const j of matching) {
      await removeJob(j.id);
    }

    return { removed: true };
  },
};
