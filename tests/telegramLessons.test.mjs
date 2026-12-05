import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import telegramLessonCore from '../.tmp-test-build/services/telegramLessonCore.js';
import telegramUrlUtils from '../.tmp-test-build/utils/telegramUrl.js';

const {
  createTelegramLessonService,
  filterTelegramLessons,
  TelegramLessonError,
} = telegramLessonCore;

const {
  isOfficialChannelTelegramUrl,
  normalizeTelegramUrl,
  validateDownloadMediaUrl,
  validateTelegramUrl,
} = telegramUrlUtils;

function createFileBackedStorage(filePath) {
  return {
    async getItem(key) {
      try {
        const raw = await fs.readFile(filePath, 'utf8');
        const map = JSON.parse(raw);
        return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : null;
      } catch (err) {
        if (err && err.code === 'ENOENT') return null;
        throw err;
      }
    },
    async setItem(key, value) {
      let map = {};
      try {
        const raw = await fs.readFile(filePath, 'utf8');
        map = JSON.parse(raw);
      } catch (err) {
        if (!err || err.code !== 'ENOENT') throw err;
      }
      map[key] = value;
      await fs.writeFile(filePath, JSON.stringify(map, null, 2), 'utf8');
    },
    async removeItem(key) {
      try {
        const raw = await fs.readFile(filePath, 'utf8');
        const map = JSON.parse(raw);
        delete map[key];
        await fs.writeFile(filePath, JSON.stringify(map, null, 2), 'utf8');
      } catch (err) {
        if (!err || err.code !== 'ENOENT') throw err;
      }
    },
  };
}

test('URL validation accepts valid Telegram channel and post URLs and rejects invalid links', () => {
  const validPost = validateTelegramUrl('https://t.me/UstazAbuzarhassenAbutolha/142');
  assert.equal(validPost.isValid, true);
  assert.equal(validPost.isPostUrl, true);
  assert.equal(validPost.postId, '142');
  assert.equal(validPost.originalUrl, 'https://t.me/UstazAbuzarhassenAbutolha/142');
  assert.equal(validPost.normalizedUrl, 'https://t.me/ustazabuzarhassenabutolha/142');

  const validChannel = validateTelegramUrl('https://t.me/UstazAbuzarhassenAbutolha');
  assert.equal(validChannel.isValid, true);
  assert.equal(validChannel.isPostUrl, false);

  const validPrivate = validateTelegramUrl('https://t.me/c/123456789/45');
  assert.equal(validPrivate.isValid, true);
  assert.equal(validPrivate.normalizedUrl, 'https://t.me/c/123456789/45');

  const validWebPreview = validateTelegramUrl('http://telegram.me/s/UstazAbuzarhassenAbutolha/142?single');
  assert.equal(validWebPreview.isValid, true);
  assert.equal(validWebPreview.normalizedUrl, 'https://t.me/ustazabuzarhassenabutolha/142');

  for (const bad of [
    '',
    '   ',
    'not a url',
    'https://example.com/UstazAbuzarhassenAbutolha/12',
    'https://evil.com/t.me/UstazAbuzarhassenAbutolha/12',
    'javascript:alert(1)',
    'ftp://t.me/UstazAbuzarhassenAbutolha/12',
    'https://t.me/',
    'https://t.me/UstazAbuzarhassenAbutolha/not_a_number',
    'https://t.me/c/abc/12',
  ]) {
    const res = validateTelegramUrl(bad);
    assert.equal(res.isValid, false, `Expected "${bad}" to fail validation`);
  }

  assert.equal(
    normalizeTelegramUrl('https://t.me/UstazAbuzarhassenAbutolha/99/'),
    'https://t.me/ustazabuzarhassenabutolha/99'
  );
});

test('Direct download media URL validation rejects Telegram post URLs and non-HTTPS links', () => {
  assert.equal(validateDownloadMediaUrl('').isValid, true);
  assert.equal(
    validateDownloadMediaUrl('https://cdn.example.org/durus/lesson1.mp3').isValid,
    true
  );
  assert.equal(
    validateDownloadMediaUrl('http://cdn.example.org/durus/lesson1.mp3').isValid,
    false
  );
  assert.equal(
    validateDownloadMediaUrl('https://t.me/UstazAbuzarhassenAbutolha/123').isValid,
    false
  );
});

