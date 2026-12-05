import { OFFICIAL_TELEGRAM_URL, OFFICIAL_TELEGRAM_USERNAME } from '@/utils/telegramUrl';

export interface ScholarProfile {
  id: string;
  nameEn: string;
  nameAr: string;
  nameAm: string;
  displayName: string;
  dualHeaderTitle: string;
  officialBioAr: string;
  subtitleEn: string;
  subtitleAr: string;
  subtitleAm: string;
  channelUrl: string;
  channelUsername: string;
  channelHandle: string;
  attributionEn: string;
  attributionAr: string;
  attributionAm: string;
}

export const SHEIKH_ABU_DHAR_SCHOLAR: ScholarProfile = {
  id: 'sheikh-abu-dhar-hassan-al-kombolcha',
  nameEn: 'Sheikh Abu Dhar Hassan Al-Kombolcha (حفظه الله)',
  nameAr: 'قناة الشيخ أبي ذر بن حسن الولوي',
  nameAm: 'ሸይኽ አቡ ዘር ሐሰን ኮምቦልቻ',
  displayName: 'የሸይኽ አቡ ዘር ሐሰን አል-ኮምቦልቻ ትምህርቶች',
  dualHeaderTitle: 'ሸይኽ አቡ ዘር ሐሰን ኮምቦልቻ - قناة الشيخ أبي ذر بن حسن الولوي',
  officialBioAr: 'القناة التعليمية الرسمية للشيخ أبي طلحة أبي ذر بن حسن الإتيوبي',
  subtitleEn: 'Lessons, audio durus, and Kitab PDFs sourced strictly from his official Telegram channel.',
  subtitleAr: 'القناة التعليمية الرسمية للشيخ أبي طلحة أبي ذر بن حسن الإتيوبي — دروس وكتب وملفات صوتية موثقة.',
  subtitleAm: 'ከሸይኽ አቡ ዘር ሐሰን ኮምቦልቻ ኦፊሴላዊ የቴሌግራም ቻናል የተወሰዱ ትምህርቶች፣ ኦዲዮዎችና ኪታብ PDF።',
  channelUrl: OFFICIAL_TELEGRAM_URL,
  channelUsername: OFFICIAL_TELEGRAM_USERNAME,
  channelHandle: `@${OFFICIAL_TELEGRAM_USERNAME}`,
  attributionEn: `Sheikh Abu Dhar Hassan Al-Kombolcha (حفظه الله) • ${OFFICIAL_TELEGRAM_URL}`,
  attributionAr: `قناة الشيخ أبي ذر بن حسن الولوي • ${OFFICIAL_TELEGRAM_URL}`,
  attributionAm: `ሸይኽ አቡ ዘር ሐሰን ኮምቦልቻ • ${OFFICIAL_TELEGRAM_URL}`,
};

export function matchesSheikhAbuDharTeacher(teacherName?: string | null): boolean {
  if (!teacherName) return false;
  const lower = teacherName.trim().toLowerCase();
  return (
    lower.includes('abu dhar') ||
    lower.includes('abuzar') ||
    lower.includes('abu-dhar') ||
    lower.includes('kombolcha') ||
    lower.includes('abutolha') ||
    lower.includes('abu talha') ||
    lower.includes('አቡ ዘር') ||
    lower.includes('أبو ذر') ||
    lower.includes('أبي ذر') ||
    lower.includes('أبي طلحة')
  );
}
