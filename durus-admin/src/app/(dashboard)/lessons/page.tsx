import React from 'react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { LessonsListClient } from '@/components/LessonsListClient';
import type { Category, Lesson, Teacher } from '@/types/database';

export default async function LessonsPage() {
  const supabase = await createServerSupabaseClient();

  const [lessonsRes, categoriesRes, teachersRes] = await Promise.all([
    supabase
      .from('lessons')
      .select('*, category:categories(*), teacher:teachers(*), lesson_media(*)')
      .order('updated_at', { ascending: false }),
    supabase.from('categories').select('*').order('display_order', { ascending: true }),
    supabase.from('teachers').select('*').order('name_en', { ascending: true }),
  ]);

  return (
    <LessonsListClient
      lessons={(lessonsRes.data || []) as Lesson[]}
      categories={(categoriesRes.data || []) as Category[]}
      teachers={(teachersRes.data || []) as Teacher[]}
    />
  );
}
