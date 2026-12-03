export const MAX_CONCURRENT_DOWNLOADS = 2;
export const MIN_FREE_STORAGE_BUFFER_BYTES = 25 * 1024 * 1024; // 25 MB safety reserve

export type QueueJobStatus =
  | 'queued'
  | 'downloading'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'interrupted'
  | 'cancelled';

export interface QueueableDownloadItem {
  id: string;
  itemId: string;
  filename: string;
  status: QueueJobStatus;
  totalBytes: number;
  downloadedBytes: number;
}

export function isLargeDownloadSize(
  totalBytes: number,
  thresholdMb = 25
): boolean {
  if (!totalBytes || totalBytes <= 0) return false;
  return totalBytes >= thresholdMb * 1024 * 1024;
}

export function checkStorageCapacity(
  availableBytes: number | null,
  requiredBytes: number,
  bufferBytes: number = MIN_FREE_STORAGE_BUFFER_BYTES
): { ok: boolean; reason?: string } {
  if (availableBytes === null || availableBytes < 0) {
    return { ok: true };
  }
  const needed = Math.max(0, requiredBytes) + bufferBytes;
  if (availableBytes < needed) {
    const availMb = (availableBytes / (1024 * 1024)).toFixed(1);
    const neededMb = (needed / (1024 * 1024)).toFixed(1);
    return {
      ok: false,
      reason: `Insufficient storage: ${availMb} MB available, ${neededMb} MB required (including safety buffer).`,
    };
  }
  return { ok: true };
}

export function findDuplicateDownload<T extends QueueableDownloadItem>(
  jobs: T[],
  itemId: string,
  filename: string
): T | undefined {
  return jobs.find(
    (j) =>
      (j.itemId === itemId || j.filename === filename) &&
      (j.status === 'queued' ||
        j.status === 'downloading' ||
        j.status === 'paused' ||
        j.status === 'completed')
  );
}

export function selectNextQueuedJobs<T extends QueueableDownloadItem>(
  jobs: T[],
  maxConcurrent: number = MAX_CONCURRENT_DOWNLOADS
): T[] {
  const activeCount = jobs.filter((j) => j.status === 'downloading').length;
  const availableSlots = Math.max(0, maxConcurrent - activeCount);
  if (availableSlots === 0) return [];
  return jobs.filter((j) => j.status === 'queued').slice(0, availableSlots);
}
