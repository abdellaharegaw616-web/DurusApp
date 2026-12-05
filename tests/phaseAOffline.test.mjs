import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import downloadQueueCore from '../.tmp-test-build/services/downloadQueueCore.js';
import localManifestCore from '../.tmp-test-build/services/localManifestCore.js';
import localProgressCore from '../.tmp-test-build/services/localProgressCore.js';
import preferencesCore from '../.tmp-test-build/services/preferencesCore.js';
import telegramExportParser from '../.tmp-test-build/services/telegramExportParser.js';
import telegramLessonCore from '../.tmp-test-build/services/telegramLessonCore.js';
import telegramSyncCore from '../.tmp-test-build/services/telegramSyncCore.js';

const {
  MAX_CONCURRENT_DOWNLOADS,
  buildSafeMediaFilename,
  canStartDownloadOnNetwork,
  checkStorageCapacity,
  findDuplicateDownload,
  isLargeDownloadSize,
  sanitizeMediaExtension,
  selectNextQueuedJobs,
  validateDownloadedFileIntegrity,
  validateMediaBinarySignature,
} = downloadQueueCore;

const {
  MANIFEST_VERSION,
  createEmptyManifest,
  isSafeRelativeLocalPath,
  lessonToManifestEntry,
  validateCatalogManifest,
} = localManifestCore;

const { createLocalProgressStore } = localProgressCore;
const { createPreferencesService, DEFAULT_PREFERENCES } = preferencesCore;
const { parseTelegramChannelExport } = telegramExportParser;
const { createTelegramLessonService, filterTelegramLessons } = telegramLessonCore;
const {
  filterIncrementalOfficialPosts,
  paginateSyncItems,
  parseTelegramHtmlChannelStatus,
} = telegramSyncCore;

function createMemoryAdapter() {
  const store = new Map();
  return {
    store,
    async getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    async setItem(k, v) {
      store.set(k, v);
    },
    async removeItem(k) {
      store.delete(k);
    },
  };
}

test('Preferences service persists non-sensitive settings and recovers safely from corrupt JSON', async () => {
  const adapter = createMemoryAdapter();
  const prefs = createPreferencesService(adapter);
  const initial = await prefs.getPreferences();
  assert.deepEqual(initial, DEFAULT_PREFERENCES);

  const updated = await prefs.updatePreferences({
    language: 'am',
    audioQuality: 'saver',
    largeDownloadThresholdMb: 40,
  });
  assert.equal(updated.language, 'am');
  assert.equal(updated.audioQuality, 'saver');
  assert.equal(updated.largeDownloadThresholdMb, 40);

  const prefsRestart = createPreferencesService(adapter);
  const reloaded = await prefsRestart.getPreferences();
  assert.equal(reloaded.language, 'am');
  assert.equal(reloaded.audioQuality, 'saver');

  adapter.store.set('@durus_user_preferences_v1', '{not-json');
  const recovered = await prefsRestart.getPreferences();
  assert.deepEqual(recovered, DEFAULT_PREFERENCES);
});

