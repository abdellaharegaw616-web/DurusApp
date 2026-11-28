import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@/types/database';

// Read public environment variables exposed by Expo
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

/**
 * Returns true only when valid non-placeholder Supabase credentials are configured.
 */
export function isSupabaseConfigured(): boolean {
  if (!supabaseUrl || !supabaseAnonKey) return false;
  if (supabaseUrl.includes('your-project-id') || supabaseAnonKey.includes('your-anon')) {
    return false;
  }
  return supabaseUrl.startsWith('https://') && supabaseAnonKey.length > 20;
}

// Fallback dummy URL to satisfy client initialization without crashing at startup
const clientUrl = isSupabaseConfigured() ? supabaseUrl : 'https://placeholder.supabase.co';
const clientKey = isSupabaseConfigured() ? supabaseAnonKey : 'placeholder-anon-key';

export const supabase: any = createClient(
  clientUrl,
  clientKey,
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);

export interface HealthCheckResult {
  isConfigured: boolean;
  isConnected: boolean;
  error?: string;
  url?: string;
}

/**
 * Actively probes the Supabase backend health and connectivity.
 */
export async function checkSupabaseHealth(): Promise<HealthCheckResult> {
  if (!isSupabaseConfigured()) {
    return {
      isConfigured: false,
      isConnected: false,
      error: 'Supabase credentials are not configured in .env',
    };
  }

  try {
    const timeoutPromise = new Promise<{ data: null; error: { message: string; code?: string } }>((_, reject) =>
      setTimeout(() => reject(new Error('Connection timed out after 5000ms')), 5000)
    );

    const queryPromise = supabase
      .from('categories')
      .select('count', { count: 'exact', head: true });

    const result: any = await Promise.race([queryPromise, timeoutPromise]);

    if (result?.error) {
      if (result.error.code === 'PGRST205') {
        return {
          isConfigured: true,
          isConnected: true,
          error: 'Connected to Supabase, but database tables are not yet created. Please run the SQL migrations in Supabase SQL Editor.',
          url: supabaseUrl,
        };
      }
      return {
        isConfigured: true,
        isConnected: false,
        error: result.error.message || 'Error communicating with Supabase',
        url: supabaseUrl,
      };
    }

    return {
      isConfigured: true,
      isConnected: true,
      url: supabaseUrl,
    };
  } catch (err: any) {
    return {
      isConfigured: true,
      isConnected: false,
      error: err?.message || 'Failed to reach Supabase backend',
      url: supabaseUrl,
    };
  }
}
