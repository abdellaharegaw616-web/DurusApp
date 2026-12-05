import { CategoryKey, Silsila, SupportedLanguage } from '../types';
import {
  CreateTelegramLessonInput,
  TelegramLessonCategory,
  TelegramLessonResourceType,
} from '../types/telegramLesson';
import { OFFICIAL_TELEGRAM_URL } from '../utils/telegramUrl';

export interface ParsedTelegramExport {
  channelName: string;
  silsilas: Silsila[];
  lessons: CreateTelegramLessonInput[];
  skippedCount: number;
}

function flattenTelegramText(rawText: unknown): string {
  if (typeof rawText === 'string') return rawText.trim();
  if (!Array.isArray(rawText)) return '';
  return rawText
    .map((part) => {
      if (typeof part === 'string') return part;
      if (part && typeof part === 'object' && typeof (part as any).text === 'string') {
        return (part as any).text;
      }
      return '';
    })
    .join('')
    .trim();
}

function detectCategoryFromText(text: string): TelegramLessonCategory {
  const lower = text.toLowerCase();
  if (/aqeedah|aqidah|tawheed|tawhid|usul|qawaid|kashf|shubuhat|ዓቂዳ|ተውሒድ|عقيدة|توحيد/.test(lower)) {
    return 'aqeedah';
  }
  if (/manhaj|rudud|salaf|sunnah|bidah|መንሀጅ|ረድ|منهج|ردود/.test(lower)) {
    return 'manhaj';
  }
  if (/tafsir|tafseer|mushaf|surah|quran|ቁርኣን|ተፍሲር|تفسير|سورة/.test(lower)) {
    return 'tafsir';
  }
  if (/hadith|bukhari|muslim|arba|bulugh|umdat|ሪያዱ|ሐዲስ|حديث|شرح/.test(lower)) {
    return 'hadith';
  }
  if (/fiqh|fatwa|salah|zakah|siyam|hajj|ፊቅህ|ፈትዋ|فقه|فتوى/.test(lower)) {
    return 'fiqh';
  }
  if (/seerah|sirah|prophet|ሲራ|ነብዩ|سيرة/.test(lower)) {
    return 'seerah';
  }
  if (/tazkiyah|akhlaq|adab|heart|ተዝኪያ|አኽላቅ|تزكية|أخلاق/.test(lower)) {
    return 'tazkiyah';
  }
  if (/tajweed|tajwid|qira|makharij|ተጅዊድ|تجويد/.test(lower)) {
    return 'quran_tajweed';
  }
  if (/nahw|sarf|ajrumiyyah|arabic|ሉጋ|አረብኛ|نحو|صرف|آجرومية/.test(lower)) {
    return 'arabic';
  }
  if (/tarikh|history|ታሪክ|تاريخ/.test(lower)) {
    return 'islamic_history';
  }
  return 'aqeedah';
}

function detectLanguageFromText(text: string): SupportedLanguage {
  if (/[\u1200-\u137F]/.test(text)) return 'am';
  if (/[\u0600-\u06FF]/.test(text)) return 'ar';
  return 'en';
}

function extractTeacherName(msg: any, text: string): string {
  if (typeof msg?.performer === 'string' && msg.performer.trim()) {
    return msg.performer.trim();
  }
  const match = text.match(
    /(?:Ustaz|Ustadh|Shaykh|Sheikh|ሸይኽ|ሼኽ|ኡስታዝ|الشيخ|الأستاذ)\s+([^\n,•—–()]{2,55})/i
  );
  if (match) {
    return match[0].trim();
  }
  return '';
}

function extractPartNumber(text: string, filename: string): number | undefined {
  const combined = `${text} ${filename}`;
  const match = combined.match(
    /(?:part|lesson|ders|ep|episode|ክፍል|درس|حلقة|#)\s*0*(\d{1,4})\b/i
  );
  if (match) {
    const n = parseInt(match[1], 10);
    if (!Number.isNaN(n) && n > 0) return n;
  }
  const leading = filename.match(/^0*(\d{1,3})\s*[-_.]/);
  if (leading) {
    const n = parseInt(leading[1], 10);
    if (!Number.isNaN(n) && n > 0) return n;
  }
  return undefined;
}

function cleanDisplayTitle(msg: any, text: string, fallbackName: string): string {
  if (typeof msg?.title === 'string' && msg.title.trim()) {
    return msg.title.trim();
  }
  const firstLine = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.length > 0);
  if (firstLine) {
    return firstLine.length > 110 ? `${firstLine.slice(0, 107)}...` : firstLine;
  }
  if (fallbackName) {
    return fallbackName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  }
  return '';
}

