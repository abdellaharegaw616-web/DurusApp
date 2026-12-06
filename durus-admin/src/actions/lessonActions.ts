'use server';

import { revalidatePath } from 'next/cache';
import { verifyAdminAction, recordAuditLog } from '@/lib/auth';
import { validateTelegramUrl, validateUploadFile, MEDIA_CONSTRAINTS } from '@/lib/validation';
import type { LessonLanguage, MediaType, PublicationStatus } from '@/types/database';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface LessonFormInput {
  id?: string;
  title_en: string;
  title_ar: string;
  title_am: string;
  description_en?: string;
  description_ar?: string;
  description_am?: string;
  category_id: string;
  teacher_id: string;
  language: LessonLanguage;
  original_language: LessonLanguage;
  duration_seconds: number;
  telegram_post_url?: string;
  publication_status: PublicationStatus;
  is_featured: boolean;
  transcript_en?: string;
  transcript_ar?: string;
  transcript_am?: string;
}

export async function saveLessonAction(input: LessonFormInput) {
  const auth = await verifyAdminAction();
  if (!auth.ok) return { success: false, error: auth.error };

  if (!input.title_en.trim() || !input.title_ar.trim() || !input.title_am.trim()) {
    return {
      success: false,
      error: 'Lesson titles in English, Arabic, and Amharic are required.',
    };
  }

  if (!input.category_id || !input.teacher_id) {
    return { success: false, error: 'Please select both a category and a verified teacher.' };
  }

  const tgCheck = validateTelegramUrl(input.telegram_post_url);
  if (!tgCheck.valid) {
    return { success: false, error: tgCheck.error };
  }

  const nowIso = new Date().toISOString();
  let preservedPubDate: string | null = input.publication_status === 'published' ? nowIso : null;

  if (input.id) {
    if (!UUID_REGEX.test(input.id)) {
      return { success: false, error: 'Invalid lesson identifier.' };
    }
    if (input.publication_status === 'published') {
      const { data: existing } = await auth.supabase
        .from('lessons')
        .select('publication_date')
        .eq('id', input.id)
        .single();
      if (existing?.publication_date) {
        preservedPubDate = existing.publication_date;
      }
    }
  }

  const payload = {
    title_en: input.title_en.trim(),
    title_ar: input.title_ar.trim(),
    title_am: input.title_am.trim(),
    description_en: input.description_en?.trim() || null,
    description_ar: input.description_ar?.trim() || null,
    description_am: input.description_am?.trim() || null,
    category_id: input.category_id,
    teacher_id: input.teacher_id,
    language: input.language,
    original_language: input.original_language,
    duration_seconds: Math.max(0, Math.floor(Number(input.duration_seconds) || 0)),
    telegram_post_url: tgCheck.normalized,
    publication_status: input.publication_status,
    publication_date: preservedPubDate,
    is_featured: Boolean(input.is_featured),
    transcript_en: input.transcript_en?.trim() || null,
    transcript_ar: input.transcript_ar?.trim() || null,
    transcript_am: input.transcript_am?.trim() || null,
  };

  if (input.id) {
    const { data, error } = await auth.supabase
      .from('lessons')
      .update(payload)
      .eq('id', input.id)
      .select('id, publication_status')
      .single();

    if (error) {
      return { success: false, error: 'Failed to update lesson. Verify all fields and try again.' };
    }

    await recordAuditLog(auth.supabase, auth.admin.userId, 'UPDATE_LESSON', 'lessons', data.id, {
      title_en: payload.title_en,
      status: data.publication_status,
    });

    revalidatePath('/lessons');
    revalidatePath(`/lessons/${data.id}`);
    revalidatePath('/');
    return { success: true, lessonId: data.id };
  } else {
    const { data, error } = await auth.supabase
      .from('lessons')
      .insert({
        ...payload,
        creator_id: auth.admin.userId,
      })
      .select('id, publication_status')
      .single();

    if (error) {
      return { success: false, error: 'Failed to create lesson. Verify all fields and try again.' };
    }

    await recordAuditLog(auth.supabase, auth.admin.userId, 'CREATE_LESSON', 'lessons', data.id, {
      title_en: payload.title_en,
      status: data.publication_status,
    });

    revalidatePath('/lessons');
    revalidatePath('/');
    return { success: true, lessonId: data.id };
  }
}

export async function updateLessonStatusAction(
  lessonId: string,
  status: PublicationStatus
) {
  const auth = await verifyAdminAction();
  if (!auth.ok) return { success: false, error: auth.error };

  const updates: Record<string, unknown> = {
    publication_status: status,
  };
  if (status === 'published') {
    updates.publication_date = new Date().toISOString();
  }

  const { error } = await auth.supabase
    .from('lessons')
    .update(updates)
    .eq('id', lessonId);

  if (error) {
    return { success: false, error: 'Unable to update publication status.' };
  }

  const actionName =
    status === 'published'
      ? 'PUBLISH_LESSON'
      : status === 'archived'
      ? 'ARCHIVE_LESSON'
      : 'UNPUBLISH_LESSON';

  await recordAuditLog(auth.supabase, auth.admin.userId, actionName, 'lessons', lessonId, {
    publication_status: status,
  });

  revalidatePath('/lessons');
  revalidatePath(`/lessons/${lessonId}`);
  revalidatePath(`/lessons/${lessonId}/preview`);
  revalidatePath('/');
  return { success: true };
}