test('Local catalog manifest validation enforces @UstazAbuzarhassenAbutolha source, relative paths, and rejects malformed JSON', () => {
  const empty = createEmptyManifest();
  assert.equal(empty.manifestVersion, MANIFEST_VERSION);
  assert.equal(empty.officialChannelUrl, 'https://t.me/UstazAbuzarhassenAbutolha');

  // Relative path guardrails
  assert.equal(isSafeRelativeLocalPath('media/audio/lesson_1.mp3'), true);
  assert.equal(isSafeRelativeLocalPath('media/pdfs/kitab.pdf'), true);
  assert.equal(isSafeRelativeLocalPath('/etc/passwd'), false);
  assert.equal(isSafeRelativeLocalPath('C:\\Users\\test\\file.mp3'), false);
  assert.equal(isSafeRelativeLocalPath('../outside/file.mp3'), false);
  assert.equal(isSafeRelativeLocalPath('file:///storage/emulated/0/a.mp3'), false);

  // Reject malformed JSON safely without throwing
  const malformed = validateCatalogManifest('{invalid json');
  assert.equal(malformed.isValid, false);
  assert.ok(malformed.errors.length > 0);

  // Reject foreign Telegram channel
  const foreign = validateCatalogManifest({
    manifestVersion: 1,
    officialChannelUrl: 'https://t.me/SomeOtherChannel',
    updatedAt: '2026-12-01T00:00:00Z',
    silsilas: [],
    lessons: [],
  });
  assert.equal(foreign.isValid, false);

  // Reject unsafe path inside lesson entry
  const unsafeLessonPath = validateCatalogManifest({
    manifestVersion: 1,
    officialChannelUrl: 'https://t.me/UstazAbuzarhassenAbutolha',
    updatedAt: '2026-12-01T00:00:00Z',
    silsilas: [],
    lessons: [
      {
        id: 'l_bad',
        title: 'Bad Path Lesson',
        category: 'aqeedah',
        language: 'am',
        contentType: 'audio',
        telegramPostUrl: 'https://t.me/UstazAbuzarhassenAbutolha/101',
        localAudioPath: '/absolute/bad/path.mp3',
        importedAt: '2026-12-01T00:00:00Z',
        status: 'metadata_only',
      },
    ],
  });
  assert.equal(unsafeLessonPath.isValid, false);

  // Valid manifest passes cleanly across the 10 configurable categories
  const valid = validateCatalogManifest({
    manifestVersion: 1,
    officialChannelUrl: 'https://t.me/UstazAbuzarhassenAbutolha',
    updatedAt: '2026-12-01T00:00:00Z',
    silsilas: [
      {
        id: 'silsila_aqeedah_1',
        titleEn: 'Kitab Series',
        categoryKey: 'islamic_history',
        telegramPostUrl: 'https://t.me/UstazAbuzarhassenAbutolha/200',
        totalLessons: 1,
      },
    ],
    lessons: [
      {
        id: 'l_ok',
        title: 'Lesson 1',
        teacherName: 'Verified Teacher',
        category: 'quran_tajweed',
        language: 'ar',
        contentType: 'audio',
        telegramPostUrl: 'https://t.me/UstazAbuzarhassenAbutolha/201',
        localAudioPath: 'media/audio/lesson_201.mp3',
        silsilaId: 'silsila_aqeedah_1',
        partNumber: 1,
        importedAt: '2026-12-01T00:00:00Z',
        status: 'available',
      },
    ],
  });
  assert.equal(valid.isValid, true);
  assert.equal(valid.manifest.lessons.length, 1);
  assert.equal(valid.manifest.lessons[0].localAudioPath, 'media/audio/lesson_201.mp3');
});

test('Local progress store persists bookmarks, playback/reading resume, deduplicated completions, and silsila progress', async () => {
  const adapter = createMemoryAdapter();
  const progress = createLocalProgressStore(adapter);

  await progress.addBookmark('lesson_a');
  await progress.addBookmark('lesson_a'); // no duplicate
  let bookmarks = await progress.getBookmarks();
  assert.equal(bookmarks.length, 1);
  assert.equal(bookmarks[0].lessonId, 'lesson_a');

  await progress.saveListeningProgress('lesson_a', 145, 300, false);
  const lp = await progress.getListeningProgress('lesson_a');
  assert.equal(lp.positionSeconds, 145);
  assert.equal(lp.isCompleted, false);

  await progress.saveReadingProgress('lesson_b', 10, 10, true);
  await progress.markLessonCompleted('lesson_b'); // duplicate replay must not double-count
  await progress.markLessonCompleted('lesson_a');
  const completed = await progress.getCompletedLessonIds();
  assert.deepEqual(completed.sort(), ['lesson_a', 'lesson_b']);

  const completedSilsilas = await progress.getCompletedSilsilaIds({
    silsila_1: ['lesson_a', 'lesson_b'],
    silsila_2: ['lesson_a', 'lesson_c'],
  });
  assert.deepEqual(completedSilsilas, ['silsila_1']);

  const recent = await progress.getRecentlyStudied();
  assert.equal(recent.length, 2);
  assert.ok(await progress.getLastStudyDate());
});

