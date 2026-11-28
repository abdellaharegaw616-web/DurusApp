import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { Profile } from '@/types/database';

export interface AdminContext {
  userId: string;
  email: string;
  profile: Profile;
}

/**
 * Verifies the caller is authenticated AND holds role === 'admin' in public.profiles.
 * Used by Server Components to enforce server-side authorization.
 */
export async function requireAdmin(): Promise<AdminContext> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/login');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single<Profile>();

  if (profileError || !profile || profile.role !== 'admin') {
    redirect('/unauthorized');
  }

  return {
    userId: user.id,
    email: user.email || profile.email || '',
    profile,
  };
}

/**
 * Non-redirecting admin verifier for Server Actions and API route handlers.
 * Never exposes internal database details on failure.
 */
export async function verifyAdminAction(): Promise<
  | { ok: true; admin: AdminContext; supabase: Awaited<ReturnType<typeof createServerSupabaseClient>> }
  | { ok: false; error: string }
> {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { ok: false, error: 'Authentication required. Please sign in.' };
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single<Profile>();

    if (profileError || !profile || profile.role !== 'admin') {
      return { ok: false, error: 'Forbidden: Administrator privileges required.' };
    }

    return {
      ok: true,
      admin: {
        userId: user.id,
        email: user.email || profile.email || '',
        profile,
      },
      supabase,
    };
  } catch {
    return { ok: false, error: 'Unable to verify administrator session.' };
  }
}

/**
 * Records an immutable administrative audit log entry.
 */
export async function recordAuditLog(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  adminId: string,
  action: string,
  targetTable: string,
  targetId: string | null,
  details: Record<string, unknown> = {}
): Promise<void> {
  try {
    await supabase.from('administrative_audit_logs').insert({
      admin_id: adminId,
      action,
      target_table: targetTable,
      target_id: targetId,
      details,
    });
  } catch {
    // Audit logging failure should not crash the primary operation, though in production monitoring would alert
  }
}
