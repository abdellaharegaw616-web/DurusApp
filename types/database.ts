export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = 'listener' | 'editor' | 'admin';
export type PublicationStatus = 'draft' | 'published' | 'archived';
export type MediaType = 'audio' | 'pdf' | 'image';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          full_name: string | null;
          role: UserRole;
          preferred_language: 'ar' | 'en' | 'am';
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          full_name?: string | null;
          role?: UserRole;
          preferred_language?: 'ar' | 'en' | 'am';
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          full_name?: string | null;
          role?: UserRole;
          preferred_language?: 'ar' | 'en' | 'am';
          avatar_url?: string | null;
          updated_at?: string;
        };
      };
      categories: {
        Row: {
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
        };
        Insert: {
          id?: string;
          key: string;
          icon?: string;
          title_en: string;
          title_ar: string;
          title_am: string;
          description_en?: string | null;
          description_ar?: string | null;
          description_am?: string | null;
          display_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          key?: string;
          icon?: string;
          title_en?: string;
          title_ar?: string;
          title_am?: string;
          description_en?: string | null;
          description_ar?: string | null;
          description_am?: string | null;
          display_order?: number;
          is_active?: boolean;
          updated_at?: string;
        };
      };
      teachers: {
        Row: {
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
        };
        Insert: {
          id?: string;
          name_en: string;
          name_ar: string;
          name_am: string;
          role_en?: string;
          role_ar?: string;
          role_am?: string;
          bio_en?: string | null;
          bio_ar?: string | null;
          bio_am?: string | null;
          avatar_path?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name_en?: string;
          name_ar?: string;
          name_am?: string;
          role_en?: string;
          role_ar?: string;
          role_am?: string;
          bio_en?: string | null;
          bio_ar?: string | null;
          bio_am?: string | null;
          avatar_path?: string | null;
          is_active?: boolean;
          updated_at?: string;
        };
      };
      lessons: {
        Row: {
          id: string;
          title_en: string;
          title_ar: string;
          title_am: string;
          description_en: string | null;
          description_ar: string | null;
          description_am: string | null;
          category_id: string;
          teacher_id: string;
          language: 'ar' | 'en' | 'am';
          original_language: 'ar' | 'en' | 'am';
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
        };
        Insert: {
          id?: string;
          title_en: string;
          title_ar: string;
          title_am: string;
          description_en?: string | null;
          description_ar?: string | null;
          description_am?: string | null;
          category_id: string;
          teacher_id: string;
          language?: 'ar' | 'en' | 'am';
          original_language?: 'ar' | 'en' | 'am';
          duration_seconds?: number;
          telegram_post_url?: string | null;
          publication_status?: PublicationStatus;
          publication_date?: string | null;
          is_featured?: boolean;
          transcript_en?: string | null;
          transcript_ar?: string | null;
          transcript_am?: string | null;
          creator_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title_en?: string;
          title_ar?: string;
          title_am?: string;
          description_en?: string | null;
          description_ar?: string | null;
          description_am?: string | null;
          category_id?: string;
          teacher_id?: string;
          language?: 'ar' | 'en' | 'am';
          original_language?: 'ar' | 'en' | 'am';
          duration_seconds?: number;
          telegram_post_url?: string | null;
          publication_status?: PublicationStatus;
          publication_date?: string | null;
          is_featured?: boolean;
          transcript_en?: string | null;
          transcript_ar?: string | null;
          transcript_am?: string | null;
          creator_id?: string | null;
          updated_at?: string;
        };
      };
      lesson_media: {
        Row: {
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
        };
        Insert: {
          id?: string;
          lesson_id: string;
          media_type: MediaType;
          storage_path: string;
          filename: string;
          mime_type: string;
          file_size?: number;
          duration_seconds?: number | null;
          page_count?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          lesson_id?: string;
          media_type?: MediaType;
          storage_path?: string;
          filename?: string;
          mime_type?: string;
          file_size?: number;
          duration_seconds?: number | null;
          page_count?: number | null;
          updated_at?: string;
        };
      };
      bookmarks: {
        Row: {
          id: string;
          user_id: string;
          lesson_id: string;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          lesson_id: string;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          lesson_id?: string;
          notes?: string | null;
        };
      };
      listening_progress: {
        Row: {
          id: string;
          user_id: string;
          lesson_id: string;
          position_seconds: number;
          duration_seconds: number;
          is_completed: boolean;
          last_listened_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          lesson_id: string;
          position_seconds?: number;
          duration_seconds?: number;
          is_completed?: boolean;
          last_listened_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          lesson_id?: string;
          position_seconds?: number;
          duration_seconds?: number;
          is_completed?: boolean;
          last_listened_at?: string;
          updated_at?: string;
        };
      };
      reading_progress: {
        Row: {
          id: string;
          user_id: string;
          lesson_id: string;
          last_page: number;
          total_pages: number;
          is_completed: boolean;
          last_read_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          lesson_id: string;
          last_page?: number;
          total_pages?: number;
          is_completed?: boolean;
          last_read_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          lesson_id?: string;
          last_page?: number;
          total_pages?: number;
          is_completed?: boolean;
          last_read_at?: string;
          updated_at?: string;
        };
      };
      administrative_audit_logs: {
        Row: {
          id: string;
          admin_id: string | null;
          action: string;
          target_table: string;
          target_id: string | null;
          details: Json;
          ip_address: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_id?: string | null;
          action: string;
          target_table: string;
          target_id?: string | null;
          details?: Json;
          ip_address?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          admin_id?: string | null;
          action?: string;
          target_table?: string;
          target_id?: string | null;
          details?: Json;
          ip_address?: string | null;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_admin: {
        Args: {
          check_user_id?: string;
        };
        Returns: boolean;
      };
    };
    Enums: {
      user_role: UserRole;
      publication_status: PublicationStatus;
      media_type: MediaType;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
