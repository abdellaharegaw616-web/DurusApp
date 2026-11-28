import React from 'react';
import { notFound } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { LessonEditorForm } from '@/components/LessonEditorForm';
import type { Category, Lesson, Teacher } from '@/types/database';

export default async function EditLessonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();

  const [lessonRes, categoriesRes, teachersRes] = await Promise.all([
    supabase
      .from('lessons')
      .select('*, category:categories(*), teacher:teachers(*), lesson_media(*)')
      .eq('id', id)
      .single(),
    supabase.from('categories').select('*').order('display_order', { ascending: true }),
    supabase.from('teachers').select('*').order('name_en', { ascending: true }),
  ]);

  if (!lessonRes.data) {
    notFound();
  }

  return (
    <LessonEditorForm
      lesson={lessonRes.data as Lesson}
      categories={(categoriesRes.data || []) as Category[]}
      teachers={(teachersRes.data || []) as Teacher[]}
    />
  );
}
