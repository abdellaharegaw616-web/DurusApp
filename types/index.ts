export type SupportedLanguage = 'en' | 'ar' | 'am';

export interface Category {
  id: string;
  key: string;
  icon: string;
  titleEn: string;
  titleAr: string;
  titleAm: string;
}

export interface SampleLesson {
  id: string;
  titleEn: string;
  titleAr: string;
  titleAm: string;
  teacherEn: string;
  teacherAr: string;
  teacherAm: string;
  category: string;
  languageEn: string;
  languageAr: string;
  duration: string;
  descriptionEn: string;
  descriptionAr: string;
  descriptionAm: string;
  telegramUrl?: string;
  isSample: true;
}