test('Saving, loading, editing, deleting, and filtering Telegram lessons', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'durus-tg-'));
  const dbFile = path.join(tmpDir, 'async-storage.json');
  const service = createTelegramLessonService(createFileBackedStorage(dbFile));

  try {
    const created = await service.saveLesson({
      telegramUrl: 'https://t.me/UstazAbuzarhassenAbutolha/101?single',
      title: 'Kitab At-Tawheed — Lesson 1',
      teacherName: 'Ustaz Abu Juweyriyaa',
      category: 'manhaj',
      description: 'Introduction to the virtue of Tawheed.',
      resourceType: 'audio',
      mediaUrl: 'https://cdn.example.org/tawheed-01.mp3',
    });

    assert.equal(created.telegramUrl, 'https://t.me/UstazAbuzarhassenAbutolha/101?single');
    assert.equal(created.normalizedUrl, 'https://t.me/ustazabuzarhassenabutolha/101');
    assert.equal(created.downloadStatus, 'none');

    const second = await service.saveLesson({
      telegramUrl: 'https://t.me/UstazAbuzarhassenAbutolha/102',
      title: 'Al-Usul Ath-Thalathah Notes',
      category: 'aqeedah',
      resourceType: 'pdf',
    });

    const loaded = await service.loadLessons();
    assert.equal(loaded.length, 2);

    const byTitle = filterTelegramLessons(loaded, { query: 'thalathah' });
    assert.equal(byTitle.length, 1);
    assert.equal(byTitle[0].id, second.id);

    const byCategory = filterTelegramLessons(loaded, { category: 'manhaj' });
    assert.equal(byCategory.length, 1);
    assert.equal(byCategory[0].id, created.id);

    const updated = await service.updateLesson(created.id, {
      title: 'Kitab At-Tawheed — Part 1 (Updated)',
      category: 'aqeedah',
      description: 'Updated study notes',
    });
    assert.equal(updated.title, 'Kitab At-Tawheed — Part 1 (Updated)');
    assert.equal(updated.category, 'aqeedah');
    assert.equal(updated.telegramUrl, 'https://t.me/UstazAbuzarhassenAbutolha/101?single');

    const deleted = await service.deleteLesson(second.id);
    assert.equal(deleted?.id, second.id);
    const afterDelete = await service.loadLessons();
    assert.equal(afterDelete.length, 1);
    assert.equal(afterDelete[0].id, created.id);

    const missingDelete = await service.deleteLesson('non-existent');
    assert.equal(missingDelete, null);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('Duplicate Telegram URL prevention works across canonicalized variants', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'durus-tg-dup-'));
  const dbFile = path.join(tmpDir, 'async-storage.json');
  const service = createTelegramLessonService(createFileBackedStorage(dbFile));

  try {
    const first = await service.saveLesson({
      telegramUrl: 'https://t.me/UstazAbuzarhassenAbutolha/205',
      title: 'Tafsir Surah Al-Fatihah',
      category: 'tafsir',
      resourceType: 'telegram_post',
    });

    await assert.rejects(
      () =>
        service.saveLesson({
          telegramUrl: 'http://telegram.me/s/ustazabuzarhassenabutolha/205/?single',
          title: 'Duplicate Variant',
          category: 'tafsir',
          resourceType: 'telegram_post',
        }),
      (err) => err instanceof TelegramLessonError && err.code === 'duplicate_url'
    );

    const second = await service.saveLesson({
      telegramUrl: 'https://t.me/UstazAbuzarhassenAbutolha/206',
      title: 'Fiqh of Purification',
      category: 'fiqh',
      resourceType: 'telegram_post',
    });

    await assert.rejects(
      () =>
        service.updateLesson(second.id, {
          telegramUrl: 'https://t.me/USTAZABUZARHASSENABUTOLHA/205',
        }),
      (err) => err instanceof TelegramLessonError && err.code === 'duplicate_url'
    );

    const selfUpdated = await service.updateLesson(first.id, {
      telegramUrl: 'https://t.me/UstazAbuzarhassenAbutolha/205',
      title: 'Tafsir Surah Al-Fatihah (Edited)',
    });
    assert.equal(selfUpdated.title, 'Tafsir Surah Al-Fatihah (Edited)');
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('Saved lessons persist across simulated app restarts and remain visible offline', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'durus-tg-restart-'));
  const dbFile = path.join(tmpDir, 'async-storage.json');

  try {
    // Session 1: save lesson and mark downloaded
    const session1 = createTelegramLessonService(createFileBackedStorage(dbFile));
    const saved = await session1.saveLesson({
      telegramUrl: 'https://t.me/UstazAbuzarhassenAbutolha/310',
      title: 'Riyad As-Salihin — Sincerity',
      teacherName: 'Ustaz Abu Nimr',
      category: 'hadith',
      resourceType: 'audio',
      mediaUrl: 'https://cdn.example.org/sincerity.mp3',
    });
    await session1.updateDownloadState(saved.id, {
      downloadStatus: 'downloaded',
      downloadProgress: 1,
      localFileUri: 'file:///docs/telegram_lessons_media/tg_1.mp3',
      localFilename: 'tg_1.mp3',
      fileSizeBytes: 2048000,
      downloadedAt: new Date().toISOString(),
    });

    // Session 2 (cold restart, no network/Supabase needed): data remains intact
    const session2 = createTelegramLessonService(createFileBackedStorage(dbFile));
    const loadedOffline = await session2.loadLessons();
    assert.equal(loadedOffline.length, 1);
    assert.equal(loadedOffline[0].title, 'Riyad As-Salihin — Sincerity');
    assert.equal(loadedOffline[0].telegramUrl, 'https://t.me/UstazAbuzarhassenAbutolha/310');
    assert.equal(loadedOffline[0].downloadStatus, 'downloaded');

    // Missing file reconciliation keeps saved lesson intact while clearing stale download status
    const reconciled = await session2.reconcileMissingDownloads(async () => false);
    assert.equal(reconciled.length, 1);
    assert.equal(reconciled[0].telegramUrl, 'https://t.me/UstazAbuzarhassenAbutolha/310');
    assert.equal(reconciled[0].downloadStatus, 'none');
    assert.equal(reconciled[0].localFileUri, undefined);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('Official channel restriction allows only https://t.me/UstazAbuzarhassenAbutolha links', async () => {
  assert.equal(
    isOfficialChannelTelegramUrl('https://t.me/UstazAbuzarhassenAbutolha/55'),
    true
  );
  assert.equal(
    isOfficialChannelTelegramUrl('https://t.me/s/ustazabuzarhassenabutolha/55'),
    true
  );
  assert.equal(
    isOfficialChannelTelegramUrl('https://t.me/other_channel/55'),
    false
  );

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'durus-tg-channel-'));
  const dbFile = path.join(tmpDir, 'async-storage.json');
  const restrictedService = createTelegramLessonService(
    createFileBackedStorage(dbFile),
    '@durus_telegram_lessons_v1',
    { restrictToOfficialChannel: true }
  );

  try {
    await assert.rejects(
      () =>
        restrictedService.saveLesson({
          telegramUrl: 'https://t.me/other_channel/12',
          title: 'Other Channel Lesson',
          category: 'aqeedah',
          resourceType: 'telegram_post',
        }),
      (err) => err instanceof TelegramLessonError && err.code === 'invalid_url'
    );

    const saved = await restrictedService.saveLesson({
      telegramUrl: 'https://t.me/UstazAbuzarhassenAbutolha/77',
      title: 'Channel Kitab PDF',
      teacherName: 'Channel Ustaz',
      category: 'tawheed',
      resourceType: 'pdf',
    });
    assert.equal(saved.telegramUrl, 'https://t.me/UstazAbuzarhassenAbutolha/77');
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
