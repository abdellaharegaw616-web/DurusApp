import { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from './supabase';
import { Database, UserRole } from '@/types/database';

export type UserProfile = Database['public']['Tables']['profiles']['Row'];

export interface AuthResponse<T> {
  data: T | null;
  error: string | null;
}

export const authService = {
  isConfigured(): boolean {
    return isSupabaseConfigured();
  },

  async getSession(): Promise<Session | null> {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data } = await supabase.auth.getSession();
      return data.session;
    } catch {
      return null;
    }
  },

  async getCurrentUser(): Promise<User | null> {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data } = await supabase.auth.getUser();
      return data.user;
    } catch {
      return null;
    }
  },

  async getUserProfile(userId: string): Promise<UserProfile | null> {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error || !data) return null;
      return data;
    } catch {
      return null;
    }
  },

  async signIn(email: string, password: string): Promise<AuthResponse<{ user: User; session: Session; profile: UserProfile | null }>> {
    if (!isSupabaseConfigured()) {
      return {
        data: null,
        error: 'Backend is not configured. Please add valid Supabase credentials to .env',
      };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error || !data.user || !data.session) {
        return {
          data: null,
          error: error?.message || 'Invalid email or password.',
        };
      }

      const profile = await this.getUserProfile(data.user.id);

      return {
        data: {
          user: data.user,
          session: data.session,
          profile,
        },
        error: null,
      };
    } catch (err: any) {
      return {
        data: null,
        error: err?.message || 'An unexpected error occurred during sign in.',
      };
    }
  },

  async signUp(
    email: string,
    password: string,
    fullName: string,
    preferredLanguage: 'ar' | 'en' | 'am' = 'en'
  ): Promise<AuthResponse<{ user: User | null; session: Session | null }>> {
    if (!isSupabaseConfigured()) {
      return {
        data: null,
        error: 'Backend is not configured. Please add valid Supabase credentials to .env',
      };
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            preferred_language: preferredLanguage,
          },
        },
      });

      if (error) {
        return {
          data: null,
          error: error.message,
        };
      }

      return {
        data: {
          user: data.user,
          session: data.session,
        },
        error: null,
      };
    } catch (err: any) {
      return {
        data: null,
        error: err?.message || 'An unexpected error occurred during sign up.',
      };
    }
  },

  async signOut(): Promise<{ error: string | null }> {
    if (!isSupabaseConfigured()) return { error: null };
    try {
      const { error } = await supabase.auth.signOut();
      return { error: error?.message || null };
    } catch (err: any) {
      return { error: err?.message || 'Failed to sign out' };
    }
  },

  onAuthStateChange(callback: (session: Session | null) => void) {
    if (!isSupabaseConfigured()) {
      return { unsubscribe: () => {} };
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: any, session: any) => {
      callback(session);
    });
    return subscription;
  },
};
