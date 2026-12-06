import test from 'node:test';
import assert from 'node:assert/strict';

// Pure validation logic tests mirroring src/lib/validation.ts
import {
  validateTelegramUrl,
  validateCategoryKey,
  validateUploadFile,
  buildSafeStoragePath,
  formatFileSize,
  formatDuration,
} from '../src/lib/validation.ts';

test('validateTelegramUrl accepts valid channel and post URLs', () => {
  assert.equal(validateTelegramUrl('https://t.me/Abuzarehassenlmam').valid, true);
  assert.equal(validateTelegramUrl('https://t.me/Abuzarehassenlmam/142').valid, true);
  assert.equal(validateTelegramUrl('').valid, true);
  assert.equal(validateTelegramUrl(null).valid, true);
});

test('validateTelegramUrl rejects non-Telegram or malformed URLs', () => {
  assert.equal(validateTelegramUrl('http://t.me/Abuzarehassenlmam').valid, false);
  assert.equal(validateTelegramUrl('https://example.com/lesson.mp3').valid, false);
  assert.equal(validateTelegramUrl('https://t.me/ab').valid, false);
});

test('validateCategoryKey enforces lowercase slug format', () => {
  assert.equal(validateCategoryKey('aqeedah').valid, true);
  assert.equal(validateCategoryKey('islamic-manners_01').valid, true);
  assert.equal(validateCategoryKey('a').valid, false);
  assert.equal(validateCategoryKey('bad key!').valid, false);
});

test('validateUploadFile enforces size, extension, and MIME type rules', () => {
  // Valid audio
  assert.equal(
    validateUploadFile({ name: 'ders01.mp3', type: 'audio/mpeg', size: 1024 * 1024 }, 'audio').valid,
    true
  );
  // Oversized audio (> 100 MB)
  assert.equal(
    validateUploadFile({ name: 'huge.mp3', type: 'audio/mpeg', size: 105 * 1024 * 1024 }, 'audio').valid,
    false
  );
  // Disallowed extension for PDF
  assert.equal(
    validateUploadFile({ name: 'script.exe', type: 'application/pdf', size: 1024 }, 'pdf').valid,
    false
  );
  // Wrong MIME for PDF
  assert.equal(
    validateUploadFile({ name: 'notes.pdf', type: 'text/html', size: 1024 }, 'pdf').valid,
    false
  );
  // Valid cover image
  assert.equal(
    validateUploadFile({ name: 'cover.webp', type: 'image/webp', size: 500_000 }, 'image').valid,
    true
  );
  // Empty 0-byte file rejected
  assert.equal(
    validateUploadFile({ name: 'empty.mp3', type: 'audio/mpeg', size: 0 }, 'audio').valid,
    false
  );
  // Oversized PDF (> 50 MB) rejected
  assert.equal(
    validateUploadFile({ name: 'huge.pdf', type: 'application/pdf', size: 55 * 1024 * 1024 }, 'pdf').valid,
    false
  );
  // Oversized image (> 10 MB) rejected
  assert.equal(
    validateUploadFile({ name: 'huge.png', type: 'image/png', size: 12 * 1024 * 1024 }, 'image').valid,
    false
  );
});

test('buildSafeStoragePath strips path traversal characters', () => {
  const { storagePath, safeFilename } = buildSafeStoragePath(
    'lesson-1',
    '../../etc/passwd.mp3',
    'audio'
  );
  assert.equal(storagePath.startsWith('audio/lesson-1_'), true);
  assert.equal(safeFilename.includes('..'), false);
  assert.equal(safeFilename.includes('/'), false);
});

test('formatFileSize and formatDuration format values cleanly', () => {
  assert.equal(formatFileSize(1024), '1.0 KB');
  assert.equal(formatFileSize(5 * 1024 * 1024), '5.0 MB');
  assert.equal(formatDuration(125), '2:05');
  assert.equal(formatDuration(3665), '1:01:05');
});
