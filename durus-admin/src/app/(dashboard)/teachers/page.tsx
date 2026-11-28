import React from 'react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { TeachersManager } from '@/components/TeachersManager';
import type { Teacher } from '@/types/database';

export default async function TeachersPage() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('teachers')
    .select('*')
    .order('name_en', { ascending: true });

  return <TeachersManager initialTeachers={(data || []) as Teacher[]} />;
}
