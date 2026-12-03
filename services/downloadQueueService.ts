import AsyncStorage from '@react-native-async-storage/async-storage';
import { DownloadTask, File } from 'expo-file-system';
import { Platform } from 'react-native';
import {
  checkStorageCapacity,
  findDuplicateDownload,
  MAX_CONCURRENT_DOWNLOADS,
  QueueJobStatus,
  selectNextQueuedJobs,
} from './downloadQueueCore';
import { localMediaStorage } from './localMediaStorage';
import { DOWNLOAD_JOBS_KEY } from './localProgressCore';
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
  pauseStateJson?: string;
  errorMessage?: string;
  updatedAt: string;
}

const activeTasks = new Map<string, DownloadTask>();
const listeners = new Set<(jobs: DownloadJobRecord[]) => void>();
let jobsCache: DownloadJobRecord[] = [];
let initialized = false;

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

    const folder = input.mediaType === 'audio' ? 'audio' : input.itemType === 'book' ? 'books' : 'pdfs';
    const relativePath = `media/${folder}/${input.filename}`;

    const jobs = await ensureInitialized();
    const duplicate = findDuplicateDownload(jobs, input.itemId, input.filename);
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
        filename: input.filename,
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
      filename: input.filename,
      totalBytes: input.expectedBytes || 0,
      downloadedBytes: 0,
      status: 'queued',
      updatedAt: new Date().toISOString(),
    };

    await upsertJob(job);
    this.pumpQueue();
    return { queued: true, job };
  },

  pumpQueue(): void {
    const toStart = selectNextQueuedJobs(jobsCache, MAX_CONCURRENT_DOWNLOADS);
    for (const job of toStart) {
      this._runJob(job).catch(() => {});
    }
  },

  async _runJob(job: DownloadJobRecord, resumeFromPause = false): Promise<void> {
    if (activeTasks.has(job.id)) return;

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

    // Ensure parent directory exists
    const parent = destinationFile.parentDirectory;
    if (!parent.exists) {
      parent.create({ intermediates: true, idempotent: true });
    }

    const runningJob: DownloadJobRecord = {
      ...job,
      status: 'downloading',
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
        errorMessage: err?.message || 'Download failed. Tap Retry to try again.',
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

    if (!result.exists || !result.size || result.size <= 0) {
      if (destinationFile.exists) {
        try {
          destinationFile.delete();
        } catch {}
      }
      await upsertJob({
        ...job,
        status: 'failed',
        errorMessage: 'Verification failed: downloaded file is empty or unreadable.',
        updatedAt: new Date().toISOString(),
      });
      this.pumpQueue();
      return;
    }

    await upsertJob({
      ...job,
      totalBytes: result.size,
      downloadedBytes: result.size,
      status: 'completed',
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
      fileSizeBytes: result.size,
      downloadError: undefined,
      downloadedAt: new Date().toISOString(),
    });

    this.pumpQueue();
  },

  async pauseJob(jobId: string): Promise<void> {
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
          pauseStateJson: JSON.stringify(savable),
          updatedAt: new Date().toISOString(),
        });
      } catch {
        await upsertJob({
          ...job,
          status: 'paused',
          updatedAt: new Date().toISOString(),
        });
      }
      activeTasks.delete(jobId);
    } else if (job.status === 'queued') {
      await upsertJob({
        ...job,
        status: 'paused',
        updatedAt: new Date().toISOString(),
      });
    }

    this.pumpQueue();
  },

  async resumeOrRetryJob(jobId: string): Promise<void> {
    const job = jobsCache.find((j) => j.id === jobId);
    if (!job) return;

    if (job.status === 'paused' && job.pauseStateJson) {
      await this._runJob(job, true);
      return;
    }

    await upsertJob({
      ...job,
      status: 'queued',
      errorMessage: undefined,
      updatedAt: new Date().toISOString(),
    });
    this.pumpQueue();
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