test('Telegram local lesson service enforces @UstazAbuzarhassenAbutolha-only URLs and category/search/missing-file recovery', async () => {
  const adapter = createMemoryAdapter();
  const svc = createTelegramLessonService(adapter, undefined, {
    restrictToOfficialChannel: true,
  });

  await assert.rejects(
    () =>
      svc.saveLesson({
        telegramUrl: 'https://t.me/AnotherChannel/55',
        title: 'Unauthorized Channel Lesson',
        category: 'aqeedah',
        resourceType: 'audio',
      }),
    /UstazAbuzarhassenAbutolha/
  );

  const saved = await svc.saveLesson({
    telegramUrl: 'https://t.me/UstazAbuzarhassenAbutolha/55',
    title: 'Authorized Kitab Lesson',
    teacherName: 'Teacher A',
    category: 'islamic_history',
    language: 'am',
    resourceType: 'audio',
    localAudioRelativePath: 'media/audio/55.mp3',
  });
  assert.equal(saved.downloadStatus, 'downloaded');

  // Reconcile missing file resets status cleanly to none while keeping metadata
  const reconciled = await svc.reconcileMissingDownloads(async () => false);
  assert.equal(reconciled.length, 1);
  assert.equal(reconciled[0].downloadStatus, 'none');
  assert.equal(reconciled[0].localAudioRelativePath, undefined);
  assert.equal(reconciled[0].telegramUrl, 'https://t.me/UstazAbuzarhassenAbutolha/55');

  const filtered = filterTelegramLessons(reconciled, {
    query: 'Kitab',
    category: 'islamic_history',
  });
  assert.equal(filtered.length, 1);
});

test('Download queue enforces concurrency cap, duplicate prevention, storage safety, and large-download warnings', () => {
  assert.equal(isLargeDownloadSize(34 * 1024 * 1024, 25), true);
  assert.equal(isLargeDownloadSize(8 * 1024 * 1024, 25), false);

  const okStorage = checkStorageCapacity(200 * 1024 * 1024, 30 * 1024 * 1024);
  assert.equal(okStorage.ok, true);

  const lowStorage = checkStorageCapacity(40 * 1024 * 1024, 30 * 1024 * 1024);
  assert.equal(lowStorage.ok, false);

  const jobs = [
    {
      id: 'j1',
      itemId: 'l1',
      filename: 'l1.mp3',
      status: 'downloading',
      totalBytes: 100,
      downloadedBytes: 50,
    },
    {
      id: 'j2',
      itemId: 'l2',
      filename: 'l2.pdf',
      status: 'queued',
      totalBytes: 100,
      downloadedBytes: 0,
    },
    {
      id: 'j3',
      itemId: 'l3',
      filename: 'l3.pdf',
      status: 'queued',
      totalBytes: 100,
      downloadedBytes: 0,
    },
    {
      id: 'j4',
      itemId: 'l4',
      filename: 'l4.pdf',
      status: 'completed',
      totalBytes: 100,
      downloadedBytes: 100,
    },
  ];

  assert.ok(findDuplicateDownload(jobs, 'l1', 'l1.mp3'));
  assert.ok(findDuplicateDownload(jobs, 'l4', 'other.pdf'));
  assert.equal(findDuplicateDownload(jobs, 'l9', 'l9.pdf'), undefined);

  const next = selectNextQueuedJobs(jobs, MAX_CONCURRENT_DOWNLOADS);
  assert.equal(next.length, 1);
  assert.equal(next[0].id, 'j2');
});

