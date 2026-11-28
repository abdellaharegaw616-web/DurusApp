import React from 'react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { CategoriesManager } from '@/components/CategoriesManager';
import type { Category } from '@/types/database';

export default async function CategoriesPage() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('categories')
    .select('*')
    .order('display_order', { ascending: true });

  return <CategoriesManager initialCategories={(data || []) as Category[]} />;
}