/**
 * Parses a Telegram Desktop chat export (`result.json`) into verified
 * `@UstazAbuzarhassenAbutolha` lessons, PDFs, audio tracks, and series.
 * Does not invent any post IDs, teachers, or titles not present in the export.
 */
export function parseTelegramChannelExport(rawJson: string): ParsedTelegramExport {
  let parsed: any;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Malformed JSON: select a valid Telegram Desktop result.json export.');
  }

  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.messages)) {
    throw new Error('Invalid Telegram export format: missing "messages" array.');
  }

  const channelName =
    typeof parsed.name === 'string' && parsed.name.trim()
      ? parsed.name.trim()
      : 'Ustaz Abuzar Hassen Abutolha';

  const lessons: CreateTelegramLessonInput[] = [];
  const silsilaMap = new Map<string, Silsila>();
  let skippedCount = 0;

  for (const msg of parsed.messages) {
    if (!msg || typeof msg !== 'object' || msg.type !== 'message') {
      continue;
    }

    const msgId = typeof msg.id === 'number' && msg.id > 0 ? msg.id : null;
    if (!msgId) {
      skippedCount++;
      continue;
    }

    const text = flattenTelegramText(msg.text);
    const fileField =
      typeof msg.file_name === 'string'
        ? msg.file_name
        : typeof msg.file === 'string'
        ? msg.file.split(/[\\/]/).pop() || ''
        : '';
    const mimeType = typeof msg.mime_type === 'string' ? msg.mime_type.toLowerCase() : '';
    const mediaType = typeof msg.media_type === 'string' ? msg.media_type.toLowerCase() : '';

    const isPdf =
      mimeType === 'application/pdf' || fileField.toLowerCase().endsWith('.pdf');
    const isAudio =
      mediaType === 'audio_file' ||
      mediaType === 'voice_message' ||
      mimeType.startsWith('audio/') ||
      /\.(mp3|m4a|ogg|opus|wav|aac)$/i.test(fileField);

    const resourceType: TelegramLessonResourceType = isPdf
      ? 'pdf'
      : isAudio
      ? 'audio'
      : text
      ? 'telegram_post'
      : 'other';

    const title = cleanDisplayTitle(msg, text, fileField);
    if (!title) {
      skippedCount++;
      continue;
    }

    const combinedForMeta = `${title}\n${text}\n${fileField}`;
    const teacherName = extractTeacherName(msg, combinedForMeta);
    const category = detectCategoryFromText(combinedForMeta);
    const language = detectLanguageFromText(combinedForMeta);
    const partNumber = extractPartNumber(text, fileField);
    const telegramUrl = `${OFFICIAL_TELEGRAM_URL}/${msgId}`;

    let silsilaId: string | undefined;
    if (partNumber && partNumber > 0) {
      const seriesBase = title
        .replace(/\((?:part|lesson|ክፍል|درس)[^)]*\)/gi, '')
        .replace(/[-–—:]\s*(?:part|lesson|ክፍል|درس|#)\s*\d+.*$/i, '')
        .trim();
      if (seriesBase.length >= 3) {
        silsilaId = seriesBase;
        if (!silsilaMap.has(seriesBase)) {
          const safeCategory: CategoryKey =
            category === 'other' ? 'aqeedah' : (category as CategoryKey);
          silsilaMap.set(seriesBase, {
            id: seriesBase,
            titleEn: seriesBase,
            titleAr: seriesBase,
            titleAm: seriesBase,
            teacherName,
            categoryKey: safeCategory,
            descriptionEn: teacherName
              ? `Series by ${teacherName} (@UstazAbuzarhassenAbutolha)`
              : 'Series from @UstazAbuzarhassenAbutolha',
            descriptionAr: teacherName || '@UstazAbuzarhassenAbutolha',
            descriptionAm: teacherName
              ? `በ${teacherName} የቀረበ ተከታታይ ትምህርት (@UstazAbuzarhassenAbutolha)`
              : '@UstazAbuzarhassenAbutolha',
            telegramPostUrl: telegramUrl,
            totalLessons: 0,
            createdAt:
              typeof msg.date === 'string' && msg.date
                ? new Date(msg.date).toISOString()
                : new Date().toISOString(),
          });
        }
        const existingSilsila = silsilaMap.get(seriesBase)!;
        existingSilsila.totalLessons = (existingSilsila.totalLessons || 0) + 1;
      }
    }

    lessons.push({
      id: `tg_post_${msgId}`,
      telegramUrl,
      title,
      teacherName,
      attribution: `${channelName} (${OFFICIAL_TELEGRAM_URL})`,
      category,
      language,
      description: text || fileField || '',
      resourceType,
      silsilaId,
      partNumber,
    });
  }

  return {
    channelName,
    silsilas: Array.from(silsilaMap.values()),
    lessons,
    skippedCount,
  };
}