test('Telegram Desktop chat export parser extracts genuine @UstazAbuzarhassenAbutolha PDFs, Audio parts, Series, and Teachers', () => {
  assert.throws(
    () => parseTelegramChannelExport('{not-json'),
    /Malformed JSON/
  );
  assert.throws(
    () => parseTelegramChannelExport('{"name":"Bad","messages":"invalid"}'),
    /missing "messages"/
  );

  const exportPayload = JSON.stringify({
    name: 'Ustaz Abuzar Hassen Abutolha',
    type: 'public_channel',
    id: 123456,
    messages: [
      { id: 1, type: 'service', action: 'create_channel' },
      {
        id: 101,
        type: 'message',
        date: '2026-12-01T10:00:00',
        media_type: 'audio_file',
        mime_type: 'audio/mpeg',
        file_name: 'part 1 aqeedah.mp3',
        performer: 'Ustaz Verified',
        title: 'Kitab Aqeedah - Part 1',
        text: 'Aqeedah lesson by Ustaz Verified',
      },
      {
        id: 102,
        type: 'message',
        date: '2026-12-02T12:00:00',
        mime_type: 'application/pdf',
        file_name: 'treatise.pdf',
        text: [
          { type: 'bold', text: 'Tafsir Notes Treatise PDF' },
          '\nBy Shaykh Channel Teacher',
        ],
      },
    ],
  });

  const parsed = parseTelegramChannelExport(exportPayload);
  assert.equal(parsed.lessons.length, 2);
  assert.equal(parsed.silsilas.length, 1);

  assert.equal(parsed.lessons[0].telegramUrl, 'https://t.me/UstazAbuzarhassenAbutolha/101');
  assert.equal(parsed.lessons[0].resourceType, 'audio');
  assert.equal(parsed.lessons[0].teacherName, 'Ustaz Verified');
  assert.equal(parsed.lessons[0].partNumber, 1);
  assert.equal(parsed.lessons[0].category, 'aqeedah');

  assert.equal(parsed.lessons[1].telegramUrl, 'https://t.me/UstazAbuzarhassenAbutolha/102');
  assert.equal(parsed.lessons[1].resourceType, 'pdf');
  assert.equal(parsed.lessons[1].category, 'tafsir');
  assert.equal(parsed.lessons[1].teacherName, 'Shaykh Channel Teacher');
});

test('Wi-Fi-only policy defaults to true, enforces offline/cellular pause, and allows Wi-Fi resume', async () => {
  const adapter = createMemoryAdapter();
  const prefs = createPreferencesService(adapter);
  const initial = await prefs.getPreferences();
  assert.equal(initial.wifiOnly, true);
  assert.equal(DEFAULT_PREFERENCES.wifiOnly, true);

  // Offline blocks download
  const offlineGate = canStartDownloadOnNetwork({
    isOnline: false,
    isWifi: false,
    wifiOnly: true,
  });
  assert.equal(offlineGate.allowed, false);
  assert.equal(offlineGate.reason, 'offline');

  // Cellular blocks when wifiOnly = true
  const cellularGate = canStartDownloadOnNetwork({
    isOnline: true,
    isWifi: false,
    wifiOnly: true,
  });
  assert.equal(cellularGate.allowed, false);
  assert.equal(cellularGate.reason, 'wifi_required');

  // Cellular allowed when user turns wifiOnly = false
  const cellularAllowed = canStartDownloadOnNetwork({
    isOnline: true,
    isWifi: false,
    wifiOnly: false,
  });
  assert.equal(cellularAllowed.allowed, true);

  // Wi-Fi allowed when wifiOnly = true
  const wifiAllowed = canStartDownloadOnNetwork({
    isOnline: true,
    isWifi: true,
    wifiOnly: true,
  });
  assert.equal(wifiAllowed.allowed, true);
});

