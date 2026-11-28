import React from 'react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { LessonEditorForm } from '@/components/LessonEditorForm';
import type { Category, Teacher } from '@/types/database';

export default async function NewLessonPage() {
  const supabase = await createServerSupabaseClient();

  const [categoriesRes, teachersRes] = await Promise.all([
    supabase.from('categories').select('*').order('display_order', { ascending: true }),
    supabase.from('teachers').select('*').order('name_en', { ascending: true }),
  ]);

  return (
    <LessonEditorForm
      categories={(categoriesRes.data || []) as Category[]}
      teachers={(teachersRes.data || []) as Teacher[]}
    />
  );
}
