export type UserRole = 'listener' | 'editor' | 'admin';
export type PublicationStatus = 'draft' | 'published' | 'archived';
export type MediaType = 'audio' | 'pdf' | 'image';
export type LessonLanguage = 'ar' | 'en' | 'am';

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: UserRole;
  preferred_language: LessonLanguage;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  key: string;
  icon: string;
  title_en: string;
  title_ar: string;
  title_am: string;
  description_en: string | null;
  description_ar: string | null;
  description_am: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Teacher {
  id: string;
  name_en: string;
  name_ar: string;
  name_am: string;
  role_en: string;
  role_ar: string;
  role_am: string;
  bio_en: string | null;
  bio_ar: string | null;
  bio_am: string | null;
  avatar_path: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LessonMedia {
  id: string;
  lesson_id: string;
  media_type: MediaType;
  storage_path: string;
  filename: string;
  mime_type: string;
  file_size: number;
  duration_seconds: number | null;
  page_count: number | null;
  created_at: string;
  updated_at: string;
}

export interface Lesson {
  id: string;
  title_en: string;
  title_ar: string;
  title_am: string;
  description_en: string | null;
  description_ar: string | null;
  description_am: string | null;
  category_id: string;
  teacher_id: string;
  language: LessonLanguage;
  original_language: LessonLanguage;
  duration_seconds: number;
  telegram_post_url: string | null;
  publication_status: PublicationStatus;
  publication_date: string | null;
  is_featured: boolean;
  transcript_en: string | null;
  transcript_ar: string | null;
  transcript_am: string | null;
  creator_id: string | null;
  created_at: string;
  updated_at: string;
  // Joined relations
  category?: Category;
  teacher?: Teacher;
  lesson_media?: LessonMedia[];
}

export interface AuditLog {
  id: string;
  admin_id: string | null;
  action: string;
  target_table: string;
  target_id: string | null;
  details: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
  admin_profile?: Pick<Profile, 'email' | 'full_name'> | null;
}