test('Remote filename sanitization and download file integrity verification reject unsafe or partial files', () => {
  assert.equal(sanitizeMediaExtension('lesson.mp3?token=123', 'audio'), '.mp3');
  assert.equal(sanitizeMediaExtension('../../evil.apk', 'audio'), '.mp3');
  assert.equal(sanitizeMediaExtension('../../evil.exe', 'pdf'), '.pdf');
  assert.equal(buildSafeMediaFilename('msg/101', 'bad..name.html', 'pdf'), 'msg_101.pdf');

  // Empty file rejected
  assert.equal(
    validateDownloadedFileIntegrity({
      exists: true,
      sizeBytes: 0,
      expectedMediaType: 'audio',
      filename: 'msg_101.mp3',
    }).valid,
    false
  );

  // Partial truncated download rejected when expectedBytes is known
  assert.equal(
    validateDownloadedFileIntegrity({
      exists: true,
      sizeBytes: 512,
      expectedBytes: 2048,
      expectedMediaType: 'pdf',
      filename: 'msg_102.pdf',
    }).valid,
    false
  );

  // Valid complete file passes
  assert.equal(
    validateDownloadedFileIntegrity({
      exists: true,
      sizeBytes: 2048,
      expectedBytes: 2048,
      expectedMediaType: 'pdf',
      filename: 'msg_102.pdf',
    }).valid,
    true
  );
});

test('Telegram sync incremental discovery rejects unauthorized channels, deduplicates, and preserves bookmarks/progress on restart', async () => {
  const webPreviewBlocked = parseTelegramHtmlChannelStatus(
    '<meta property="og:title" content="Test Channel"><div>No messages</div>',
    200
  );
  assert.equal(webPreviewBlocked.widgetMessageCount, 0);
  assert.equal(webPreviewBlocked.status, 'preview_unavailable');
  assert.equal(parseTelegramHtmlChannelStatus('', 429).status, 'rate_limited');
  assert.equal(parseTelegramHtmlChannelStatus('', 403).status, 'auth_required');

  const existingUrls = new Set(['https://t.me/ustazabuzarhassenabutolha/10']);
  const diff = filterIncrementalOfficialPosts(
    [
      { telegramUrl: 'https://t.me/UstazAbuzarhassenAbutolha/10' },
      { telegramUrl: 'https://t.me/OtherChannel/11' },
      { telegramUrl: 'https://t.me/UstazAbuzarhassenAbutolha/12' },
    ],
    existingUrls,
    10
  );
  assert.equal(diff.accepted.length, 1);
  assert.equal(diff.duplicateCount, 1);
  assert.equal(diff.rejectedCount, 1);
  assert.equal(diff.highestMessageId, 12);

  const page1 = paginateSyncItems([1, 2, 3, 4, 5], 1, 2);
  assert.deepEqual(page1.items, [1, 2]);
  assert.equal(page1.hasMore, true);
  assert.equal(page1.totalPages, 3);

  // Simulate app restart while preserving existing bookmarks and progress
  const adapter = createMemoryAdapter();
  const tgSvc = createTelegramLessonService(adapter, undefined, {
    restrictToOfficialChannel: true,
  });
  const prog = createLocalProgressStore(adapter);

  const saved = await tgSvc.saveLesson({
    telegramUrl: 'https://t.me/UstazAbuzarhassenAbutolha/12',
    title: 'Offline Book Lesson',
    category: 'aqeedah',
    resourceType: 'audio',
  });
  await prog.addBookmark(saved.id);
  await prog.saveListeningProgress(saved.id, 90, 300, false);

  // Simulate restart with fresh instances reading same persistent adapter
  const tgSvcRestart = createTelegramLessonService(adapter, undefined, {
    restrictToOfficialChannel: true,
  });
  const progRestart = createLocalProgressStore(adapter);
  const reloadedLessons = await tgSvcRestart.loadLessons();
  const reloadedBookmarks = await progRestart.getBookmarks();
  const reloadedProgress = await progRestart.getListeningProgress(saved.id);

  assert.equal(reloadedLessons.length, 1);
  assert.equal(reloadedBookmarks.length, 1);
  assert.equal(reloadedBookmarks[0].lessonId, saved.id);
  assert.equal(reloadedProgress.positionSeconds, 90);
});

