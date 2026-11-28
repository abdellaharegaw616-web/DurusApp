'use server';

import { revalidatePath } from 'next/cache';
import { verifyAdminAction, recordAuditLog } from '@/lib/auth';

export interface TeacherInput {
  id?: string;
  name_en: string;
  name_ar: string;
  name_am: string;
  role_en: string;
  role_ar: string;
  role_am: string;
  bio_en?: string;
  bio_ar?: string;
  bio_am?: string;
  is_active: boolean;
}

export async function upsertTeacherAction(input: TeacherInput) {
  const auth = await verifyAdminAction();
  if (!auth.ok) return { success: false, error: auth.error };

  if (!input.name_en.trim() || !input.name_ar.trim() || !input.name_am.trim()) {
    return { success: false, error: 'Teacher names in English, Arabic, and Amharic are required.' };
  }

  const payload = {
    name_en: input.name_en.trim(),
    name_ar: input.name_ar.trim(),
    name_am: input.name_am.trim(),
    role_en: input.role_en.trim() || 'Islamic Scholar & Educator',
    role_ar: input.role_ar.trim() || 'عالم ومربي إسلامي',
    role_am: input.role_am.trim() || 'የእስልምና ምሁርና አስተማሪ',
    bio_en: input.bio_en?.trim() || null,
    bio_ar: input.bio_ar?.trim() || null,
    bio_am: input.bio_am?.trim() || null,
    is_active: Boolean(input.is_active),
  };

  if (input.id) {
    const { data, error } = await auth.supabase
      .from('teachers')
      .update(payload)
      .eq('id', input.id)
      .select()
      .single();

    if (error) {
      return { success: false, error: 'Unable to update teacher record.' };
    }

    await recordAuditLog(auth.supabase, auth.admin.userId, 'UPDATE_TEACHER', 'teachers', data.id, {
      name_en: data.name_en,
      is_active: data.is_active,
    });
  } else {
    const { data, error } = await auth.supabase
      .from('teachers')
      .insert(payload)
      .select()
      .single();

    if (error) {
      return { success: false, error: 'Unable to create teacher record.' };
    }

    await recordAuditLog(auth.supabase, auth.admin.userId, 'CREATE_TEACHER', 'teachers', data.id, {
      name_en: data.name_en,
    });
  }

  revalidatePath('/teachers');
  revalidatePath('/lessons');
  revalidatePath('/');
  return { success: true };
}

export async function deleteTeacherAction(id: string) {
  const auth = await verifyAdminAction();
  if (!auth.ok) return { success: false, error: auth.error };

  const { error } = await auth.supabase.from('teachers').delete().eq('id', id);

  if (error) {
    return {
      success: false,
      error:
        'Cannot delete this teacher because lessons are assigned to them. Deactivate them instead.',
    };
  }

  await recordAuditLog(auth.supabase, auth.admin.userId, 'DELETE_TEACHER', 'teachers', id);
  revalidatePath('/teachers');
  revalidatePath('/');
  return { success: true };
}
