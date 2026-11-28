'use server';

import { revalidatePath } from 'next/cache';
import { verifyAdminAction, recordAuditLog } from '@/lib/auth';
import { validateCategoryKey } from '@/lib/validation';

export interface CategoryInput {
  id?: string;
  key: string;
  icon: string;
  title_en: string;
  title_ar: string;
  title_am: string;
  description_en?: string;
  description_ar?: string;
  description_am?: string;
  display_order: number;
  is_active: boolean;
}

export async function upsertCategoryAction(input: CategoryInput) {
  const auth = await verifyAdminAction();
  if (!auth.ok) return { success: false, error: auth.error };

  const keyCheck = validateCategoryKey(input.key);
  if (!keyCheck.valid) return { success: false, error: keyCheck.error };

  if (!input.title_en.trim() || !input.title_ar.trim() || !input.title_am.trim()) {
    return { success: false, error: 'Category titles in English, Arabic, and Amharic are required.' };
  }

  const payload = {
    key: input.key.trim().toLowerCase(),
    icon: input.icon.trim() || 'book',
    title_en: input.title_en.trim(),
    title_ar: input.title_ar.trim(),
    title_am: input.title_am.trim(),
    description_en: input.description_en?.trim() || null,
    description_ar: input.description_ar?.trim() || null,
    description_am: input.description_am?.trim() || null,
    display_order: Number.isFinite(input.display_order) ? input.display_order : 0,
    is_active: Boolean(input.is_active),
  };

  if (input.id) {
    const { data, error } = await auth.supabase
      .from('categories')
      .update(payload)
      .eq('id', input.id)
      .select()
      .single();

    if (error) {
      return { success: false, error: 'Unable to update category. Ensure the key is unique.' };
    }

    await recordAuditLog(auth.supabase, auth.admin.userId, 'UPDATE_CATEGORY', 'categories', data.id, {
      key: data.key,
      is_active: data.is_active,
    });
  } else {
    const { data, error } = await auth.supabase
      .from('categories')
      .insert(payload)
      .select()
      .single();

    if (error) {
      return { success: false, error: 'Unable to create category. Ensure the key is unique.' };
    }

    await recordAuditLog(auth.supabase, auth.admin.userId, 'CREATE_CATEGORY', 'categories', data.id, {
      key: data.key,
    });
  }

  revalidatePath('/categories');
  revalidatePath('/lessons');
  revalidatePath('/');
  return { success: true };
}

export async function deleteCategoryAction(id: string) {
  const auth = await verifyAdminAction();
  if (!auth.ok) return { success: false, error: auth.error };

  const { error } = await auth.supabase.from('categories').delete().eq('id', id);

  if (error) {
    return {
      success: false,
      error:
        'Cannot delete this category because existing lessons reference it. Deactivate it instead or reassign its lessons first.',
    };
  }

  await recordAuditLog(auth.supabase, auth.admin.userId, 'DELETE_CATEGORY', 'categories', id);
  revalidatePath('/categories');
  revalidatePath('/');
  return { success: true };
}