test('Sheikh Abu Dhar Hassan Al-Kombolcha workflow validates real audio/PDF files, stable IDs, attribution, offline reading/playback, missing-file recovery, and offline error handling', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'durus-abudhar-'));
  const mediaRoot = path.join(tmpDir, 'durus_local');
  const audioDir = path.join(mediaRoot, 'media', 'audio');
  const pdfDir = path.join(mediaRoot, 'media', 'pdfs');
  await fs.mkdir(audioDir, { recursive: true });
  await fs.mkdir(pdfDir, { recursive: true });

  try {
    // 1. Create a real minimal MP3 (ID3v2 + sync bytes) and a real minimal PDF (%PDF-1.4)
    const audioRelPath = 'media/audio/tg_post_501.mp3';
    const pdfRelPath = 'media/pdfs/tg_post_502.pdf';
    const audioFullPath = path.join(mediaRoot, audioRelPath);
    const pdfFullPath = path.join(mediaRoot, pdfRelPath);

    const mp3Header = Buffer.from([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x10, 0xff, 0xfb, 0x90, 0x64]);
    const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n', 'utf8');

    await fs.writeFile(audioFullPath, mp3Header);
    await fs.writeFile(pdfFullPath, pdfBytes);

    // 2. Binary & format signature validation accepts genuine files and rejects spoofed files
    assert.equal(
      validateMediaBinarySignature({
        expectedMediaType: 'audio',
        filename: 'tg_post_501.mp3',
        mimeType: 'audio/mpeg',
        sizeBytes: mp3Header.length,
        headerBytes: mp3Header,
      }).valid,
      true
    );
    assert.equal(
      validateMediaBinarySignature({
        expectedMediaType: 'pdf',
        filename: 'tg_post_502.pdf',
        mimeType: 'application/pdf',
        sizeBytes: pdfBytes.length,
        headerBytes: pdfBytes,
      }).valid,
      true
    );
    assert.equal(
      validateMediaBinarySignature({
        expectedMediaType: 'audio',
        filename: 'spoof.mp3',
        mimeType: 'audio/mpeg',
        sizeBytes: 64,
        headerBytes: Buffer.from('<html>403 Forbidden</html>', 'utf8'),
      }).valid,
      false
    );
    assert.equal(
      validateMediaBinarySignature({
        expectedMediaType: 'pdf',
        filename: 'notes.txt',
        mimeType: 'text/plain',
        sizeBytes: 32,
        headerBytes: Buffer.from('plain text', 'utf8'),
      }).valid,
      false
    );

    // 3. Save Sheikh Abu Dhar lessons into local JSON catalog with stable IDs & attribution
    const adapter = createMemoryAdapter();
    const service = createTelegramLessonService(adapter, undefined, {
      restrictToOfficialChannel: true,
    });
    const progress = createLocalProgressStore(adapter);

    const audioLesson = await service.saveLesson({
      telegramUrl: 'https://t.me/UstazAbuzarhassenAbutolha/501',
      title: 'የሸይኽ አቡ ዘር ሐሰን አል-ኮምቦልቻ — ኪታብ አት-ተውሒድ ክፍል 1',
      teacherName: 'Sheikh Abu Dhar Hassan Al-Kombolcha (حفظه الله)',
      attribution: 'የሸይኽ አቡ ዘር ሐሰን አል-ኮምቦልቻ ትምህርቶች • https://t.me/UstazAbuzarhassenAbutolha',
      category: 'aqeedah',
      language: 'am',
      resourceType: 'audio',
      localAudioRelativePath: audioRelPath,
      localFilename: 'tg_post_501.mp3',
      fileSizeBytes: mp3Header.length,
    });

    const pdfLesson = await service.saveLesson({
      telegramUrl: 'https://t.me/UstazAbuzarhassenAbutolha/502',
      title: 'شرح الأصول الثلاثة — PDF',
      teacherName: 'Sheikh Abu Dhar Hassan Al-Kombolcha (حفظه الله)',
      category: 'aqeedah',
      language: 'ar',
      resourceType: 'pdf',
      localPdfRelativePath: pdfRelPath,
      localFilename: 'tg_post_502.pdf',
      fileSizeBytes: pdfBytes.length,
    });

    assert.equal(audioLesson.id, 'tg_post_501');
    assert.equal(pdfLesson.id, 'tg_post_502');
    assert.equal(audioLesson.downloadStatus, 'downloaded');
    assert.equal(pdfLesson.downloadStatus, 'downloaded');
    assert.ok(audioLesson.attribution?.includes('https://t.me/UstazAbuzarhassenAbutolha'));

    // 4. Verify local manifest round-trip validation preserves stable IDs, attribution, and relative paths
    const manifestJson = JSON.stringify({
      manifestVersion: MANIFEST_VERSION,
      officialChannelUrl: 'https://t.me/UstazAbuzarhassenAbutolha',
      updatedAt: new Date().toISOString(),
      silsilas: [],
      lessons: [audioLesson, pdfLesson].map(lessonToManifestEntry),
    });
    const manifestValidation = validateCatalogManifest(manifestJson);
    assert.equal(manifestValidation.isValid, true);
    assert.equal(manifestValidation.manifest?.lessons.length, 2);
    assert.equal(manifestValidation.manifest?.lessons[0].id, 'tg_post_501');

    // 5. Verify offline playback/reading check against real files on disk & save offline progress
    const checkDiskFile = async (lesson) => {
      const rel = lesson.localAudioRelativePath || lesson.localPdfRelativePath;
      if (!rel || !isSafeRelativeLocalPath(rel)) return false;
      try {
        const st = await fs.stat(path.join(mediaRoot, rel));
        return st.isFile() && st.size > 0;
      } catch {
        return false;
      }
    };

    const offlineVerified = await service.reconcileMissingDownloads(checkDiskFile);
    assert.equal(offlineVerified.filter((l) => l.downloadStatus === 'downloaded').length, 2);
    await progress.saveListeningProgress(audioLesson.id, 120, 600, false);
    await progress.saveReadingProgress(pdfLesson.id, 4, 20);
    assert.equal((await progress.getListeningProgress(audioLesson.id)).positionSeconds, 120);
    assert.equal((await progress.getReadingProgress(pdfLesson.id)).lastPage, 4);

    // 6. Simulate missing PDF file on disk -> reconciliation degrades cleanly without deleting metadata
    await fs.rm(pdfFullPath);
    const afterMissingPdf = await service.reconcileMissingDownloads(checkDiskFile);
    const reconciledAudio = afterMissingPdf.find((l) => l.id === 'tg_post_501');
    const reconciledPdf = afterMissingPdf.find((l) => l.id === 'tg_post_502');
    assert.equal(reconciledAudio?.downloadStatus, 'downloaded');
    assert.equal(reconciledPdf?.downloadStatus, 'none');
    assert.equal(reconciledPdf?.publicationStatus, 'metadata_only');
    assert.ok(reconciledPdf?.downloadError?.includes('missing'));

    // 7. Network failure gate blocks online downloads gracefully when offline
    const netBlocked = canStartDownloadOnNetwork({
      isOnline: false,
      isWifi: false,
      wifiOnly: true,
    });
    assert.equal(netBlocked.allowed, false);
    assert.equal(netBlocked.reason, 'offline');
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});