export async function deleteLessonAction(lessonId: string) {
  const auth = await verifyAdminAction();
  if (!auth.ok) return { success: false, error: auth.error };

  // Clean up associated storage objects before deleting the lesson row
  const { data: mediaList } = await auth.supabase
    .from('lesson_media')
    .select('media_type, storage_path')
    .eq('lesson_id', lessonId);

  if (mediaList && mediaList.length > 0) {
    for (const item of mediaList) {
      const bucket = MEDIA_CONSTRAINTS[item.media_type as MediaType]?.bucket;
      if (bucket && item.storage_path) {
        await auth.supabase.storage.from(bucket).remove([item.storage_path]);
      }
    }
  }

  const { error } = await auth.supabase.from('lessons').delete().eq('id', lessonId);

  if (error) {
    return { success: false, error: 'Failed to delete lesson.' };
  }

  await recordAuditLog(auth.supabase, auth.admin.userId, 'DELETE_LESSON', 'lessons', lessonId);
  revalidatePath('/lessons');
  revalidatePath('/');
  return { success: true };
}

export async function registerLessonMediaAction(input: {
  lesson_id: string;
  media_type: MediaType;
  storage_path: string;
  filename: string;
  mime_type: string;
  file_size: number;
  duration_seconds?: number | null;
  page_count?: number | null;
}) {
  const auth = await verifyAdminAction();
  if (!auth.ok) return { success: false, error: auth.error };

  if (!UUID_REGEX.test(input.lesson_id)) {
    return { success: false, error: 'Invalid lesson identifier.' };
  }

  const rules = MEDIA_CONSTRAINTS[input.media_type];
  if (!rules) return { success: false, error: 'Unsupported media type.' };

  // Server-side validation of extension, MIME type, and file size
  const fileCheck = validateUploadFile(
    { name: input.filename, type: input.mime_type, size: input.file_size },
    input.media_type
  );
  if (!fileCheck.valid) {
    return { success: false, error: fileCheck.error || 'Invalid file metadata.' };
  }

  const expectedFolder =
    input.media_type === 'audio' ? 'audio/' : input.media_type === 'pdf' ? 'pdfs/' : 'images/';
  if (
    !input.storage_path.startsWith(expectedFolder) ||
    input.storage_path.includes('..') ||
    input.storage_path.includes('\\')
  ) {
    return { success: false, error: 'Invalid storage path.' };
  }

  const { data, error } = await auth.supabase
    .from('lesson_media')
    .insert({
      lesson_id: input.lesson_id,
      media_type: input.media_type,
      storage_path: input.storage_path,
      filename: input.filename,
      mime_type: input.mime_type,
      file_size: input.file_size,
      duration_seconds: input.duration_seconds ?? null,
      page_count: input.page_count ?? null,
    })
    .select()
    .single();

  if (error) {
    return { success: false, error: 'Failed to register uploaded media metadata.' };
  }

  await recordAuditLog(auth.supabase, auth.admin.userId, 'UPLOAD_MEDIA', 'lesson_media', data.id, {
    lesson_id: input.lesson_id,
    media_type: input.media_type,
    filename: input.filename,
    file_size: input.file_size,
  });

  revalidatePath(`/lessons/${input.lesson_id}`);
  revalidatePath(`/lessons/${input.lesson_id}/preview`);
  revalidatePath('/lessons');
  return { success: true, media: data };
}

export async function removeLessonMediaAction(mediaId: string) {
  const auth = await verifyAdminAction();
  if (!auth.ok) return { success: false, error: auth.error };

  if (!UUID_REGEX.test(mediaId)) {
    return { success: false, error: 'Invalid media identifier.' };
  }

  // Always resolve storage path and lesson ownership from the database, never trust client args
  const { data: existing, error: fetchError } = await auth.supabase
    .from('lesson_media')
    .select('id, lesson_id, media_type, storage_path')
    .eq('id', mediaId)
    .single();

  if (fetchError || !existing) {
    return { success: false, error: 'Media record not found.' };
  }

  const bucket = MEDIA_CONSTRAINTS[existing.media_type as MediaType]?.bucket;
  if (bucket && existing.storage_path) {
    await auth.supabase.storage.from(bucket).remove([existing.storage_path]);
  }

  const { error } = await auth.supabase.from('lesson_media').delete().eq('id', mediaId);
  if (error) {
    return { success: false, error: 'Failed to remove media record.' };
  }

  await recordAuditLog(auth.supabase, auth.admin.userId, 'DELETE_MEDIA', 'lesson_media', mediaId, {
    lesson_id: existing.lesson_id,
    media_type: existing.media_type,
    storage_path: existing.storage_path,
  });

  revalidatePath(`/lessons/${existing.lesson_id}`);
  revalidatePath(`/lessons/${existing.lesson_id}/preview`);
  revalidatePath('/lessons');
  return { success: true };
}
